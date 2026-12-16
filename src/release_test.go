package main

import (
	"bytes"
	"os"
	"testing"
)

func TestReleaseNotices(t *testing.T) {
	license, err := os.ReadFile("../LICENSE")
	if err != nil || !bytes.Equal(license, licenseText) || !bytes.Contains(licenseText, []byte("Version 3, 29 June 2007")) {
		t.Fatal("Embedded GPL differs from release license", err)
	}
	for _, page := range [][]byte{english, page} {
		for _, token := range []string{"GPL-3.0-only", "0.50.0 Public Beta", `href="license"`} {
			if !bytes.Contains(page, []byte(token)) {
				t.Errorf("Missing release notice %s", token)
			}
		}
	}
}
