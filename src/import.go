package main

import (
	"context"
	"encoding/json"
	"io"
	"net/http"
	"os"
	"path/filepath"
	"sync"
	"time"
)

// Accessed independently from the library lock so a running parse can be stopped.
type importJob struct {
	sync.Mutex
	Phase       string
	Done, Total int64
	cancel      context.CancelFunc
}
type jobKey struct{}

var imports sync.Map

func (j *importJob) phase(s string, size int64) {
	j.Lock()
	defer j.Unlock()
	j.Phase = s
	j.Total = size
	j.Done = 0
}
func (j *importJob) commit(ctx context.Context) error {
	j.Lock()
	defer j.Unlock()
	if ctx.Err() != nil {
		return ctx.Err()
	}
	j.Phase = "save"
	return nil
}
func (j *importJob) progress(w http.ResponseWriter, stop bool) {
	j.Lock()
	defer j.Unlock()
	if stop && j.Phase != "save" {
		j.cancel()
		j.Phase = "cancel"
	}
	json.NewEncoder(w).Encode(struct {
		Phase       string
		Done, Total int64
	}{j.Phase, j.Done, j.Total})
}

type importInput struct {
	src io.Reader
	job *importJob
	ctx context.Context
}

func (i importInput) Read(b []byte) (int, error) {
	if e := i.ctx.Err(); e != nil {
		return 0, e
	}
	n, e := i.src.Read(b)
	i.job.Lock()
	i.job.Done += int64(n)
	i.job.Unlock()
	return n, e
}

// On startup remove only known, abandoned staging files. Never follow links.
func cleanupStaging(now time.Time) {
	base, err := os.OpenRoot(filepath.Dir(root))
	if err != nil {
		return
	}
	defer base.Close()
	clean := func(dir *os.Root, partial, playback bool) {
		files, err := os.ReadDir(dir.Name())
		if err != nil {
			return
		}
		for _, f := range files {
			name := f.Name()
			if !(playback && name == playbackName) && !staging.MatchString(name) && !(partial && cacheEntry.MatchString(name)) {
				continue
			}
			if st, e := dir.Lstat(name); e == nil && st.Mode().IsRegular() && now.Sub(st.ModTime()) > 24*time.Hour {
				dir.Remove(name)
			}
		}
	}
	clean(base, false, false)
	if st, e := base.Lstat("matches"); e != nil || !st.IsDir() {
		return
	}
	matches, e := base.OpenRoot("matches")
	if e != nil {
		return
	}
	defer matches.Close()
	entries, e := os.ReadDir(root)
	if e != nil {
		return
	}
	for _, f := range entries {
		name := f.Name()
		partial := unfinished.MatchString(name)
		if !f.IsDir() || (!partial && !valid.MatchString(name)) {
			continue
		}
		st, e := matches.Lstat(name)
		if e != nil || !st.IsDir() || partial && now.Sub(st.ModTime()) <= 24*time.Hour {
			continue
		}
		d, e := matches.OpenRoot(name)
		if e != nil {
			continue
		}
		clean(d, partial, true)
		d.Close()
		if partial {
			matches.Remove(name)
		}
	}
}
