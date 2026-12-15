//go:build !windows

package main

import (
	"os"
	"path/filepath"
)

func downloadPath() string { h, _ := os.UserHomeDir(); return filepath.Join(h, "Downloads") }

func steamRoot() string { return "" }
