package main

import (
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func TestPrivacyErase(t *testing.T) {
	old := root
	defer func() { root = old }()
	base := t.TempDir()
	root = filepath.Join(base, "matches")
	key := strings.Repeat("a", 64)
	dir := filepath.Join(root, key)
	if e := os.MkdirAll(dir, 0700); e != nil {
		t.Fatal(e)
	}
	save := func(n string) {
		if e := os.WriteFile(n, []byte("test"), 0600); e != nil {
			t.Fatal(e)
		}
	}
	original := filepath.Join(dir, "original.dem.zst")
	keep := []string{original, filepath.Join(base, "clip.mp4"), filepath.Join(root, "unrelated")}
	owned := []string{customPath(), preferencePath(), filepath.Join(dir, "match.json"), filepath.Join(dir, "123.ogg"), filepath.Join(dir, "state.json")}
	for _, p := range append(keep, owned...) {
		save(p)
	}
	os.Symlink(original, filepath.Join(dir, "456.ogg"))
	os.Symlink(base, filepath.Join(root, strings.Repeat("b", 64)))
	if _, e := handle("erase-data", httptest.NewRecorder(), httptest.NewRequest("POST", "/", strings.NewReader("no"))); e == nil {
		t.Fatal("missing confirmation")
	}
	u, e := privateData(false)
	if e != nil || u.Count != 1 || u.Config != 8 || u.Voices != 4 || u.Analyses != 8 {
		t.Fatal(u, e)
	}
	u, e = privateData(true)
	if e != nil || u.Failed != 0 {
		t.Fatal(u, e)
	}
	for _, p := range keep {
		if b, e := os.ReadFile(p); e != nil || string(b) != "test" {
			t.Fatal(p, e)
		}
	}
	for _, p := range owned {
		if _, e := os.Stat(p); !os.IsNotExist(e) {
			t.Fatal(p, e)
		}
	}
}
