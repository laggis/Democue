package main

import (
	"bufio"
	"compress/bzip2"
	"compress/gzip"
	"context"
	"crypto/sha256"
	"errors"
	"fmt"
	"github.com/klauspost/compress/zstd"
	"io"
	"net/http"
	"os"
	"path/filepath"
	"strings"
)

const playbackName = "democue-playback.dem"

var errLocate = errors.New("locate-demo")
var errPrepare = errors.New("prepare-demo")

type launchInfo struct {
	Command, Status string
	Prepared        bool
}

func safePlaybackPath(path string) bool {
	return filepath.IsAbs(path) && !strings.HasPrefix(path, `\\`) && !strings.HasPrefix(path, "//") && !strings.ContainsAny(path, "\x00\r\n\t\";+|&<>") && strings.HasSuffix(strings.ToLower(path), ".dem")
}

// Only a previously imported byte-for-byte match can reach the player.
// A file chosen in the browser has no usable absolute path.
func verifiedInput(ctx context.Context, r io.Reader, key string) (bool, error) {
	h := sha256.New()
	n, err := io.Copy(h, importInput{io.LimitReader(r, (2<<30)+1), &importJob{}, ctx})
	if err != nil {
		return false, err
	}
	return n <= 2<<30 && fmt.Sprintf("%x", h.Sum(nil)) == key, nil
}

func playbackCopy(ctx context.Context, src io.Reader, dir string) (string, error) {
	path := filepath.Join(dir, playbackName)
	if !safePlaybackPath(path) {
		return "", errPrepare
	}
	raw := bufio.NewReader(src)
	h, _ := raw.Peek(4)
	var in io.Reader = raw
	switch {
	case string(h) == "\x28\xb5\x2f\xfd":
		z, err := zstd.NewReader(raw, zstd.WithDecoderMaxMemory(512<<20), zstd.WithDecoderConcurrency(1))
		if err != nil {
			return "", errPrepare
		}
		defer z.Close()
		in = z
	case strings.HasPrefix(string(h), "BZh"):
		in = bzip2.NewReader(raw)
	case strings.HasPrefix(string(h), "\x1f\x8b"):
		z, err := gzip.NewReader(raw)
		if err != nil {
			return "", errPrepare
		}
		defer z.Close()
		in = z
	}
	b := bufio.NewReader(in)
	magic, _ := b.Peek(8)
	if string(magic) != "PBDEMS2\x00" {
		return "", errPrepare
	}
	f, err := os.CreateTemp(dir, ".saving-")
	if err != nil {
		return "", errPrepare
	}
	defer os.Remove(f.Name())
	n, err := io.Copy(f, importInput{io.LimitReader(b, (4<<30)+1), &importJob{}, ctx})
	closed := f.Close()
	if err != nil || closed != nil || n > 4<<30 || ctx.Err() != nil {
		return "", errPrepare
	}
	if os.Rename(f.Name(), path) != nil {
		return "", errPrepare
	}
	return path, nil
}

func resolvePlayback(ctx context.Context, it Item, folders []string, picked io.Reader) (string, bool, error) {
	dir := filepath.Join(root, it.Key)
	if picked != nil {
		f, e := os.CreateTemp(dir, ".saving-")
		if e != nil {
			return "", false, errPrepare
		}
		defer os.Remove(f.Name())
		defer f.Close()
		ok, e := verifiedInput(ctx, io.TeeReader(picked, f), it.Key)
		if e != nil || !ok {
			return "", false, errors.New("different-demo")
		}
		if _, e = f.Seek(0, 0); e != nil {
			return "", false, errPrepare
		}
		path, e := playbackCopy(ctx, f, dir)
		return path, true, e
	}
	if !supported(it.File) {
		return "", false, errLocate
	}
	for _, folder := range folders {
		if ctx.Err() != nil {
			return "", false, ctx.Err()
		}
		d, e := os.OpenRoot(folder)
		if e != nil {
			continue
		}
		st, e := d.Lstat(it.File)
		if e != nil || !st.Mode().IsRegular() || st.Size() > 2<<30 || it.SourceBytes > 0 && st.Size() != it.SourceBytes {
			d.Close()
			continue
		}
		f, e := d.Open(it.File)
		d.Close()
		if e != nil {
			continue
		}
		ok, e := verifiedInput(ctx, f, it.Key)
		if e != nil || !ok {
			f.Close()
			continue
		}
		defer f.Close()
		if _, e = f.Seek(0, 0); e != nil {
			return "", false, errPrepare
		}
		raw := bufio.NewReader(f)
		h, _ := raw.Peek(8)
		path := filepath.Join(folder, it.File)
		if string(h) == "PBDEMS2\x00" && safePlaybackPath(path) {
			return path, false, nil
		}
		path, e = playbackCopy(ctx, raw, dir)
		return path, true, e
	}
	return "", false, errLocate
}

func launchMatch(w http.ResponseWriter, r *http.Request, key string) (any, error) {
	if !valid.MatchString(key) {
		return nil, errLocate
	}
	it, e := item(key)
	if e != nil {
		return nil, errLocate
	}
	var pick io.Reader
	if r.URL.Query().Get("pick") == "1" {
		pick = http.MaxBytesReader(w, r.Body, 2<<30)
	}
	path, copied, e := resolvePlayback(r.Context(), it, custom().paths(), pick)
	if e != nil {
		return nil, e
	}
	if r.Context().Err() != nil {
		return nil, errPrepare
	}
	result := launchInfo{Command: `playdemo "` + path + `"`, Prepared: copied, Status: "ready"}
	if r.URL.Query().Get("start") == "1" {
		result.Status = startCS2(path)
	}
	return result, nil
}
