package main

import (
	"bytes"
	"compress/gzip"
	"crypto/sha256"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"os"
	"path/filepath"
	"strings"
)

const minAnalysis = 32 << 10

func analysisPath(dir string) string {
	p := filepath.Join(dir, "match.json")
	if _, e := os.Lstat(p); os.IsNotExist(e) {
		return p + ".gz"
	}
	return p
}

func withAnalysis(path string, fn func(io.Reader) error) error {
	st, e := os.Lstat(path)
	if e != nil {
		return e
	}
	if !st.Mode().IsRegular() {
		return fmt.Errorf("invalid analysis")
	}
	f, e := os.Open(path)
	if e != nil {
		return e
	}
	defer f.Close()
	if !strings.HasSuffix(path, ".gz") {
		return fn(f)
	}
	z, e := gzip.NewReader(f)
	if e != nil {
		return e
	}
	defer z.Close()
	return fn(z)
}

func readAnalysis(dir string, m *Match) error {
	return withAnalysis(analysisPath(dir), func(r io.Reader) error {
		dec := json.NewDecoder(r)
		if e := dec.Decode(m); e != nil {
			return e
		}
		if dec.Decode(new(any)) != io.EOF {
			return fmt.Errorf("invalid analysis checksum or trailing data")
		}
		return nil
	})
}

func pack(raw []byte) ([]byte, error) {
	var buf bytes.Buffer
	z, _ := gzip.NewWriterLevel(&buf, gzip.BestSpeed)
	if _, e := z.Write(raw); e != nil {
		return nil, e
	}
	if e := z.Close(); e != nil {
		return nil, e
	}
	return buf.Bytes(), nil
}

func saveAnalysis(dir string, raw []byte) (int64, error) {
	p := filepath.Join(dir, "match.json")
	if len(raw) >= minAnalysis {
		// Save directly into the uncommitted import directory. Never keep
		// a second, growing compressed copy of a replay in memory.
		dst := p + ".gz"
		f, e := os.OpenFile(dst, os.O_CREATE|os.O_EXCL|os.O_WRONLY, 0600)
		if e != nil {
			return 0, e
		}
		keep := false
		defer func() {
			if !keep {
				_ = os.Remove(dst)
			}
		}()
		z, _ := gzip.NewWriterLevel(f, gzip.BestSpeed)
		_, e = z.Write(raw)
		if closeErr := z.Close(); e == nil {
			e = closeErr
		}
		if closeErr := f.Close(); e == nil {
			e = closeErr
		}
		if e != nil {
			return 0, e
		}
		st, e := os.Stat(dst)
		if e != nil {
			return 0, e
		}
		if st.Size() < int64(len(raw)) {
			keep = true
			return st.Size(), nil
		}
	}
	return int64(len(raw)), os.WriteFile(p, raw, 0600)
}
func replaceAnalysis(path string, m *Match) (int64, error) {
	b, e := json.Marshal(m)
	if e != nil {
		return 0, e
	}
	n := int64(len(b))
	if strings.HasSuffix(path, ".gz") {
		b, e = pack(b)
		if e != nil {
			return 0, e
		}
	}
	return n, writeBytes(path, b)
}

// Keep the large replay out of Go's object graph. An incomplete stream must
// stay invalid JSON so a client never opens a partial or damaged replay.
func streamAnalysis(w http.ResponseWriter, dir string, it Item) error {
	state, e := json.Marshal(it.State)
	if e != nil {
		return e
	}
	return withAnalysis(analysisPath(dir), func(r io.Reader) error {
		w.Header().Set("Content-Type", "application/json")
		io.WriteString(w, `{"saved":`)
		n, e := io.Copy(w, r)
		if e != nil || it.RawBytes != 0 && n != it.RawBytes {
			return nil
		}
		io.WriteString(w, `,"state":`)
		w.Write(state)
		io.WriteString(w, "}")
		return nil
	})
}

// Preserve the original until the stored gzip has been read back in full.
func compactMatch(dir string, it Item) (int64, error) {
	st, e := os.Lstat(dir)
	if e != nil || !st.IsDir() {
		return 0, fmt.Errorf("invalid directory")
	}
	p := filepath.Join(dir, "match.json")
	st, e = os.Lstat(p)
	if os.IsNotExist(e) {
		return 0, nil
	}
	if e != nil || !st.Mode().IsRegular() {
		return 0, fmt.Errorf("invalid file")
	}
	if st.Size() < minAnalysis {
		return 0, nil
	}
	raw, e := os.ReadFile(p)
	if e != nil {
		return 0, e
	}
	var id struct{ Key string }
	if json.Unmarshal(raw, &id) != nil || id.Key != it.Key {
		return 0, fmt.Errorf("invalid match")
	}
	b, e := pack(raw)
	if e != nil || len(b) >= len(raw) {
		return 0, e
	}
	dest := p + ".gz"
	f, e := os.OpenFile(dest, os.O_CREATE|os.O_EXCL|os.O_WRONLY, 0600)
	if e != nil {
		return 0, e
	}
	committed := false
	defer func() {
		if !committed {
			os.Remove(dest)
		}
	}()
	_, e = f.Write(b)
	if e == nil {
		e = f.Sync()
	}
	c := f.Close()
	if e != nil {
		return 0, e
	}
	if c != nil {
		return 0, c
	}
	h := sha256.New()
	sum := sha256.Sum256(raw)
	e = withAnalysis(dest, func(r io.Reader) error { _, err := io.Copy(h, r); return err })
	now, err := os.Lstat(p)
	if e != nil || !bytes.Equal(h.Sum(nil), sum[:]) || err != nil || !os.SameFile(st, now) || !st.ModTime().Equal(now.ModTime()) || st.Size() != now.Size() {
		return 0, fmt.Errorf("verification failed")
	}
	saved := int64(len(raw) - len(b))
	meta := filepath.Join(dir, "info.json")
	original := it.Info
	it.Size -= saved
	it.RawBytes = int64(len(raw))
	if e = write(meta, it.Info); e != nil {
		return 0, e
	}
	if e = os.Remove(p); e != nil {
		_ = write(meta, original)
		return 0, e
	}
	committed = true
	return saved, nil
}
