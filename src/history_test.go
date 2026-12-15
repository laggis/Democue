package main

import (
	"encoding/json"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func TestLocalReports(t *testing.T) {
	old := root
	defer func() { root = old }()
	root = filepath.Join(t.TempDir(), "matches")
	os.Mkdir(root, 0700)
	key := strings.Repeat("a", 64)
	if err := cache(&Match{Key: key, Map: "de_mirage", Players: map[string]*Player{"123": {Name: "Test", ID: "123"}}}, "local.dem"); err != nil {
		t.Fatal(err)
	}
	send := func(action string, q SavedReport) (any, error) {
		raw, _ := json.Marshal(q)
		return handle(action, httptest.NewRecorder(), httptest.NewRequest("POST", "/", strings.NewReader(string(raw))))
	}
	sec := 150
	q := SavedReport{ReportContent: ReportContent{Key: key, Player: "123", Text: "test", Video: "abcdefghijk", Marks: []ReportMark{{"example", &sec}}}, Status: "banned"}
	got, err := send("report-save", q)
	if err != nil {
		t.Fatal(err)
	}
	a := got.(SavedReport)
	if a.Status != "saved" || a.Name != "Test" {
		t.Fatal(a)
	}
	dup, err := send("report-save", q)
	if err != nil || dup.(SavedReport).ID != a.ID {
		t.Fatal("duplicate")
	}
	bad := q
	bad.Video = "javascript:bad"
	if _, err = send("report-save", bad); err == nil {
		t.Fatal("bad video")
	}
	a.Notes = "local"
	a.Days = 30
	a.Status = "banned"
	a.Text = "changed"
	got, err = send("report-edit", a)
	if err != nil {
		t.Fatal(err)
	}
	b := got.([]SavedReport)[0]
	if b.Text != "test" || b.Days != 30 || b.Notes != "local" || *b.Marks[0].Sec != 150 {
		t.Fatal(b)
	}
	if _, err = send("report-delete", a); err == nil {
		t.Fatal("stale revision")
	}
	if _, err = send("report-delete", b); err != nil {
		t.Fatal(err)
	}
	if _, err = os.Stat(reportPath()); !os.IsNotExist(err) {
		t.Fatal("file remains")
	}
	if _, err = send("report-save", q); err != nil {
		t.Fatal(err)
	}
	if usage, err := privateData(true); err != nil || usage.Reports == 0 || usage.Failed != 0 {
		t.Fatal(usage, err)
	}
	if _, err = os.Stat(reportPath()); !os.IsNotExist(err) {
		t.Fatal("privacy reset")
	}
}
