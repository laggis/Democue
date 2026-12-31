package main

import (
	"sort"
	"strings"
)

// SayText2.IsChatAll is not populated for CS2 by the bundled parser.
func chatChannel(name string) string {
	switch strings.TrimPrefix(name, "#") {
	case "Cstrike_Chat_All", "Cstrike_Chat_AllDead", "Cstrike_Chat_AllSpec":
		return "all"
	case "Cstrike_Chat_T_Loc", "Cstrike_Chat_CT_Loc", "Cstrike_Chat_T_Dead", "Cstrike_Chat_CT_Dead", "Cstrike_Chat_T", "Cstrike_Chat_CT":
		return "team"
	}
	return "unknown"
}
func legacyChat(chat []Line) bool {
	for _, line := range chat {
		if line.Channel == "" {
			return true
		}
	}
	return false
}

// The score counter advances at round end, before the next round starts.
func alignChatRounds(m *Match) {
	if m.Replay == nil {
		return
	}
	stages := m.Replay.Rounds
	for i, r := range stages {
		if r.Num <= 0 || i > 0 && r.Start <= stages[i-1].Start {
			return
		}
	}
	for i, l := range m.Chat {
		n := sort.Search(len(stages), func(j int) bool { return stages[j].Start > l.Tick })
		if n > 0 {
			m.Chat[i].Round = stages[n-1].Num
		}
	}
}
