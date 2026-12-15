package main

import (
	"encoding/json"
	"fmt"
	"net/http"
	"os"
	"path/filepath"
	"regexp"
	"strings"
	"time"
)

type Custom struct {
	MyID                    string
	Folder                  string
	Days                    int
	Resolution, FPS, Format string
	Keys                    map[string]string
	Hidden                  map[string]bool
}

func customPath() string { return filepath.Join(root, "..", "custom.json") }
func custom() Custom {
	var c Custom
	if read(customPath(), &c) != nil {
		return Custom{}
	}
	return c
}
func scanPath() string {
	if p := custom().Folder; p != "" {
		return p
	}
	return downloadPath()
}

var keyCode = regexp.MustCompile("^(Key[A-Z]|Digit[0-9]|Space|Arrow(Left|Right|Up|Down))$")

func saveCustom(w http.ResponseWriter, r *http.Request) (any, error) {
	var c Custom
	if err := json.NewDecoder(http.MaxBytesReader(w, r.Body, 16384)).Decode(&c); err != nil {
		return nil, err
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
	c.Folder = strings.TrimSpace(c.Folder)
	if c.Folder != "" {
		if !filepath.IsAbs(c.Folder) || strings.HasPrefix(c.Folder, `\\`) || strings.HasPrefix(c.Folder, "//") {
			return nil, fmt.Errorf("folder")
		}
		c.Folder = filepath.Clean(c.Folder)
		if c.Folder != custom().Folder {
			dir, err := os.Open(c.Folder)
			if err != nil {
				return nil, fmt.Errorf("folder")
			}
			defer dir.Close()
			st, err := dir.Stat()
			if err != nil || !st.IsDir() {
				return nil, fmt.Errorf("folder")
			}
		}
	}
	return c, write(customPath(), c)
}
func validDays(d int) bool {
	return d == 7 || d == 14 || d == 30 || d == 60 || d == 90 || d == 180 || d == 365
}

type Cleanup struct {
	Count int
	Bytes int64
}

var cacheEntry = regexp.MustCompile(`^(info\.json|match\.json|state\.json|[0-9]{1,20}\.ogg)$`)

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
			if f.Name() == "match.json" {
				meta = true
			}
		}
		if !meta {
			continue
		}
		it, e := item(key)
		if e != nil || it.Imported <= 0 || it.Imported >= cutoff || it.Star || it.Note != "" {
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
