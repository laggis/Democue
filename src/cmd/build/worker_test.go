package main

import (
	"os"
	"slices"
	"testing"
)

func TestNMakeConfiguration(t *testing.T) {
	args := configureArgs("dir with spaces")
	if slices.Contains(args, "-A") || !slices.Contains(args, "NMake Makefiles") || !slices.Contains(args, "-DCMAKE_BUILD_TYPE=Release") || !slices.Contains(args, "dir with spaces") {
		t.Fatal(args)
	}
}
func TestWindowsWorkerArchitecture(t *testing.T) {
	if path := os.Getenv("DEMOCUE_TEST_PE"); path != "" {
		if err := checkAMD64(path); err != nil {
			t.Fatal(err)
		}
	}
	if checkAMD64("worker.go") == nil {
		t.Fatal("expected invalid binary to fail")
	}
}
