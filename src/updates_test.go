package main

import (
	"context"
	"io"
	"net/http"
	"path/filepath"
	"strings"
	"testing"
)

type releaseStub func(*http.Request) (*http.Response, error)

func (f releaseStub) RoundTrip(r *http.Request) (*http.Response, error) { return f(r) }
func TestReleaseChecks(t *testing.T) {
	old := root
	defer func() { root = old }()
	root = filepath.Join(t.TempDir(), "matches")
	calls, code, body := 0, 200, `{"tag_name":"v1.1.0","body":"<img src=x>","assets":[{"name":"DemoCue-v1.1.0-Windows-x64-Full-Update.zip","state":"uploaded","size":9,"browser_download_url":"https://example.org/"},{"name":"DemoCue-v1.1.0-Windows-x64-Core.zip","state":"uploaded","size":3}]}`
	c := updateChecker{transport: releaseStub(func(r *http.Request) (*http.Response, error) {
		calls++
		if r.URL.String() != latestReleaseURL || r.Method != "GET" || r.Body != nil || len(r.Header) != 2 {
			t.Fatal(r)
		}
		return &http.Response{StatusCode: code, Header: http.Header{"Location": {"https://example.org/"}}, Body: io.NopCloser(strings.NewReader(body))}, nil
	})}
	ctx := context.Background()
	if c.check(ctx, true).Status != "disabled" || calls != 0 {
		t.Fatal("not opt-in")
	}
	if err := write(customPath(), Custom{AutoUpdates: true}); err != nil {
		t.Fatal(err)
	}
	got := c.check(ctx, true)
	if got.Status != "new" || !strings.HasPrefix(got.Full, releaseHome+"/download/v1.1.0/") || got.Core == "" || got.Notes != "<img src=x>" {
		t.Fatal(got)
	}
	if c.check(ctx, true) != got || calls != 1 {
		t.Fatal("cache")
	}
	for _, test := range []struct {
		code       int
		body, want string
	}{
		{200, `{"tag_name":"v0.99.0"}`, "current"}, {200, `{"tag_name":"v0.93.99"}`, "current"}, {200, `{"tag_name":"v` + installedVersion + `"}`, "current"},
		{200, `{"tag_name":"1.0.1"}`, "new"}, {200, `{"tag_name":"v1.0.1","prerelease":true}`, "invalid"},
		{200, `{"tag_name":"v1.0.1/../../"}`, "invalid"}, {200, "bad", "invalid"}, {404, "", "missing"}, {429, "", "limited"}, {302, "", "offline"}, {503, "", "offline"}} {
		code, body = test.code, test.body
		before := calls
		if v := c.check(ctx, false); v.Status != test.want || calls != before+1 || v.Full != "" || v.Core != "" {
			t.Fatal(test, v)
		}
	}
}

func TestUpgradeToPatch(t *testing.T) {
	body := `{"tag_name":"v1.0.1","assets":[
 {"name":"DemoCue-v1.0.1-Windows-x64-Full.zip","state":"uploaded","size":20},
 {"name":"DemoCue-v1.0.1-Windows-x64-Full-Update.zip","state":"uploaded","size":10},
 {"name":"DemoCue-v1.0.1-Windows-x64-Core.zip","state":"uploaded","size":0}]}`
	got := lookupRelease(context.Background(), releaseStub(func(r *http.Request) (*http.Response, error) {
		return &http.Response{StatusCode: 200, Body: io.NopCloser(strings.NewReader(body))}, nil
	}))
	prefix := releaseHome + "/download/v1.0.1/DemoCue-v1.0.1-Windows-x64-"
	if got.Status != "new" || got.Standalone != prefix+"Full.zip" || got.Full != prefix+"Full-Update.zip" || got.Core != "" {
		t.Fatal(got)
	}
}
