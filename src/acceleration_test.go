package main

import (
	"context"
	"errors"
	"runtime"
	"strconv"
	"strings"
	"testing"
)

func TestProcessorSettings(t *testing.T) {
	for _, s := range []string{"-1", "bad", strconv.Itoa(runtime.NumCPU() + 1)} {
		if _, _, e := workerOptions("auto", s); e == nil {
			t.Fatal(s)
		}
	}
	if _, _, e := workerOptions("exe", "1"); e == nil {
		t.Fatal("invalid processor")
	}
	if a, n, e := workerOptions("auto", "1"); !a || n != 1 || e != nil {
		t.Fatal(a, n, e)
	}
	if deviceName([]byte("info\nDEMOCUE_VULKAN=GPU test\r\n")) != "GPU test" {
		t.Fatal("probe")
	}
	for _, key := range []string{"medium", "large-v3"} {
		n, h := speechModel(key)
		if n != "ggml-"+key+".bin" || len(h) != 64 {
			t.Fatal(key)
		}
	}
}
func TestAutomaticFallback(t *testing.T) {
	g := accelerator{path: "test", failed: map[string]bool{}}
	calls := ""
	run := func(_ context.Context, v bool) ([]byte, string, error) {
		if v {
			calls += "G"
			return nil, "", errors.New("gpu")
		}
		calls += "C"
		return []byte("transcript"), "", nil
	}
	for i := 0; i < 2; i++ {
		out, engine, status, e := g.run(context.Background(), "small", true, run)
		if string(out) != "transcript" || engine != "cpu" || status != "fallback" || e != nil {
			t.Fatal(engine, status, e)
		}
	}
	if calls != "GCC" {
		t.Fatal(calls)
	}
	for _, name := range []string{"GPU", ""} {
		_, engine, _, e := g.run(context.Background(), "base", true, func(_ context.Context, v bool) ([]byte, string, error) {
			if !v {
				t.Fatal("unexpected CPU retry")
			}
			return nil, name, nil
		})
		if e != nil || !strings.EqualFold(engine, "vulkan") != (name == "") {
			t.Fatal(engine, e)
		}
	}
	ctx, cancel := context.WithCancel(context.Background())
	_, _, _, e := g.run(ctx, "large-v3", true, func(_ context.Context, v bool) ([]byte, string, error) {
		if !v {
			t.Fatal("cancelled job retried")
		}
		cancel()
		return nil, "", ctx.Err()
	})
	if !errors.Is(e, context.Canceled) || g.failed["large-v3"] {
		t.Fatal(e)
	}
}
