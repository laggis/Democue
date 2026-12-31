//go:build !windows

package main

import (
	"os"
	"os/exec"
)

func hideSpeechWindow(c *exec.Cmd) {}
func modelIssue(path, want string) string {
	f, err := os.Open(path)
	if err != nil {
		return "read"
	}
	defer f.Close()
	if !speechHash(f, want) {
		return "mismatch"
	}
	return ""
}

func gpuIssue(path, want string) string { return modelIssue(path, want) }
