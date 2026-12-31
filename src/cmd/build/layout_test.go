package main

import "testing"

func TestArchiveLayout(t *testing.T) {
	for path, want := range map[string]string{
		"DemoCue.exe":                   "DemoCue.exe",
		"LICENSE":                       "Licenses/LICENSE",
		"src/ai96/ORT-LICENSE":          "Licenses/ORT-LICENSE",
		"src/THREE-LICENSE.txt":         "Licenses/THREE-LICENSE.txt",
		"speech/vulkan/whisper-cli.exe": "speech/vulkan/whisper-cli.exe",
		"Speech-SHA256.txt":             "speech/Speech-SHA256.txt",
	} {
		if got := archiveName(path); got != want {
			t.Errorf("%s became %s", path, got)
		}
	}
}
