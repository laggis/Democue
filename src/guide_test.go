package main

import (
	"os"
	"path/filepath"
	"testing"
)

func TestFirstRun(t *testing.T) {
	old := root
	defer func() { root = old }()
	for _, existing := range []bool{false, true} {
		d := t.TempDir()
		t.Setenv("LOCALAPPDATA", d)
		if existing {
			if err := os.Mkdir(filepath.Join(d, "PenguinDemoStudio"), 0700); err != nil {
				t.Fatal(err)
			}
		}
		if setup() == existing || setup() {
			t.Fatalf("incorrect guide state for existing=%t", existing)
		}
	}
}
