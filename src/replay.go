package main

import (
	"fmt"
	dem "github.com/markus-wa/demoinfocs-golang/v5/pkg/demoinfocs"
	"github.com/markus-wa/demoinfocs-golang/v5/pkg/demoinfocs/common"
	"github.com/markus-wa/demoinfocs-golang/v5/pkg/demoinfocs/events"
	"math"
)

// Frame rows begin with the server tick, followed by one 7-value group
// per living player: index, X, Y, Z, side, health, view yaw.
type Hit struct {
	Tick, Damage int
	ID           string
}
type Incident struct {
	ActorID, TargetID, AssistID string
	ActorSide, TargetSide       int
	Item                        string
	Wall, NoScope, Flash        bool
	Tick                        int
	Kind, Actor, Target, Site   string
	HS                          bool
}
type Loadout struct {
	Crouch  bool `json:",omitempty"`
	Air     bool `json:",omitempty"`
	Tick    int
	Active  string
	Utility int
}
type PlayerActivity struct {
	Tick     int
	ID, Kind string
}
type Replay struct {
	Activity []PlayerActivity `json:",omitempty"`
	Actions  []UtilityAction
	Hits     []Hit
	Gear     [][]Loadout
	Version  int
	Events   []Incident
	Economy  [][]int
	Rate     float64
	IDs      []string
	Frames   [][]int
	Rounds   []Stage
	Places   map[string][3]int
}
type Stage struct {
	Num, Start, Live, End, Winner int
	Score                         *[2]int
}

const replayVersion = 8

func record(p dem.Parser, m *Match, get func(uint64) *Player) {
	gs := p.GameState()
	r := &Replay{Version: replayVersion, Rate: 64, Places: make(map[string][3]int)}
	recordUtility(p, r)
	activity := func(u *common.Player, kind string) {
		if u == nil || u.IsBot || u.SteamID64 == 0 || gs.IsWarmupPeriod() || !gs.IsMatchStarted() {
			return
		}
		r.Activity = append(r.Activity, PlayerActivity{gs.IngameTick(), fmt.Sprint(u.SteamID64), kind})
	}
	p.RegisterEventHandler(func(e events.WeaponFire) { activity(e.Shooter, "shot") })
	p.RegisterEventHandler(func(e events.PlayerDisconnected) { activity(e.Player, "disconnect") })
	type openingState struct {
		pitch           float32
		active, offline bool
	}
	opening := make(map[uint64]*openingState)
	slots := make(map[uint64]int)
	last := -100
	lastMoney := -100
	add := func(kind string, actor, target *common.Player, site events.Bombsite, hs bool) {
		if gs.IsWarmupPeriod() || !gs.IsMatchStarted() {
			return
		}
		i := Incident{Tick: gs.IngameTick(), Kind: kind, HS: hs}
		if actor != nil {
			i.Actor = actor.Name
			if actor.SteamID64 != 0 {
				i.ActorID = fmt.Sprint(actor.SteamID64)
			}
			i.ActorSide = int(actor.Team)
		}
		if target != nil {
			i.Target = target.Name
			if target.SteamID64 != 0 {
				i.TargetID = fmt.Sprint(target.SteamID64)
			}
			i.TargetSide = int(target.Team)
		}
		if site == events.BombsiteA || site == events.BombsiteB {
			i.Site = string(site)
		}
		r.Events = append(r.Events, i)
	}
	p.RegisterEventHandler(func(e events.PlayerHurt) {
		a, b := e.Attacker, e.Player
		if gs.IsWarmupPeriod() || !gs.IsMatchStarted() || a == nil || b == nil || a.SteamID64 == 0 || a.Team == b.Team || a.Team < 2 || b.Team < 2 || e.HealthDamageTaken <= 0 {
			return
		}
		r.Hits = append(r.Hits, Hit{gs.IngameTick(), e.HealthDamageTaken, fmt.Sprint(a.SteamID64)})
	})
	p.RegisterEventHandler(func(e events.Kill) {
		n := len(r.Events)
		add("kill", e.Killer, e.Victim, 0, e.IsHeadshot)
		if len(r.Events) > n {
			i := &r.Events[n]
			i.Wall = e.IsWallBang()
			i.NoScope = e.NoScope
			i.Flash = e.AssistedFlash
			if a := e.Assister; a != nil && a.SteamID64 != 0 && int(a.Team) == i.ActorSide && i.ActorSide != i.TargetSide {
				i.AssistID = fmt.Sprint(a.SteamID64)
			}
			if e.Weapon != nil {
				i.Item = e.Weapon.String()
			}
		}
	})
	p.RegisterEventHandler(func(e events.BombPlanted) { add("plant", e.Player, nil, e.Site, false) })
	p.RegisterEventHandler(func(e events.BombDefused) { add("defuse", e.Player, nil, e.Site, false) })
	p.RegisterEventHandler(func(e events.BombExplode) { add("explode", nil, nil, e.Site, false) })
	var stage *Stage
	start := func() {
		k := gs.IngameTick()
		if k < 0 || gs.IsWarmupPeriod() || !gs.IsMatchStarted() {
			return
		}
		if stage != nil && stage.Start == k {
			return
		}
		r.Rounds = append(r.Rounds, Stage{Num: gs.TotalRoundsPlayed() + 1, Start: k})
		stage = &r.Rounds[len(r.Rounds)-1]
		clear(opening)
		lastMoney = -100
		ct, t := gs.TeamCounterTerrorists(), gs.TeamTerrorists()
		if ct != nil && t != nil && ct.Entity != nil && t.Entity != nil {
			stage.Score = &[2]int{ct.Score(), t.Score()}
		}
	}
	p.RegisterEventHandler(func(events.RoundStart) { start() })
	p.RegisterEventHandler(func(e events.RoundEnd) {
		if stage != nil {
			stage.End = gs.IngameTick()
			stage.Winner = int(e.Winner)
		}
	})
	p.RegisterEventHandler(func(events.FrameDone) {
		k := gs.IngameTick()
		if k < 0 || k-last < 8 || gs.IsWarmupPeriod() || !gs.IsMatchStarted() {
			return
		}
		if stage == nil || (stage.End > 0 && gs.IsFreezetimePeriod() && k > stage.End) {
			start()
		}
		if stage == nil {
			return
		}
		if stage.Live == 0 && !gs.IsFreezetimePeriod() {
			stage.Live = k
		}
		last = k
		f := make([]int, 1, 71)
		f[0] = k
		var money []int
		snapshot := k-lastMoney >= int(r.Rate/2)
		if snapshot {
			money = make([]int, 1, 31)
			money[0] = k
		}
		for _, u := range gs.Participants().Playing() {
			if u == nil || u.IsBot || u.SteamID64 == 0 || u.Entity == nil || u.PlayerPawnEntity() == nil {
				continue
			}
			row, place, alive := samplePlayer(u)
			if !alive {
				continue
			}
			if stage.Live > 0 && stage.End == 0 && float64(k-stage.Live) <= 45*r.Rate {
				state := opening[u.SteamID64]
				if state == nil {
					state = &openingState{pitch: openingPitch(u)}
					opening[u.SteamID64] = state
				}
				if !u.IsConnected && !state.offline {
					activity(u, "disconnect")
					state.offline = true
				}
				if !state.active && openingAim(u, state.pitch) {
					activity(u, "aim")
					state.active = true
				}
			}
			idx, ok := slots[u.SteamID64]
			if !ok {
				idx = len(r.IDs)
				slots[u.SteamID64] = idx
				r.IDs = append(r.IDs, fmt.Sprint(u.SteamID64))
				r.Gear = append(r.Gear, nil)
				get(u.SteamID64).Name = u.Name
			}
			gear := loadout(u, k)
			gear.Crouch = crouch(u)
			gear.Air = airborne(u)
			history := r.Gear[idx]
			if len(history) == 0 || history[len(history)-1].Air != gear.Air || history[len(history)-1].Crouch != gear.Crouch || history[len(history)-1].Tick < stage.Start || history[len(history)-1].Active != gear.Active || history[len(history)-1].Utility != gear.Utility {
				r.Gear[idx] = append(history, gear)
			}
			if snapshot {
				if cash, value, ok := economy(u); ok {
					money = append(money, idx, cash, value)
				}
			}
			f = append(f, idx)
			f = append(f, row[:]...)
			if place != "" && place != "Unknown" {
				a := r.Places[place]
				r.Places[place] = [3]int{a[0] + row[0], a[1] + row[1], a[2] + 1}
			}
		}
		if len(money) > 1 {
			r.Economy = append(r.Economy, money)
			lastMoney = k
		}
		if len(f) > 1 {
			if rate := p.TickRate(); rate > 0 && rate < 1024 {
				r.Rate = rate
			}
			r.Frames = append(r.Frames, f)
			m.Replay = r
		}
	})
}
func samplePlayer(u *common.Player) (row [6]int, place string, alive bool) {
	// A demo from another build may omit an optional pawn property.
	defer func() { _ = recover() }()
	hp := u.Health()
	if hp <= 0 {
		return row, "", false
	}
	v := u.Position()
	if (v.X == 0 && v.Y == 0) || math.Abs(v.X) > 32768 || math.Abs(v.Y) > 32768 || math.IsNaN(v.X+v.Y) {
		return row, "", false
	}
	row = [6]int{int(math.Round(v.X)), int(math.Round(v.Y)), int(math.Round(v.Z)), int(u.Team), hp, 0}
	alive = true
	row[5] = int(u.ViewDirectionX())
	place = u.LastPlaceName()
	return
}

func economy(u *common.Player) (cash, value int, ok bool) {
	defer func() { _ = recover() }()
	return u.Money(), u.EquipmentValueCurrent(), true
}

// Bit flags: smoke, flash, second flash, HE, molotov, incendiary, decoy.
func loadout(u *common.Player, k int) (out Loadout) {
	out.Tick = k
	defer func() { _ = recover() }()
	if a := u.ActiveWeapon(); a != nil && a.Type != common.EqUnknown {
		out.Active = a.String()
	}
	for _, w := range u.Inventory {
		if w == nil {
			continue
		}
		switch w.Type {
		case common.EqSmoke:
			out.Utility |= 1
		case common.EqFlash:
			out.Utility |= 2
		case common.EqHE:
			out.Utility |= 8
		case common.EqMolotov:
			out.Utility |= 16
		case common.EqIncendiary:
			out.Utility |= 32
		case common.EqDecoy:
			out.Utility |= 64
		}
	}
	if u.FlashbangCount() >= 2 {
		out.Utility |= 6
	}
	return
}

func crouch(u *common.Player) (duck bool) {
	defer func() { _ = recover() }()
	return u.IsDucking()
}

func airborne(u *common.Player) (air bool) {
	defer func() { _ = recover() }()
	return u.IsAirborne()
}

// Optional CS2 pawn properties should never interrupt replay extraction.
func openingPitch(u *common.Player) (v float32) {
	defer func() { _ = recover() }()
	return u.ViewDirectionY()
}
func openingAim(u *common.Player, initial float32) (active bool) {
	defer func() { _ = recover() }()
	delta := math.Remainder(float64(openingPitch(u)-initial), 360)
	return math.Abs(delta) >= 12 || u.IsScoped()
}
