package kitchen

import (
	"sync"
	"testing"
	"time"
)

func must3D(t *testing.T, r *KitchenRoom, id string, action, kind, target string, x, z float64, now time.Time) {
	t.Helper()
	_, err := r.Apply(id, id+"/"+action+"/"+now.Format(time.RFC3339Nano), action, kind, target, x, z, 0, now)
	if err != nil {
		t.Fatalf("%s %s: %v", id, action, err)
	}
}
func move3d(t *testing.T, r *KitchenRoom, id string, x, z float64, now time.Time) {
	t.Helper()
	_, err := r.Apply(id, "", "move", "", "", x, z, 0, now)
	if err != nil {
		t.Fatal(err)
	}
}
func TestKitchen3DBurgerWashEndToEnd(t *testing.T) {
	r := NewKitchenRoom()
	if !r.join("A", "A") || !r.join("B", "B") {
		t.Fatal("join failed")
	}
	now := time.Date(2026, 11, 21, 12, 0, 0, 0, time.UTC)
	move3d(t, r, "A", -3.05, -2.52, now)
	must3D(t, r, "A", "take", "bun", "", 0, 0, now)
	move3d(t, r, "A", .95, .76, now)
	must3D(t, r, "A", "select", "burger", "", 0, 0, now.Add(time.Millisecond))
	must3D(t, r, "A", "plate", "", "", 0, 0, now.Add(2*time.Millisecond))
	move3d(t, r, "B", 4.4, -2.52, now)
	must3D(t, r, "B", "take", "patty", "", 0, 0, now.Add(3*time.Millisecond))
	move3d(t, r, "B", -3.57, -1.28, now)
	must3D(t, r, "B", "pan", "", "", 0, 0, now.Add(4*time.Millisecond))
	// cooking progresses from the authoritative clock, never from a player clicking a finish button
	state := r.Snapshot(now.Add(4100 * time.Millisecond))
	if state.Pan == nil || state.Pan.Stage != "cooked" {
		t.Fatalf("pan not cooked: %+v", state.Pan)
	}
	must3D(t, r, "B", "pan", "", "", 0, 0, now.Add(4101*time.Millisecond))
	move3d(t, r, "B", .95, .76, now)
	must3D(t, r, "B", "select", "burger", "", 0, 0, now.Add(4101*time.Millisecond+time.Microsecond))
	must3D(t, r, "B", "plate", "", "", 0, 0, now.Add(4102*time.Millisecond))
	if r.ready() {
		t.Fatal("burger ready before assembly")
	}
	must3D(t, r, "B", "assemble_start", "", "", 0, 0, now.Add(4103*time.Millisecond))
	if _, err := r.Apply("B", "premature", "assemble_finish", "", "", 0, 0, 0, now.Add(4200*time.Millisecond)); err == nil {
		t.Fatal("early assembly accepted")
	}
	must3D(t, r, "B", "assemble_finish", "", "", 0, 0, now.Add(5200*time.Millisecond))
	if !r.ready() {
		t.Fatal("burger should be assembled")
	}
	must3D(t, r, "B", "pickup_plate", "", "", 0, 0, now.Add(5201*time.Millisecond))
	move3d(t, r, "B", 2.9, 2.95, now)
	must3D(t, r, "B", "serve", "", "", 0, 0, now.Add(5202*time.Millisecond))
	state = r.Snapshot(now.Add(5203 * time.Millisecond))
	if state.Score != 170 || state.Completed != 1 || state.Clean != 2 || state.Returning != 1 {
		t.Fatalf("wrong served state: %+v", state)
	}
	state = r.Snapshot(now.Add(6800 * time.Millisecond))
	if state.Dirty != 1 || state.Returning != 0 {
		t.Fatalf("plate did not return: %+v", state)
	}
	move3d(t, r, "A", -.18, -2.56, now)
	must3D(t, r, "A", "collect", "", "", 0, 0, now.Add(6801*time.Millisecond))
	move3d(t, r, "A", -1.02, -2.56, now)
	must3D(t, r, "A", "sink", "", "", 0, 0, now.Add(6802*time.Millisecond))
	must3D(t, r, "A", "wash_start", "", "", 0, 0, now.Add(6803*time.Millisecond))
	if _, err := r.Apply("A", "tooSoon", "wash_finish", "", "", 0, 0, 0, now.Add(7000*time.Millisecond)); err == nil {
		t.Fatal("instant washing accepted")
	}
	must3D(t, r, "A", "wash_finish", "", "", 0, 0, now.Add(8700*time.Millisecond))
	state = r.Snapshot(now.Add(8701 * time.Millisecond))
	if state.Clean != 3 || state.Dirty != 0 || state.Sink != 0 {
		t.Fatalf("plate conservation failed: %+v", state)
	}
}
func TestKitchen3DTwoPlayersSamePanConflict(t *testing.T) {
	r := NewKitchenRoom()
	r.join("A", "A")
	r.join("B", "B")
	now := time.Now()
	for _, id := range []string{"A", "B"} {
		move3d(t, r, id, 4.4, -2.52, now)
		must3D(t, r, id, "take", "patty", "", 0, 0, now)
		move3d(t, r, id, -3.57, -1.28, now)
	}
	var wg sync.WaitGroup
	wg.Add(2)
	results := make(chan error, 2)
	for _, id := range []string{"A", "B"} {
		go func(id string) {
			defer wg.Done()
			_, err := r.Apply(id, id+"-pan", "pan", "", "", 0, 0, 0, now)
			results <- err
		}(id)
	}
	wg.Wait()
	close(results)
	ok, failed := 0, 0
	for err := range results {
		if err == nil {
			ok++
		} else {
			failed++
		}
	}
	s := r.Snapshot(now)
	if ok != 1 || failed != 1 || s.Pan == nil {
		t.Fatalf("pan contest inconsistent: ok=%d failed=%d state=%+v", ok, failed, s.Pan)
	}
}
func TestKitchen3DIllegalFoodAndFourPlayers(t *testing.T) {
	r := NewKitchenRoom()
	for _, id := range []string{"a", "b", "c", "d"} {
		if !r.join(id, id) {
			t.Fatal("should accept four")
		}
	}
	if r.join("e", "e") {
		t.Fatal("accepted fifth player")
	}
	now := time.Now()
	move3d(t, r, "a", 1.73, -2.52, now)
	must3D(t, r, "a", "take", "lettuce", "", 0, 0, now)
	move3d(t, r, "a", .10, .76, now)
	if _, err := r.Apply("a", "raw-lettuce", "plate", "", "", 0, 0, 0, now); err == nil {
		t.Fatal("uncut lettuce accepted")
	}
	move3d(t, r, "a", -.8, .98, now)
	must3D(t, r, "a", "prep", "", "", 0, 0, now)
	must3D(t, r, "a", "chop_start", "", "", 0, 0, now.Add(time.Millisecond))
	if _, err := r.Apply("a", "early-chop", "chop_finish", "", "", 0, 0, 0, now.Add(500*time.Millisecond)); err == nil {
		t.Fatal("chop shortcut accepted")
	}
	must3D(t, r, "a", "chop_finish", "", "", 0, 0, now.Add(1700*time.Millisecond))
	s := r.Snapshot(now.Add(1701 * time.Millisecond))
	if s.Prep == nil || s.Prep.Stage != "chopped" {
		t.Fatal("chop was not completed")
	}
}
func TestKitchen3DTransferAndDuplication(t *testing.T) {
	r := NewKitchenRoom()
	r.join("A", "A")
	r.join("B", "B")
	now := time.Now()
	move3d(t, r, "A", 3.95, -2.52, now)
	must3D(t, r, "A", "take", "egg", "", 0, 0, now)
	move3d(t, r, "B", 2.5, -1.7, now)
	must3D(t, r, "A", "throw", "", "B", 0, 0, now.Add(time.Millisecond))
	s := r.Snapshot(now.Add(2 * time.Millisecond))
	if s.Players[0].Hand != nil || s.Players[1].Hand == nil {
		t.Fatalf("hand-off failed: %+v", s.Players)
	}
	_, err := r.Apply("A", "A/throw/"+now.Add(time.Millisecond).Format(time.RFC3339Nano), "throw", "", "B", 0, 0, 0, now.Add(3*time.Millisecond))
	if err != nil {
		t.Fatal("duplicate request error", err)
	}
	s = r.Snapshot(now.Add(4 * time.Millisecond))
	if s.Players[1].Hand == nil {
		t.Fatal("duplicate request destroyed item")
	}
}

// All 14 recipes must be available to the authoritative room and rotate through orders.
func TestKitchenMoreRecipes(t *testing.T) {
	if len(kitchenRecipes) != 14 || len(kitchenOrderSequence) != 14 {
		t.Fatalf("want 14 recipes/rotation entries, got %d/%d", len(kitchenRecipes), len(kitchenOrderSequence))
	}
	models := map[string]bool{}
	ids := map[string]bool{}
	for _, recipe := range kitchenRecipes {
		if ids[recipe.ID] {
			t.Fatalf("duplicate recipe ID %s", recipe.ID)
		}
		if models[recipe.FinalModel] {
			t.Fatalf("duplicated finalModel %s", recipe.FinalModel)
		}
		ids[recipe.ID], models[recipe.FinalModel] = true, true
		if len(recipe.Needs) < 2 {
			t.Fatalf("too few ingredients: %s", recipe.ID)
		}
		seen := map[string]bool{}
		for _, need := range recipe.Needs {
			if _, ok := kitchenFoodBins[need.Kind]; !ok {
				t.Fatalf("missing supply bin %s", need.Kind)
			}
			if seen[need.Kind] {
				t.Fatalf("duplicate ingredient unsupported in %s", recipe.ID)
			}
			seen[need.Kind] = true
		}
	}
}
