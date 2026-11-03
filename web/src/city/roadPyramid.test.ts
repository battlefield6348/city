import { describe, expect, it } from 'vitest';

import { stepAir, type Air } from './airborne';
import { pyramidSandAt, roadPyramid, type PyramidDecor } from './roadPyramid';
import type { Plaza, RoadPt } from './suburbs';

const len = 32;
const halfW = 16;
const road = roadPyramid({ Q: (u, s) => ({ x: u, z: s }), len, halfW }, 2.2);
const decor = road.decor as unknown as PyramidDecor;
const plaza = { kind: 'pyramid', decor } as unknown as Plaza;

function surface(s: number): number {
  const i = Math.min(road.pts.length - 2, Math.max(0, Math.floor(s / len * (road.pts.length - 1))));
  const a = road.pts[i]!;
  const b = road.pts[i + 1]!;
  return a.y + ((b.y - a.y) * (s - a.z)) / (b.z - a.z);
}

function run(speed: number) {
  const dt = 1 / 60;
  let air: Air | null = null;
  let flew = false;
  let landed = false;
  for (let s = 0; s <= len; s += speed * dt) {
    const next = stepAir(air, surface(s), dt);
    air = next.air;
    flew ||= air.air;
    landed ||= next.landed > 0;
  }
  return { flew, landed };
}

describe('金字塔沙丘路', () => {
  it('幾座丘起伏，兩端接平路，中心線留在園區內', () => {
    expect(road.pts[0]).toEqual({ x: 0, z: 0, y: 0 });
    expect(road.pts[road.pts.length - 1]).toEqual({ x: 0, z: len, y: 0 });
    expect(Math.max(...road.pts.map((p) => p.y))).toBeCloseTo(1.75, 2);
    const peaks = road.pts.filter((p, i, pts) => i > 0 && i + 1 < pts.length && p.y > pts[i - 1]!.y && p.y > pts[i + 1]!.y);
    expect(peaks.length).toBeGreaterThanOrEqual(3);
    expect(road.pts.every((p) => Math.abs(p.x) + road.w / 2 < halfW - 2)).toBe(true);
  });

  it('速度 6 衝過丘頂會離地並落地，速度 2 始終貼著路面', () => {
    expect(run(6)).toEqual({ flew: true, landed: true });
    expect(run(2)).toEqual({ flew: false, landed: false });
  });

  it('只在蓋沙的路段判定陷沙', () => {
    expect(decor.sand).toHaveLength(3);
    for (const strip of decor.sand) {
      const p: RoadPt = strip[Math.floor(strip.length / 2)]!;
      expect(pyramidSandAt(plaza, p)).toBe(true);
      expect(pyramidSandAt(plaza, { x: p.x + road.w, z: p.z })).toBe(false);
    }
    expect(pyramidSandAt(plaza, road.pts[0]!)).toBe(false);
    expect(pyramidSandAt({ ...plaza, kind: 'church' }, decor.sand[0]![5]!)).toBe(false);
  });
});
