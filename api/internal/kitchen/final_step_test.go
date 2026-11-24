package kitchen

import (
	"testing"
	"time"
)

func TestSaladMustBeMixedBeforePickup(t *testing.T) {
	now := time.Unix(1780001111, 0)
	r := NewKitchenRoom()
	r.join("chef", "Chef")
	move3d(t, r, "chef", .10, .76, now)
	r.mu.Lock()
	r.plate = append([]Item(nil), kitchenRecipes[0].Needs...)
	r.clean = 2
	r.mu.Unlock()
	if _, err := r.Apply("chef", "early", "pickup_plate", "", "", 0, 0, 0, now); err == nil {
		t.Fatal("salad must not be picked up before final mix")
	}
	must3D(t, r, "chef", "assemble_start", "", "", 0, 0, now.Add(time.Millisecond))
	if _, err := r.Apply("chef", "too-early", "assemble_finish", "", "", 0, 0, 0, now.Add(500*time.Millisecond)); err == nil {
		t.Fatal("holding Space for less than 1 second cannot complete mixing")
	}
	must3D(t, r, "chef", "assemble_finish", "", "", 0, 0, now.Add(1100*time.Millisecond))
	must3D(t, r, "chef", "pickup_plate", "", "", 0, 0, now.Add(1200*time.Millisecond))
}
