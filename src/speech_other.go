//go:build !windows

package main

import (
	"os"
	"os/exec"
)

func hideSpeechWindow(c *exec.Cmd) {}
func modelOK(path, want string) bool {
	f, err := os.Open(path)
	if err != nil {
		return false
	}
	defer f.Close()
	return speechHash(f, want)
}
