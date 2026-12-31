package main

import (
	"crypto/sha256"
	"fmt"
	"io"
	"net/http"
	"os"
)

// Only expose the two pinned text assets to the session's local inference worker.
func (m *modelManager) serveText(w http.ResponseWriter, r *http.Request) {
	q := r.URL.Query()
	for _, a := range m.models {
		if !a.Text || a.ID != q.Get("id") {
			continue
		}
		for _, p := range a.parts {
			if p.name != q.Get("file") {
				continue
			}
			if m.space() < 0 || a.state(m.dir) != "found" {
				break
			}
			f, e := os.Open(a.path(m.dir, p))
			if e != nil {
				break
			}
			defer f.Close()
			h := sha256.New()
			n, e := io.Copy(h, io.LimitReader(f, p.max+1))
			if e != nil || n > p.max || fmt.Sprintf("%x", h.Sum(nil)) != p.sum {
				http.Error(w, "checksum", 409)
				return
			}
			if _, e = f.Seek(0, 0); e != nil {
				break
			}
			w.Header().Set("Content-Type", "application/octet-stream")
			w.Header().Set("Content-Length", fmt.Sprint(n))
			io.CopyN(w, f, n)
			return
		}
	}
	http.NotFound(w, r)
}
