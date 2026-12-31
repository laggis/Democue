package main

import (
	"bufio"
	"bytes"
	"compress/bzip2"
	"compress/gzip"
	"context"
	"crypto/rand"
	"embed"
	"encoding/binary"
	"encoding/json"
	"fmt"
	"github.com/klauspost/compress/zstd"
	dem "github.com/markus-wa/demoinfocs-golang/v5/pkg/demoinfocs"
	"github.com/markus-wa/demoinfocs-golang/v5/pkg/demoinfocs/events"
	"github.com/markus-wa/demoinfocs-golang/v5/pkg/demoinfocs/msg"
	"io"
	"log"
	"net"
	"net/http"
	"os"
	"os/exec"
	"path/filepath"
	"runtime"
	"strings"
	"sync"
	"time"
)

//go:embed LICENSE
var licenseText []byte

//go:embed index.html
var page []byte

//go:embed democue.svg
var logo []byte

//go:embed en.html
var english []byte

//go:embed help.js
var helpScript []byte

//go:embed afk.js
var afkScript []byte

//go:embed match-nav.js
var matchNav []byte

//go:embed replay.js
var script []byte

//go:embed mp4.js
var mp4Script []byte

//go:embed review97.js
var reviewScript []byte

//go:embed speech.js
var speechScript []byte

//go:embed report.js
var reportScript []byte

//go:embed clip.js
var clipScript []byte

//go:embed ai96/*.mjs ai96/*.wasm smart.js history.js import.js finder.js three.module.min.js scene.js motion.mjs s2.mjs mapworker.mjs
var engine embed.FS

//go:embed custom.js
var customUI []byte

//go:embed native.js
var nativeUI []byte

//go:embed study.js
var studyUI []byte

//go:embed director.js
var directorUI []byte

//go:embed camera.js
var cameraUI []byte

//go:embed profiles.js
var profileUI []byte

//go:embed compare.js
var comparisonUI []byte

//go:embed analytics-ui.js
var analysisUI []byte

//go:embed analytics.js
var analyticsScript []byte

//go:embed rounds.js
var roundScript []byte

//go:embed replay.css
var style []byte
var le = binary.LittleEndian

type Marker struct {
	Time, Offset float64
	Round, Tick  int
}
type Player struct {
	K, D, A, Damage, HS, Side int
	ID, Name                  string
	Slot                      int
	Marks                     []Marker
	Seconds                   float64
	buf                       bytes.Buffer
	seq                       uint32
	pos                       uint64
	last                      float64
}
type Line struct {
	Channel     string
	Name, Text  string
	Round, Tick int
}
type Match struct {
	encoded   []byte // first import only, never persisted as a field
	Replay    *Replay
	Key, File string
	State
	CT, T         int
	CTName, TName string
	Players       map[string]*Player
	Chat          []Line
	Map           string
	Skipped       int
}

var table [256]uint32

func init() {
	for i := range table {
		v := uint32(i) << 24
		for j := 0; j < 8; j++ {
			if v>>31 != 0 {
				v = v<<1 ^ 0x04c11db7
			} else {
				v <<= 1
			}
		}
		table[i] = v
	}
}
func (p *Player) write(b []byte, flag byte) {
	n := len(b)/255 + 1
	var header [60]byte
	h := header[:27+n]
	copy(h, "OggS")
	h[5] = flag
	le.PutUint64(h[6:], p.pos)
	le.PutUint32(h[14:], 1)
	le.PutUint32(h[18:], p.seq)
	p.seq++
	h[26] = byte(n)
	for j := 27; j < len(h); j++ {
		h[j] = 255
	}
	h[len(h)-1] = byte(len(b) % 255)
	var c uint32
	for _, v := range [][]byte{h, b} {
		for _, x := range v {
			c = c<<8 ^ table[byte(c>>24)^x]
		}
	}
	le.PutUint32(h[22:], c)
	p.buf.Write(h)
	p.buf.Write(b)
}
func (p *Player) add(b []byte, t float64, r, k int) {
	if len(b) == 0 || len(b) > 8192 {
		return
	}
	if p.seq == 0 {
		p.write([]byte("OpusHead\x01\x01\x00\x00\x80\xbb\x00\x00\x00\x00\x00"), 2)
		p.write([]byte("OpusTags\x07\x00\x00\x00DemoCue\x00\x00\x00\x00"), 0)
	}
	a := b[0] >> 3
	samples := []int{480, 960, 1920, 2880}[a%4]
	if a >= 16 {
		samples = 120 << (a % 4)
	} else if a >= 12 {
		samples = 480 << (a % 2)
	}
	frames := []int{1, 2, 2, 0}[b[0]&3]
	if frames == 0 && len(b) > 1 {
		frames = int(b[1] & 63)
	}
	if frames == 0 || frames*samples > 5760 {
		return
	}
	if len(p.Marks) == 0 || t-p.last > 0.85 || p.Marks[len(p.Marks)-1].Round != r {
		p.Marks = append(p.Marks, Marker{t, p.Seconds, r, k})
	}
	p.last = t
	p.pos += uint64(frames * samples)
	p.Seconds = float64(p.pos) / 48000
	p.write(b, 0)
}
func decode(input io.Reader) (*Match, error) { return decodeContext(context.Background(), input) }
func decodeContext(ctx context.Context, input io.Reader) (*Match, error) {
	raw := bufio.NewReaderSize(input, 64<<10)
	head, _ := raw.Peek(4)
	var stream io.Reader = raw
	if len(head) >= 3 && string(head[:3]) == "BZh" {
		stream = bzip2.NewReader(raw)
	} else if len(head) >= 2 && head[0] == 31 && head[1] == 139 {
		z, e := gzip.NewReader(raw)
		if e != nil {
			return nil, e
		}
		defer z.Close()
		stream = z
	} else if string(head) == "\x28\xb5\x2f\xfd" {
		z, e := zstd.NewReader(raw, zstd.WithDecoderMaxMemory(512<<20), zstd.WithDecoderConcurrency(1))
		if e != nil {
			return nil, e
		}
		defer z.Close()
		stream = z
	}
	limited := &io.LimitedReader{R: stream, N: (4 << 30) + 1}
	in := bufio.NewReaderSize(limited, 64<<10)
	h, _ := in.Peek(8)
	if string(h) != "PBDEMS2\x00" {
		return nil, fmt.Errorf("Invalid CS2 demo (.dem, .dem.zst, .dem.bz2, .dem.gz).")
	}
	m := &Match{Players: map[string]*Player{}}
	// Bound outstanding messages independently of match length.
	config := dem.DefaultParserConfig
	config.MsgQueueBufferSize = 8192
	p := dem.NewParserWithConfig(in, config)
	defer p.Close()
	stopped := make(chan struct{})
	stop := context.AfterFunc(ctx, func() { defer close(stopped); p.Cancel() })
	defer func() {
		if !stop() {
			<-stopped
		}
	}()
	gs := p.GameState()
	get := func(id uint64) *Player {
		key := fmt.Sprint(id)
		v := m.Players[key]
		if v == nil {
			v = &Player{ID: key, Name: key, Slot: -1}
			m.Players[key] = v
		}
		return v
	}
	record(p, m, get)
	scan := func() {
		ct, tt := gs.TeamCounterTerrorists(), gs.TeamTerrorists()
		active := ct != nil && tt != nil && ct.Entity != nil && tt.Entity != nil && !gs.IsWarmupPeriod()
		if active {
			if ct.Score()+tt.Score() < m.CT+m.T {
				return
			}
			m.CT, m.T = ct.Score(), tt.Score()
			m.CTName, m.TName = ct.ClanName(), tt.ClanName()
		}

		for _, u := range gs.Participants().Playing() {
			if u.SteamID64 != 0 && !u.IsBot {
				v := get(u.SteamID64)
				v.Name = u.Name
				v.Slot = u.EntityID - 1
				if active && u.Entity != nil {
					v.K, v.D, v.A, v.Side = u.Kills(), u.Deaths(), u.Assists(), int(u.Team)
					if val, ok := u.Entity.PropertyValue("m_pActionTrackingServices.m_iDamage"); ok && val.Any != nil {
						v.Damage = val.Int()
					}
				}
			}
		}
	}
	p.RegisterEventHandler(func(e events.Kill) {
		if e.IsHeadshot && !gs.IsWarmupPeriod() && gs.IsMatchStarted() && e.Killer != nil && e.Victim != nil && e.Killer.Team != e.Victim.Team && e.Killer.SteamID64 != 0 {
			get(e.Killer.SteamID64).HS++
		}
	})
	p.RegisterEventHandler(func(events.FrameDone) {
		if gs.IngameTick()%128 == 0 {
			scan()
		}
	})
	p.RegisterNetMessageHandler(func(v *msg.CSVCMsg_ServerInfo) { m.Map = v.GetMapName() })
	p.RegisterEventHandler(func(e events.SayText2) {
		if strings.Contains(e.MsgName, "Cstrike_Chat_") && len(e.Params) > 1 {
			m.Chat = append(m.Chat, Line{Name: e.Params[0], Text: e.Params[1], Channel: chatChannel(e.MsgName), Round: gs.TotalRoundsPlayed() + 1, Tick: gs.IngameTick()})
		}
	})
	p.RegisterNetMessageHandler(func(v *msg.CSVCMsg_VoiceData) {
		b := v.GetAudio().GetVoiceData()
		if len(b) == 0 {
			return
		}
		id := v.GetXuid()
		format := v.GetAudio().GetFormat()
		if id == 0 && format == 0 && len(b) >= 8 {
			id = le.Uint64(b)
		}
		if id == 0 {
			for _, u := range gs.Participants().Playing() {
				if u.EntityID == int(v.GetEntity()) {
					id = u.SteamID64
				}
			}
		}
		if id == 0 {
			m.Skipped++
			return
		}
		q := get(id)
		t := p.CurrentTime().Seconds()
		if t == 0 && gs.IngameTick() > 0 {
			t = float64(gs.IngameTick()) / 64
		}
		r, k := gs.TotalRoundsPlayed()+1, gs.IngameTick()
		if format == 2 {
			q.add(b, t, r, k)
			return
		}
		if format != 0 || len(b) < 18 || b[11] != 6 {
			m.Skipped++
			return
		}
		l := int(le.Uint16(b[12:]))
		if l > len(b)-14 {
			m.Skipped++
			return
		}
		b = b[14 : 14+l]
		for len(b) >= 4 {
			n := int(le.Uint16(b))
			if n == 65535 || n == 0 {
				break
			}
			if n+4 > len(b) {
				m.Skipped++
				break
			}
			q.add(b[4:4+n], t, r, k)
			b = b[4+n:]
		}
	})
	if err := p.ParseToEnd(); err != nil {
		return nil, err
	}
	if ctx.Err() != nil {
		return nil, ctx.Err()
	}
	if _, err := io.Copy(io.Discard, in); err != nil {
		return nil, err
	}
	if limited.N <= 0 {
		return nil, fmt.Errorf("expanded-limit")
	}
	scan()
	alignChatRounds(m)
	for _, v := range m.Players {
		if v.seq > 0 {
			v.write(nil, 4)
		}
	}
	return m, nil
}
func main() {
	firstRun := setup()
	const port = "47831"
	const host = "localhost:" + port
	const url = "http://" + host + "/"
	l, e := net.Listen("tcp4", "127.0.0.1:"+port)
	if e != nil {
		fmt.Fprintln(os.Stderr, "DemoCue could not start on port "+port+". Close any other running copy or check whether another app is using the port.", e)
		if runtime.GOOS == "windows" {
			fmt.Println("Press Enter to exit.")
			bufio.NewReader(os.Stdin).ReadString('\n')
		}
		os.Exit(1)
	}
	// Keep session-scoped resources out of the address bar.
	if res, err := cleanMatches(custom().Days, true, time.Now()); err != nil {
		log.Print(err)
	} else if res.Count > 0 {
		log.Printf("Removed %d expired analyses", res.Count)
	}
	path := "/" + rand.Text() + "/"
	fmt.Println("DemoCue 1.0.0 Official Release | Close this window to exit.\n" + url)
	cleanupStaging(time.Now())
	var mu, sessionLock sync.Mutex
	var releases updateChecker
	models := newModelManager()
	speechSession, cancelSpeech := context.WithCancel(context.Background())
	defer func() { cancelSpeech(); streams.release("") }()

	mux := http.NewServeMux()
	mux.HandleFunc("/", func(w http.ResponseWriter, r *http.Request) {
		site := r.Header.Get("Sec-Fetch-Site")
		origin := r.Header.Get("Origin")
		if r.Host != host || (origin != "" && origin != "http://"+host) || (r.URL.Path != "/" && (site == "cross-site" || site == "same-site")) {
			http.Error(w, "Forbidden", 403)
			return
		}
		w.Header().Set("X-Content-Type-Options", "nosniff")
		w.Header().Set("X-Frame-Options", "DENY")
		w.Header().Set("Cache-Control", "no-store")
		w.Header().Set("Referrer-Policy", "no-referrer")
		w.Header().Set("Content-Security-Policy", "default-src 'self'; media-src 'self' blob:; style-src 'self' 'unsafe-inline'; script-src 'self' 'unsafe-inline'; frame-ancestors 'none'; base-uri 'self'; form-action 'none'; object-src 'none'; connect-src 'self' blob:")
		w.Header().Set("Cross-Origin-Resource-Policy", "same-origin")
		sessionLock.Lock()
		session := path
		life := speechSession
		sessionLock.Unlock()
		if r.URL.Path == "/" {
			if r.Method != "GET" && r.Method != "HEAD" {
				http.Error(w, "Method not allowed", 405)
				return
			}
			w.Header().Set("Content-Type", "text/html; charset=utf-8")
			mu.Lock()
			prefs := settings()
			showGuide := firstRun && r.Method == "GET" && r.URL.Query().Get("key") == ""
			if showGuide {
				firstRun = false
			}
			cpuName, memoryMiB := systemHardware()
			options, _ := json.Marshal(struct {
				CPUName                   string
				MemoryMiB                 uint64
				Custom                    Custom
				DefaultFolder             string
				Picker                    bool
				SpeechWorker, SpeechModel bool
				SpeechSmall, SpeechMedium bool
				CPUCount                  int
				ShowGuide                 bool
			}{cpuName, memoryMiB, custom(), downloadPath(), runtime.GOOS == "windows", speechAsset("whisper-cli.exe"), speechAsset("ggml-base.bin"), speechAsset("ggml-small.bin"), speechAsset("ggml-medium.bin"), runtime.NumCPU(), showGuide})
			mu.Unlock()
			lang := r.URL.Query().Get("lang")
			if lang == "sv" || lang == "en" {
				prefs.Lang = lang
			}
			html := english
			if prefs.Lang == "sv" {
				html = page
			}
			init, _ := json.Marshal(prefs)
			html = bytes.Replace(html, []byte("/*OPTIONS*/{}"), options, 1)
			html = bytes.Replace(html, []byte("SESSION_BASE"), []byte(session), 1)
			w.Write(bytes.Replace(html, []byte("/*PREFS*/{}"), init, 1))
			return
		}
		if !strings.HasPrefix(r.URL.Path, session) {
			http.NotFound(w, r)
			return
		}
		action := strings.TrimPrefix(r.URL.Path, session)
		if action == "license" && (r.Method == "GET" || r.Method == "HEAD") {
			w.Header().Set("Content-Type", "text/plain; charset=utf-8")
			fmt.Fprint(w, "DemoCue 1.0.0 Official Release — GPL-3.0-only\nDistributed without warranty. See Licenses/LICENSES.txt for third-party notices.\n\n")
			w.Write(licenseText)
			return
		}
		if action == "localmap" {
			localMap(w, r)
			return
		}
		if strings.HasPrefix(action, "ai96/") {
			b, e := engine.ReadFile(action)
			if e != nil {
				http.NotFound(w, r)
				return
			}
			w.Header().Set("Content-Security-Policy", "default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; connect-src 'self'")
			kind := "text/javascript"
			if strings.HasSuffix(action, ".wasm") {
				kind = "application/wasm"
			}
			w.Header().Set("Content-Type", kind)
			w.Write(b)
			return
		}
		if action == "smart.js" || action == "history.js" || action == "import.js" || action == "finder.js" || action == "three.module.min.js" || action == "scene.js" || action == "motion.mjs" || action == "s2.mjs" || action == "mapworker.mjs" {
			w.Header().Set("Content-Type", "text/javascript; charset=utf-8")
			b, _ := engine.ReadFile(action)
			w.Write(b)
			return
		}
		if action == "replay.js" {
			w.Header().Set("Content-Type", "text/javascript; charset=utf-8")
			w.Write(roundScript)
			w.Write(analyticsScript)
			w.Write(mp4Script)
			combined := bytes.Replace(script, []byte("/*CUSTOM*/"), customUI, 1)
			combined = bytes.Replace(combined, []byte("/*HELP*/"), helpScript, 1)
			combined = bytes.Replace(combined, []byte("/*STUDY*/"), studyUI, 1)
			combined = bytes.Replace(combined, []byte("/*DIRECTOR*/"), directorUI, 1)
			combined = bytes.Replace(combined, []byte("/*CAMERA*/"), cameraUI, 1)
			combined = bytes.Replace(combined, []byte("/*PROFILES*/"), profileUI, 1)
			combined = bytes.Replace(combined, []byte("/*COMPARE*/"), comparisonUI, 1)
			combined = bytes.Replace(combined, []byte("/*MATCHNAV*/"), bytes.Join([][]byte{afkScript, matchNav}, []byte("\n")), 1)
			combined = bytes.Replace(combined, []byte("/*NATIVE*/"), nativeUI, 1)
			combined = bytes.Replace(combined, []byte("/*SPEECH*/"), bytes.Join([][]byte{reviewScript, speechScript}, []byte("\n")), 1)
			combined = bytes.Replace(combined, []byte("/*REPORT*/"), reportScript, 1)
			w.Write(bytes.Replace(bytes.Replace(combined, []byte("/*CLIP*/"), clipScript, 1), []byte("/*ANALYTICS*/"), analysisUI, 1))
			return
		}
		if action == "replay.css" {
			w.Header().Set("Content-Type", "text/css")
			w.Write(style)
			return
		}
		if action == "logo.svg" {
			w.Header().Set("Content-Type", "image/svg+xml")
			w.Write(logo)
			return
		}
		if strings.HasPrefix(action, "voice/") {
			key := r.URL.Query().Get("key")
			id := strings.TrimPrefix(action, "voice/")
			if valid.MatchString(key) && playerID.MatchString(id) {
				w.Header().Set("Content-Type", "audio/ogg")
				http.ServeFile(w, r, filepath.Join(root, key, id+".ogg"))
				return
			}
			http.NotFound(w, r)
			return
		}
		if r.Method != "POST" || r.Header.Get("X-DemoCue") != "1" {
			http.Error(w, "Forbidden", 403)
			return
		}
		id := r.URL.Query().Get("job")
		if action == "import-progress" {
			w.Header().Set("Content-Type", "application/json")
			if j, ok := imports.Load(session + id); ok {
				j.(*importJob).progress(w, r.URL.Query().Get("stop") == "1")
			} else {
				w.Write([]byte("null"))
			}
			return
		}
		importing := action == "download" || action == "parse" || action == "reuse"
		if importing && id != "" {
			if !valid.MatchString(id) {
				http.Error(w, "job", 400)
				return
			}
			ctx, cancel := context.WithCancel(r.Context())
			defer cancel()
			j := &importJob{Phase: "wait", cancel: cancel}
			if _, exists := imports.LoadOrStore(session+id, j); exists {
				http.Error(w, "busy", 409)
				return
			}
			defer imports.Delete(session + id)
			r = r.WithContext(context.WithValue(ctx, jobKey{}, j))
		}
		if action == "context-file" {
			models.serveText(w, r)
			return
		}
		if action == "models" {
			models.serve(w, r, life)
			return
		}
		if action == "check-release" {
			w.Header().Set("Content-Type", "application/json")
			w.Header().Set("Cache-Control", "no-store")
			json.NewEncoder(w).Encode(releases.check(r.Context(), r.URL.Query().Get("manual") != "1"))
			return
		}
		if action == "gpu-monitor" {
			serveMonitor(w, r)
			return
		}
		if action == "transcribe" {
			ctx, cancel := context.WithCancel(r.Context())
			defer cancel()
			stop := context.AfterFunc(life, cancel)
			defer stop()
			serveSpeech(w, r.WithContext(ctx))
			return
		}
		mu.Lock()
		defer mu.Unlock()
		defer func() {
			if recover() != nil {
				if r.Context().Err() != nil {
					http.Error(w, "cancel", 409)
				} else {
					http.Error(w, "invalid-demo", 400)
				}
			}
		}()
		if session != path {
			http.Error(w, "Reload DemoCue", 403)
			return
		}
		if r.Context().Err() != nil {
			http.Error(w, "cancel", 409)
			return
		}
		result, err := handle(action, w, r)
		if action == "open" && result == nil && err == nil {
			return
		}
		if action == "erase-data" && err == nil {
			// Reject queued writes from stale tabs, even if a locked file remains.
			sessionLock.Lock()
			cancelSpeech()
			streams.release("")
			speechSession, cancelSpeech = context.WithCancel(context.Background())
			path = "/" + rand.Text() + "/"
			sessionLock.Unlock()
		}
		if err != nil {
			if importing && r.Context().Err() != nil {
				http.Error(w, "cancel", 409)
			} else {
				http.Error(w, err.Error(), 400)
			}
			return
		}
		w.Header().Set("Content-Type", "application/json")
		if m, ok := result.(*Match); ok && m != nil && len(m.encoded) > 0 {
			w.Write(m.encoded)
			return
		}
		json.NewEncoder(w).Encode(result)
	})
	if runtime.GOOS == "windows" {
		exec.Command("rundll32.exe", "url.dll,FileProtocolHandler", url).Start()
	}
	log.Fatal(http.Serve(l, mux))
}
