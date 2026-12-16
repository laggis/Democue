package main

import (
	"bytes"
	"context"
	"crypto/sha256"
	"encoding/binary"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"os"
	"os/exec"
	"path/filepath"
	"regexp"
	"runtime"
	"strconv"
	"strings"
	"time"
)

// Local CPU worker. Only headerless 16 kHz, mono, signed little-endian PCM
// reaches this endpoint. Neither file names nor CLI switches come from the UI.
const speechLimit = 30 * 60 * 16000 * 2

var speechSlots = make(chan struct{}, 1)
var speechLanguages = map[string]bool{"auto": true, "en": true, "sv": true, "de": true, "fi": true, "no": true, "da": true, "pl": true, "ru": true, "fr": true, "es": true, "tr": true, "pt": true, "uk": true}
var speechLine = regexp.MustCompile(`^\[(\d+):(\d\d):(\d\d)\.(\d{3}) --> (\d+):(\d\d):(\d\d)\.(\d{3})\]\s*(.*)$`)

type utterance struct {
	Start, End float64
	Text       string
}

func parseSpeech(output []byte, duration float64) []utterance {
	out := []utterance{}
	stamp := func(v []string) float64 {
		n := 0
		for _, s := range v[:3] {
			a, _ := strconv.Atoi(s)
			n = n*60 + a
		}
		ms, _ := strconv.Atoi(v[3])
		return float64(n) + float64(ms)/1000
	}
	for _, line := range strings.Split(string(output), "\n") {
		m := speechLine.FindStringSubmatch(strings.TrimSpace(line))
		if m == nil {
			continue
		}
		start, stop := stamp(m[1:5]), min(duration, stamp(m[5:9]))
		txt := strings.TrimSpace(m[9])
		if txt != "" && stop > start {
			out = append(out, utterance{start, stop, txt})
		}
	}
	return out
}
func wavHeader(n int) []byte {
	h := []byte("RIFF....WAVEfmt ....................data....")
	put := binary.LittleEndian.PutUint32
	put(h[4:], uint32(n+36))
	put(h[16:], 16)
	put(h[20:], 65537)
	put(h[24:], 16000)
	put(h[28:], 32000)
	put(h[32:], 16<<16|2)
	put(h[40:], uint32(n))
	return h
}
func speechHash(f *os.File, want string) bool {
	h := sha256.New()
	_, err := io.Copy(h, f)
	return err == nil && fmt.Sprintf("%x", h.Sum(nil)) == want
}

// Set at link time only for a locally compiled, statically linked whisper-cli.
var builtWhisperSHA string

func workerFiles(dir string) (string, error) {
	exe := "whisper-cli"
	sums := map[string]string{"ggml-base.bin": "60ed5bc3dd14eea856493d334349b405782ddcaf0028d4b5df4088345fba2efe"}
	if runtime.GOOS == "windows" {
		exe += ".exe"
		if builtWhisperSHA != "" {
			sums[exe] = builtWhisperSHA
		} else {
			sums[exe] = "dc1648751878e91acb5cfaa69bd85cff64ede44497a108844ad9d4f106cb14e8"
			sums["whisper.dll"] = "4155edb6868810b56423cb0089fee85f4e8739fb86053b269f4e7c6350ec61ff"
			sums["ggml.dll"] = "4f681cca3014879e623b9b44f69b0864a9ddd530c32ce05c106105f4eec0897a"
			sums["ggml-base.dll"] = "3eefa9a256a7ef4774ec07d553ccecb771498a92000d0db7ab3443d79b795e86"
			sums["ggml-cpu.dll"] = "91240f9a352783312430e3b5d816621675afd2dfb9df28161bea235c4b7f1ce3"
		}
	}
	for name, want := range sums {
		if name == "ggml-base.bin" {
			if !modelOK(filepath.Join(dir, name), want) {
				return "", fmt.Errorf("speech package mismatch")
			}
			continue
		}
		f, e := os.Open(filepath.Join(dir, name))
		if e != nil {
			return "", e
		}
		h := sha256.New()
		_, e = io.Copy(h, f)
		f.Close()
		if e != nil || fmt.Sprintf("%x", h.Sum(nil)) != want {
			return "", fmt.Errorf("speech package mismatch")
		}
	}
	return filepath.Join(dir, exe), nil
}
func serveSpeech(w http.ResponseWriter, r *http.Request) {
	lang := r.URL.Query().Get("lang")
	if !speechLanguages[lang] || r.ContentLength < 8000 || r.ContentLength > speechLimit || r.ContentLength%2 != 0 {
		http.Error(w, "length", 400)
		return
	}
	select {
	case speechSlots <- struct{}{}:
		defer func() { <-speechSlots }()
	default:
		http.Error(w, "busy", 409)
		return
	}
	buf := make([]byte, int(r.ContentLength))
	_, err := io.ReadFull(r.Body, buf)
	if err != nil || int64(len(buf)) != r.ContentLength {
		http.Error(w, "audio", 400)
		return
	}
	app, err := os.Executable()
	if err != nil {
		http.Error(w, "package", 503)
		return
	}
	dir := filepath.Join(filepath.Dir(app), "speech")
	exe, err := workerFiles(dir)
	if err != nil {
		http.Error(w, "package", 503)
		return
	}
	ctx, cancel := context.WithTimeout(r.Context(), 30*time.Minute)
	defer cancel()
	args := []string{"-m", "ggml-base.bin", "-l", lang, "-ng", "-np", "-t", strconv.Itoa(min(4, runtime.NumCPU())), "-ml", "72", "-sow", "-mc", "0"}
	if r.URL.Query().Get("verify") == "1" {
		args = append(args, "-bs", "1", "-bo", "1", "-nf")
	}
	cmd := exec.CommandContext(ctx, exe, append(args, "-of", "unused", "-f", "-")...)
	cmd.Dir = dir
	cmd.Stdin = io.MultiReader(bytes.NewReader(wavHeader(len(buf))), bytes.NewReader(buf))
	hideSpeechWindow(cmd)
	output, err := cmd.Output()
	if err != nil {
		http.Error(w, "engine", 500)
		return
	}
	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(parseSpeech(output, float64(len(buf))/32000))
}

// Presence only. The worker still verifies the full manifest before recognition.
func speechAsset(name string) bool {
	app, err := os.Executable()
	if err != nil {
		return false
	}
	info, err := os.Stat(filepath.Join(filepath.Dir(app), "speech", name))
	return err == nil && info.Mode().IsRegular() && info.Size() > 0
}
