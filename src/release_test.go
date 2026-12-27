package main

import (
	"bytes"
	"os"
	"strings"
	"testing"
)

func TestReleaseNotices(t *testing.T) {
	license, err := os.ReadFile("../LICENSE")
	if err != nil || !bytes.Equal(license, licenseText) || !bytes.Contains(licenseText, []byte("Version 3, 29 June 2007")) {
		t.Fatal("Embedded GPL differs from release license", err)
	}
	for _, page := range [][]byte{english, page} {
		for _, token := range []string{"GPL-3.0-only", "0.51.4 Public Beta", `href="license"`} {
			if !bytes.Contains(page, []byte(token)) {
				t.Errorf("Missing release notice %s", token)
			}
		}
	}
}

func TestOptionalVoiceTickUI(t *testing.T) {
	for _, file := range []string{"en.html", "index.html"} {
		body, err := os.ReadFile(file)
		if err != nil {
			t.Fatal(err)
		}
		if strings.Count(string(body), "window.replay?.showVoiceTick?.(") != 2 {
			t.Errorf("%s must tolerate older replay modules during track loading and drawing", file)
		}
	}
}
