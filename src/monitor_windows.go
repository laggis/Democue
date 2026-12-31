package main

import (
	"context"
	"os/exec"
	"path/filepath"
	"strings"
	"syscall"
	"time"
	"unsafe"
)

func systemDir() string {
	var buf [512]uint16
	get := syscall.NewLazyDLL("kernel32.dll").NewProc("GetSystemDirectoryW")
	n, _, _ := get.Call(uintptr(unsafe.Pointer(&buf[0])), uintptr(len(buf)))
	if n == 0 || n >= uintptr(len(buf)) {
		return ""
	}
	return syscall.UTF16ToString(buf[:n])
}
func systemCards(ctx context.Context, nvidia bool) []cardSample {
	dir := systemDir()
	if dir == "" {
		return nil
	}
	if nvidia {
		cmd := exec.CommandContext(ctx, filepath.Join(dir, "nvidia-smi.exe"), "--query-gpu=name,utilization.gpu,memory.used,memory.total", "--format=csv,noheader,nounits")
		cmd.Dir = dir
		hideSpeechWindow(cmd)
		if data, err := cmd.Output(); err == nil {
			if cards := readCards(data); len(cards) > 0 {
				return cards
			}
		}
	}
	pid := gpuWorker.Load()
	if pid <= 0 || ctx.Err() != nil {
		return nil
	}
	return adapterCounters(ctx, dir, pid)
}

// PDH_FMT_COUNTERVALUE_ITEM_W on Windows x64. Keep the aligned backing
// buffer alive while reading in-buffer instance name offsets.
type pdhItem struct {
	Name    uintptr
	Status  uint32
	Padding uint32
	Value   float64
}

func counterValues(proc *syscall.Proc, h uintptr) map[string]float64 {
	if h == 0 {
		return nil
	}
	var size, count uint32
	rc, _, _ := proc.Call(h, 0x200, uintptr(unsafe.Pointer(&size)), uintptr(unsafe.Pointer(&count)), 0)
	if uint32(rc) != 0x800007d2 || size == 0 || size > 8<<20 {
		return nil
	}
	buf := make([]uint64, (size+7)/8)
	base := unsafe.Pointer(&buf[0])
	rc, _, _ = proc.Call(h, 0x200, uintptr(unsafe.Pointer(&size)), uintptr(unsafe.Pointer(&count)), uintptr(base))
	if rc != 0 || int(count) > len(buf)*8/int(unsafe.Sizeof(pdhItem{})) {
		return nil
	}
	out := map[string]float64{}
	for _, v := range unsafe.Slice((*pdhItem)(base), int(count)) {
		offset := v.Name - uintptr(base)
		if v.Status > 1 || offset >= uintptr(len(buf)*8) || offset%2 != 0 {
			continue
		}
		u := unsafe.Slice((*uint16)(unsafe.Add(base, offset)), min(512, (len(buf)*8-int(offset))/2))
		name := strings.ToLower(syscall.UTF16ToString(u))
		out[name] = v.Value
	}
	return out
}
func adapterCounters(ctx context.Context, dir string, pid int64) []cardSample {
	lib, err := syscall.LoadDLL(filepath.Join(dir, "pdh.dll"))
	if err != nil {
		return nil
	}
	defer lib.Release()
	open, a := lib.FindProc("PdhOpenQueryW")
	add, b := lib.FindProc("PdhAddEnglishCounterW")
	collect, c := lib.FindProc("PdhCollectQueryData")
	values, d := lib.FindProc("PdhGetFormattedCounterArrayW")
	closeQuery, e := lib.FindProc("PdhCloseQuery")
	if a != nil || b != nil || c != nil || d != nil || e != nil {
		return nil
	}
	var query uintptr
	if rc, _, _ := open.Call(0, 0, uintptr(unsafe.Pointer(&query))); rc != 0 {
		return nil
	}
	defer closeQuery.Call(query)
	attach := func(path string) uintptr {
		var handle uintptr
		str, _ := syscall.UTF16PtrFromString(path)
		if rc, _, _ := add.Call(query, uintptr(unsafe.Pointer(str)), 0, uintptr(unsafe.Pointer(&handle))); rc != 0 {
			return 0
		}
		return handle
	}
	engine := attach(`\GPU Engine(*)\Utilization Percentage`)
	memory := attach(`\GPU Adapter Memory(*)\Dedicated Usage`)
	if engine == 0 {
		return nil
	}
	collect.Call(query)
	select {
	case <-ctx.Done():
		return nil
	case <-time.After(650 * time.Millisecond):
	}
	if rc, _, _ := collect.Call(query); rc != 0 || gpuWorker.Load() != pid {
		return nil
	}
	return windowsCard(pid, counterValues(values, engine), counterValues(values, memory))
}
