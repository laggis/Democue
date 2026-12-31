package main

import (
	"context"
	"crypto/sha256"
	"encoding/hex"
	"fmt"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"testing"
	"time"
)

func TestManagerTransfers(t *testing.T) {
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) { fmt.Fprint(w, "sample") }))
	defer server.Close()
	m := newModelManager()
	m.dir = filepath.Join(t.TempDir(), "speech")
	ctx := context.Background()
	for _, a := range m.models {
		for _, p := range a.parts {
			if h, err := hex.DecodeString(p.sum); err != nil || len(h) != 32 || p.name == "" || modelRedirect(httptest.NewRequest("GET", p.url, nil), nil) != nil {
				t.Fatal(a.ID)
			}
		}
	}
	for _, u := range []string{"http://huggingface.co", "https://huggingface.co.example.com", "https://example.com"} {
		if modelRedirect(httptest.NewRequest("GET", u, nil), nil) == nil {
			t.Fatal(u)
		}
	}
	for _, index := range []int{0, 4} {
		a := m.models[index]
		for i := range a.parts {
			a.parts[i].url = server.URL
			a.parts[i].sum = fmt.Sprintf("%x", sha256.Sum256([]byte("sample")))
		}
		check := func(op, want string) {
			t.Helper()
			if got := m.work(ctx, a, op); got != want {
				t.Fatalf("%s got %s want %s", op, got, want)
			}
		}
		m.free = func(string) int64 { return 100 }
		check("download", "space")
		m.free = func(string) int64 { return 10 << 30 }
		last := &a.parts[len(a.parts)-1]
		good := last.sum
		last.sum = "invalid"
		check("download", "mismatch")
		if files, e := os.ReadDir(m.dir); e != nil || len(files) != 0 {
			t.Fatal(files, e)
		}
		last.sum = good
		check("download", "")
		check("download", "exists")
		check("verify", "")
		last.sum = "invalid"
		check("remove", "mismatch")
		if a.state(m.dir) != "found" {
			t.Fatal("lost file")
		}
		last.sum = good
		if !a.Text {
			speechSlots <- struct{}{}
			got := m.work(ctx, a, "remove")
			<-speechSlots
			if got != "busy" {
				t.Fatal(got)
			}
		}
		check("remove", "")
		if a.state(m.dir) != "missing" {
			t.Fatal("not removed")
		}
	}
}
func TestManagerCancel(t *testing.T) {
	started := make(chan struct{})
	s := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) { close(started); <-r.Context().Done() }))
	defer s.Close()
	ctx, cancel := context.WithTimeout(context.Background(), 4*time.Second)
	defer cancel()
	m := newModelManager()
	m.dir = t.TempDir()
	m.models[0].parts[0].url = s.URL
	call := func(q string, status int) {
		t.Helper()
		w := httptest.NewRecorder()
		m.serve(w, httptest.NewRequest("POST", "/models?"+q, nil), ctx)
		if w.Code != status {
			t.Fatal(q, w.Code)
		}
	}
	call("op=remove&id=base", 400)
	call("op=download&id=../bad", 400)
	call("op=download&id=base", 200)
	select {
	case <-started:
	case <-ctx.Done():
		t.Fatal("timeout")
	}
	call("op=verify&id=base", 409)
	call("op=cancel&id=base", 200)
	for {
		m.Lock()
		j := m.job
		m.Unlock()
		if !j.Running {
			if j.Error != "cancelled" {
				t.Fatal(j)
			}
			break
		}
		if ctx.Err() != nil {
			t.Fatal("cancel timeout")
		}
		time.Sleep(time.Millisecond)
	}
	if f, e := os.ReadDir(m.dir); e != nil || len(f) != 0 {
		t.Fatal(f, e)
	}
}

func TestOnlyVerifiedTextAssets(t *testing.T) {
	m := newModelManager()
	m.dir = t.TempDir()
	a := m.models[4]
	if err := os.Mkdir(filepath.Join(m.dir, a.folder), 0700); err != nil {
		t.Fatal(err)
	}
	for i, p := range a.parts {
		if err := os.WriteFile(a.path(m.dir, p), []byte("fixture"), 0600); err != nil {
			t.Fatal(err)
		}
		a.parts[i].sum = fmt.Sprintf("%x", sha256.Sum256([]byte("fixture")))
	}
	get := func(id, name string, code int) {
		t.Helper()
		w := httptest.NewRecorder()
		m.serveText(w, httptest.NewRequest("POST", "/context-file?id="+id+"&file="+name, nil))
		if w.Code != code || (w.Code == 200 && w.Body.String() != "fixture") {
			t.Fatal(w.Code)
		}
	}
	get("base", "ggml-base.bin", 404)
	get(a.ID, "../tokenizer.json", 404)
	get(a.ID, a.parts[0].name, 200)
	a.parts[0].sum = "bad"
	get(a.ID, a.parts[0].name, 409)
}
