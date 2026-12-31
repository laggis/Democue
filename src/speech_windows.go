package main

import (
	"os"
	"os/exec"
	"syscall"
)

func hideSpeechWindow(c *exec.Cmd) { c.SysProcAttr = &syscall.SysProcAttr{HideWindow: true} }

// serveSpeech is serialized. Keep a verified model open without write or
// delete sharing. A changed path must resolve to the same locked file ID.
type verifiedFile struct {
	file   *os.File
	digest string
}

var modelLock, vulkanLock verifiedFile

func modelIssue(path, want string) string { return modelLock.issue(path, want) }
func gpuIssue(path, want string) string   { return vulkanLock.issue(path, want) }
func (lock *verifiedFile) issue(path, want string) string {
	name, e := syscall.UTF16PtrFromString(path)
	if e != nil {
		return "read"
	}
	h, e := syscall.CreateFile(name, syscall.GENERIC_READ, syscall.FILE_SHARE_READ, nil, syscall.OPEN_EXISTING, syscall.FILE_ATTRIBUTE_NORMAL, 0)
	if e != nil {
		return "read"
	}
	file := os.NewFile(uintptr(h), path)
	info, e := file.Stat()
	if e != nil || !info.Mode().IsRegular() {
		file.Close()
		return "read"
	}
	if lock.file != nil {
		prev, err := lock.file.Stat()
		if err == nil && lock.digest == want && os.SameFile(prev, info) {
			file.Close()
			return ""
		}
		lock.file.Close()
		lock.file = nil
	}
	if !speechHash(file, want) {
		file.Close()
		return "mismatch"
	}
	lock.digest = want
	lock.file = file
	return ""
}
