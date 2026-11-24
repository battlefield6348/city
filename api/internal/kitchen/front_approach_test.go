package kitchen

import "testing"

// Front E-ring positions are authoritative for multiplayer too; the former
// rear anchors cannot be used to bypass the visible interaction targets.
func TestIslandPrepAndStagingFrontApproach(t *testing.T) {
	cases := []struct {
		station      string
		x, z, rangeX float64
	}{
		{"prep", -.8, .98, 1.35},
		{"staging", -1.88, .98, 1.0},
	}
	for _, tc := range cases {
		t.Run(tc.station, func(t *testing.T) {
			p := &KitchenPlayer{X: tc.x, Z: tc.z}
			if !at(p, tc.station) {
				t.Fatalf("front-side E ring not accepted for %s", tc.station)
			}
			p.Z = -1.65 // previous hidden rear-side E ring
			if at(p, tc.station) {
				t.Fatalf("obsolete rear-side E ring still accepted for %s", tc.station)
			}
			p.Z = tc.z + tc.rangeX + .01
			if at(p, tc.station) {
				t.Fatalf("out-of-range approach accepted for %s", tc.station)
			}
		})
	}
}
