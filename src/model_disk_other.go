//go:build !linux && !darwin && !windows

package main

func modelFree(string) int64 { return -1 }
func unlockModel()           {}
