package main

import (
	"encoding/json"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func TestCompressedAnalysis(t *testing.T) {
	for _, legacy := range []bool{false, true} {
		dir := t.TempDir()
		m := Match{Key: strings.Repeat("a", 64), File: strings.Repeat("a", minAnalysis)}
		raw, _ := json.Marshal(m)
		it := Item{Info: Info{Key: m.Key, Size: int64(len(raw))}, State: State{Note: "latest", Star: true}}
		if legacy {
			if e := write(filepath.Join(dir, "match.json"), m); e != nil {
				t.Fatal(e)
			}
			if n, e := compactMatch(dir, it); e != nil || n <= 0 {
				t.Fatal(n, e)
			}
			if n, e := compactMatch(dir, it); e != nil || n != 0 {
				t.Fatal(n, e)
			}
		} else if n, e := saveAnalysis(dir, raw); e != nil || n >= int64(len(raw)) {
			t.Fatal(n, e)
		}
		var got Match
		if e := readAnalysis(dir, &got); e != nil || got.File != m.File {
			t.Fatal(e)
		}
		w := httptest.NewRecorder()
		var out struct {
			Saved Match
			State State
		}
		if e := streamAnalysis(w, dir, it); e != nil || json.Unmarshal(w.Body.Bytes(), &out) != nil || out.Saved.Key != m.Key || !out.State.Star || out.State.Note != "latest" {
			t.Fatal(e)
		}
		p := filepath.Join(dir, "match.json.gz")
		st, err := os.Stat(p)
		if err != nil {
			t.Fatal(err)
		}
		if e := os.Truncate(p, st.Size()-2); e != nil {
			t.Fatal(e)
		}
		if readAnalysis(dir, &got) == nil {
			t.Fatal("truncated file accepted")
		}
		w = httptest.NewRecorder()
		_ = streamAnalysis(w, dir, it)
		if json.Valid(w.Body.Bytes()) {
			t.Fatal("partial stream accepted")
		}
	}
}
func TestCompactRefusesUnknown(t *testing.T) {
	dir := t.TempDir()
	p := filepath.Join(dir, "match.json")
	raw := strings.Repeat("x", minAnalysis)
	if e := os.WriteFile(p, []byte(raw), 0600); e != nil {
		t.Fatal(e)
	}
	if _, e := compactMatch(dir, Item{}); e == nil {
		t.Fatal("invalid input")
	}
	if b, e := os.ReadFile(p); e != nil || string(b) != raw {
		t.Fatal("changed original")
	}
}
