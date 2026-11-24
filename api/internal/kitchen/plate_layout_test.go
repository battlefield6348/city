package kitchen

import (
	"testing"
	"time"
)

// Regression: before v2.15 every order used one broad server-side plate
// interaction area, even when its real dish was on a different part of island.
func Test3DPlatingRequiresOwnOrderSlot(t *testing.T) {
	r := NewKitchenRoom()
	if !r.join("A", "A") {
		t.Fatal("join")
	}
	now := time.Date(2026, 11, 22, 8, 0, 0, 0, time.UTC)
	positions := []struct {
		x                   float64
		kind, stage, recipe string
	}{
		{.10, "lettuce", "chopped", "salad"},
		{.95, "bun", "raw", "burger"},
		{1.80, "cheese", "raw", "cheeseburger"},
	}
	for i, spot := range positions {
		must3D(t, r, "A", "select", spot.recipe, "", 0, 0, now.Add(time.Duration(i*4)*time.Millisecond))
		r.mu.Lock()
		r.players["A"].Hand = &Item{Kind: spot.kind, Stage: spot.stage}
		r.mu.Unlock()
		// A player standing at the previous slot cannot interact with this one.
		wrongX := -1.0
		if i > 0 {
			wrongX = positions[i-1].x
		}
		move3d(t, r, "A", wrongX, .76, now)
		if _, err := r.Apply("A", "wrong-slot-"+spot.recipe, "plate", "", "", 0, 0, 0, now.Add(time.Duration(i*4+1)*time.Millisecond)); err == nil {
			t.Fatalf("slot %d accepted plating at x=%f", i, wrongX)
		}
		move3d(t, r, "A", spot.x, .76, now)
		must3D(t, r, "A", "plate", "", "", 0, 0, now.Add(time.Duration(i*4+2)*time.Millisecond))
	}
	snapshot := r.Snapshot(now.Add(time.Second))
	for i, s := range snapshot.Plates {
		if len(s.Items) != 1 {
			t.Fatalf("slot %d lost its separate plate: %+v", i, s)
		}
	}
}
