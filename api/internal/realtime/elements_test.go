package realtime

import (
	"encoding/json"
	"fmt"
	"testing"
	"time"
)

func TestMeeting(t *testing.T) {
	now := time.Now()
	fire := elementShot{Kind: "triangle", Owner: 1, velocity: point3{X: 9}, start: now, life: 1}
	water := elementShot{Kind: "water", Owner: 2, From: point3{X: 9}, velocity: point3{X: -9}, start: now, life: 1}
	if seconds, ok := meeting(&fire, &water, now); !ok || seconds != .5 {
		t.Fatal(seconds, ok)
	}
	for name, change := range map[string]func(*elementShot){
		"parallel": func(s *elementShot) { s.velocity.X = 9 },
		"same":     func(s *elementShot) { s.Kind = "triangle" },
		"own":      func(s *elementShot) { s.Owner = 1 },
		"miss":     func(s *elementShot) { s.From.Z = 2 },
		"wall":     func(s *elementShot) { s.life = .1 },
		"past":     func(s *elementShot) { s.start = now.Add(-2 * time.Second) },
	} {
		shot := water
		change(&shot)
		if _, ok := meeting(&fire, &shot, now); ok {
			t.Error(name)
		}
	}
}

func TestElementClash(t *testing.T) {
	h := NewHub()
	join := func(room int64) *client {
		c := &client{send: make(chan Event, 64)}
		h.add(c)
		h.setInCity(c, true, room)
		t.Cleanup(func() { h.remove(c) })
		return c
	}
	a, b, watch, away := join(1), join(1), join(1), join(2)
	read := func(phase string) (id int64) {
		t.Helper()
		for _, c := range []*client{a, b, watch} {
			select {
			case e := <-c.send:
				var event struct {
					Phase  string
					A      elementShot
					Clicks [2]int
				}
				if json.Unmarshal(e.Data, &event) != nil || e.Type != "element" || event.Phase != phase {
					t.Fatalf("want %s, got %s", phase, e.Data)
				}
				if phase == "end" && event.Clicks != [2]int{2, 1} {
					t.Fatal(event.Clicks)
				}
				id = event.A.ID
			case <-time.After(4 * time.Second):
				t.Fatal("timeout", phase)
			}
		}
		return
	}
	fire := []byte(`{"kind":"triangle","from":{"x":0},"to":{"x":4},"power":0.5}`)
	water := []byte(`{"kind":"water","from":{"x":2},"to":{"x":-2},"power":0.5}`)
	h.element(a, 1, []byte(`{"kind":"water","to":{"x":9999}}`))
	h.element(a, 1, fire)
	id := read("launch")
	h.element(b, 1, water)
	read("launch")
	click := []byte(fmt.Sprintf(`{"click":%d}`, id))
	read("start")
	h.element(watch, 1, click)
	h.element(a, 1, click)
	read("score")
	h.element(b, 1, click)
	read("score")
	time.Sleep(55 * time.Millisecond)
	h.element(a, 1, click)
	read("score")
	read("end")
	if len(away.send) != 0 {
		t.Fatal("cross-room event")
	}
	h.element(a, 1, fire)
	read("launch")
	h.element(b, 1, water)
	read("launch")
	h.setInCity(b, false, 0)
	read("cancel")
	h.setInCity(b, true, 1)
	h.element(a, 1, fire)
	read("launch")
	read("impact")
}
