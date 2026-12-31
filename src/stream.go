package main

import (
	"bufio"
	"context"
	"fmt"
	"io"
	"os/exec"
	"path/filepath"
	"strconv"
	"strings"
	"sync"
	"time"
)

// A scan owns at most one child, including when switching benchmark devices.
// The idle timeout also covers a crashed browser that never sent release.
type streamWorker struct {
	cmd            *exec.Cmd
	input          io.WriteCloser
	output         *bufio.Reader
	id, exe, model string
}
type streamPool struct {
	sync.Mutex
	current *streamWorker
	timer   *time.Timer
}

var streams streamPool

func (p *streamPool) discard() {
	if p.timer != nil {
		p.timer.Stop()
		p.timer = nil
	}
	if s := p.current; s != nil {
		p.current = nil
		gpuWorker.CompareAndSwap(int64(s.cmd.Process.Pid), 0)
		_ = s.cmd.Process.Kill()
		s.input.Close()
		_ = s.cmd.Wait()
	}
}
func (p *streamPool) release(id string) {
	p.Lock()
	defer p.Unlock()
	if p.current != nil && (id == "" || p.current.id == id) {
		p.discard()
	}
}
func readFrame(r *bufio.Reader) ([]byte, error) {
	line, e := r.ReadSlice('\n')
	if e != nil {
		return nil, e
	}
	header, ok := strings.CutPrefix(strings.TrimSpace(string(line)), "DC61 ")
	n, e := strconv.Atoi(header)
	if !ok || e != nil || n < 0 || n > 8<<20 {
		return nil, fmt.Errorf("invalid worker frame")
	}
	data := make([]byte, n)
	_, e = io.ReadFull(r, data)
	return data, e
}
func (p *streamPool) decode(ctx context.Context, id, exe, model, lang string, pcm []byte, threads int, gpu, verify, translate bool) (out []byte, warm bool, err error) {
	p.Lock()
	defer p.Unlock()
	if ctx.Err() != nil {
		return nil, false, ctx.Err()
	}
	s := p.current
	if s == nil || s.id != id || s.exe != exe || s.model != model {
		p.discard()
		file, device := model, "cpu"
		if gpu {
			if !validGPU(exe) {
				return nil, false, fmt.Errorf("worker")
			}
			file = filepath.Join("..", model)
			device = "gpu"
		}
		cmd := exec.Command(exe, "--democue-stream", file, device)
		cmd.Dir = filepath.Dir(exe)
		hideSpeechWindow(cmd)
		input, e := cmd.StdinPipe()
		if e != nil {
			return nil, false, e
		}
		output, e := cmd.StdoutPipe()
		if e != nil {
			input.Close()
			return nil, false, e
		}
		if e = cmd.Start(); e != nil {
			input.Close()
			output.Close()
			return nil, false, e
		}
		s = &streamWorker{cmd, input, bufio.NewReader(output), id, exe, model}
		p.current = s
		if gpu {
			gpuWorker.Store(int64(cmd.Process.Pid))
		}
	} else {
		warm = true
	}
	if p.timer != nil {
		p.timer.Stop()
	}
	stop := context.AfterFunc(ctx, func() { _ = s.cmd.Process.Kill() })
	defer func() {
		if !stop() || ctx.Err() != nil {
			err = ctx.Err()
		}
		if err != nil {
			p.discard()
			return
		}
		var expiry *time.Timer
		expiry = time.AfterFunc(60*time.Second, func() {
			p.Lock()
			defer p.Unlock()
			if p.timer == expiry {
				p.discard()
			}
		})
		p.timer = expiry
	}()
	flag := func(x bool) int {
		if x {
			return 1
		}
		return 0
	}
	_, err = fmt.Fprintf(s.input, "%d %d %d %d %s\n", len(pcm), threads, flag(verify), flag(translate), lang)
	if err == nil {
		_, err = s.input.Write(pcm)
	}
	if err == nil {
		out, err = readFrame(s.output)
	}
	return
}
