package main

import (
	"crypto/sha256"
	"fmt"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func TestImportReuse(t *testing.T) {
	old := root
	root = t.TempDir()
	defer func() { root = old }()
	key := fmt.Sprintf("%x", sha256.Sum256([]byte("original")))
	m := &Match{Key: key, Replay: &Replay{Version: replayVersion, Frames: [][]int{{1, 0, 1, 1, 1, 2, 100, 0}}}, Players: map[string]*Player{"10": {ID: "10", Seconds: 1}}}
	m.Players["10"].buf.WriteString("example")
	if e := cache(m, "one.dem"); e != nil {
		t.Fatal(e)
	}
	check := func(body string) any {
		req := httptest.NewRequest("POST", "/?name=one.dem", strings.NewReader(body))
		x, e := handle("reuse", httptest.NewRecorder(), req)
		if e != nil {
			t.Fatal(e)
		}
		return x
	}
	path := func(name string) string { return filepath.Join(root, key, name) }
	if e := write(path("state.json"), State{Star: true, Note: "abc"}); e != nil {
		t.Fatal(e)
	}
	hit, ok := check("original").(*Match)
	if !ok || !hit.Star || hit.Note != "abc" {
		t.Fatal("state missing")
	}
	if check("changed!") != nil {
		t.Fatal("different bytes matched")
	}
	if e := os.Remove(path("10.ogg")); e != nil {
		t.Fatal(e)
	}
	if check("original") != nil {
		t.Fatal("missing audio")
	}
	m.Players["10"].Seconds = 0
	m.Replay.Version--
	if e := write(path("match.json"), m); e != nil {
		t.Fatal(e)
	}
	if check("original") != nil {
		t.Fatal("obsolete replay")
	}
}
