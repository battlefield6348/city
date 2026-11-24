package kitchen

import (
	"testing"
	"time"
)

func TestStagingTwoFixedSlotsSelectableByPlayers(t *testing.T) {
	r := NewKitchenRoom()
	for _, id := range []string{"A", "B", "C"} {
		if !r.join(id, id) {
			t.Fatalf("join %s failed", id)
		}
	}
	now := time.Date(2026, 11, 22, 11, 0, 0, 0, time.UTC)
	takeAndStage := func(id, ingredient, slot string) {
		pos := kitchenFoodBins[ingredient]
		move3d(t, r, id, pos[0], pos[1], now)
		must3D(t, r, id, "take", ingredient, "", 0, 0, now)
		move3d(t, r, id, -1.88, .98, now)
		must3D(t, r, id, "staging", "", slot, 0, 0, now)
	}
	takeAndStage("A", "cheese", "0")
	takeAndStage("B", "tomato", "1")
	initial := r.Snapshot(now)
	if initial.Staging[0] == nil || initial.Staging[0].Kind != "cheese" || initial.Staging[1] == nil || initial.Staging[1].Kind != "tomato" {
		t.Fatalf("two fixed slots incorrect: %+v", initial.Staging)
	}
	move3d(t, r, "C", -1.88, .98, now)
	if _, err := r.Apply("C", "c-empty-blocked", "staging", "", "not-a-slot", 0, 0, 0, now); err == nil {
		t.Fatal("invalid slot must be rejected")
	}
	// Select left explicitly, even though the right ingredient was placed later.
	must3D(t, r, "C", "staging", "", "0", 0, 0, now)
	state := r.Snapshot(now)
	if state.Staging[0] != nil || state.Staging[1] == nil || state.Staging[1].Kind != "tomato" {
		t.Fatalf("picking left moved/removed right: %+v", state.Staging)
	}
	if r.players["C"].Hand == nil || r.players["C"].Hand.Kind != "cheese" {
		t.Fatal("did not pick the explicitly selected left item")
	}
	// Empty left slot refuses to take and does not silently fall back to right.
	if _, err := r.Apply("A", "a-empty", "staging", "", "0", 0, 0, 0, now); err == nil {
		t.Fatal("empty left slot should refuse pickup")
	}
	// Another player may pick up the right slot independently.
	must3D(t, r, "A", "staging", "", "1", 0, 0, now.Add(4*time.Millisecond))
	if r.players["A"].Hand == nil || r.players["A"].Hand.Kind != "tomato" {
		t.Fatal("right slot pickup returned the wrong ingredient")
	}
	state = r.Snapshot(now)
	if state.Staging[0] != nil || state.Staging[1] != nil {
		t.Fatalf("slots should both be empty: %+v", state.Staging)
	}
}
