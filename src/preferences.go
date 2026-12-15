package main

import (
	"encoding/json"
	"fmt"
	"net/http"
	"path/filepath"
)

type Preferences struct {
	FoldedMenu             bool
	HideFeed               bool
	HideGear               bool
	Lang                   string
	Volume                 map[string]float64
	Zoom                   float64
	Rate                   string
	Mode                   string
	Follow, Trails, Labels bool
}

func preferencePath() string { return filepath.Join(root, "..", "preferences.json") }
func settings() Preferences {
	p := Preferences{Lang: "en", Volume: map[string]float64{}, Zoom: 1, Rate: "1", Mode: "off", Trails: true, Labels: true}
	_ = read(preferencePath(), &p)
	if p.Volume == nil {
		p.Volume = map[string]float64{}
	}
	return p
}
func updateSettings(w http.ResponseWriter, r *http.Request) (any, error) {
	var p Preferences
	if err := json.NewDecoder(http.MaxBytesReader(w, r.Body, 1<<20)).Decode(&p); err != nil {
		return nil, err
	}
	if p.Lang != "sv" && p.Lang != "en" || p.Zoom < 1 || p.Zoom > 5 {
		return nil, fmt.Errorf("Invalid settings")
	}
	for id, v := range p.Volume {
		if !playerID.MatchString(id) || v < 0 || v > 1 {
			return nil, fmt.Errorf("Invalid volume")
		}
	}
	return true, write(preferencePath(), p)
}
