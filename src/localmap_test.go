package main

import (
	"fmt"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func TestLocalMapRanges(t *testing.T) {
	for _, name := range []string{"../test", "a/b", "a.vpk", "", `a\b`} {
		if len(mapFiles(name)) != 0 {
			t.Fatal(name)
		}
	}
	old := root
	root = t.TempDir()
	defer func() { root = old }()
	t.Setenv("ProgramFiles", root)
	t.Setenv("ProgramFiles(x86)", root)
	steam := filepath.Join(root, "Steam", "steamapps")
	lib := filepath.Join(root, "Second Library")
	maps := filepath.Join(lib, "steamapps", "common", "Counter-Strike Global Offensive", "game", "csgo", "maps")
	for _, dir := range []string{steam, maps} {
		if err := os.MkdirAll(dir, 0700); err != nil {
			t.Fatal(err)
		}
	}
	if err := os.WriteFile(filepath.Join(steam, "libraryfolders.vdf"), []byte(fmt.Sprintf(`"path" %q`, lib)), 0600); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(filepath.Join(maps, "de_unittest.vpk"), []byte("0123456789"), 0600); err != nil {
		t.Fatal(err)
	}
	k := strings.Repeat("b", 64)
	if err := cache(&Match{Key: k, Map: "de_unittest", Replay: &Replay{}, Players: map[string]*Player{}}, "test.dem"); err != nil {
		t.Fatal(err)
	}
	for _, test := range []struct {
		key, header, span string
		code              int
	}{
		{k, "1", "bytes=2-5", 206}, {k, "", "bytes=2-5", 404}, {k, "1", "", 404}, {strings.Repeat("d", 64), "1", "bytes=2-5", 404},
	} {
		req := httptest.NewRequest("GET", "/?key="+test.key, nil)
		req.Header.Set("X-DemoCue", test.header)
		req.Header.Set("Range", test.span)
		w := httptest.NewRecorder()
		localMap(w, req)
		if w.Code != test.code || w.Code == 206 && w.Body.String() != "2345" {
			t.Fatal(w.Code, w.Body.String())
		}
	}
}
