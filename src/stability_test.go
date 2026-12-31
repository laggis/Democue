package main

import (
	"bytes"
	"io"
	"math/rand"
	"os"
	"path/filepath"
	"testing"
)

func TestStreamingImportStorage(t *testing.T) {
	for _, compressible := range []bool{false, true} {
		raw := make([]byte, 2<<20)
		if !compressible {
			rand.New(rand.NewSource(80)).Read(raw)
		}
		dir := t.TempDir()
		n, err := saveAnalysis(dir, raw)
		if err != nil {
			t.Fatal(err)
		}
		entries, err := os.ReadDir(dir)
		if err != nil || len(entries) != 1 || (n < int64(len(raw))) != compressible {
			t.Fatal(err, n, len(entries))
		}
		if err := withAnalysis(analysisPath(dir), func(r io.Reader) error {
			got, e := io.ReadAll(r)
			if !bytes.Equal(got, raw) {
				t.Fatal("changed replay bytes")
			}
			return e
		}); err != nil {
			t.Fatal(err)
		}
	}
}
func BenchmarkImportCompression(b *testing.B) {
	raw := make([]byte, 16<<20)
	rand.New(rand.NewSource(80)).Read(raw)
	for i := range raw {
		raw[i] = '0' + raw[i]%10
	}
	dir := b.TempDir()
	b.Run("buffer", func(b *testing.B) {
		b.ReportAllocs()
		for range b.N {
			z, e := pack(raw)
			if e != nil {
				b.Fatal(e)
			}
			if e = os.WriteFile(filepath.Join(dir, "old"), z, 0600); e != nil {
				b.Fatal(e)
			}
		}
	})
	b.Run("stream", func(b *testing.B) {
		b.ReportAllocs()
		for range b.N {
			if _, e := saveAnalysis(dir, raw); e != nil {
				b.Fatal(e)
			}
			if e := os.Remove(analysisPath(dir)); e != nil {
				b.Fatal(e)
			}
		}
	})
}
