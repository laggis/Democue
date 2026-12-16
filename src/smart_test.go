package main

import (
	"net/http/httptest"
	"strings"
	"testing"
	"time"
)

func TestSmartLibrary(t *testing.T) {
	customTestRoot(t)
	key := strings.Repeat("a", 64)
	m := &Match{Key: key, Players: map[string]*Player{}, Replay: &Replay{Rate: 64, Frames: [][]int{{100}, {6500}}}}
	if err := cache(m, "one.dem"); err != nil {
		t.Fatal(err)
	}
	send := func(route, body string) error {
		_, err := handle(route, httptest.NewRecorder(), httptest.NewRequest("POST", "/?key="+key, strings.NewReader(body)))
		return err
	}
	if err := send("open", ""); err != nil {
		t.Fatal(err)
	}
	it, err := item(key)
	if err != nil || it.Duration != 100 {
		t.Fatal(it, err)
	}
	if err := updateMetadata(m, "one"); err != nil {
		t.Fatal(err)
	}
	for _, bad := range []string{`{"Tags":["a","A"]}`, `{"Collections":[{"Name":"x","Color":"unknown"}]}`, `{"Tags":[""]}`} {
		if send("organize", bad) == nil {
			t.Fatal(bad)
		}
	}
	if send("position", `{"Tick":-1}`) == nil {
		t.Fatal("negative tick")
	}
	if err := send("organize", `{"Collections":[{"Name":"Team","Color":"blue"},{"Name":"Study","Color":"teal"}],"Tags":[" Tournament "]}`); err != nil {
		t.Fatal(err)
	}
	if err := send("position", `{"Tick":740,"Seconds":10}`); err != nil {
		t.Fatal(err)
	}
	if err := send("star", ""); err != nil {
		t.Fatal(err)
	}
	it, err = item(key)
	if err != nil || it.ResumeTick != 740 || it.ResumeSeconds != 10 || len(it.Collections) != 2 || len(it.Tags) != 1 || it.Tags[0] != "Tournament" || it.Source != "one" || !it.Star {
		t.Fatal(it, err)
	}
	if err := send("star", ""); err != nil {
		t.Fatal(err)
	}
	future := time.Now().AddDate(0, 0, 10)
	if c, e := cleanMatches(1, false, future); e != nil || c.Count != 0 {
		t.Fatal(c, e)
	}
	if err := send("organize", "{}"); err != nil {
		t.Fatal(err)
	}
	if c, e := cleanMatches(1, false, future); e != nil || c.Count != 1 {
		t.Fatal(c, e)
	}
}
