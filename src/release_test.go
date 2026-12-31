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
		for _, token := range []string{"GPL-3.0-only", installedVersion + " Official Release", `href="license"`} {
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

func TestReleaseConsistency(t *testing.T) {
	for path, marker := range map[string]string{
		"cmd/build/main.go":              `const version = "` + installedVersion + `"`,
		"help.js":                        "version:'" + installedVersion + "',channel:'stable'",
		"../README.md":                   "DemoCue-v" + installedVersion + "-Windows-x64-Full-Update.zip",
		"../.github/workflows/build.yml": "Licenses/LICENSES.txt",
		"../CHANGELOG.md":                "## " + installedVersion + " · Official Release",
		"custom.js":                      "DemoCue " + installedVersion + " · GitHub",
	} {
		raw, err := os.ReadFile(path)
		if err != nil || !strings.Contains(string(raw), marker) {
			t.Errorf("%s missing %s (%v)", path, marker, err)
		}
	}
}
