package main

import (
	"context"
	"encoding/csv"
	"encoding/json"
	"math"
	"net/http"
	"strconv"
	"strings"
	"sync"
	"sync/atomic"
	"time"
)

// This PID is only a local selector for adapter counters. Never take a PID,
// counter path or executable from the browser.
var gpuWorker atomic.Int64

type cardSample struct {
	Name              string
	Load, Used, Total *int
}

func counter(s string, max int) *int {
	n, err := strconv.Atoi(strings.TrimSpace(s))
	if err != nil || n < 0 || n > max {
		return nil
	}
	return &n
}
func readCards(data []byte) []cardSample {
	var cards []cardSample
	reader := csv.NewReader(strings.NewReader(string(data)))
	reader.TrimLeadingSpace = true
	reader.FieldsPerRecord = 4
	rows, err := reader.ReadAll()
	if err != nil {
		return nil
	}
	for _, r := range rows {
		name := strings.TrimSpace(r[0])
		if name == "" || len(name) > 160 {
			continue
		}
		c := cardSample{name, counter(r[1], 100), counter(r[2], 1<<22), counter(r[3], 1<<22)}
		if c.Total != nil && (*c.Total == 0 || c.Used != nil && *c.Used > *c.Total) {
			c.Used = nil
			c.Total = nil
		}
		if c.Load != nil || c.Used != nil {
			cards = append(cards, c)
		}
	}
	return cards
}

// Windows engine counters are per process. Sum each physical engine across
// processes, then take the busiest engine on the adapter running Whisper.
func windowsCard(pid int64, engines, memory map[string]float64) []cardSample {
	prefix := "pid_" + strconv.FormatInt(pid, 10) + "_"
	adapter := ""
	loads := map[string]float64{}
	for instance, value := range engines {
		_, key, ok := strings.Cut(instance, "_luid_")
		id, _, valid := strings.Cut(key, "_eng_")
		if !ok || !valid || id == "" || math.IsNaN(value) || math.IsInf(value, 0) || value < 0 {
			continue
		}
		if strings.HasPrefix(instance, prefix) {
			if adapter != "" && adapter != id {
				return nil
			}
			adapter = id
		}
		loads[key] += value
	}
	if adapter == "" {
		return nil
	}
	peak := 0.
	for k, v := range loads {
		if strings.HasPrefix(k, adapter+"_eng_") {
			peak = math.Max(peak, v)
		}
	}
	pct := int(math.Round(math.Min(100, peak)))
	card := cardSample{Load: &pct}
	if b, ok := memory["luid_"+adapter]; ok && b >= 0 && b <= 1<<42 {
		m := int(math.Round(b / (1 << 20)))
		card.Used = &m
	}
	return []cardSample{card}
}

var monitorGate struct {
	sync.Mutex
	next time.Time
}

func serveMonitor(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Cache-Control", "no-store")
	w.Header().Set("Content-Type", "application/json")
	if !monitorGate.TryLock() {
		w.WriteHeader(204)
		return
	}
	defer monitorGate.Unlock()
	if time.Now().Before(monitorGate.next) {
		w.WriteHeader(204)
		return
	}
	monitorGate.next = time.Now().Add(1500 * time.Millisecond)
	ctx, cancel := context.WithTimeout(r.Context(), 2*time.Second)
	defer cancel()
	samples := systemCards(ctx, r.URL.Query().Get("vendor") == "nvidia")
	json.NewEncoder(w).Encode(samples)
}
