package main

import (
	"os"
	"path/filepath"
	"regexp"
)

type DiskUsage struct {
	Packed, Eligible, Analyses, Voices, Config, Reports, Count, Failed, Skipped int64
}

var unfinished = regexp.MustCompile("^\\.import-[0-9]+$")
var staging = regexp.MustCompile("^\\.saving-[0-9]+$")

// Only app-owned files are eligible. Never recurse into an unknown directory,
// remove a link or follow a configured demo source folder.
func privateData(erase bool) (DiskUsage, error) {
	var u DiskUsage
	base, err := os.OpenRoot(filepath.Dir(root))
	if err != nil {
		return u, err
	}
	defer base.Close()
	visit := func(dir *os.Root, name string, total *int64) {
		st, e := dir.Lstat(name)
		if e != nil {
			u.Failed++
			return
		}
		if !st.Mode().IsRegular() {
			u.Skipped++
			return
		}
		if erase && dir.Remove(name) != nil {
			u.Failed++
			return
		}
		*total += st.Size()
	}
	list, err := os.ReadDir(filepath.Dir(root))
	if err != nil {
		return u, err
	}
	st, err := base.Lstat("matches")
	if err != nil {
		return u, err
	}
	if !st.IsDir() || st.Mode()&os.ModeSymlink != 0 {
		return u, os.ErrInvalid
	}
	matches, err := base.OpenRoot("matches")
	if err != nil {
		return u, err
	}
	defer matches.Close()
	entries, err := os.ReadDir(root)
	if err != nil {
		return u, err
	}
	for _, d := range entries {
		key := d.Name()
		if !valid.MatchString(key) && !unfinished.MatchString(key) {
			u.Skipped++
			continue
		}
		if !d.IsDir() || d.Type()&os.ModeSymlink != 0 {
			u.Skipped++
			continue
		}
		dir, e := matches.OpenRoot(key)
		if e != nil {
			u.Failed++
			continue
		}
		files, e := os.ReadDir(filepath.Join(root, key))
		clean := e == nil
		if e != nil {
			u.Failed++
		}
		for _, f := range files {
			n := f.Name()
			if !cacheEntry.MatchString(n) && !staging.MatchString(n) {
				clean = false
				u.Skipped++
				continue
			}
			if n == "match.json.gz" {
				u.Packed++
			}
			if n == "match.json" && f.Type().IsRegular() {
				if st, e := f.Info(); e == nil && st.Size() >= minAnalysis && valid.MatchString(key) {
					u.Eligible++
				}
			}
			if n == "match.json" || n == "match.json.gz" {
				u.Count++
			}
			if filepath.Ext(n) == ".ogg" {
				visit(dir, n, &u.Voices)
			} else {
				visit(dir, n, &u.Analyses)
			}
		}
		dir.Close()
		if erase && clean && matches.Remove(key) != nil {
			u.Failed++
		}
	}
	for _, f := range list {
		n := f.Name()
		if n == "reports.json" {
			visit(base, n, &u.Reports)
		}
		if n == "review-later.json" || n == "preferences.json" || n == "custom.json" || staging.MatchString(n) {
			visit(base, n, &u.Config)
		}
	}
	return u, nil
}
