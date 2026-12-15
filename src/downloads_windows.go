package main

import (
	"os"
	"path/filepath"
	"syscall"
	"unsafe"
)

func downloadPath() string {
	guid := syscall.GUID{Data1: 0x374DE290, Data2: 0x123F, Data3: 0x4565, Data4: [8]byte{0x91, 0x64, 0x39, 0xC4, 0x92, 0x5E, 0x46, 0x7B}}
	var p *uint16
	hr, _, _ := syscall.NewLazyDLL("shell32.dll").NewProc("SHGetKnownFolderPath").Call(uintptr(unsafe.Pointer(&guid)), 0, 0, uintptr(unsafe.Pointer(&p)))
	if hr == 0 && p != nil {
		defer syscall.NewLazyDLL("ole32.dll").NewProc("CoTaskMemFree").Call(uintptr(unsafe.Pointer(p)))
		n := 0
		for *(*uint16)(unsafe.Add(unsafe.Pointer(p), 2*n)) != 0 {
			n++
		}
		return syscall.UTF16ToString(unsafe.Slice(p, n))
	}
	h, _ := os.UserHomeDir()
	return filepath.Join(h, "Downloads")
}

func steamRoot() string {
	var key syscall.Handle
	sub, _ := syscall.UTF16PtrFromString(`Software\Valve\Steam`)
	if syscall.RegOpenKeyEx(syscall.HKEY_CURRENT_USER, sub, 0, syscall.KEY_QUERY_VALUE, &key) != nil {
		return ""
	}
	defer syscall.RegCloseKey(key)
	value, _ := syscall.UTF16PtrFromString("SteamPath")
	var buf [1024]uint16
	size := uint32(len(buf) * 2)
	var typ uint32
	if syscall.RegQueryValueEx(key, value, nil, &typ, (*byte)(unsafe.Pointer(&buf[0])), &size) != nil || typ != syscall.REG_SZ {
		return ""
	}
	return syscall.UTF16ToString(buf[:])
}
