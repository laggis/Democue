package main

import (
	"context"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"
)

func TestImportStages(t *testing.T) {
	ctx, cancel := context.WithCancel(context.Background())
	defer cancel()
	j := &importJob{cancel: cancel}
	j.phase("hash", 40)
	in := importInput{strings.NewReader(strings.Repeat("x", 40)), j, ctx}
	n, e := in.Read(make([]byte, 20))
	if n != 20 || e != nil {
		t.Fatal(n, e)
	}
	w := httptest.NewRecorder()
	j.progress(w, false)
	if !strings.Contains(w.Body.String(), `"Done":20`) {
		t.Fatal(w.Body.String())
	}
	j.progress(w, true)
	if _, e = in.Read(make([]byte, 20)); e == nil || j.commit(ctx) == nil {
		t.Fatal("commit after cancellation")
	}
	ctx2, stop := context.WithCancel(context.Background())
	defer stop()
	j2 := &importJob{cancel: stop}
	if j2.commit(ctx2) != nil {
		t.Fatal("commit")
	}
	j2.progress(w, true)
	if ctx2.Err() != nil {
		t.Fatal("cancel in save")
	}
}
func TestOldStagingOnly(t *testing.T) {
	old := root
	defer func() { root = old }()
	base := t.TempDir()
	root = filepath.Join(base, "matches")
	dir := filepath.Join(root, ".import-1234")
	os.MkdirAll(dir, 0700)
	now := time.Now()
	earlier := now.Add(-26 * time.Hour)
	temp := filepath.Join(dir, "info.json")
	keep := filepath.Join(dir, "original.dem")
	recent := filepath.Join(base, ".saving-125")
	for _, file := range []string{temp, keep, recent} {
		if e := os.WriteFile(file, []byte("test"), 0600); e != nil {
			t.Fatal(e)
		}
	}
	os.Chtimes(temp, earlier, earlier)
	os.Chtimes(dir, earlier, earlier)
	cleanupStaging(now)
	if _, e := os.Stat(temp); !os.IsNotExist(e) {
		t.Fatal("stale file")
	}
	for _, file := range []string{keep, recent} {
		if _, e := os.Stat(file); e != nil {
			t.Fatal(e)
		}
	}
}
func TestCancelActiveParser(t *testing.T) {
	path := os.Getenv("DEMO")
	if path == "" {
		t.Skip("set DEMO")
	}
	f, e := os.Open(path)
	if e != nil {
		t.Fatal(e)
	}
	defer f.Close()
	ctx, cancel := context.WithCancel(context.Background())
	defer cancel()
	timer := time.AfterFunc(100*time.Millisecond, cancel)
	defer timer.Stop()
	if _, err := decodeContext(ctx, f); err == nil {
		t.Fatal("parser did not stop")
	}
}

// Set DEMO_FOLDER to a directory with sample.dem and matching compressed copies.
func TestImportFormats(t *testing.T) {
	base := os.Getenv("DEMO_FOLDER")
	if base == "" {
		t.Skip("set DEMO_FOLDER")
	}
	old := root
	defer func() { root = old }()
	root = t.TempDir()
	for _, suffix := range []string{"", ".zst", ".bz2", ".gz"} {
		name := "sample.dem" + suffix
		f, e := os.Open(filepath.Join(base, name))
		if e != nil {
			t.Fatal(e)
		}
		st, _ := f.Stat()
		request := func(action string) (*Match, time.Duration) {
			f.Seek(0, 0)
			req := httptest.NewRequest("POST", "/?name="+name, f)
			req.ContentLength = st.Size()
			start := time.Now()
			res, e := handle(action, httptest.NewRecorder(), req)
			if e != nil || res == nil {
				t.Fatal(name, action, e)
			}
			return res.(*Match), time.Since(start)
		}
		m, first := request("parse")
		cached, next := request("reuse")
		if m.Key != cached.Key || m.Map != cached.Map || len(m.Replay.Frames) != len(cached.Replay.Frames) {
			t.Fatal("mismatch")
		}
		t.Log(name, first, next)
		f.Close()
	}
}
