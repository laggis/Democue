package main

import (
	"syscall"
	"unsafe"
)

func modelFree(dir string) int64 {
	path, err := syscall.UTF16PtrFromString(dir)
	if err != nil {
		return -1
	}
	var available int64
	ok, _, _ := syscall.NewLazyDLL("kernel32.dll").NewProc("GetDiskFreeSpaceExW").Call(uintptr(unsafe.Pointer(path)), uintptr(unsafe.Pointer(&available)), 0, 0)
	if ok == 0 {
		return -1
	}
	return available
}
func unlockModel() {
	if modelLock.file != nil {
		modelLock.file.Close()
		modelLock = verifiedFile{}
	}
}
