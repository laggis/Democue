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
	if c, e := cleanMatches(1, false, now); e != nil || c.Count != 3 || c.Bytes != 120 {
		t.Fatal(c, e)
	}
	for _, days := range []int{0, -1, 3651} {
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
	if send(path, "KeyV") != nil || custom().paths()[0] != path || !custom().Hidden["chat"] {
		t.Fatal(custom())
	}
	if send(path, "KeyK") == nil || send("../", "KeyV") == nil || send(path, "F11") == nil {
		t.Fatal("validation")
	}
	var idx Index
	idx.scanFolders()
	d, ok := idx.Downloads, idx.Folder
	if !ok || len(d) != 1 || d[0].Name != "one.dem.zst" {
		t.Fatal(d)
	}
}

func TestUISettings(t *testing.T) {
	dir := customTestRoot(t)
	save := func(extra string) error {
		body := `{"Resolution":"720","FPS":"30","Format":"wide",` + extra + `}`
		_, err := handle("custom", httptest.NewRecorder(), httptest.NewRequest("POST", "/", strings.NewReader(body)))
		return err
	}
	if err := save(fmt.Sprintf(`"VoiceEngine":"cpu","VoicePreset":"thorough","VoiceThreads":1,"StartPage":"resume","PageSize":48,"ScanSeconds":60,"Accent":"purple","ManualScan":true,"Compact":true,"HighContrast":true,"LargeText":true,"Days":42,"Folder":%q`, dir)); err != nil {
		t.Fatal(err)
	}
	for _, bad := range []string{`"ContextMode":"bad"`, `"VoiceEngine":"bad"`, `"VoiceThreads":-1`, `"VoiceThreads":999999`, `"VoicePreset":"bad"`, `"PageSize":200`, `"ScanSeconds":1`, `"Accent":"unknown"`, `"StartPage":"bad"`, `"Days":-1`, `"Days":3651`} {
		if save(bad) == nil {
			t.Fatal(bad)
		}
	}
	c := custom()
	if c.VoiceEngine != "cpu" || c.VoiceThreads != 1 || c.VoicePreset != "thorough" || c.StartPage != "resume" || c.PageSize != 48 || c.Accent != "purple" || c.ScanSeconds != 60 || !c.Compact || !c.ManualScan || c.Days != 42 {
		t.Fatal(c)
	}
	if err := os.WriteFile(filepath.Join(dir, "one.dem"), []byte{1}, 0600); err != nil {
		t.Fatal(err)
	}
	for _, scan := range []bool{false, true} {
		idx, err := index(scan)
		if err != nil || idx.Folder != scan || (len(idx.Downloads) == 1) != scan {
			t.Fatal(idx, err)
		}
	}
}

func TestMultiFolders(t *testing.T) {
	a := customTestRoot(t)
	b := t.TempDir()
	save := func(extra string) error {
		body := fmt.Sprintf(`{"Resolution":"720","FPS":"30","Format":"wide","Folder":%q,"ExtraFolders":[%q]}`, a, extra)
		_, err := handle("custom", httptest.NewRecorder(), httptest.NewRequest("POST", "/", strings.NewReader(body)))
		return err
	}
	if save(a) == nil || save(a+string(os.PathSeparator)+".") == nil || save("relative") == nil {
		t.Fatal("invalid folder accepted")
	}
	if err := save(b); err != nil {
		t.Fatal(err)
	}
	for _, dir := range []string{a, b} {
		if err := os.WriteFile(filepath.Join(dir, "same.dem.zst"), []byte{1}, 0600); err != nil {
			t.Fatal(err)
		}
	}
	idx, err := index(true)
	if err != nil || len(idx.Downloads) != 2 || len(idx.Unavailable) != 0 {
		t.Fatal(idx, err)
	}
	for _, f := range idx.Downloads {
		path, e := selectedFolder(f.Source)
		if e != nil || path != f.Directory {
			t.Fatal(path, e)
		}
	}
	for _, id := range []string{"", a, sourceID(t.TempDir())} {
		if _, e := selectedFolder(id); e == nil {
			t.Fatal("invalid source")
		}
	}
	if err := os.RemoveAll(b); err != nil {
		t.Fatal(err)
	}
	idx, err = index(true)
	if err != nil || !idx.Folder || len(idx.Unavailable) != 1 || len(idx.Downloads) != 1 || idx.Downloads[0].Directory != a {
		t.Fatal(idx, err)
	}
	if err := write(customPath(), Custom{Folder: a}); err != nil {
		t.Fatal(err)
	}
	if _, e := selectedFolder(sourceID(b)); e == nil {
		t.Fatal("removed source accepted")
	}
}

func TestQuickContextMode(t *testing.T) {
	customTestRoot(t)
	save := func(mode string) error {
		_, err := handle("context-mode", httptest.NewRecorder(), httptest.NewRequest("POST", "/?mode="+mode, nil))
		return err
	}
	if save("balanced") != nil || custom().ContextMode != "balanced" {
		t.Fatal("first save")
	}
	c := custom()
	c.VoicePreset = "thorough"
	c.Folder = "keep"
	if err := write(customPath(), c); err != nil {
		t.Fatal(err)
	}
	if save("advanced") != nil || save("invalid") == nil || custom().ContextMode != "advanced" || custom().Folder != "keep" || custom().VoicePreset != "thorough" {
		t.Fatal(custom())
	}
	if save("standard") != nil || custom().ContextMode != "standard" {
		t.Fatal("off")
	}
}
