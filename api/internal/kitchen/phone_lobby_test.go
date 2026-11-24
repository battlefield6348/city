package kitchen

import (
	"strings"
	"testing"
	"time"
)

func TestPhoneLobbyReadyGateAndHostPermissions(t *testing.T) {
	r := NewKitchenRoom()
	r.join("host", "主廚")
	r.join("guest", "隊友")
	now := time.Date(2026, 11, 22, 0, 0, 0, 0, time.UTC)
	send := func(id, req, action, kind string) error {
		_, err := r.Apply(id, req, action, kind, "", 0, 0, 0, now)
		return err
	}
	if err := send("guest", "1", "room_lobby", ""); err == nil {
		t.Fatal("non host can reset")
	}
	if err := send("host", "1", "room_lobby", ""); err != nil {
		t.Fatal(err)
	}
	if snap := r.Snapshot(now); snap.Phase != "lobby" || snap.Players[0].Ready {
		t.Fatalf("bad lobby %+v", snap.Players)
	}
	if err := send("host", "2", "room_start_challenge", "4"); err == nil || !strings.Contains(err.Error(), "尚未準備") {
		t.Fatalf("should require guest ready: %v", err)
	}
	if err := send("guest", "2", "take", "tomato"); err == nil {
		t.Fatal("gameplay allowed during lobby")
	}
	if err := send("guest", "3", "room_ready", "true"); err != nil {
		t.Fatal(err)
	}
	if err := send("host", "4", "room_start_challenge", "4"); err != nil {
		t.Fatal(err)
	}
	snap := r.Snapshot(now)
	if snap.Phase != "playing" || snap.Mode != "challenge" || snap.DurationMS != 240000 || snap.EndsAt == 0 {
		t.Fatalf("bad challenge: %#v", snap)
	}
}

func TestPhoneLobbyCasualAndReadinessCancellation(t *testing.T) {
	r := NewKitchenRoom()
	r.join("a", "A")
	r.join("b", "B")
	now := time.Now()
	send := func(id, req, action, kind string) error {
		_, err := r.Apply(id, req, action, kind, "", 0, 0, 0, now)
		return err
	}
	if err := send("a", "a1", "room_lobby", ""); err != nil {
		t.Fatal(err)
	}
	if err := send("b", "b1", "room_ready", "true"); err != nil {
		t.Fatal(err)
	}
	if err := send("b", "b2", "room_ready", "false"); err != nil {
		t.Fatal(err)
	}
	if err := send("a", "a2", "room_start_casual", ""); err == nil {
		t.Fatal("cancelled guest should block start")
	}
	if err := send("b", "b3", "room_ready", "true"); err != nil {
		t.Fatal(err)
	}
	if err := send("a", "a3", "room_start_casual", ""); err != nil {
		t.Fatal(err)
	}
	if x := r.Snapshot(now); x.Phase != "playing" || x.Mode != "casual" {
		t.Fatalf("bad casual %#v", x)
	}
}

func TestPhoneLobbyHostHandover(t *testing.T) {
	r := NewKitchenRoom()
	r.join("host", "原房主")
	r.join("guest", "新房主")
	now := time.Now()
	if _, err := r.Apply("host", "a1", "room_lobby", "", "", 0, 0, 0, now); err != nil {
		t.Fatal(err)
	}
	r.leave("host")
	snap := r.Snapshot(now)
	if snap.HostID != "guest" || len(snap.Players) != 1 || !snap.Players[0].Ready {
		t.Fatalf("handover not ready %+v", snap)
	}
	if _, err := r.Apply("guest", "b1", "room_start_casual", "", "", 0, 0, 0, now); err != nil {
		t.Fatal(err)
	}
}
