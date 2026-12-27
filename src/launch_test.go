package main

import (
	"bytes"
	"compress/gzip"
	"context"
	"crypto/sha256"
	"encoding/base64"
	"fmt"
	"os"
	"path/filepath"
	"testing"
	"time"

	"github.com/klauspost/compress/zstd"
)

func TestPlaybackSources(t *testing.T) {
	old := root
	defer func() { root = old }()
	root = filepath.Join(t.TempDir(), "matches")
	first, second := t.TempDir(), t.TempDir()
	raw := []byte("PBDEMS2\x00demo payload")
	var gz bytes.Buffer
	writer := gzip.NewWriter(&gz)
	writer.Write(raw)
	writer.Close()
	z, _ := zstd.NewWriter(nil)
	defer z.Close()
	bz, _ := base64.StdEncoding.DecodeString("QlpoOTFBWSZTWawMDF8AAAPfgEAAQAAQABYCSAAmBsAgIAAiEB6mJk9QoaaYAL0zbHIce7GjRJHxdyRThQkKwMDF8A==")
	for name, src := range map[string][]byte{"my demo.dem": raw, "test.dem.gz": gz.Bytes(), "test.dem.zst": z.EncodeAll(raw, nil), "test.dem.bz2": bz, "demo;test.dem": raw} {
		t.Run(name, func(t *testing.T) {
			key := fmt.Sprintf("%x", sha256.Sum256(src))
			dir := filepath.Join(root, key)
			os.MkdirAll(dir, 0700)
			it := Item{Info: Info{File: name, Key: key, SourceBytes: int64(len(src))}}
			orig := filepath.Join(second, name)
			os.WriteFile(filepath.Join(first, name), make([]byte, len(src)), 0600)
			os.WriteFile(orig, src, 0600)
			path, prepared, err := resolvePlayback(context.Background(), it, []string{first, second}, nil)
			if err != nil || prepared != (name != "my demo.dem") {
				t.Fatal(path, prepared, err)
			}
			b, err := os.ReadFile(path)
			if err != nil || !bytes.Equal(b, raw) {
				t.Fatal("playback", err)
			}
			if b, _ := os.ReadFile(orig); !bytes.Equal(b, src) {
				t.Fatal("original changed")
			}
			if _, _, err := resolvePlayback(context.Background(), it, []string{first}, nil); err != errLocate {
				t.Fatal("wrong file accepted")
			}
			if _, _, err := resolvePlayback(context.Background(), it, nil, bytes.NewReader([]byte("other"))); err == nil {
				t.Fatal("wrong upload accepted")
			}
			path, prepared, err = resolvePlayback(context.Background(), it, nil, bytes.NewReader(src))
			if err != nil || !prepared || !safePlaybackPath(path) {
				t.Fatal(path, err)
			}
			cleanupStaging(time.Now().Add(25 * time.Hour))
			if _, e := os.Stat(path); !os.IsNotExist(e) {
				t.Fatal("expired copy retained")
			}
			if _, e := os.Stat(orig); e != nil {
				t.Fatal("original removed")
			}
		})
	}
}
