package main

import (
	"encoding/binary"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func TestTranscript(t *testing.T) {
	b := wavHeader(8000)
	if len(b) != 44 || string(b[36:40]) != "data" || binary.LittleEndian.Uint32(b[24:]) != 16000 || binary.LittleEndian.Uint32(b[40:]) != 8000 {
		t.Fatal("WAV header")
	}
	lines := parseSpeech([]byte("ignored\n[00:00:01.230 --> 00:00:03.900]  Tack så mycket!\r\n[00:00:10.000 --> 00:00:11.000] late"), 3)
	if len(lines) != 1 || lines[0].Text != "Tack så mycket!" || lines[0].Start != 1.23 || lines[0].End != 3 {
		t.Fatal(lines)
	}
	for _, lang := range []string{"sv", "-x"} {
		w := httptest.NewRecorder()
		n := 7999
		if lang == "-x" {
			n = 8200
		}
		serveSpeech(w, httptest.NewRequest("POST", "/transcribe?lang="+lang, strings.NewReader(strings.Repeat("x", n))))
		if w.Code != 400 {
			t.Fatal(w.Code)
		}
	}
}

func TestReviewLanguages(t *testing.T) {
	for _, lang := range []string{"auto", "en", "sv", "sq", "ru", "de", "tr", "ro", "pl", "uk"} {
		if !speechLanguages[lang] {
			t.Errorf("missing speech language %s", lang)
		}
	}
}

func TestWhisperFiles(t *testing.T) {
	dir := filepath.Join(t.TempDir(), "speech")
	expect := func(reason string) {
		t.Helper()
		_, err := verifyWorker(dir, true, "")
		if err == nil || err.Error() != "package:"+reason {
			t.Fatalf("expected %s, got %v", reason, err)
		}
	}
	expect("missing:speech")
	if e := os.Mkdir(dir, 0700); e != nil {
		t.Fatal(e)
	}
	expect("missing:ggml-base.bin")
	if e := os.WriteFile(filepath.Join(dir, "ggml-base.bin"), []byte("truncated"), 0600); e != nil {
		t.Fatal(e)
	}
	expect("mismatch:ggml-base.bin")
}
func TestWindowsDistribution(t *testing.T) {
	dir := os.Getenv("DEMOCUE_TEST_WINDOWS_SPEECH")
	if dir == "" {
		t.Skip("set DEMOCUE_TEST_WINDOWS_SPEECH to a Windows Full speech directory")
	}
	if _, err := verifyWorker(dir, true, ""); err != nil {
		t.Fatal(err)
	}
}

func TestReviewModels(t *testing.T) {
	for _, key := range []string{"", "base", "small"} {
		name, digest := speechModel(key)
		if len(digest) != 64 || name == "" {
			t.Fatal(key)
		}
	}
	if n, _ := speechModel("../base"); n != "" {
		t.Fatal(n)
	}
	dir := t.TempDir()
	if _, err := verifySpeechModel(dir, true, "", "small"); err == nil || err.Error() != "package:missing:ggml-small.bin" {
		t.Fatal(err)
	}
}

func TestEnglishTranslationArgs(t *testing.T) {
	for _, translate := range []bool{false, true} {
		args := strings.Join(speechArgs("model.bin", "sq", false, translate), " ")
		if strings.Contains(args, "-tr") != translate || !strings.Contains(args, "-l sq ") || strings.Contains(args, "-nf") {
			t.Fatal(args)
		}
	}
}

func TestAutoLanguageMarker(t *testing.T) {
	for input, want := range map[string]string{"DC_LANG=sq\n": "sq", "DC_LANG=yue\r\n": "yue", "DC_LANG=en bad\n": "", "text\nDC_LANG=de\n": "", "DC_LANG=de\rX: 2\n": ""} {
		if got := autoLanguage([]byte(input)); got != want {
			t.Fatalf("%q -> %q", input, got)
		}
	}
	rows := parseSpeech([]byte("DC_LANG=de\n[00:00:00.000 --> 00:00:01.000] Hallo\n"), 1)
	if len(rows) != 1 || rows[0].Text != "Hallo" {
		t.Fatal(rows)
	}
}
