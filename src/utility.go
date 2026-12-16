package main

import (
	"fmt"
	dem "github.com/markus-wa/demoinfocs-golang/v5/pkg/demoinfocs"
	"github.com/markus-wa/demoinfocs-golang/v5/pkg/demoinfocs/common"
	"github.com/markus-wa/demoinfocs-golang/v5/pkg/demoinfocs/events"
	"math"
)

// These are demo events, separate from the kill feed and sampled inventory.
type UtilityAction struct {
	Tick           int
	ID, Kind, Type string
	Target         string `json:",omitempty"`
	Relation       string `json:",omitempty"`
	Amount         int    `json:",omitempty"` // HP lost or recorded flash milliseconds
}

func utilityType(kind common.EquipmentType, fallback string) string {
	switch kind {
	case common.EqHE:
		return "he"
	case common.EqFlash:
		return "flash"
	case common.EqSmoke:
		return "smoke"
	case common.EqIncendiary, common.EqMolotov:
		return "fire"
	case common.EqDecoy:
		return "decoy"
	}
	switch fallback {
	case "hegrenade", "CHEGrenadeProjectile":
		return "he"
	case "flashbang", "CFlashbangProjectile":
		return "flash"
	case "smokegrenade", "CSmokeGrenadeProjectile":
		return "smoke"
	case "inferno", "incgrenade", "molotov", "CMolotovProjectile":
		return "fire"
	case "decoy", "CDecoyProjectile":
		return "decoy"
	}
	return ""
}

func recordUtility(p dem.Parser, r *Replay) {
	gs := p.GameState()
	add := func(u, v *common.Player, kind, typ string, amount int) {
		if u == nil || u.SteamID64 == 0 || u.Team < 2 || gs.IsWarmupPeriod() || !gs.IsMatchStarted() {
			return
		}
		a := UtilityAction{Tick: gs.IngameTick(), ID: fmt.Sprint(u.SteamID64), Kind: kind, Type: typ, Amount: amount}
		if v != nil {
			if v.Team < 2 {
				return
			}
			if v.SteamID64 != 0 {
				a.Target = fmt.Sprint(v.SteamID64)
			}
			switch {
			case v == u || a.Target == a.ID:
				a.Relation = "self"
			case u.Team == v.Team:
				a.Relation = "team"
			default:
				a.Relation = "enemy"
			}
		}
		r.Actions = append(r.Actions, a)
	}
	p.RegisterEventHandler(func(e events.GrenadeProjectileThrow) {
		g := e.Projectile
		if g == nil {
			return
		}
		typ := ""
		if g.WeaponInstance != nil {
			typ = utilityType(g.WeaponInstance.Type, "")
		}
		if typ == "" && g.Entity != nil && g.Entity.ServerClass() != nil {
			typ = utilityType(common.EqUnknown, g.Entity.ServerClass().Name())
		}
		if typ == "" {
			typ = "unknown"
		}
		add(g.Thrower, nil, "throw", typ, 0)
	})
	p.RegisterEventHandler(func(e events.PlayerFlashed) {
		if e.Player == nil {
			return
		}
		ms := float64(e.Player.FlashDuration) * 1000
		if math.IsNaN(ms) || ms < 0 || ms > 60000 {
			ms = 0
		}
		add(e.Attacker, e.Player, "blind", "flash", int(math.Round(ms)))
	})
	p.RegisterEventHandler(func(e events.PlayerHurt) {
		if e.Player == nil || e.Attacker == nil || e.Attacker.Team == e.Player.Team || e.HealthDamageTaken <= 0 {
			return
		}
		eq := common.EqUnknown
		if e.Weapon != nil {
			eq = e.Weapon.Type
		}
		typ := utilityType(eq, e.WeaponString)
		if typ != "" {
			add(e.Attacker, e.Player, "damage", typ, e.HealthDamageTaken)
		}
	})
}
