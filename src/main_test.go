package main

import (
	"bytes"
	"github.com/klauspost/compress/zstd"
	"os"
	"testing"
)

func TestDemo(t *testing.T) {
	file := os.Getenv("DEMO")
	if file == "" {
		t.Skip("Set DEMO to a .dem file")
	}
	b, err := os.ReadFile(file)
	if err != nil {
		t.Fatal(err)
	}
	z, _ := zstd.NewWriter(nil)
	defer z.Close()
	for _, data := range [][]byte{b, z.EncodeAll(b, nil)} {
		m, err := decode(bytes.NewReader(data))
		if err != nil {
			t.Fatal(err)
		}
		t.Log(m.Map, len(m.Players), len(m.Chat), m.Skipped)
		if len(m.Players) == 0 {
			t.Fatal("no players")
		}
		for _, p := range m.Players {
			t.Log(p.Slot, p.Seconds)
		}
	}
}
func TestVoice(t *testing.T) {
	p := new(Player)
	for i := 0; i < 100; i++ {
		p.add([]byte{0xf8, 0xff, 0xfe}, float64(i)/50, 1, i)
	}
	p.write(nil, 4)
	if p.Seconds != 2 || len(p.Marks) != 1 {
		t.Fatal("timing")
	}
	if file := os.Getenv("OGG"); file != "" {
		os.WriteFile(file, p.buf.Bytes(), 0600)
	}
}

func TestSegmentOffsets(t *testing.T) {
	p := new(Player)
	for i, ts := range []float64{1, 1.02, 4, 4.02} {
		r := 1
		if i == 3 {
			r = 2
		}
		p.add([]byte{0xf8, 0xff, 0xfe}, ts, r, i*64)
	}
	if len(p.Marks) != 3 || p.Marks[1].Offset != 0.04 || p.Marks[2].Round != 2 || p.Marks[2].Offset != 0.06 {
		t.Fatal(p.Marks)
	}
}

func TestReplayImport(t *testing.T) {
	file := os.Getenv("REPLAY_DEMO")
	if file == "" {
		t.Skip("Set REPLAY_DEMO to a CS2 match with player positions")
	}
	f, e := os.Open(file)
	if e != nil {
		t.Fatal(e)
	}
	defer f.Close()
	m, e := decode(f)
	if e != nil {
		t.Fatal(e)
	}
	r := m.Replay
	if r == nil || len(r.Frames) < 2 || len(r.Rounds) < 1 || r.Rate <= 0 {
		t.Fatal("missing replay")
	}
	for _, id := range r.IDs {
		if m.Players[id] == nil {
			t.Fatal("missing player")
		}
	}
	for i, f := range r.Frames {
		if (len(f)-1)%7 != 0 || i > 0 && f[0] <= r.Frames[i-1][0] {
			t.Fatal("invalid frame", i)
		}
		for j := 1; j < len(f); j += 7 {
			if f[j] < 0 || f[j] >= len(r.IDs) {
				t.Fatal("invalid player")
			}
		}
	}
	t.Log(len(r.Frames), len(r.Rounds), r.Rate)
}
