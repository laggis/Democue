package main

import (
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"syscall"
	"unsafe"
)

func runningCS2() bool {
	snapshot, err := syscall.CreateToolhelp32Snapshot(syscall.TH32CS_SNAPPROCESS, 0)
	if err != nil {
		return false
	}
	defer syscall.CloseHandle(snapshot)
	var p syscall.ProcessEntry32
	p.Size = uint32(unsafe.Sizeof(p))
	for e := syscall.Process32First(snapshot, &p); e == nil; e = syscall.Process32Next(snapshot, &p) {
		if strings.EqualFold(syscall.UTF16ToString(p.ExeFile[:]), "cs2.exe") {
			return true
		}
	}
	return false
}
func steamPath() string {
	var k syscall.Handle
	sub, _ := syscall.UTF16PtrFromString(`Software\Valve\Steam`)
	if syscall.RegOpenKeyEx(syscall.HKEY_CURRENT_USER, sub, 0, syscall.KEY_QUERY_VALUE, &k) == nil {
		defer syscall.RegCloseKey(k)
		name, _ := syscall.UTF16PtrFromString("SteamExe")
		var buf [1024]uint16
		n, kind := uint32(len(buf)*2), uint32(0)
		if syscall.RegQueryValueEx(k, name, nil, &kind, (*byte)(unsafe.Pointer(&buf[0])), &n) == nil && kind == syscall.REG_SZ {
			path := filepath.Clean(syscall.UTF16ToString(buf[:]))
			if filepath.IsAbs(path) && !strings.HasPrefix(path, `\\`) && strings.EqualFold(filepath.Base(path), "steam.exe") {
				if st, e := os.Stat(path); e == nil && st.Mode().IsRegular() {
					return path
				}
			}
		}
	}
	for _, v := range []string{"ProgramFiles(x86)", "ProgramFiles"} {
		path := filepath.Join(os.Getenv(v), "Steam", "steam.exe")
		if st, e := os.Stat(path); filepath.IsAbs(path) && e == nil && st.Mode().IsRegular() {
			return path
		}
	}
	return ""
}
func startCS2(path string) string {
	if !safePlaybackPath(path) {
		return "failed"
	}
	if runningCS2() {
		return "running"
	}
	steam := steamPath()
	if steam == "" {
		return "missing"
	}
	cmd := exec.Command(steam, "-applaunch", "730", "+playdemo", path)
	cmd.Dir = filepath.Dir(steam)
	if cmd.Start() != nil {
		return "failed"
	}
	cmd.Process.Release()
	return "sent"
}
