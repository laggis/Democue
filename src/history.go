package main

import (
	"crypto/rand"
	"encoding/json"
	"errors"
	"fmt"
	"net/http"
	"os"
	"path/filepath"
	"reflect"
	"regexp"
	"strings"
	"time"
	"unicode/utf8"
)

// A report is an explicit local snapshot. Outcome changes never modify its evidence.
type ReportMark struct {
	Label string
	Sec   *int
}
type ReportContent struct {
	Key, Player, Reason, Text, Video, Context string
	Lead                                      int
	Marks                                     []ReportMark
}
type SavedReport struct {
	ReportContent
	ID, Name, Map, Status, Notes string
	Created                      int64
	Revision, Days               int
}

var videoToken = regexp.MustCompile("^[A-Za-z0-9_-]{11}$")

func reportPath() string { return filepath.Join(filepath.Dir(root), "reports.json") }
func reportHistory(action string, w http.ResponseWriter, r *http.Request) (any, error) {
	reports := []SavedReport{}
	if err := read(reportPath(), &reports); err != nil && !errors.Is(err, os.ErrNotExist) {
		return nil, fmt.Errorf("read")
	}
	if action == "reports" {
		return reports, nil
	}
	var q SavedReport
	invalid := fmt.Errorf("invalid")
	if json.NewDecoder(http.MaxBytesReader(w, r.Body, 256<<10)).Decode(&q) != nil {
		return nil, invalid
	}
	if action == "report-save" {
		if !valid.MatchString(q.Key) || !playerID.MatchString(q.Player) || strings.TrimSpace(q.Text) == "" || utf8.RuneCountInString(q.Text) > 1000 || utf8.RuneCountInString(q.Context) > 600 || len(q.Reason) > 80 || len(q.Marks) > 60 || q.Lead < 0 || q.Lead > 10 || q.Video != "" && !videoToken.MatchString(q.Video) {
			return nil, invalid
		}
		for _, m := range q.Marks {
			if len(m.Label) > 4096 || m.Sec != nil && (*m.Sec < 0 || *m.Sec > 3600000) {
				return nil, invalid
			}
		}
		it, err := item(q.Key)
		if err != nil {
			return nil, fmt.Errorf("missing")
		}
		var name string
		found := false
		for _, s := range it.Names {
			if strings.HasSuffix(s, " "+q.Player) {
				name = strings.TrimSuffix(s, " "+q.Player)
				found = true
				break
			}
		}
		if !found {
			return nil, invalid
		}
		for _, v := range reports {
			if reflect.DeepEqual(v.ReportContent, q.ReportContent) {
				return v, nil
			}
		}
		v := SavedReport{ReportContent: q.ReportContent, ID: rand.Text(), Name: name, Map: it.Map, Status: "saved", Created: time.Now().UnixMilli(), Revision: 1}
		reports = append(reports, v)
		if err := write(reportPath(), reports); err != nil {
			return nil, fmt.Errorf("write")
		}
		return v, nil
	}
	for i := range reports {
		v := &reports[i]
		if v.ID != q.ID {
			continue
		}
		if q.Revision != v.Revision {
			return nil, fmt.Errorf("conflict")
		}
		if action == "report-delete" {
			reports = append(reports[:i], reports[i+1:]...)
		} else if action == "report-edit" {
			switch q.Status {
			case "saved", "pending", "banned", "closed", "unknown":
			default:
				return nil, invalid
			}
			if q.Days < 0 || q.Days > 36500 || utf8.RuneCountInString(q.Notes) > 2000 {
				return nil, invalid
			}
			v.Status = q.Status
			v.Notes = q.Notes
			v.Days = 0
			if q.Status == "banned" {
				v.Days = q.Days
			}
			v.Revision++
		} else {
			return nil, invalid
		}
		if len(reports) == 0 {
			if err := os.Remove(reportPath()); err != nil {
				return nil, fmt.Errorf("write")
			}
		} else if err := write(reportPath(), reports); err != nil {
			return nil, fmt.Errorf("write")
		}
		return reports, nil
	}
	return nil, fmt.Errorf("conflict")
}
