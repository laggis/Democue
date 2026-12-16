package main

import (
	"encoding/json"
	"fmt"
	"net/http"
	"path/filepath"
	"strings"
)

type Collection struct{ Name, Color string }
type Organization struct {
	Collections []Collection
	Tags        []string
}

func (o *Organization) normalize() error {
	if len(o.Collections) > 32 || len(o.Tags) > 32 {
		return fmt.Errorf("Too many labels")
	}
	seen := map[string]bool{}
	check := func(s string) bool {
		k := strings.ToLower(s)
		if k == "" || seen[k] || len([]rune(k)) > 48 || strings.ContainsAny(k, ",\n\r") {
			return false
		}
		seen[k] = true
		return true
	}
	for i, s := range o.Tags {
		o.Tags[i] = strings.TrimSpace(s)
		if !check(o.Tags[i]) {
			return fmt.Errorf("Invalid tag")
		}
	}
	clear(seen)
	for i := range o.Collections {
		c := &o.Collections[i]
		c.Name = strings.TrimSpace(c.Name)
		if !check(c.Name) {
			return fmt.Errorf("Invalid collection")
		}
		switch c.Color {
		case "teal", "blue", "purple", "orange", "pink", "green":
		default:
			return fmt.Errorf("Invalid color")
		}
	}
	return nil
}
func organize(w http.ResponseWriter, r *http.Request, it *Item) error {
	var o Organization
	if err := json.NewDecoder(http.MaxBytesReader(w, r.Body, 32768)).Decode(&o); err != nil {
		return err
	}
	if err := o.normalize(); err != nil {
		return err
	}
	it.Organization = o
	return nil
}

// Store only the ID of a configured source. Browser uploads have no directory.
func updateMetadata(m *Match, source string) error {
	it, err := item(m.Key)
	if err != nil {
		return err
	}
	before := it.Duration
	changed := source != "" && it.Source != source
	if changed {
		it.Source = source
	}
	if rec := m.Replay; rec != nil && len(rec.Frames) > 1 {
		f := rec.Frames
		rate := rec.Rate
		if rate <= 0 {
			rate = 64
		}
		if len(f[0]) > 0 && len(f[len(f)-1]) > 0 {
			it.Duration = float64(f[len(f)-1][0]-f[0][0]) / rate
		}
	}
	if !changed && before == it.Duration {
		return nil
	}
	return write(filepath.Join(root, m.Key, "info.json"), it.Info)
}
