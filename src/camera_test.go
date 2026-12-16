package main

import (
	"fmt"
	"net/http/httptest"
	"strings"
	"testing"
	"time"
)

func TestCameraBookmarks(t *testing.T) {
	customTestRoot(t)
	key := strings.Repeat("b", 64)
	if err := cache(&Match{Key: key, Players: map[string]*Player{}}, "demo.dem"); err != nil {
		t.Fatal(err)
	}
	send := func(query, body string) error {
		_, err := handle("camera", httptest.NewRecorder(), httptest.NewRequest("POST", "/?key="+key+query, strings.NewReader(body)))
		return err
	}
	v := `{"Name":" Mitt ","Tick":700,"Player":"123","Zoom":2,"PanX":0.1}`
	if err := send("", v); err != nil {
		t.Fatal(err)
	}
	for _, bad := range []string{strings.Replace(v, " Mitt ", "mitt", 1), `{"Name":"x","Player":"1","Zoom":0}`, `{"Name":"x","Player":"1","Three":true,"Tilt":9,"Zoom":1}`, `{"Name":"x","Player":"1","Tick":-1,"Zoom":2}`} {
		if send("", bad) == nil {
			t.Fatal(bad)
		}
	}
	future := time.Now().AddDate(0, 0, 45)
	if c, e := cleanMatches(30, true, future); e != nil || c.Count != 0 {
		t.Fatal(c, e)
	}
	for i := 1; i < 12; i++ {
		if err := send("", fmt.Sprintf(`{"Name":"3D %d","Tick":999,"Three":true,"Player":"11","Zoom":16,"Tilt":0.43,"Focus":[1,2,3],"Azimuth":4.3,"Follow":true}`, i)); err != nil {
			t.Fatal(err)
		}
	}
	if send("", strings.Replace(v, "Mitt", "extra", 1)) == nil {
		t.Fatal("limit")
	}
	it, err := item(key)
	if err != nil || len(it.Cameras) != 12 || it.Cameras[0].Name != "Mitt" || it.Cameras[1].Focus[1] != 2 || it.Cameras[1].Tick != 999 {
		t.Fatal(it, err)
	}
	if err := send("&remove=1", `{"Name":"Mitt"}`); err != nil {
		t.Fatal(err)
	}
	it, err = item(key)
	if err != nil || len(it.Cameras) != 11 || it.Cameras[0].Name != "3D 1" {
		t.Fatal(it, err)
	}
}
