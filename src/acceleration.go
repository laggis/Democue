package main

import (
	"bytes"
	"context"
	"fmt"
	"io"
	"os/exec"
	"path/filepath"
	"runtime"
	"strconv"
	"strings"
	"time"
)

// A separate executable keeps the CPU path independent of the Vulkan loader.
// Only the build can select the digest. The UI never supplies an executable.
var builtVulkanSHA string

type accelerator struct {
	path, device, reason string
	tried                bool
	failed               map[string]bool
}

var gpu accelerator // serialized by speechSlots
func deviceName(output []byte) string {
	for _, line := range strings.Split(string(output), "\n") {
		if name, ok := strings.CutPrefix(strings.TrimSpace(line), "DEMOCUE_VULKAN="); ok {
			var b strings.Builder
			for _, c := range name {
				if c >= 32 && c <= 126 && b.Len() < 120 {
					b.WriteRune(c)
				}
			}
			return strings.TrimSpace(b.String())
		}
	}
	return ""
}
func (g *accelerator) detect(ctx context.Context, dir string, reset bool) {
	if g.tried && !reset {
		return
	}
	*g = accelerator{tried: true, failed: map[string]bool{}, reason: "not-installed"}
	if builtVulkanSHA == "" {
		return
	}
	path := filepath.Join(dir, "vulkan", "whisper-cli.exe")
	if !validGPU(path) {
		g.reason = "worker"
		return
	}
	probe, cancel := context.WithTimeout(ctx, 15*time.Second)
	defer cancel()
	cmd := exec.CommandContext(probe, path, "--democue-device")
	cmd.Dir = filepath.Dir(path)
	hideSpeechWindow(cmd)
	out, err := cmd.Output()
	if ctx.Err() != nil {
		g.tried = false
		return
	}
	g.reason = "unavailable"
	if err == nil {
		if name := deviceName(out); name != "" {
			g.path = path
			g.device = name
			g.reason = ""
		}
	}
}
func validGPU(path string) bool {
	if len(builtVulkanSHA) != 64 {
		return false
	}
	return gpuIssue(path, builtVulkanSHA) == ""
}
func workerOptions(engine, threads string) (bool, int, error) {
	if engine != "" && engine != "cpu" && engine != "auto" {
		return false, 0, fmt.Errorf("engine")
	}
	count := min(4, runtime.NumCPU())
	if threads != "" && threads != "0" {
		n, e := strconv.Atoi(threads)
		if e != nil || n < 1 || n > runtime.NumCPU() {
			return false, 0, fmt.Errorf("threads")
		}
		count = n
	}
	return engine == "auto", count, nil
}

type workerRun func(context.Context, bool) ([]byte, string, error)

func (g *accelerator) run(ctx context.Context, model string, auto bool, run workerRun) ([]byte, string, string, error) {
	reason := ""
	if auto {
		reason = g.reason
		if g.failed[model] {
			reason = "fallback"
		} else if g.path != "" {
			out, name, e := run(ctx, true)
			if ctx.Err() != nil {
				return nil, "", "", ctx.Err()
			}
			if e == nil && name != "" {
				return out, "vulkan", "", nil
			}
			reason = "fallback"
			g.failed[model] = true
			if e == nil {
				return out, "cpu", reason, nil
			} // Whisper selected CPU internally
		}
	}
	if ctx.Err() != nil {
		return nil, "", "", ctx.Err()
	}
	out, _, e := run(ctx, false)
	return out, "cpu", reason, e
}
func executeSpeech(ctx context.Context, exe, dir string, args []string, buf []byte, useGPU bool, threads int) ([]byte, string, error) {
	switches := make([]string, 0, len(args)+4)
	for i, a := range args {
		if useGPU && a == "-ng" {
			continue
		}
		if i > 0 && args[i-1] == "-t" {
			a = strconv.Itoa(threads)
		}
		switches = append(switches, a)
	}
	if useGPU {
		if !validGPU(exe) {
			return nil, "", fmt.Errorf("worker")
		}
		switches[1] = filepath.Join("..", switches[1])
		dir = filepath.Dir(exe)
	}
	cmd := exec.CommandContext(ctx, exe, append(switches, "-of", "unused", "-f", "-")...)
	cmd.Dir = dir
	cmd.Stdin = io.MultiReader(bytes.NewReader(wavHeader(len(buf))), bytes.NewReader(buf))
	var log bytes.Buffer
	cmd.Stderr = &log
	hideSpeechWindow(cmd)
	output, e := cmd.Output()
	return output, deviceName(log.Bytes()), e
}
