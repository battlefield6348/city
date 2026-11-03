import { describe, expect, it } from 'vitest';

import type { CampusCtx } from './campusRoads';
import { roadShrine, SHRINE_ROAD_W, TORII_PILLAR_OFFSET, TORII_STEP } from './roadShrine';
import type { Box, Point } from './walk';

const ctx = (angle: number): CampusCtx => {
  const sin = Math.sin(angle), cos = Math.cos(angle);
  return { Q: (u, s) => ({ x: 40 + u * cos + s * sin, z: -20 - u * sin + s * cos }), len: 32, halfW: 16 };
};

function distanceToBox(p: Point, b: Box) {
  return Math.hypot(Math.max(b.minX - p.x, 0, p.x - b.maxX), Math.max(b.minZ - p.z, 0, p.z - b.maxZ));
}

describe('神社千本鳥居參道', () => {
  for (const angle of [0, Math.PI / 2, Math.PI / 4]) {
    it(`路在園區內，路面始終是地面且至少三次轉彎 (${angle})`, () => {
      const c = ctx(angle), road = roadShrine(c, 2.2);
      const cos = Math.cos(angle), sin = Math.sin(angle);
      const offsets = road.pts.map((p) => (p.x - 40) * cos - (p.z + 20) * sin);
      expect(road.w).toBe(SHRINE_ROAD_W);
      expect(road.pts[0]).toEqual({ ...c.Q(0, 0), y: 0 });
      expect(road.pts[road.pts.length - 1]!.x).toBeCloseTo(c.Q(0, c.len).x);
      expect(road.pts[road.pts.length - 1]!.z).toBeCloseTo(c.Q(0, c.len).z);
      expect(road.pts.every((p) => p.y === 0)).toBe(true);
      expect(offsets.every((u) => Math.abs(u) + road.w / 2 < c.halfW - 2)).toBe(true);
      const bends = offsets.slice(1).map((u, i) => Math.sign(u - offsets[i]!)).filter((v, i, all) => i === 0 || v !== all[i - 1]);
      expect(bends.length - 1).toBeGreaterThanOrEqual(3);
    });

    it(`鳥居柱不壓路，柱間可過 0.6 寬的車 (${angle})`, () => {
      const road = roadShrine(ctx(angle), 2.2);
      const decor = road.decor.shrine as { torii: { x: number; z: number; heading: number }[]; lanterns: Point[] };
      expect(decor.torii.length).toBeGreaterThanOrEqual(20);
      expect(decor.lanterns.length).toBeGreaterThan(0);
      expect(road.props.length).toBe(decor.torii.length * 2 + decor.lanterns.length);
      for (const b of road.props) {
        let nearest = Infinity;
        for (let i = 0; i < road.pts.length - 1; i++) {
          const a = road.pts[i]!, end = road.pts[i + 1]!;
          for (let k = 0; k <= 10; k++) {
            const t = k / 10;
            nearest = Math.min(nearest, distanceToBox({ x: a.x + (end.x - a.x) * t, z: a.z + (end.z - a.z) * t }, b));
          }
        }
        expect(nearest).toBeGreaterThan(road.w / 2);
      }
      decor.torii.forEach((p, i) => {
        const a = road.props[2 * i]!, b = road.props[2 * i + 1]!;
        const nx = Math.cos(p.heading), nz = -Math.sin(p.heading);
        const project = (box: Box) => {
          const center = { x: (box.minX + box.maxX) / 2, z: (box.minZ + box.maxZ) / 2 };
          const half = ((box.maxX - box.minX) * Math.abs(nx) + (box.maxZ - box.minZ) * Math.abs(nz)) / 2;
          return { center: (center.x - p.x) * nx + (center.z - p.z) * nz, half };
        };
        const left = project(a), right = project(b);
        expect(left.center).toBeCloseTo(-TORII_PILLAR_OFFSET);
        expect(right.center).toBeCloseTo(TORII_PILLAR_OFFSET);
        expect(right.center - right.half - (left.center + left.half)).toBeGreaterThan(0.6);
        if (i) expect(Math.hypot(p.x - decor.torii[i - 1]!.x, p.z - decor.torii[i - 1]!.z)).toBeGreaterThan(TORII_STEP * 0.99);
      });
    });
  }

  it('相同參數產生完全相同的路、碰撞與裝飾', () => {
    expect(roadShrine(ctx(0.7), 2.2)).toEqual(roadShrine(ctx(0.7), 2.2));
  });
});
