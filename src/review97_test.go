package main

import (
	"net/http/httptest"
	"path/filepath"
	"strings"
	"testing"
)

func TestReviewMarkStorage(t *testing.T) {
	old := root
	root = t.TempDir()
	defer func() { root = old }()
	key := strings.Repeat("a", 64)
	if err := cache(&Match{Key: key, Players: map[string]*Player{}}, "demo.dem"); err != nil {
		t.Fatal(err)
	}
	if err := write(filepath.Join(root, key, "state.json"), State{Star: true, Note: "keep"}); err != nil {
		t.Fatal(err)
	}
	patch := func(b string) error {
		_, e := handle("review-marks", httptest.NewRecorder(), httptest.NewRequest("POST", "/?key="+key, strings.NewReader(b)))
		return e
	}
	if e := patch(`{"Keys":["c1234567890123456","a1234567890123456","v1234567890123456"],"Checked":true}`); e != nil {
		t.Fatal(e)
	}
	for _, bad := range []string{`{"Keys":["chat"],"Checked":true}`, `{"Keys":[],"Checked":false}`, `{"Keys":["c1234567890123456"]}`} {
		if patch(bad) == nil {
			t.Fatal(bad)
		}
	}
	if e := patch(`{"Keys":["a1234567890123456"],"Checked":false}`); e != nil {
		t.Fatal(e)
	}
	it, e := item(key)
	if e != nil || !it.Star || it.Note != "keep" || len(it.Review97) != 2 || !it.Review97["c1234567890123456"] || !it.Review97["v1234567890123456"] {
		t.Fatal(it, e)
	}
}
