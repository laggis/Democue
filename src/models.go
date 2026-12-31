package main

import (
	"context"
	"crypto/sha256"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"os"
	"path/filepath"
	"strings"
	"sync"
	"time"
)

type modelPart struct {
	name, url, sum string
	max            int64
}
type managedModel struct {
	ID, Name string
	Bytes    int64
	Text     bool
	parts    []modelPart
	folder   string
}

const modelReserve = 64 << 20

func modelCatalog() []managedModel {
	var all []managedModel
	for _, w := range []struct {
		id, label string
		size      int64
	}{
		{"base", "Base", 148000000}, {"small", "Small", 488000000}, {"medium", "Medium", 1534000000}, {"large-v3", "Large v3", 3096000000}} {
		file, sum := speechModel(w.id)
		all = append(all, managedModel{w.id, "Whisper " + w.label, w.size, false, []modelPart{{file, "https://huggingface.co/ggerganov/whisper.cpp/resolve/main/" + file, sum, w.size + 4<<20}}, file})
	}
	for _, m := range []struct {
		id, label, rev, sum string
		size                int64
	}{
		{"small", "Small", "6bdda41cf23da5f6178907cf87de794f95e9cdea", "44d470dcb255c3b369dcfb2b0bab12610513e5cca635325ea86bf104a14f0080", 268000000},
		{"base", "Base", "c748dfebc220961899e4f653d11c5d84ced5a39f", "433e42a52899fc055bf75847c8e9bca8fb35ef3fa9119e52cd018284af577e95", 641000000},
	} {
		prefix := "https://huggingface.co/Horizon-Labs/multilingual-toxicity-" + m.id + "/resolve/" + m.rev + "/"
		all = append(all, managedModel{"toxicity-" + m.id, "Multilingual Toxicity " + m.label, m.size + 34400000, true, []modelPart{
			{"tokenizer.json", prefix + "tokenizer.json", "4379fe7f4a7af10b1ac15ffc8ae90f446f92082393699e9dd54b8c3b5ec0abad", 36000000},
			{"model_quantized.onnx", prefix + "onnx/model_quantized.onnx", m.sum, m.size + 2000000},
		}, "toxicity-" + m.id})
	}
	return all
}

type modelProgress struct {
	ID, Op, Phase, Error string
	Done, Total, Speed   int64
	Running              bool
}
type modelManager struct {
	sync.Mutex
	dir    string
	models []managedModel
	client *http.Client
	free   func(string) int64
	job    modelProgress
	cancel context.CancelFunc
}

func modelRedirect(r *http.Request, via []*http.Request) error {
	h := strings.ToLower(r.URL.Hostname())
	if len(via) > 8 || r.URL.Scheme != "https" || r.URL.User != nil || r.URL.Port() != "" || !(h == "huggingface.co" || strings.HasSuffix(h, ".huggingface.co") || strings.HasSuffix(h, ".hf.co")) {
		return errors.New("redirect")
	}
	return nil
}
func newModelManager() *modelManager {
	app, e := os.Executable()
	dir := ""
	if e == nil {
		dir = filepath.Join(filepath.Dir(app), "speech")
	}
	return &modelManager{dir: dir, models: modelCatalog(), free: modelFree, client: &http.Client{Timeout: 2 * time.Hour, CheckRedirect: modelRedirect}}
}
func (m *modelManager) space() int64 {
	if m.dir == "" {
		return -1
	}
	info, err := os.Lstat(m.dir)
	if os.IsNotExist(err) {
		return m.free(filepath.Dir(m.dir))
	}
	if err != nil || !info.IsDir() || info.Mode()&os.ModeSymlink != 0 {
		return -1
	}
	return m.free(m.dir)
}
func (a managedModel) path(dir string, p modelPart) string {
	if a.Text {
		return filepath.Join(dir, a.folder, p.name)
	}
	return filepath.Join(dir, p.name)
}
func (a managedModel) state(dir string) string {
	if dir == "" {
		return "blocked"
	}
	st, e := os.Lstat(filepath.Join(dir, a.folder))
	if os.IsNotExist(e) {
		return "missing"
	}
	if e != nil || st.Mode()&os.ModeSymlink != 0 || a.Text != st.IsDir() {
		return "blocked"
	}
	if a.Text {
		files, err := os.ReadDir(filepath.Join(dir, a.folder))
		if err != nil || len(files) != len(a.parts) {
			return "blocked"
		}
	}
	for _, p := range a.parts {
		f, e := os.Lstat(a.path(dir, p))
		if e != nil || !f.Mode().IsRegular() || f.Size() == 0 || f.Size() > p.max {
			return "blocked"
		}
	}
	return "found"
}
func (m *modelManager) serve(w http.ResponseWriter, r *http.Request, life context.Context) {
	m.Lock()
	defer m.Unlock()
	w.Header().Set("Cache-Control", "no-store")
	w.Header().Set("Content-Type", "application/json")
	q := r.URL.Query()
	op, id := q.Get("op"), q.Get("id")
	if op == "cancel" {
		if m.job.Running && m.job.ID == id {
			m.cancel()
		}
	} else if op != "" {
		if m.job.Running {
			http.Error(w, "busy", 409)
			return
		}
		var model managedModel
		for _, a := range m.models {
			if a.ID == id {
				model = a
			}
		}
		if model.ID == "" || (op != "download" && op != "verify" && op != "remove") || (op == "remove" && q.Get("confirm") != "yes") {
			http.Error(w, "invalid", 400)
			return
		}
		ctx, cancel := context.WithCancel(life)
		m.cancel = cancel
		m.job = modelProgress{ID: id, Op: op, Phase: op, Total: model.Bytes, Running: true}
		go func() {
			defer cancel()
			reason := m.work(ctx, model, op)
			m.Lock()
			defer m.Unlock()
			m.job.Running = false
			m.job.Speed = 0
			m.job.Error = reason
			if reason == "" {
				m.job.Phase = "complete"
			} else {
				m.job.Phase = "failed"
			}
		}()
	}
	type entry struct {
		managedModel
		State string
	}
	items := []entry{}
	for _, a := range m.models {
		items = append(items, entry{a, a.state(m.dir)})
	}
	json.NewEncoder(w).Encode(struct {
		Items []entry
		Free  int64
		Job   modelProgress
	}{items, m.space(), m.job})
}
func (m *modelManager) work(ctx context.Context, a managedModel, op string) string {
	space := m.space()
	if space < 0 {
		return "disk"
	}
	state := a.state(m.dir)
	if op == "download" {
		if state != "missing" {
			return "exists"
		}
		if space < a.Bytes+modelReserve {
			return "space"
		}
		if os.MkdirAll(m.dir, 0755) != nil {
			return "write"
		}
	} else if state != "found" {
		return "blocked"
	}
	tmp := ""
	if op == "download" {
		var err error
		tmp, err = os.MkdirTemp(m.dir, ".model-")
		if err != nil {
			return "write"
		}
		defer os.RemoveAll(tmp)
	}
	start := time.Now()
	var done int64
	for _, p := range a.parts {
		reason := m.transfer(ctx, a, p, tmp, start, &done)
		if reason != "" {
			return reason
		}
	}
	if ctx.Err() != nil {
		return "cancelled"
	}
	target := filepath.Join(m.dir, a.folder)
	switch op {
	case "download":
		src := tmp
		if !a.Text {
			src = filepath.Join(tmp, a.folder)
		}
		if _, err := os.Lstat(target); !os.IsNotExist(err) {
			return "exists"
		}
		if os.Rename(src, target) != nil {
			return "write"
		}
	case "remove":
		if !a.Text {
			select {
			case speechSlots <- struct{}{}:
				defer func() { <-speechSlots }()
			default:
				return "busy"
			}
			streams.Lock()
			defer streams.Unlock()
			if streams.current != nil && streams.current.model == a.folder {
				return "busy"
			}
			unlockModel()
		}
		if a.state(m.dir) != "found" {
			return "blocked"
		}
		for _, p := range a.parts {
			if os.Remove(a.path(m.dir, p)) != nil {
				return "write"
			}
		}
		if a.Text && os.Remove(target) != nil {
			return "write"
		}
	}
	m.Lock()
	m.job.Total = done
	m.job.Done = done
	m.Unlock()
	return ""
}
func (m *modelManager) transfer(ctx context.Context, a managedModel, p modelPart, tmp string, start time.Time, done *int64) string {
	var src io.ReadCloser
	var dest *os.File
	var err error
	if tmp != "" {
		req, e := http.NewRequestWithContext(ctx, "GET", p.url, nil)
		if e != nil {
			return "network"
		}
		req.Header.Set("Accept-Encoding", "identity")
		response, e := m.client.Do(req)
		if e != nil {
			if ctx.Err() != nil {
				return "cancelled"
			}
			return "network"
		}
		defer response.Body.Close()
		if response.StatusCode != 200 || response.ContentLength > p.max {
			return "network"
		}
		src = response.Body
		dest, err = os.OpenFile(filepath.Join(tmp, p.name), os.O_CREATE|os.O_EXCL|os.O_WRONLY, 0600)
		if err != nil {
			return "write"
		}
		defer dest.Close()
	} else {
		src, err = os.Open(a.path(m.dir, p))
		if err != nil {
			return "read"
		}
		defer src.Close()
	}
	hash := sha256.New()
	buf := make([]byte, 256<<10)
	var size int64
	for {
		n, e := src.Read(buf)
		if ctx.Err() != nil {
			return "cancelled"
		}
		size += int64(n)
		if size > p.max {
			return "mismatch"
		}
		if n > 0 {
			if dest != nil {
				if _, err = dest.Write(buf[:n]); err != nil {
					return "write"
				}
			}
			hash.Write(buf[:n])
			*done += int64(n)
			m.Lock()
			m.job.Done = *done
			m.job.Speed = int64(float64(*done) / max(.1, time.Since(start).Seconds()))
			m.Unlock()
		}
		if e == io.EOF {
			break
		}
		if e != nil {
			if tmp != "" {
				return "network"
			}
			return "read"
		}
	}
	if fmt.Sprintf("%x", hash.Sum(nil)) != p.sum {
		return "mismatch"
	}
	if dest != nil {
		if dest.Sync() != nil || dest.Close() != nil {
			return "write"
		}
	}
	return ""
}
