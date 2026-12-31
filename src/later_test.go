package main

import (
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func TestReviewLater(t *testing.T) {
	old := root
	defer func() { root = old }()
	root = filepath.Join(t.TempDir(), "matches")
	if err := os.Mkdir(root, 0700); err != nil {
		t.Fatal(err)
	}
	run := func(op, body string, n int) []laterEntry {
		t.Helper()
		v, e := reviewLater(httptest.NewRecorder(), httptest.NewRequest("POST", "/review-later?op="+op, strings.NewReader(body)))
		if n < 0 {
			if e == nil {
				t.Fatal("expected error")
			}
			return nil
		}
		if e != nil || len(v.([]laterEntry)) != n {
			t.Fatal(v, e)
		}
		return v.([]laterEntry)
	}
	room := `{"Room":"1-12345678-4321-4abc-8765-123456789abc","Note":"R5"}`
	run("add", room, 1)
	run("add", room, 1)
	run("add", `{"Room":"https://example.com"}`, -1)
	run("add", `{"Name":"../a.dem","Size":5}`, -1)
	run("add", `{"Name":"a.dem.zst","Size":5,"Date":100}`, 2)
	if run("edit", strings.Replace(room, "R5", "R7", 1), 2)[1].Note != "R7" {
		t.Fatal("note")
	}
	run("remove", room, 1)
	run("", "", 1)
	if _, e := privateData(true); e != nil {
		t.Fatal(e)
	}
	run("", "", 0)
}
