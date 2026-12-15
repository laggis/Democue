package main

import (
	"os"
	"testing"
)

func BenchmarkDemoImport(b *testing.B) {
	path := os.Getenv("DEMO")
	if path == "" {
		b.Skip("set DEMO to a CS2 demo")
	}
	b.ReportAllocs()
	for i := 0; i < b.N; i++ {
		f, err := os.Open(path)
		if err != nil {
			b.Fatal(err)
		}
		m, err := decode(f)
		f.Close()
		if err != nil {
			b.Fatal(err)
		}
		if m.Replay == nil || len(m.Replay.Frames) == 0 {
			b.Fatal("no frames")
		}
	}
}
