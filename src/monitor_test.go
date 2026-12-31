package main

import "testing"

func TestCardSamples(t *testing.T) {
	cards := readCards([]byte("NVIDIA GeForce RTX 3050, 0, 1024, 8192\r\nNVIDIA B, [N/A], 256, 4096\n"))
	if len(cards) != 2 || *cards[0].Load != 0 || *cards[0].Used != 1024 || *cards[0].Total != 8192 || cards[1].Load != nil {
		t.Fatal(cards)
	}
	for _, s := range []string{"broken", "x, 101, 2, 1", "x, -1, N/A, 8192"} {
		if len(readCards([]byte(s))) != 0 {
			t.Fatal(s)
		}
	}
	engines := map[string]float64{"pid_42_luid_A_eng_1_engtype_Compute": 33, "pid_71_luid_A_eng_1_engtype_Compute": 40, "pid_42_luid_A_eng_2_engtype_Copy": 15, "pid_421_luid_B_eng_2_engtype_Copy": 97}
	cards = windowsCard(42, engines, map[string]float64{"luid_A": 256 << 20})
	if len(cards) != 1 || *cards[0].Load != 73 || *cards[0].Used != 256 || cards[0].Total != nil {
		t.Fatal(cards)
	}
	if windowsCard(4, engines, nil) != nil {
		t.Fatal("wrong PID")
	}
	engines["pid_42_luid_B_eng_1_engtype_Compute"] = 1
	if windowsCard(42, engines, nil) != nil {
		t.Fatal("ambiguous GPU")
	}
}
