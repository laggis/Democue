package main

import (
	"crypto/sha256"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"os"
	"path/filepath"
	"regexp"
	"sort"
	"strconv"
	"strings"
	"time"
)

type Info struct {
	Key, File, Map string
	Imported       int64
	Names          []string
	CT, T          int
	SourceBytes    int64
	Size           int64
}
type State struct {
	Note string `json:",omitempty"`
	Star bool
	Pins map[string][]float64
}
type Item struct {
	Info
	State
}
type Download struct {
	Name       string
	Size, Date int64
}
type Index struct {
	Items     []Item
	Downloads []Download
	Folder    bool
}

var root string
var valid = regexp.MustCompile("^[0-9a-f]{64}$")
var playerID = regexp.MustCompile("^[0-9]{1,20}$")

func setup() {
	dir, err := os.UserConfigDir()
	if local := os.Getenv("LOCALAPPDATA"); local != "" {
		dir = local
		err = nil
	}
	if err != nil {
		panic(err)
	}
	root = filepath.Join(dir, "PenguinDemoStudio", "matches")
	if err = os.MkdirAll(root, 0700); err != nil {
		panic(err)
	}
}
func read(path string, obj any) error {
	b, e := os.ReadFile(path)
	if e != nil {
		return e
	}
	return json.Unmarshal(b, obj)
}
func write(path string, obj any) error {
	b, e := json.Marshal(obj)
	if e != nil {
		return e
	}
	f, e := os.CreateTemp(filepath.Dir(path), ".saving-")
	if e != nil {
		return e
	}
	defer os.Remove(f.Name())
	_, e = f.Write(b)
	c := f.Close()
	if e != nil {
		return e
	}
	if c != nil {
		return c
	}
	return os.Rename(f.Name(), path)
}
func item(key string) (Item, error) {
	var it Item
	dir := filepath.Join(root, key)
	e := read(filepath.Join(dir, "info.json"), &it.Info)
	if e != nil || it.Key != key {
		return it, fmt.Errorf("missing entry")
	}
	e = read(filepath.Join(dir, "state.json"), &it.State)
	if os.IsNotExist(e) {
		e = nil
	}
	return it, e
}
func cache(m *Match, name string) error { return storeMatch(m, name, 0) }
func storeMatch(m *Match, name string, size int64) error {
	dir := filepath.Join(root, m.Key)
	if it, e := item(m.Key); e == nil {
		m.File = it.File
		m.State = it.State
		if m.Replay != nil {
			meta := filepath.Join(dir, "match.json")
			var old Match
			if err := read(meta, &old); err != nil {
				return err
			}
			if old.Replay == nil || old.Replay.Version < m.Replay.Version {
				before, err := os.Stat(meta)
				if err != nil {
					return err
				}
				old.Replay = m.Replay
				for id, pl := range m.Players {
					if old.Players[id] == nil {
						old.Players[id] = pl
					}
				}
				if err = write(meta, &old); err != nil {
					return err
				}
				if after, e := os.Stat(meta); e == nil {
					it.Size += after.Size() - before.Size()
					return write(filepath.Join(dir, "info.json"), it.Info)
				}
			}
		}
		return nil
	}
	tmp, e := os.MkdirTemp(root, ".import-")
	if e != nil {
		return e
	}
	defer os.RemoveAll(tmp)
	m.File = filepath.Base(name)
	info := Info{SourceBytes: size, Key: m.Key, File: m.File, Imported: time.Now().UnixMilli(), Map: m.Map, CT: m.CT, T: m.T}
	for _, p := range m.Players {
		info.Names = append(info.Names, p.Name+" "+p.ID)
		if p.buf.Len() > 0 {
			if e = os.WriteFile(filepath.Join(tmp, p.ID+".ogg"), p.buf.Bytes(), 0600); e != nil {
				return e
			}
			info.Size += int64(p.buf.Len())
		}
	}
	meta := filepath.Join(tmp, "match.json")
	// The entire staging directory is committed by rename. Serialize once for disk and HTTP.
	raw, err := json.Marshal(m)
	if err != nil {
		return err
	}
	if e = os.WriteFile(meta, raw, 0600); e != nil {
		return e
	}
	info.Size += int64(len(raw))
	if size > 0 {
		m.encoded = raw
	}
	if e = write(filepath.Join(tmp, "info.json"), info); e != nil {
		return e
	}
	return os.Rename(tmp, dir)
}
func supported(n string) bool {
	l := strings.ToLower(n)
	return filepath.IsLocal(n) && filepath.Base(n) == n && !strings.ContainsAny(n, "/\\:") && (strings.HasSuffix(l, ".dem") || strings.HasSuffix(l, ".dem.zst") || strings.HasSuffix(l, ".dem.bz2") || strings.HasSuffix(l, ".dem.gz"))
}
func downloads() ([]Download, bool) {
	dir := scanPath()
	entries, e := os.ReadDir(dir)
	if e != nil {
		return nil, false
	}
	var out []Download
	for _, f := range entries {
		if !supported(f.Name()) || !f.Type().IsRegular() {
			continue
		}
		if s, e := f.Info(); e == nil && s.Size() > 0 {
			out = append(out, Download{f.Name(), s.Size(), s.ModTime().UnixMilli()})
		}
	}
	sort.Slice(out, func(i, j int) bool { return out[i].Date > out[j].Date })
	return out, true
}
func index() (Index, error) {
	var idx Index
	files, e := os.ReadDir(root)
	if e != nil {
		return idx, e
	}
	for _, f := range files {
		if f.IsDir() && valid.MatchString(f.Name()) {
			if it, e := item(f.Name()); e == nil {
				idx.Items = append(idx.Items, it)
			}
		}
	}
	sort.Slice(idx.Items, func(i, j int) bool { return idx.Items[i].Imported > idx.Items[j].Imported })
	idx.Downloads, idx.Folder = downloads()
	return idx, nil
}

// A name is only a hint from the UI. Reuse requires an exact SHA-256
// match, a current replay and a complete set of referenced audio tracks.
func reusableMatch(key string) *Match {
	if !valid.MatchString(key) {
		return nil
	}
	it, err := item(key)
	if err != nil {
		return nil
	}
	var m Match
	dir := filepath.Join(root, key)
	if read(filepath.Join(dir, "match.json"), &m) != nil || m.Key != key || m.Replay == nil || m.Replay.Version != replayVersion || len(m.Replay.Frames) == 0 || len(m.Players) == 0 {
		return nil
	}
	for id, p := range m.Players {
		if p == nil || p.ID != id || !playerID.MatchString(id) {
			return nil
		}
		if p.Seconds > 0 {
			st, e := os.Lstat(filepath.Join(dir, id+".ogg"))
			if e != nil || !st.Mode().IsRegular() || st.Size() == 0 {
				return nil
			}
		}
	}
	m.State = it.State
	return &m
}

func handle(action string, w http.ResponseWriter, r *http.Request) (any, error) {
	q := r.URL.Query()
	key := q.Get("key")
	name := q.Get("name")
	switch action {
	case "reports", "report-save", "report-edit", "report-delete":
		return reportHistory(action, w, r)
	case "forget-id":
		var c Custom
		if e := read(customPath(), &c); e != nil {
			return nil, e
		}
		c.MyID = ""
		return c, write(customPath(), c)
	case "privacy":
		return privateData(false)
	case "erase-data":
		b, e := io.ReadAll(http.MaxBytesReader(w, r.Body, 6))
		if e != nil || string(b) != "DELETE" {
			return nil, fmt.Errorf("Confirmation required")
		}
		return privateData(true)
	case "custom":
		return saveCustom(w, r)
	case "pick-folder":
		return pickFolder()
	case "cleanup-preview":
		d, _ := strconv.Atoi(q.Get("days"))
		return cleanMatches(d, false, time.Now())
	case "settings":
		return updateSettings(w, r)
	case "index":
		return index()
	case "parse", "download", "reuse":
		j, _ := r.Context().Value(jobKey{}).(*importJob)
		if j == nil {
			j = &importJob{}
		}
		size := r.ContentLength
		if size > 2<<30 {
			return nil, fmt.Errorf("size-limit")
		}
		var watched *os.File
		var input io.Reader = http.MaxBytesReader(w, r.Body, 2<<30)
		if !supported(name) {
			return nil, fmt.Errorf("Select .dem, .dem.zst, .dem.bz2 or .dem.gz")
		}
		if action == "download" {
			dir, e := os.OpenRoot(scanPath())
			if e != nil {
				return nil, e
			}
			defer dir.Close()
			st, e := dir.Lstat(name)
			if e != nil || !st.Mode().IsRegular() || st.Size() > 2<<30 {
				return nil, fmt.Errorf("File unavailable or over 2 GiB")
			}
			f, e := dir.Open(name)
			if e != nil {
				return nil, e
			}
			defer f.Close()
			if q.Has("size") || q.Has("modified") {
				watched = f
				if !fileUnchanged(f, q.Get("size"), q.Get("modified")) {
					return nil, fmt.Errorf("File changed. Wait for the download and try again.")
				}
			}
			input = f
			size = st.Size()
		}
		if action == "reuse" || action == "download" && (q.Get("reuse") == "1" || q.Get("brief") == "1") {
			j.phase("hash", size)
			digest := sha256.New()
			if _, err := io.Copy(digest, importInput{input, j, r.Context()}); err != nil {
				return nil, err
			}
			cached := reusableMatch(fmt.Sprintf("%x", digest.Sum(nil)))
			if watched != nil && !fileUnchanged(watched, q.Get("size"), q.Get("modified")) {
				return nil, fmt.Errorf("File changed during import. Try again.")
			}
			if cached != nil {
				if err := j.commit(r.Context()); err != nil {
					return nil, err
				}
				w.Header().Set("X-DemoCue-Reused", "1")
				if action == "download" && q.Get("brief") == "1" {
					return item(cached.Key)
				}
				return cached, nil
			}
			if action == "reuse" {
				return nil, nil
			}
			if _, err := input.(*os.File).Seek(0, io.SeekStart); err != nil {
				return nil, err
			}
		}
		hash := sha256.New()
		j.phase("parse", size)
		reader := io.TeeReader(importInput{input, j, r.Context()}, hash)
		m, e := decodeContext(r.Context(), reader)
		if e != nil {
			return nil, e
		}
		if _, e = io.Copy(io.Discard, reader); e != nil {
			return nil, e
		}
		if len(m.Players) == 0 {
			return nil, fmt.Errorf("No players found")
		}
		if watched != nil && !fileUnchanged(watched, q.Get("size"), q.Get("modified")) {
			return nil, fmt.Errorf("File changed during import. Try again.")
		}
		m.Key = fmt.Sprintf("%x", hash.Sum(nil))
		if e = j.commit(r.Context()); e != nil {
			return nil, e
		}
		if e = storeMatch(m, name, size); e != nil {
			return nil, e
		}
		if action == "download" && q.Get("brief") == "1" {
			return item(m.Key)
		}
		return m, nil
	}
	if !valid.MatchString(key) {
		return nil, fmt.Errorf("Bad match ID")
	}
	it, e := item(key)
	if e != nil {
		return nil, e
	}
	dir := filepath.Join(root, key)
	switch action {
	case "open":
		var m Match
		if e = read(filepath.Join(dir, "match.json"), &m); e != nil {
			return nil, e
		}
		m.State = it.State
		return m, nil
	case "note":
		var note string
		if e = json.NewDecoder(http.MaxBytesReader(w, r.Body, 8192)).Decode(&note); e != nil || len([]rune(note)) > 500 {
			return nil, fmt.Errorf("Invalid note")
		}
		it.Note = strings.TrimSpace(note)
	case "star":
		it.Star = !it.Star
	case "pin":
		id := q.Get("id")
		if !playerID.MatchString(id) {
			return nil, fmt.Errorf("Bad player")
		}
		var pins []float64
		if e = json.NewDecoder(http.MaxBytesReader(w, r.Body, 1<<20)).Decode(&pins); e != nil {
			return nil, e
		}
		if it.Pins == nil {
			it.Pins = map[string][]float64{}
		}
		it.Pins[id] = pins
	case "remove":
		return true, os.RemoveAll(dir)
	default:
		return nil, fmt.Errorf("Unknown request")
	}
	return it.State, write(filepath.Join(dir, "state.json"), it.State)
}

func fileUnchanged(f *os.File, size, modified string) bool {
	st, err := f.Stat()
	return err == nil && st.Mode().IsRegular() && strconv.FormatInt(st.Size(), 10) == size && strconv.FormatInt(st.ModTime().UnixMilli(), 10) == modified
}
