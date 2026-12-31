//go:build !windows

package main

func systemHardware() (string, uint64) { return "", 0 }
