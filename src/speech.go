package main

import (
	"context"
	"crypto/sha256"
	"encoding/binary"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"os"
	"path/filepath"
	"regexp"
	"runtime"
	"sort"
	"strconv"
	"strings"
	"time"
)

// Local speech workers. Only headerless 16 kHz, mono, signed little-endian PCM
// reaches this endpoint. Neither file names nor CLI switches come from the UI.
const speechLimit = 30 * 60 * 16000 * 2

var speechSlots = make(chan struct{}, 1)
var speechLanguages = map[string]bool{"auto": true, "sq": true, "ro": true, "en": true, "sv": true, "de": true, "fi": true, "no": true, "da": true, "pl": true, "ru": true, "fr": true, "es": true, "tr": true, "pt": true, "uk": true}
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

func speechModel(key string) (string, string) {
	switch key {
	case "", "base":
		return "ggml-base.bin", "60ed5bc3dd14eea856493d334349b405782ddcaf0028d4b5df4088345fba2efe"
	case "medium":
		return "ggml-medium.bin", "6c14d5adee5f86394037b4e4e8b59f1673b6cee10e3cf0b11bbdbee79c156208"
	case "large-v3":
		return "ggml-large-v3.bin", "64d182b440b98d5203c4f9bd541544d84c605196c4f7b845dfa11fb23594d1e2"
	case "small":
		return "ggml-small.bin", "1be3a9b2063867b937e64e2ec7483364a79917e157fa98c5d94b5c1fffea987b"
	}
	return "", ""
}
func verifyWorker(dir string, windows bool, builtWhisperSHA string) (string, error) {
	return verifySpeechModel(dir, windows, builtWhisperSHA, "base")
}
func verifySpeechModel(dir string, windows bool, builtWhisperSHA, model string) (string, error) {
	fileName, want := speechModel(model)
	if fileName == "" {
		return "", fmt.Errorf("package:model")
	}
	if st, e := os.Stat(dir); os.IsNotExist(e) {
		return "", fmt.Errorf("package:missing:speech")
	} else if e != nil || !st.IsDir() {
		return "", fmt.Errorf("package:read:speech")
	}
	exe := "whisper-cli"
	sums := map[string]string{fileName: want}
	if windows {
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
	names := make([]string, 0, len(sums))
	for name := range sums {
		if name != fileName {
			names = append(names, name)
		}
	}
	sort.Strings(names)
	names = append([]string{fileName}, names...)
	if !windows {
		names = append(names, exe)
	}
	for _, name := range names {
		path := filepath.Join(dir, name)
		info, err := os.Stat(path)
		if os.IsNotExist(err) {
			return "", fmt.Errorf("package:missing:%s", name)
		}
		if err != nil || !info.Mode().IsRegular() {
			return "", fmt.Errorf("package:read:%s", name)
		}
		if name == fileName {
			if reason := modelIssue(path, sums[name]); reason != "" {
				return "", fmt.Errorf("package:%s:%s", reason, name)
			}
			continue
		}
		if !windows && name == exe {
			continue
		}
		f, err := os.Open(path)
		if err != nil {
			return "", fmt.Errorf("package:read:%s", name)
		}
		ok := speechHash(f, sums[name])
		f.Close()
		if !ok {
			return "", fmt.Errorf("package:mismatch:%s", name)
		}
	}
	return filepath.Join(dir, exe), nil
}

// Only the private worker's first line can supply a language header.
// The ordinary timestamp parser ignores this metadata line.
var languageMarker = regexp.MustCompile(`^DC_LANG=([a-z]{2,3})\r?\n`)

func autoLanguage(output []byte) string {
	if m := languageMarker.FindSubmatch(output); m != nil {
		return string(m[1])
	}
	return ""
}

var scanID = regexp.MustCompile(`^[a-f0-9]{32}$`)

func serveSpeech(w http.ResponseWriter, r *http.Request) {
	id := r.URL.Query().Get("scan")
	if id != "" && !scanID.MatchString(id) {
		http.Error(w, "scan", 400)
		return
	}
	if r.URL.Query().Get("release") == "1" {
		if id == "" || r.ContentLength != 0 {
			http.Error(w, "scan", 400)
			return
		}
		streams.release(id)
		w.WriteHeader(http.StatusNoContent)
		return
	}
	lang := r.URL.Query().Get("lang")
	checkOnly := r.URL.Query().Get("check") == "1" && r.ContentLength == 0
	if !checkOnly && (!speechLanguages[lang] || r.ContentLength < 8000 || r.ContentLength > speechLimit || r.ContentLength%2 != 0) {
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
	app, err := os.Executable()
	if err != nil {
		http.Error(w, "package", 503)
		return
	}
	dir := filepath.Join(filepath.Dir(app), "speech")
	q := r.URL.Query()
	auto, threads, optErr := workerOptions(q.Get("engine"), q.Get("threads"))
	if optErr != nil {
		http.Error(w, "options", 400)
		return
	}
	w.Header().Set("X-CPU-Count", strconv.Itoa(runtime.NumCPU()))
	w.Header().Set("X-Threads", strconv.Itoa(threads))
	if auto {
		gpu.detect(r.Context(), dir, checkOnly)
		w.Header().Set("X-Vulkan-Device", gpu.device)
		w.Header().Set("X-Vulkan-Status", gpu.reason)
	}
	if checkOnly && q.Get("hardware") == "1" {
		w.WriteHeader(http.StatusNoContent)
		return
	}
	model := r.URL.Query().Get("model")
	modelFile, _ := speechModel(model)
	if modelFile == "" {
		http.Error(w, "model", 400)
		return
	}
	exe, err := verifySpeechModel(dir, runtime.GOOS == "windows", builtWhisperSHA, model)
	if err != nil {
		http.Error(w, err.Error(), 503)
		return
	}
	if checkOnly {
		w.WriteHeader(http.StatusNoContent)
		return
	}
	buf := make([]byte, int(r.ContentLength))
	_, err = io.ReadFull(r.Body, buf)
	if err != nil || int64(len(buf)) != r.ContentLength {
		http.Error(w, "audio", 400)
		return
	}
	ctx, cancel := context.WithTimeout(r.Context(), 30*time.Minute)
	defer cancel()
	args := speechArgs(modelFile, lang, r.URL.Query().Get("verify") == "1", r.URL.Query().Get("translate") == "1")
	start := time.Now()
	phase := "single"
	output, engine, reason, err := gpu.run(ctx, model, auto, func(ctx context.Context, useGPU bool) ([]byte, string, error) {
		worker := exe
		if useGPU {
			worker = gpu.path
		}
		if id != "" && (useGPU || builtWhisperSHA != "" || runtime.GOOS != "windows") {
			out, warm, e := streams.decode(ctx, id, worker, modelFile, lang, buf, threads, useGPU, q.Get("verify") == "1", q.Get("translate") == "1")
			if e == nil {
				phase = "cold"
				if warm {
					phase = "warm"
				}
				if useGPU {
					return out, gpu.device, nil
				}
				return out, "", nil
			}
			if useGPU || ctx.Err() != nil {
				return nil, "", e
			}
		}
		phase = "single"
		return executeSpeech(ctx, worker, dir, args, buf, useGPU, threads)
	})
	if lang == "auto" && phase != "single" && err == nil {
		if code := autoLanguage(output); code != "" {
			w.Header().Set("X-Detected-Language", code)
		}
	}
	w.Header().Set("X-Worker-Phase", phase)
	w.Header().Set("X-Engine", engine)
	w.Header().Set("X-Vulkan-Status", reason)
	w.Header().Set("X-Worker-Ms", strconv.FormatInt(time.Since(start).Milliseconds(), 10))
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

func speechArgs(modelFile, lang string, verify, translate bool) []string {
	args := []string{"-m", modelFile, "-l", lang, "-ng", "-np", "-t", strconv.Itoa(min(4, runtime.NumCPU())), "-ml", "72", "-sow", "-mc", "0"}
	if verify {
		args = append(args, "-bs", "1", "-bo", "1", "-nf")
	}
	if translate {
		args = append(args, "-tr")
	}
	return args
}
