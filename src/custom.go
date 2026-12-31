package main

import (
	"encoding/json"
	"fmt"
	"net/http"
	"os"
	"path/filepath"
	"regexp"
	"runtime"
	"strings"
	"time"
)

type Custom struct {
	AutoUpdates                                         bool
	SkippedRelease                                      string
	ContextMode, VoicePreset, VoiceEngine               string
	VoiceThreads                                        int
	ExtraFolders                                        []string
	StartPage, Accent                                   string
	PageSize, ScanSeconds                               int
	ForgetPlayer, ForgetFilters, HideRecent, ManualScan bool
	NoGrid, Compact, ReduceMotion                       bool
	LargeText, HighContrast                             bool
	MyID                                                string
	Folder                                              string
	Days                                                int
	Resolution, FPS, Format                             string
	Keys                                                map[string]string
	Hidden                                              map[string]bool
}

func customPath() string { return filepath.Join(root, "..", "custom.json") }
func custom() Custom {
	var c Custom
	if read(customPath(), &c) != nil {
		return Custom{}
	}
	return c
}
func (c Custom) paths() []string {
	first := c.Folder
	if first == "" {
		first = downloadPath()
	}
	return append([]string{first}, c.ExtraFolders...)
}

var keyCode = regexp.MustCompile("^(Key[A-Z]|Digit[0-9]|Space|Arrow(Left|Right|Up|Down))$")

func saveCustom(w http.ResponseWriter, r *http.Request) (any, error) {
	var c Custom
	if err := json.NewDecoder(http.MaxBytesReader(w, r.Body, 16384)).Decode(&c); err != nil {
		return nil, err
	}
	if c.SkippedRelease != "" && !releaseTag.MatchString(c.SkippedRelease) {
		return nil, fmt.Errorf("Invalid skipped release")
	}
	if c.ContextMode != "" && c.ContextMode != "standard" && c.ContextMode != "balanced" && c.ContextMode != "advanced" {
		return nil, fmt.Errorf("Invalid context mode")
	}
	if c.VoicePreset != "" && c.VoicePreset != "recommended" && c.VoicePreset != "fast" && c.VoicePreset != "thorough" || c.VoiceEngine != "" && c.VoiceEngine != "auto" && c.VoiceEngine != "cpu" || c.VoiceThreads < 0 || c.VoiceThreads > runtime.NumCPU() {
		return nil, fmt.Errorf("Invalid voice settings")
	}
	switch c.StartPage {
	case "", "overview", "resume", "review", "analytics", "replay":
	default:
		return nil, fmt.Errorf("Invalid start page")
	}
	switch c.Accent {
	case "", "turquoise", "blue", "purple", "green", "orange":
	default:
		return nil, fmt.Errorf("Invalid accent")
	}
	switch c.PageSize {
	case 0, 12, 24, 48, 96:
	default:
		return nil, fmt.Errorf("Invalid page size")
	}
	switch c.ScanSeconds {
	case 0, 15, 30, 60:
	default:
		return nil, fmt.Errorf("Invalid scan interval")
	}
	if c.Resolution != "720" && c.Resolution != "1080" || c.FPS != "30" && c.FPS != "60" || c.Format != "wide" && c.Format != "tall" || !validDays(c.Days) && c.Days != 0 {
		return nil, fmt.Errorf("Invalid settings")
	}
	if c.MyID != "" && (!playerID.MatchString(c.MyID) || len(c.MyID) != 17) {
		return nil, fmt.Errorf("SteamID64")
	}
	seen := map[string]bool{}
	for _, v := range c.Keys {
		if v == "" {
			continue
		}
		if !keyCode.MatchString(v) || seen[v] {
			return nil, fmt.Errorf("Invalid shortcut")
		}
		seen[v] = true
	}
	old := custom().paths()
	var paths []string
	for i, raw := range append([]string{c.Folder}, c.ExtraFolders...) {
		path := strings.TrimSpace(raw)
		if path == "" && i == 0 {
			path = downloadPath()
		}
		if !filepath.IsAbs(path) || strings.HasPrefix(path, `\\`) || strings.HasPrefix(path, "//") {
			return nil, fmt.Errorf("folder")
		}
		path = filepath.Clean(path)
		known := path == downloadPath()
		for _, prev := range old {
			if path == prev {
				known = true
			}
		}
		if !known {
			dir, err := os.Open(path)
			if err != nil {
				return nil, fmt.Errorf("folder")
			}
			st, err := dir.Stat()
			dir.Close()
			if err != nil || !st.IsDir() {
				return nil, fmt.Errorf("folder")
			}
		}
		for _, prev := range paths {
			if path == prev || (filepath.Separator == '\\' && strings.EqualFold(path, prev)) {
				return nil, fmt.Errorf("duplicate-folder")
			}
		}
		paths = append(paths, path)
	}
	c.Folder = paths[0]
	if c.Folder == downloadPath() {
		c.Folder = ""
	}
	c.ExtraFolders = paths[1:]
	return c, write(customPath(), c)
}
func validDays(d int) bool {
	return d >= 1 && d <= 3650
}

type Cleanup struct {
	Count int
	Bytes int64
}

var cacheEntry = regexp.MustCompile(`^(democue-playback\.dem|info\.json|match\.json(\.gz)?|state\.json|[0-9]{1,20}\.ogg)$`)

// Only delete complete cache directories containing known DemoCue files.
func cleanMatches(days int, apply bool, now time.Time) (Cleanup, error) {
	var result Cleanup
	if !validDays(days) {
		return result, nil
	}
	dirs, err := os.ReadDir(root)
	if err != nil {
		return result, err
	}
	cutoff := now.AddDate(0, 0, -days).UnixMilli()
next:
	for _, d := range dirs {
		key := d.Name()
		if !valid.MatchString(key) || !d.IsDir() || d.Type()&os.ModeSymlink != 0 {
			continue
		}
		dir := filepath.Join(root, key)
		files, e := os.ReadDir(dir)
		if e != nil {
			continue
		}
		meta := false
		for _, f := range files {
			if !f.Type().IsRegular() || !cacheEntry.MatchString(f.Name()) {
				continue next
			}
			if f.Name() == "match.json" || f.Name() == "match.json.gz" {
				meta = true
			}
		}
		if !meta {
			continue
		}
		it, e := item(key)
		if e != nil || it.Imported <= 0 || it.Imported >= cutoff || len(it.Cameras) > 0 || len(it.Collections) > 0 || len(it.Tags) > 0 || it.Star || it.Note != "" {
			continue
		}
		for _, pins := range it.Pins {
			if len(pins) > 0 {
				continue next
			}
		}
		if apply {
			// Avoid recursively deleting unexpected content added after enumeration.
			for _, f := range files {
				if e = os.Remove(filepath.Join(dir, f.Name())); e != nil {
					return result, e
				}
			}
			if e = os.Remove(dir); e != nil {
				return result, e
			}
		}
		result.Count++
		result.Bytes += it.Size
	}
	return result, nil
}
