package main

import (
	"bufio"
	"context"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"
)

func TestStreamBoundaries(t *testing.T) {
	r := bufio.NewReader(strings.NewReader("DC61 3\noneDC61 0\nDC61 3\ntwo"))
	for _, expected := range []string{"one", "", "two"} {
		data, e := readFrame(r)
		if e != nil || string(data) != expected {
			t.Fatal(string(data), e)
		}
	}
	for _, bad := range []string{"junk\n", "DC61 -1\n", "DC61 8388609\n", "DC61 4\nabc"} {
		if _, e := readFrame(bufio.NewReader(strings.NewReader(bad))); e == nil {
			t.Fatal(bad)
		}
	}
}

func TestStreamLifetime(t *testing.T) {
	dir := t.TempDir()
	exe := filepath.Join(dir, "worker")
	if os.PathSeparator != '/' {
		t.Skip("POSIX test fixture")
	}
	err := os.WriteFile(exe, []byte(`#!/bin/sh
while read bytes threads verify translate lang; do
 dd bs=1 count=$bytes of=/dev/null 2>/dev/null
 if [ "$lang" = "stall" ]; then exec sleep 15; fi
 printf "DC61 2\\n%s" "$lang"
done
`), 0700)
	if err != nil {
		t.Fatal(err)
	}
	var p streamPool
	defer p.release("")
	decode := func(ctx context.Context, id, lang string, warm bool) {
		t.Helper()
		out, reused, e := p.decode(ctx, id, exe, "model", lang, make([]byte, 8), 1, false, false, false)
		if e != nil || reused != warm || string(out) != lang {
			t.Fatal(e, reused, string(out))
		}
	}
	ctx := context.Background()
	decode(ctx, "a", "de", false)
	first := p.current.cmd
	decode(ctx, "a", "sv", true)
	if first != p.current.cmd {
		t.Fatal("worker restarted")
	}
	decode(ctx, "b", "de", false)
	if first.ProcessState == nil {
		t.Fatal("old process left running")
	}
	p.release("a")
	decode(ctx, "b", "sq", true)
	p.release("b")
	if p.current != nil || p.timer != nil {
		t.Fatal("release")
	}
	timeout, cancel := context.WithTimeout(ctx, 150*time.Millisecond)
	defer cancel()
	_, _, e := p.decode(timeout, "c", exe, "model", "stall", make([]byte, 8), 1, false, false, false)
	if e == nil || p.current != nil || p.timer != nil {
		t.Fatal("abort")
	}
	decode(ctx, "d", "en", false)
}

// Optional end-to-end check with a local build and a short German 16 kHz
// signed mono PCM fixture. Do not distribute player recordings with the tests.
func TestIndependentStreamDecodes(t *testing.T) {
	exe, fixture := os.Getenv("DEMOCUE_STREAM_CLI"), os.Getenv("DEMOCUE_DE_PCM")
	if exe == "" || fixture == "" {
		t.Skip("set DEMOCUE_STREAM_CLI and DEMOCUE_DE_PCM")
	}
	raw, e := os.ReadFile(fixture)
	if e != nil {
		t.Fatal(e)
	}
	var pool streamPool
	defer pool.release("")
	ctx, cancel := context.WithTimeout(context.Background(), 2*time.Minute)
	defer cancel()
	var first string
	for i, language := range []string{"de", "sq", "de"} {
		pcm := raw
		if i == 1 {
			pcm = make([]byte, len(raw))
		}
		out, warm, e := pool.decode(ctx, "fixture", exe, "ggml-base.bin", language, pcm, 4, false, false, false)
		if e != nil || warm != (i > 0) {
			t.Fatal(i, e, warm)
		}
		switch i {
		case 0:
			first = string(out)
			if first == "" {
				t.Fatal("empty fixture transcript")
			}
		case 1:
			if string(out) == first {
				t.Fatal("speech repeated on silence")
			}
		case 2:
			if string(out) != first {
				t.Fatal("independent decode changed")
			}
		}
	}
}
