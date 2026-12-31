package main

import (
	"encoding/json"
	"fmt"
	"net/http"
	"os"
	"path/filepath"
	"regexp"
	"strings"
	"time"
	"unicode/utf8"
)

// A reminder only. No path, external URL, uploaded bytes or report data.
type laterEntry struct {
	Room, Key, Name, Note string
	Size, Date, Added     int64
}

var laterRoom = regexp.MustCompile("^[1-9][0-9]{0,3}-[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$")

func (x laterEntry) identity() string {
	if x.Room != "" {
		return "room:" + x.Room
	}
	if x.Key != "" {
		return "match:" + x.Key
	}
	return fmt.Sprintf("file:%d:%d:%s", x.Size, x.Date, x.Name)
}
func (x laterEntry) ok() bool {
	if utf8.RuneCountInString(x.Note) > 240 || strings.ContainsAny(x.Note+x.Name, "\x00\r\n") || len(x.Name) > 1024 {
		return false
	}
	if x.Room != "" {
		return laterRoom.MatchString(x.Room) && x.Key == "" && x.Name == "" && x.Size == 0 && x.Date == 0
	}
	if !supported(x.Name) {
		return false
	}
	if x.Key != "" {
		return valid.MatchString(x.Key) && x.Size == 0 && x.Date == 0
	}
	return x.Size > 0 && x.Date >= 0
}

// Called under the normal request mutex. Each edit touches just one entry.
func reviewLater(w http.ResponseWriter, r *http.Request) (any, error) {
	path := filepath.Join(filepath.Dir(root), "review-later.json")
	list := []laterEntry{}
	if err := read(path, &list); err != nil && !os.IsNotExist(err) {
		return nil, err
	}
	op := r.URL.Query().Get("op")
	if op == "" {
		return list, nil
	}
	var x laterEntry
	if err := json.NewDecoder(http.MaxBytesReader(w, r.Body, 8192)).Decode(&x); err != nil || !x.ok() {
		return nil, fmt.Errorf("Invalid reminder")
	}
	x.Note = strings.TrimSpace(x.Note)
	i := 0
	for i < len(list) && list[i].identity() != x.identity() {
		i++
	}
	switch op {
	case "add":
		if i < len(list) {
			return list, nil
		}
		if len(list) >= 500 {
			return nil, fmt.Errorf("Review queue full (500)")
		}
		x.Added = time.Now().UnixMilli()
		list = append([]laterEntry{x}, list...)
	case "edit":
		if i == len(list) {
			return nil, fmt.Errorf("Reminder removed")
		}
		list[i].Note = x.Note
	case "remove":
		if i == len(list) {
			return list, nil
		}
		list = append(list[:i], list[i+1:]...)
	default:
		return nil, fmt.Errorf("Invalid operation")
	}
	if len(list) == 0 {
		return list, os.Remove(path)
	}
	return list, write(path, list)
}
