package main

import (
	"encoding/binary"
	"net/http/httptest"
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
