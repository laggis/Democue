package main

import (
	"encoding/json"
	"fmt"
	"math"
	"net/http"
	"strings"
)

// Camera bookmarks belong to one local match, separate from the current playback position.
type CameraView struct {
	Name, Player                    string
	Tick                            int
	Three, Follow, Smooth           bool
	Zoom, PanX, PanY, Azimuth, Tilt float64
	Focus                           [3]float64
}

func (v CameraView) valid() bool {
	if v.Name == "" || len([]rune(v.Name)) > 48 || strings.ContainsAny(v.Name, "\r\n") || v.Tick < 0 || v.Tick > 2147483647 || !playerID.MatchString(v.Player) {
		return false
	}
	if math.Abs(v.PanX) > 1000 || math.Abs(v.PanY) > 1000 {
		return false
	}
	if !v.Three {
		return v.Zoom >= 1 && v.Zoom <= 5
	}
	for _, n := range v.Focus {
		if math.Abs(n) > 1e7 {
			return false
		}
	}
	return v.Zoom >= .5 && v.Zoom <= 24 && v.Tilt >= .23 && v.Tilt <= 1.56 && math.Abs(v.Azimuth) <= 7
}

func changeCamera(w http.ResponseWriter, r *http.Request, it *Item) error {
	var v CameraView
	if err := json.NewDecoder(http.MaxBytesReader(w, r.Body, 4096)).Decode(&v); err != nil {
		return err
	}
	v.Name = strings.TrimSpace(v.Name)
	remove := r.URL.Query().Get("remove") == "1"
	for i, old := range it.Cameras {
		if strings.EqualFold(old.Name, v.Name) {
			if !remove {
				return fmt.Errorf("duplicate-camera")
			}
			it.Cameras = append(it.Cameras[:i], it.Cameras[i+1:]...)
			return nil
		}
	}
	if remove || len(it.Cameras) >= 12 || !v.valid() {
		return fmt.Errorf("invalid-camera")
	}
	it.Cameras = append(it.Cameras, v)
	return nil
}
