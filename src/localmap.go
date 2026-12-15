package main

import (
	"net/http"
	"os"
	"path/filepath"
	"regexp"
	"strings"
)

var mapBase = regexp.MustCompile("^[a-zA-Z0-9_-]{1,96}$")
var steampath = regexp.MustCompile(`(?i)"path"\s+"([^"]+)"`)

func mapFiles(name string) []string {
	if !mapBase.MatchString(name) {
		return nil
	}
	var files []string
	if exe, e := os.Executable(); e == nil {
		files = append(files, filepath.Join(filepath.Dir(exe), "maps", name+".vpk"))
	}
	var roots []string
	for _, env := range []string{"ProgramFiles(x86)", "ProgramFiles"} {
		if dir := os.Getenv(env); dir != "" {
			roots = append(roots, filepath.Join(dir, "Steam"))
		}
	}
	if custom := steamRoot(); custom != "" {
		roots = append(roots, custom)
	}
	for _, root := range roots {
		b, e := os.ReadFile(filepath.Join(root, "steamapps", "libraryfolders.vdf"))
		if e != nil {
			continue
		}
		for _, match := range steampath.FindAllStringSubmatch(string(b), 100) {
			dir := strings.ReplaceAll(match[1], `\\`, `\`)
			if filepath.IsAbs(dir) && !strings.HasPrefix(dir, `\\`) {
				roots = append(roots, dir)
			}
		}
	}
	for _, root := range roots {
		files = append(files, filepath.Join(root, "steamapps", "common", "Counter-Strike Global Offensive", "game", "csgo", "maps", name+".vpk"))
	}
	return files
}

// Only expose byte ranges of the map identified by a saved match.
func localMap(w http.ResponseWriter, r *http.Request) {
	key := r.URL.Query().Get("key")
	if r.Method != "GET" || r.Header.Get("X-DemoCue") != "1" || !valid.MatchString(key) || !strings.HasPrefix(r.Header.Get("Range"), "bytes=") {
		http.NotFound(w, r)
		return
	}
	it, err := item(key)
	if err != nil {
		http.NotFound(w, r)
		return
	}
	name := strings.ToLower(filepath.Base(strings.ReplaceAll(it.Map, `\`, "/")))
	for _, path := range mapFiles(name) {
		info, e := os.Lstat(path)
		if e != nil || !info.Mode().IsRegular() {
			continue
		}
		f, e := os.Open(path)
		if e != nil {
			continue
		}
		defer f.Close()
		w.Header().Set("Content-Type", "application/octet-stream")
		http.ServeContent(w, r, "map.vpk", info.ModTime(), f)
		return
	}
	http.NotFound(w, r)
}
