package main

import (
	"path/filepath"
	"strings"
	"testing"
)

func TestChatRoundBoundaries(t *testing.T) {
	for key, want := range map[string]string{"Cstrike_Chat_All": "all", "#Cstrike_Chat_AllDead": "all", "Cstrike_Chat_AllSpec": "all", "Cstrike_Chat_CT_Loc": "team", "Cstrike_Chat_T_Dead": "team", "Cstrike_Chat_Unknown": "unknown"} {
		if chatChannel(key) != want {
			t.Fatal(key)
		}
	}
	m := &Match{Replay: &Replay{Rounds: []Stage{{Num: 16, Start: 109000, End: 110450}, {Num: 17, Start: 110570}}}, Chat: []Line{{Round: 1, Tick: 100}, {Round: 17, Tick: 110569}, {Round: 17, Tick: 110570}}}
	alignChatRounds(m)
	if m.Chat[0].Round != 1 || m.Chat[1].Round != 16 || m.Chat[1].Tick != 110569 || m.Chat[2].Round != 17 {
		t.Fatal(m.Chat)
	}
}
func TestUpgradeChatChannel(t *testing.T) {
	previous := root
	root = t.TempDir()
	defer func() { root = previous }()
	key := strings.Repeat("a", 64)
	m := &Match{Key: key, Replay: &Replay{Version: replayVersion, Frames: [][]int{{1, 0, 1, 1, 1, 2, 100, 0}}}, Players: map[string]*Player{"10": {ID: "10"}}, Chat: []Line{{Name: "Example", Text: "test", Tick: 110569, Round: 17}}}
	if err := cache(m, "one.dem"); err != nil {
		t.Fatal(err)
	}
	if err := write(filepath.Join(root, key, "state.json"), State{Star: true, Note: "keep"}); err != nil {
		t.Fatal(err)
	}
	if reusableMatch(key) != nil {
		t.Fatal("skipped chat upgrade")
	}
	m.Chat[0].Channel = "team"
	if err := cache(m, "one.dem"); err != nil {
		t.Fatal(err)
	}
	restored := reusableMatch(key)
	if restored == nil || !restored.Star || restored.Note != "keep" || restored.Chat[0].Channel != "team" || restored.Chat[0].Tick != 110569 {
		t.Fatal(restored)
	}
}
