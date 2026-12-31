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
	RawBytes       int64
	Source         string
	Duration       float64
	Key, File, Map string
	Imported       int64
	Names          []string
	CT, T          int
	SourceBytes    int64
	Size           int64
}

// View state is kept with the match and removed with it. Background reads never update it.
type MatchView struct {
	Intel, Event, Utility     string
	IntelRound, UtilityRound  int
	Page                      string
	Player, Analyst, Opponent string
	Tab, Side, Range          int
	Layer                     string
	SameMap                   bool
}

func (v MatchView) valid() bool {
	switch v.Page {
	case "overview", "review", "afk", "analytics", "highlights", "replay", "stats":
	default:
		return false
	}
	for _, id := range []string{v.Player, v.Analyst, v.Opponent} {
		if id != "" && !playerID.MatchString(id) {
			return false
		}
	}
	switch v.Intel {
	case "", "all", "trade", "reply", "clutch", "pistol", "eco", "force", "partial", "full", "unknown", "1v1", "1v2", "1v3", "1v4", "1v5":
	default:
		return false
	}
	switch v.Event {
	case "", "throw", "blind", "damage", "left", "enemy", "team", "self":
	default:
		return false
	}
	switch v.Utility {
	case "", "smoke", "flash", "he", "fire", "decoy", "unknown":
	default:
		return false
	}
	return v.IntelRound >= 0 && v.UtilityRound >= 0 && v.Tab >= 0 && v.Tab <= 7 && (v.Side == 0 || v.Side == 2 || v.Side == 3) && (v.Range == 0 || v.Range == 5 || v.Range == 10 || v.Range == 20) && (v.Layer == "time" || v.Layer == "k" || v.Layer == "d")
}

type State struct {
	Review97 map[string]bool `json:",omitempty"`
	Cameras  []CameraView    `json:",omitempty"`
	Organization
	ResumeTick    int
	ResumeSeconds float64
	View          *MatchView `json:",omitempty"`
	Opened        int64      `json:",omitempty"`
	Note          string     `json:",omitempty"`
	Star          bool
	StarredAt     int64 `json:",omitempty"`
	Pins          map[string][]float64
}
type Item struct {
	Info
	State
}
type Download struct {
	Source, Directory string
	Name              string
	Size, Date        int64
}
type Index struct {
	Sources     map[string]string
	Items       []Item
	Downloads   []Download
	Unavailable []string
	Folder      bool
}

var root string
var valid = regexp.MustCompile("^[0-9a-f]{64}$")
var playerID = regexp.MustCompile("^[0-9]{1,20}$")

func setup() bool {
	dir, err := os.UserConfigDir()
	if local := os.Getenv("LOCALAPPDATA"); local != "" {
		dir = local
		err = nil
	}
	if err != nil {
		panic(err)
	}
	root = filepath.Join(dir, "PenguinDemoStudio", "matches")
	_, previous := os.Lstat(filepath.Dir(root))
	if err = os.MkdirAll(root, 0700); err != nil {
		panic(err)
	}
	return os.IsNotExist(previous)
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
	return writeBytes(path, b)
}
func writeBytes(path string, b []byte) error {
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
			meta := analysisPath(dir)
			var old Match
			if err := readAnalysis(dir, &old); err != nil {
				return err
			}
			refreshChat := legacyChat(old.Chat) && len(m.Chat) > 0 && !legacyChat(m.Chat)
			if refreshChat {
				old.Chat = m.Chat
			}
			if refreshChat || old.Replay == nil || old.Replay.Version < m.Replay.Version {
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
				if it.RawBytes, err = replaceAnalysis(meta, &old); err != nil {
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

	// The entire staging directory is committed by rename. Serialize once for disk and HTTP.
	raw, err := json.Marshal(m)
	if err != nil {
		return err
	}
	stored, e := saveAnalysis(tmp, raw)
	if e != nil {
		return e
	}
	info.Size += stored
	info.RawBytes = int64(len(raw))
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
func sourceID(path string) string { return fmt.Sprintf("%x", sha256.Sum256([]byte(path))) }
func selectedFolder(source string) (string, error) {
	paths := custom().paths()
	if source == "" && len(paths) == 1 {
		return paths[0], nil
	}
	for _, path := range paths {
		if sourceID(path) == source {
			return path, nil
		}
	}
	return "", fmt.Errorf("Demo folder changed. Refresh and retry.")
}
func (idx *Index) scanFolders() {
	for _, dir := range custom().paths() {
		entries, e := os.ReadDir(dir)
		if e != nil {
			idx.Unavailable = append(idx.Unavailable, dir)
			continue
		}
		idx.Folder = true
		id := sourceID(dir)
		for _, f := range entries {
			if !supported(f.Name()) || !f.Type().IsRegular() {
				continue
			}
			if s, e := f.Info(); e == nil && s.Mode().IsRegular() && s.Size() > 0 {
				idx.Downloads = append(idx.Downloads, Download{Source: id, Directory: dir, Name: f.Name(), Size: s.Size(), Date: s.ModTime().UnixMilli()})
			}
		}
	}
	sort.SliceStable(idx.Downloads, func(i, j int) bool { return idx.Downloads[i].Date > idx.Downloads[j].Date })
}
func index(scan bool) (Index, error) {
	var idx Index
	idx.Sources = map[string]string{}
	for _, p := range custom().paths() {
		idx.Sources[sourceID(p)] = p
	}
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
	if scan {
		idx.scanFolders()
	}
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
	if readAnalysis(dir, &m) != nil || m.Key != key || legacyChat(m.Chat) || m.Replay == nil || m.Replay.Version != replayVersion || len(m.Replay.Frames) == 0 || len(m.Players) == 0 {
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
	case "review-later":
		return reviewLater(w, r)
	case "privacy":
		return privateData(false)
	case "erase-data":
		b, e := io.ReadAll(http.MaxBytesReader(w, r.Body, 6))
		if e != nil || string(b) != "DELETE" {
			return nil, fmt.Errorf("Confirmation required")
		}
		return privateData(true)
	case "context-mode":
		mode := q.Get("mode")
		if mode != "standard" && mode != "balanced" && mode != "advanced" {
			return nil, fmt.Errorf("Invalid context mode")
		}
		var c Custom
		if err := read(customPath(), &c); err != nil && !os.IsNotExist(err) {
			return nil, err
		}
		c.ContextMode = mode
		return mode, write(customPath(), c)
	case "custom":
		return saveCustom(w, r)
	case "play-local":
		return launchMatch(w, r, key)
	case "pick-folder":
		return pickFolder()
	case "cleanup-preview":
		d, _ := strconv.Atoi(q.Get("days"))
		return cleanMatches(d, false, time.Now())
	case "settings":
		return updateSettings(w, r)
	case "index":
		return index(q.Get("scan") == "1")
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
		var source string
		var input io.Reader = http.MaxBytesReader(w, r.Body, 2<<30)
		if !supported(name) {
			return nil, fmt.Errorf("Select .dem, .dem.zst, .dem.bz2 or .dem.gz")
		}
		if action == "download" {
			path, e := selectedFolder(q.Get("source"))
			if e != nil {
				return nil, e
			}
			source = sourceID(path)
			dir, e := os.OpenRoot(path)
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
				if err := updateMetadata(cached, source); err != nil {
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
		if e = updateMetadata(m, source); e != nil {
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
	case "compact":
		if r.Method != "POST" || q.Get("verify") != "1" {
			return nil, fmt.Errorf("Confirmation required")
		}
		return compactMatch(dir, it)
	case "open":
		if q.Get("fast") == "1" && it.Duration > 0 {
			return nil, streamAnalysis(w, dir, it)
		}
		var m Match
		if e = readAnalysis(dir, &m); e != nil {
			return nil, e
		}
		m.State = it.State
		if it.Duration == 0 {
			_ = updateMetadata(&m, "")
		}
		return m, nil
	case "review-marks":
		var patch struct {
			Keys    []string
			Checked *bool
		}
		if err := json.NewDecoder(http.MaxBytesReader(w, r.Body, 8192)).Decode(&patch); err != nil || len(patch.Keys) < 1 || len(patch.Keys) > 256 || patch.Checked == nil {
			return nil, fmt.Errorf("Invalid review marks")
		}
		if it.Review97 == nil {
			it.Review97 = map[string]bool{}
		}
		format := regexp.MustCompile("^[acv][0-9a-f]{16}$")
		for _, k := range patch.Keys {
			if !format.MatchString(k) {
				return nil, fmt.Errorf("Invalid review identifier")
			}
			if *patch.Checked {
				it.Review97[k] = true
			} else {
				delete(it.Review97, k)
			}
		}
		if len(it.Review97) > 20000 {
			return nil, fmt.Errorf("Too many marks")
		}
		return true, write(filepath.Join(dir, "state.json"), it.State)
	case "organize":
		if e = organize(w, r, &it); e != nil {
			return nil, e
		}
	case "camera":
		if e = changeCamera(w, r, &it); e != nil {
			return nil, e
		}
	case "position":
		var pos struct {
			Tick    int
			Seconds float64
		}
		if e = json.NewDecoder(http.MaxBytesReader(w, r.Body, 256)).Decode(&pos); e != nil || pos.Tick < 0 || pos.Tick > 1<<31-1 || pos.Seconds < 0 || pos.Seconds > 604800 {
			return nil, fmt.Errorf("Invalid position")
		}
		it.ResumeTick = pos.Tick
		it.ResumeSeconds = pos.Seconds
	case "view":
		var view MatchView
		if e = json.NewDecoder(http.MaxBytesReader(w, r.Body, 1024)).Decode(&view); e != nil || !view.valid() {
			return nil, fmt.Errorf("invalid match view")
		}
		it.View = &view
		if q.Get("visit") == "1" {
			it.Opened = time.Now().UnixMilli()
		}
	case "note":
		var note string
		if e = json.NewDecoder(http.MaxBytesReader(w, r.Body, 8192)).Decode(&note); e != nil || len([]rune(note)) > 500 {
			return nil, fmt.Errorf("Invalid note")
		}
		it.Note = strings.TrimSpace(note)
	case "star":
		it.Star = !it.Star
		it.StarredAt = 0
		if it.Star {
			it.StarredAt = time.Now().UnixMilli()
		}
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
