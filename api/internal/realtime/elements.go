package realtime

import (
	"encoding/json"
	"math"
	"time"
)

const ballSpeed = 9 // 與前端 SPELLS 一致
const clashTime = 3 * time.Second

type point3 struct {
	X float64 `json:"x"`
	Y float64 `json:"y"`
	Z float64 `json:"z"`
}

func (p point3) sub(q point3) point3            { return point3{p.X - q.X, p.Y - q.Y, p.Z - q.Z} }
func (p point3) dot(q point3) float64           { return p.X*q.X + p.Y*q.Y + p.Z*q.Z }
func (p point3) add(v point3, t float64) point3 { return point3{p.X + t*v.X, p.Y + t*v.Y, p.Z + t*v.Z} }

type elementShot struct {
	ID       int64   `json:"id"`
	Owner    int64   `json:"owner"`
	Kind     string  `json:"kind"`
	From     point3  `json:"from"`
	To       point3  `json:"to"`
	Power    float64 `json:"power"`
	Block    int     `json:"block"`
	start    time.Time
	velocity point3
	life     float64
}
type elementClash struct {
	A, B   *client
	shots  [2]*elementShot
	start  time.Time
	clicks [2]int
	last   [2]time.Time
}

// 以兩球的相對速度找最接近的時刻，只算迎面、尚未落地的路段。
func meeting(a, b *elementShot, now time.Time) (float64, bool) {
	if a.Kind == b.Kind || a.Owner == b.Owner || a.velocity.dot(b.velocity) > -0.5*ballSpeed*ballSpeed {
		return 0, false
	}
	ageA, ageB := now.Sub(a.start).Seconds(), now.Sub(b.start).Seconds()
	gap := a.From.add(a.velocity, ageA).sub(b.From.add(b.velocity, ageB))
	v := a.velocity.sub(b.velocity)
	t := -gap.dot(v) / v.dot(v)
	if t < 0 || ageA+t > a.life || ageB+t > b.life {
		return 0, false
	}
	delta := gap.add(v, t)
	radius := 0.65 + 0.35*(a.Power+b.Power)
	return t, delta.dot(delta) <= radius*radius
}

// 以下函式都在 Hub.mu 內執行，包含計時器回呼。
func (h *Hub) sendElement(room int64, data any) {
	raw, err := json.Marshal(data)
	if err != nil {
		return
	}
	for c := range h.clients {
		if c.inCity && c.cityRoom == room {
			h.deliver(c, Event{Type: "element", Data: raw})
		}
	}
}
func (h *Hub) clashEvent(d *elementClash, phase string) {
	h.sendElement(d.A.cityRoom, map[string]any{"phase": phase, "a": d.shots[0], "b": d.shots[1], "clicks": d.clicks, "ms": max(0, time.Until(d.start.Add(clashTime)).Milliseconds())})
}
func (h *Hub) leaveElements(c *client) {
	c.shots = nil
	if d := c.clash; d != nil {
		h.clashEvent(d, "cancel")
		d.A.clash = nil
		d.B.clash = nil
	}
}
func (h *Hub) element(c *client, room int64, data json.RawMessage) {
	var req struct {
		elementShot
		Click int64 `json:"click"`
	}
	if json.Unmarshal(data, &req) != nil {
		return
	}
	h.mu.Lock()
	defer h.mu.Unlock()
	if !c.inCity || c.cityRoom != room {
		return
	}
	now := time.Now()
	if d := c.clash; d != nil {
		if req.Click != d.shots[0].ID || now.Before(d.start) || !now.Before(d.start.Add(clashTime)) {
			return
		}
		i := 0
		if c == d.B {
			i = 1
		}
		if now.Sub(d.last[i]) < 40*time.Millisecond {
			return
		}
		d.last[i] = now
		d.clicks[i]++
		h.clashEvent(d, "score")
		return
	}
	s := &req.elementShot
	if req.Click != 0 || (s.Kind != "water" && s.Kind != "triangle") || s.Power < 0 || s.Power > 1 || s.Block < 0 || s.Block > 2 || len(c.shots) >= 8 {
		return
	}
	diff := s.To.sub(s.From)
	length := math.Sqrt(diff.dot(diff))
	if s.From.dot(s.From) > 1e8 || length > 35 {
		return
	}
	h.nextShot++
	s.ID, s.Owner, s.start = h.nextShot, c.id, now
	s.life = length / ballSpeed
	if length > 0 {
		s.velocity = point3{}.add(diff, ballSpeed/length)
	}
	h.sendElement(room, map[string]any{"phase": "launch", "a": s})
	var opponent *client
	var other *elementShot
	soonest := math.Inf(1)
	for p := range h.clients {
		if p == c || !p.inCity || p.cityRoom != room || p.clash != nil {
			continue
		}
		for _, o := range p.shots {
			if t, ok := meeting(s, o, now); ok && t < soonest {
				opponent, other, soonest = p, o, t
			}
		}
	}
	if opponent == nil {
		c.shots = append(c.shots, s)
		time.AfterFunc(time.Duration(s.life*float64(time.Second)), func() {
			h.mu.Lock()
			defer h.mu.Unlock()
			for i, o := range c.shots {
				if o == s {
					c.shots = append(c.shots[:i], c.shots[i+1:]...)
					h.sendElement(room, map[string]any{"phase": "impact", "a": s})
					return
				}
			}
		})
		return
	}
	for i, o := range opponent.shots {
		if o == other {
			opponent.shots = append(opponent.shots[:i], opponent.shots[i+1:]...)
			break
		}
	}
	d := &elementClash{A: opponent, B: c, shots: [2]*elementShot{other, s}, start: now.Add(time.Duration(soonest * float64(time.Second)))}
	opponent.clash = d
	c.clash = d
	time.AfterFunc(time.Until(d.start), func() {
		h.mu.Lock()
		defer h.mu.Unlock()
		if c.clash != d {
			return
		}
		h.clashEvent(d, "start")
		time.AfterFunc(time.Until(d.start.Add(clashTime)), func() {
			h.mu.Lock()
			defer h.mu.Unlock()
			if c.clash != d {
				return
			}
			h.clashEvent(d, "end")
			opponent.clash = nil
			c.clash = nil
		})
	})
}
