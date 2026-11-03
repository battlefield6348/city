import { describe, expect, it } from 'vitest';

import { roadChurch } from './roadChurch';
import { roadDist } from './suburbs';
import type { CampusCtx } from './campusRoads';

const ctx: CampusCtx = { Q: (u, s) => ({ x: u, z: s }), len: 32, halfW: 16 };
const road = roadChurch(ctx, 2.2);
const all = [{ pts: road.pts, w: road.w }, ...(road.more ?? [])];
const trees = road.decor.churchTrees as { x: number; z: number }[];
const fountain = road.decor.churchFountain as { x: number; z: number };

describe('教堂林蔭大道與噴泉圓環', () => {
  it('S 彎、圓環及接道都在園區內，路面 y 為 0', () => {
    expect(all).toHaveLength(3);
    expect(Math.max(...road.pts.map((p) => p.x))).toBeGreaterThan(2.5);
    expect(Math.min(...road.pts.map((p) => p.x))).toBeLessThan(-2.5);
    for (const r of all) for (const p of r.pts) {
      expect(Math.abs(p.x) + r.w / 2).toBeLessThan(ctx.halfW - 2);
      expect(p.z).toBeGreaterThanOrEqual(0);
      expect(p.z).toBeLessThanOrEqual(ctx.len);
      expect(p.y).toBe(0);
    }
    expect(road.pts[0]).toEqual({ x: 0, z: 0, y: 0 });
    expect(all[2]!.pts[all[2]!.pts.length - 1]).toEqual({ x: 0, z: ctx.len, y: 0 });
  });

  it('兩列樹與噴泉不在任何路面上，碰撞方框也不壓路', () => {
    expect(trees.length).toBeGreaterThanOrEqual(10);
    expect(trees.filter((p) => p.x < 0).length).toBeGreaterThan(2);
    expect(trees.filter((p) => p.x > 0).length).toBeGreaterThan(2);
    expect(road.props).toHaveLength(trees.length + 1);
    for (const [i, p] of [fountain, ...trees].entries()) {
      const box = road.props[i]!;
      const radius = (box.maxX - box.minX) / 2;
      expect(Math.abs(p.x) + radius).toBeLessThan(ctx.halfW - 2);
      for (const r of all) expect(roadDist(r.pts, p)).toBeGreaterThan(r.w / 2 + radius);
    }
  });

  it('圓環首尾閉合，S 彎及平台接道各自接上圓環', () => {
    const ring = all[1]!.pts;
    expect(ring[0]).toEqual(ring[ring.length - 1]);
    expect(road.pts[road.pts.length - 1]).toEqual(ring[0]);
    expect(all[2]!.pts[0]).toEqual(ring[(ring.length - 1) / 2]);
    const radii = ring.map((p) => Math.hypot(p.x - fountain.x, p.z - fountain.z));
    expect(Math.max(...radii) - Math.min(...radii)).toBeLessThan(1e-10);
    expect(radii[0]).toBeCloseTo(4.6);
  });

  it('同參數穩定，換世界座標方向仍保有相同道路與裝飾數量', () => {
    expect(roadChurch(ctx, 2.2)).toEqual(road);
    const turned = roadChurch({ ...ctx, Q: (u, s) => ({ x: 100 - s, z: 200 + u }) }, 2.2);
    expect(turned.more).toHaveLength(2);
    expect(turned.props).toHaveLength(road.props.length);
    expect(turned.pts[0]).toEqual({ x: 100, z: 200, y: 0 });
  });
});
