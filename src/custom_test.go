package main

import (
	"fmt"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"
)

func customTestRoot(t *testing.T) string {
	old := root
	t.Cleanup(func() { root = old })
	dir := t.TempDir()
	root = filepath.Join(dir, "matches")
	if err := os.Mkdir(root, 0700); err != nil {
		t.Fatal(err)
	}
	return dir
}
func TestCleanupRules(t *testing.T) {
	dir := customTestRoot(t)
	now := time.Now()
	original := filepath.Join(dir, "test.dem")
	if err := os.WriteFile(original, []byte("original"), 0600); err != nil {
		t.Fatal(err)
	}
	for i := 1; i <= 7; i++ {
		key := fmt.Sprintf("%064x", i)
		m := &Match{Key: key, Players: map[string]*Player{}}
		if err := cache(m, "test.dem"); err != nil {
			t.Fatal(err)
		}
		d := filepath.Join(root, key)
		age := 31
		if i == 4 {
			age = 29
		}
		if i == 5 {
			age = 30
		}
		if err := write(filepath.Join(d, "info.json"), Info{Key: key, Imported: now.AddDate(0, 0, -age).UnixMilli(), Size: 40}); err != nil {
			t.Fatal(err)
		}
		state := State{Star: i == 2}
		if i == 3 {
			state.Pins = map[string][]float64{"11": {0}}
		}
		if err := write(filepath.Join(d, "state.json"), state); err != nil {
			t.Fatal(err)
		}
		if i == 6 {
			if err := os.WriteFile(filepath.Join(d, "demo.dem"), []byte("keep"), 0600); err != nil {
				t.Fatal(err)
			}
		}
		if i == 7 {
			if err := os.WriteFile(filepath.Join(d, "state.json"), []byte("broken"), 0600); err != nil {
				t.Fatal(err)
			}
		}
	}
	for _, days := range []int{0, -1, 1} {
		if c, e := cleanMatches(days, true, now); e != nil || c.Count != 0 {
			t.Fatal(c, e)
		}
	}
	for _, apply := range []bool{false, true} {
		c, e := cleanMatches(30, apply, now)
		if e != nil || c.Count != 1 || c.Bytes != 40 {
			t.Fatal(c, e)
		}
		for i := 1; i <= 7; i++ {
			_, err := os.Stat(filepath.Join(root, fmt.Sprintf("%064x", i)))
			if os.IsNotExist(err) != (i == 1 && apply) {
				t.Fatal(i, err)
			}
		}
	}
	if b, e := os.ReadFile(original); e != nil || string(b) != "original" {
		t.Fatal(e)
	}
}
func TestCustomOptions(t *testing.T) {
	dir := customTestRoot(t)
	path := filepath.Join(dir, "Åäö demos")
	if e := os.Mkdir(path, 0700); e != nil {
		t.Fatal(e)
	}
	if e := os.WriteFile(filepath.Join(path, "one.dem.zst"), []byte{1}, 0600); e != nil {
		t.Fatal(e)
	}
	send := func(folder, code string) error {
		body := fmt.Sprintf(`{"Folder":%q,"Days":90,"Resolution":"1080","FPS":"60","Format":"tall","Keys":{"play":"KeyK","voice":%q},"Hidden":{"chat":true}}`, folder, code)
		_, e := handle("custom", httptest.NewRecorder(), httptest.NewRequest("POST", "/", strings.NewReader(body)))
		return e
	}
	if send(path, "KeyV") != nil || scanPath() != path || !custom().Hidden["chat"] {
		t.Fatal(custom())
	}
	if send(path, "KeyK") == nil || send("../", "KeyV") == nil || send(path, "F11") == nil {
		t.Fatal("validation")
	}
	d, ok := downloads()
	if !ok || len(d) != 1 || d[0].Name != "one.dem.zst" {
		t.Fatal(d)
	}
}
