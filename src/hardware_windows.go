package main

import (
	"syscall"
	"unsafe"
)

func systemHardware() (name string, memoryMiB uint64) {
	var status struct {
		Length, Load                                                     uint32
		Total, Available, Page, FreePage, Virtual, FreeVirtual, Extended uint64
	}
	status.Length = uint32(unsafe.Sizeof(status))
	proc := syscall.NewLazyDLL("kernel32.dll").NewProc("GlobalMemoryStatusEx")
	if ok, _, _ := proc.Call(uintptr(unsafe.Pointer(&status))); ok != 0 {
		memoryMiB = status.Total >> 20
	}
	var key syscall.Handle
	sub, _ := syscall.UTF16PtrFromString(`HARDWARE\DESCRIPTION\System\CentralProcessor\0`)
	if syscall.RegOpenKeyEx(syscall.HKEY_LOCAL_MACHINE, sub, 0, syscall.KEY_QUERY_VALUE, &key) == nil {
		defer syscall.RegCloseKey(key)
		var buf [512]uint16
		size := uint32(unsafe.Sizeof(buf))
		field, _ := syscall.UTF16PtrFromString("ProcessorNameString")
		if syscall.RegQueryValueEx(key, field, nil, nil, (*byte)(unsafe.Pointer(&buf[0])), &size) == nil {
			name = syscall.UTF16ToString(buf[:])
		}
	}
	return
}
