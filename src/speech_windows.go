package main

import (
	"os"
	"os/exec"
	"syscall"
)

func hideSpeechWindow(c *exec.Cmd) { c.SysProcAttr = &syscall.SysProcAttr{HideWindow: true} }

// serveSpeech is serialized. Keep a verified model open without write or
// delete sharing. A changed path must resolve to the same locked file ID.
var lockedModel *os.File

func modelOK(path, want string) bool {
	name, e := syscall.UTF16PtrFromString(path)
	if e != nil {
		return false
	}
	h, e := syscall.CreateFile(name, syscall.GENERIC_READ, syscall.FILE_SHARE_READ, nil, syscall.OPEN_EXISTING, syscall.FILE_ATTRIBUTE_NORMAL, 0)
	if e != nil {
		return false
	}
	file := os.NewFile(uintptr(h), path)
	info, e := file.Stat()
	if e != nil || !info.Mode().IsRegular() {
		file.Close()
		return false
	}
	if lockedModel != nil {
		prev, err := lockedModel.Stat()
		if err == nil && os.SameFile(prev, info) {
			file.Close()
			return true
		}
		lockedModel.Close()
		lockedModel = nil
	}
	if !speechHash(file, want) {
		file.Close()
		return false
	}
	lockedModel = file
	return true
}
