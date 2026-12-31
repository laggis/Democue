package main

import (
	"context"
	"encoding/json"
	"go/version"
	"io"
	"net/http"
	"regexp"
	"strings"
	"sync"
	"time"
)

const installedVersion = "1.0.0"
const latestReleaseURL = "https://api.github.com/repos/laggis/Democue/releases/latest"
const releaseHome = "https://github.com/laggis/Democue/releases"

var releaseTag = regexp.MustCompile("^[vV]?((?:0|[1-9][0-9]{0,8})[.](?:0|[1-9][0-9]{0,8})[.](?:0|[1-9][0-9]{0,8}))$")

type updateResult struct {
	Status, Version, Notes, Release, Full, Standalone, Core string
}
type publicRelease struct {
	Tag               string `json:"tag_name"`
	Body              string
	Draft, Prerelease bool
	Assets            []struct {
		Name, State string
		Size        int64
	}
}

// Only fixed GitHub destinations. Do not fetch assets, render Markdown,
// follow redirects or forward request headers from the local UI.
func lookupRelease(ctx context.Context, transport http.RoundTripper) updateResult {
	offline := updateResult{Status: "offline"}
	invalid := updateResult{Status: "invalid", Release: releaseHome}
	client := http.Client{Timeout: 8 * time.Second, Transport: transport, CheckRedirect: func(*http.Request, []*http.Request) error { return http.ErrUseLastResponse }}
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, latestReleaseURL, nil)
	if err != nil {
		return offline
	}
	req.Header.Set("Accept", "application/vnd.github+json")
	req.Header.Set("User-Agent", "DemoCue-Update-Checker")
	resp, err := client.Do(req)
	if err != nil {
		return offline
	}
	defer resp.Body.Close()
	switch resp.StatusCode {
	case 200:
	case 404:
		return updateResult{Status: "missing", Release: releaseHome}
	case 403, 429:
		return updateResult{Status: "limited"}
	default:
		return offline
	}
	raw, err := io.ReadAll(io.LimitReader(resp.Body, (1<<20)+1))
	if err != nil {
		return offline
	}
	var rel publicRelease
	if len(raw) > 1<<20 || json.Unmarshal(raw, &rel) != nil || rel.Draft || rel.Prerelease {
		return invalid
	}
	m := releaseTag.FindStringSubmatch(rel.Tag)
	if m == nil {
		return invalid
	}
	out := updateResult{Status: "current", Version: m[1], Release: releaseHome + "/tag/" + rel.Tag, Notes: strings.TrimSpace(rel.Body)}
	if version.Compare("go"+out.Version, "go"+installedVersion) <= 0 {
		return out
	}
	out.Status = "new"
	prefix := "DemoCue-v" + out.Version + "-Windows-x64-"
	for _, a := range rel.Assets {
		if a.State != "uploaded" || a.Size <= 0 {
			continue
		}
		link := releaseHome + "/download/" + rel.Tag + "/" + a.Name
		switch a.Name {
		case prefix + "Full-Update.zip":
			out.Full = link
		case prefix + "Full.zip":
			out.Standalone = link
		case prefix + "Core.zip":
			out.Core = link
		}
	}
	return out
}

type updateChecker struct {
	mu        sync.Mutex
	last      time.Time
	result    updateResult
	transport http.RoundTripper
}

func (c *updateChecker) check(ctx context.Context, auto bool) updateResult {
	c.mu.Lock()
	defer c.mu.Unlock()
	if auto && !custom().AutoUpdates {
		return updateResult{Status: "disabled"}
	}
	if auto && !c.last.IsZero() && time.Since(c.last) < time.Hour {
		return c.result
	}
	c.result = lookupRelease(ctx, c.transport)
	c.last = time.Now()
	return c.result
}
