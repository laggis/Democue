package main

import (
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func TestStudioHistory(t *testing.T) {
	old := root
	root = t.TempDir()
	defer func() { root = old }()
	k := strings.Repeat("a", 64)
	p := &Player{ID: "10", Name: "Test"}
	p.buf.WriteString("example")
	m := &Match{Key: k, Replay: &Replay{Version: 6}, Map: "de_mirage", CT: 13, T: 8, Players: map[string]*Player{"10": p}}
	if err := cache(m, "one.dem"); err != nil {
		t.Fatal(err)
	}
	request := func(action string) any {
		req := httptest.NewRequest("POST", "/?key="+k+"&id=10", strings.NewReader("[1.25]"))
		x, e := handle(action, httptest.NewRecorder(), req)
		if e != nil {
			t.Fatal(e)
		}
		return x
	}
	request("pin")
	request("star")
	m.Replay = &Replay{Version: replayVersion, Actions: []UtilityAction{{Tick: 70, Kind: "throw", Type: "flash", ID: "10"}}, Events: []Incident{{Tick: 77, Kind: "plant"}}}
	if err := cache(m, "copy.dem"); err != nil {
		t.Fatal(err)
	}
	got := request("open").(Match)
	if got.Replay == nil || got.Replay.Version != replayVersion || len(got.Replay.Actions) != 1 || len(got.Replay.Events) != 1 {
		t.Fatal("upgrade")
	}
	if !got.Star || got.StarredAt <= 0 || got.Pins["10"][0] != 1.25 || got.File != "one.dem" || got.CT != 13 {
		t.Fatal("state")
	}
	if b, e := os.ReadFile(filepath.Join(root, k, "10.ogg")); e != nil || string(b) != "example" {
		t.Fatal(e)
	}
	request("remove")
	if _, e := item(k); e == nil {
		t.Fatal("still present")
	}
}
func TestDownloadNames(t *testing.T) {
	for _, n := range []string{"../test.dem", "bad.exe", "a/b.dem", "C:\\file.dem", "test.dem.tmp"} {
		if supported(n) {
			t.Fatal(n)
		}
	}
	if !supported("Åäö 1.DEM.ZST") {
		t.Fatal("filename")
	}
}

func TestArchiveNames(t *testing.T) {
	for _, n := range []string{"game.dem", "test.DEM.BZ2", "demo.dem.gz", "demo.dem.zst"} {
		if !supported(n) {
			t.Fatal(n)
		}
	}
	for _, n := range []string{"bad.gz", "bad.bz2", "bad.dem.gz.exe", "../demo.dem.bz2"} {
		if supported(n) {
			t.Fatal(n)
		}
	}
}

func TestLocalView(t *testing.T) {
	old := root
	root = t.TempDir()
	defer func() { root = old }()
	k := strings.Repeat("b", 64)
	m := &Match{Key: k, Map: "de_mirage", Players: map[string]*Player{"10": {ID: "10", Name: "Test"}}}
	if err := cache(m, "one.dem"); err != nil {
		t.Fatal(err)
	}
	post := func(action, extra, body string) error {
		req := httptest.NewRequest("POST", "/?key="+k+extra, strings.NewReader(body))
		_, err := handle(action, httptest.NewRecorder(), req)
		return err
	}
	if err := post("open", "", ""); err != nil {
		t.Fatal(err)
	}
	if f, _ := item(k); f.Opened != 0 {
		t.Fatal("background open counted as visit")
	}
	body := `{"Page":"analytics","Player":"10","Tab":6,"Side":2,"Layer":"time","Utility":"flash","Event":"throw","UtilityRound":3}`
	if err := post("view", "&visit=1", body); err != nil {
		t.Fatal(err)
	}
	f, _ := item(k)
	if f.Opened == 0 || f.View == nil || f.View.UtilityRound != 3 {
		t.Fatal("lost visit")
	}
	if err := post("view", "", strings.Replace(body, "flash", "bad", 1)); err == nil {
		t.Fatal("accepted invalid filter")
	}
	if err := post("star", "", ""); err != nil {
		t.Fatal(err)
	}
	if err := post("view", "", body); err != nil {
		t.Fatal(err)
	}
	if g, _ := item(k); g.Opened != f.Opened || !g.Star || g.View.Player != "10" {
		t.Fatal("state not preserved")
	}
}

func TestFavoriteTime(t *testing.T) {
	old := root
	root = t.TempDir()
	defer func() { root = old }()
	k := strings.Repeat("b", 64)
	if err := cache(&Match{Key: k, Map: "de_cache", Players: map[string]*Player{}}, "demo.dem"); err != nil {
		t.Fatal(err)
	}
	for _, on := range []bool{true, false, true} {
		_, err := handle("star", httptest.NewRecorder(), httptest.NewRequest("POST", "/?key="+k, nil))
		if err != nil {
			t.Fatal(err)
		}
		saved, err := item(k)
		if err != nil || saved.Star != on || (saved.StarredAt > 0) != on {
			t.Fatal(err, saved)
		}
	}
}
