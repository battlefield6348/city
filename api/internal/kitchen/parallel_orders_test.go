package kitchen

import (
	"testing"
	"time"
)

func Test3DPlayersUseIndependentOrdersAndPlates(t *testing.T) {
	now := time.Date(2026, 11, 22, 6, 0, 0, 0, time.UTC)
	r := NewKitchenRoom()
	r.join("A", "A")
	r.join("B", "B")
	// Player A is preparing salad; B is preparing burger at the same bench.
	move3d(t, r, "A", .10, .76, now)
	move3d(t, r, "B", .95, .76, now)
	r.mu.Lock()
	r.players["A"].Hand = &Item{Kind: "lettuce", Stage: "chopped"}
	r.mu.Unlock()
	must3D(t, r, "A", "plate", "", "", 0, 0, now.Add(time.Millisecond))
	must3D(t, r, "B", "select", "burger", "", 0, 0, now.Add(2*time.Millisecond))
	r.mu.Lock()
	r.players["B"].Hand = &Item{Kind: "bun", Stage: "raw"}
	r.mu.Unlock()
	must3D(t, r, "B", "plate", "", "", 0, 0, now.Add(3*time.Millisecond))
	state := r.Snapshot(now.Add(4 * time.Millisecond))
	if len(state.Plates) != 3 || len(state.Plates[0].Items) != 1 || len(state.Plates[1].Items) != 1 || state.Clean != 1 {
		t.Fatalf("separate order plates not preserved: %+v", state)
	}
	players := map[string]int{}
	for _, p := range state.Players {
		players[p.ID] = p.SelectedOrder
	}
	if players["A"] != 0 || players["B"] != 1 {
		t.Fatalf("selection leaked between teammates: %+v", players)
	}
	// Finish and serve the salad without touching the bun left on burger plate.
	r.mu.Lock()
	r.players["A"].Hand = &Item{Kind: "tomato", Stage: "chopped"}
	r.mu.Unlock()
	must3D(t, r, "A", "plate", "", "", 0, 0, now.Add(5*time.Millisecond))
	must3D(t, r, "A", "assemble_start", "", "", 0, 0, now.Add(6*time.Millisecond))
	must3D(t, r, "A", "assemble_finish", "", "", 0, 0, now.Add(1206*time.Millisecond))
	must3D(t, r, "A", "pickup_plate", "", "", 0, 0, now.Add(1207*time.Millisecond))
	move3d(t, r, "A", 2.9, 2.95, now)
	must3D(t, r, "A", "serve", "", "", 0, 0, now.Add(7*time.Millisecond))
	state = r.Snapshot(now.Add(8 * time.Millisecond))
	if state.Completed != 1 || len(state.Plates[0].Items) != 0 || len(state.Plates[1].Items) != 1 || state.Plates[1].Items[0].Kind != "bun" {
		t.Fatalf("serving salad erased burger work: %+v", state)
	}
	// A may help B by choosing the burger; changing A's goal must not alter B's selection.
	must3D(t, r, "A", "select", "burger", "", 0, 0, now.Add(9*time.Millisecond))
	state = r.Snapshot(now.Add(10 * time.Millisecond))
	if len(state.Plates[1].Items) != 1 {
		t.Fatal("switching erased order progress")
	}
}

func Test3DOrderTimeoutOnlyRemovesItsPlate(t *testing.T) {
	now := time.Unix(1780000000, 0)
	r := NewKitchenRoom()
	r.join("A", "A")
	r.join("B", "B")
	must3D(t, r, "A", "round_challenge", "3", "", 0, 0, now)
	move3d(t, r, "A", .10, .76, now)
	move3d(t, r, "B", 1.80, .76, now)
	must3D(t, r, "B", "select", "cheeseburger", "", 0, 0, now.Add(time.Millisecond))
	r.mu.Lock()
	r.players["B"].Hand = &Item{Kind: "cheese", Stage: "raw"}
	r.mu.Unlock()
	must3D(t, r, "B", "plate", "", "", 0, 0, now.Add(2*time.Millisecond))
	r.mu.Lock()
	r.players["A"].Hand = &Item{Kind: "lettuce", Stage: "chopped"}
	r.mu.Unlock()
	must3D(t, r, "A", "plate", "", "", 0, 0, now.Add(3*time.Millisecond))
	state := r.Snapshot(now.Add(88 * time.Second))
	if state.Failed != 2 || len(state.Plates[0].Items) != 0 || len(state.Plates[2].Items) != 1 || state.Clean != 2 {
		t.Fatalf("expiry accidentally cleared independent plate: %+v", state)
	}
	next := r.Snapshot(now.Add(88 * time.Second))
	if next.Failed != state.Failed {
		t.Fatal("duplicate expiry")
	}
	if next.EndsAt != now.Add(3*time.Minute).UnixMilli() {
		t.Fatal("round clock changed due to an order expiration")
	}
}
