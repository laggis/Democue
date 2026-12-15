package main

import (
	"fmt"
	"runtime"
	"syscall"
	"unsafe"
)

func pickFolder() (string, error) {
	runtime.LockOSThread()
	defer runtime.UnlockOSThread()
	ole := syscall.NewLazyDLL("ole32.dll")
	hr, _, _ := ole.NewProc("OleInitialize").Call(0)
	if int32(hr) < 0 {
		return "", fmt.Errorf("picker")
	}
	defer ole.NewProc("OleUninitialize").Call()
	shell := syscall.NewLazyDLL("shell32.dll")
	title, _ := syscall.UTF16PtrFromString("DemoCue")
	var name, path [260]uint16
	info := struct {
		owner, root     uintptr
		display, title  *uint16
		flags           uint32
		callback, param uintptr
		image           int32
	}{display: &name[0], title: title, flags: 0x51}
	pid, _, _ := shell.NewProc("SHBrowseForFolderW").Call(uintptr(unsafe.Pointer(&info)))
	runtime.KeepAlive(info)
	if pid == 0 {
		return "", nil
	}
	defer ole.NewProc("CoTaskMemFree").Call(pid)
	ok, _, _ := shell.NewProc("SHGetPathFromIDListW").Call(pid, uintptr(unsafe.Pointer(&path[0])))
	if ok == 0 {
		return "", fmt.Errorf("picker")
	}
	return syscall.UTF16ToString(path[:]), nil
}
