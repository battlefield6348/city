import { describe, expect, it } from 'vitest';

import { CAFE, cafeAt, cafeFloor, cafeLocal, cafePath, cafeWorld, nearSeat } from './cafe';
import { highwayFor } from './highway';
import { layoutCity } from './layout';
import { leisureFor } from './leisure';
import { mountainSurface } from './mountain';
import { suburbsFor } from './suburbs';
import type { IssueSummary } from '@/api/issues';

function issue(n: number): IssueSummary {
  return { key: `IINI-${n}`, type: 'story', status: 'todo', priority: 'medium', summary: '', parent_key: `E-${n % 12}`, assignee_id: null, reporter_id: null, labels: [], due_date: null, sprint_id: null, story_points: 3, created_at: '2026-10-01T00:00:00Z', updated_at: '2026-10-01T00:00:00Z', deleted_at: null };
}

describe('景觀咖啡廳（S133）', () => {
  const flat = cafeAt({ x: 0, z: 0 }, { x: 0, z: 1 }, () => 10);
  it('門外台階從地面接到門口、門口平的、往窗邊一階一階下去', () => {
    const at = (f: number) => cafeFloor(flat, cafeWorld(flat, f, 0))!;
    expect(at(-CAFE.ramp)).toBeCloseTo(10);
    expect(at(-0.001)).toBeCloseTo(flat.base, 2);
    expect(at(1)).toBe(flat.base);
    let prev = at(0);
    for (let f = 0; f <= CAFE.D; f += 0.1) {
      expect(at(f)).toBeLessThanOrEqual(prev + 1e-9);
      expect(prev - at(f)).toBeLessThanOrEqual(CAFE.drop + 1e-9); // 一步最多下一階
      prev = at(f);
    }
    expect(at(CAFE.D)).toBeGreaterThan(10); // 最低那階也在地面上面
    expect(cafeFloor(flat, cafeWorld(flat, -0.5, CAFE.W / 2 - 0.3))).toBeNull(); // 台階只在門口
    expect(cafeFloor(flat, cafeWorld(flat, CAFE.D + 0.5, 0))).toBeNull();
  });
  it('坐墊在階梯上、面向海、一階一排；有人坐就換旁邊的', () => {
    expect(flat.seats.length).toBeGreaterThan(20);
    for (const s of flat.seats) {
      const q = cafeLocal(flat, s);
      expect(q.f).toBeGreaterThan(CAFE.entry);
      expect(q.f).toBeLessThan(CAFE.entry + CAFE.tiers * CAFE.tierD);
      expect(s.y).toBeCloseTo(cafeFloor(flat, s)!);
      expect(s.heading).toBeCloseTo(0); // out +z
    }
    const s = flat.seats[5]!;
    expect(nearSeat(flat, s)).toEqual(s);
    expect(nearSeat(flat, s, [s])).not.toEqual(s);
  });
  it('牆：後牆門口留開，門外走得進來', () => {
    const inside = (p: { x: number; z: number }) => flat.walls.some((b) => p.x > b.minX && p.x < b.maxX && p.z > b.minZ && p.z < b.maxZ);
    expect(inside(cafeWorld(flat, -0.04, 0))).toBe(false);
    expect(inside(cafeWorld(flat, -0.04, CAFE.W / 2 - 0.5))).toBe(true);
    expect(inside(cafeWorld(flat, CAFE.D + 0.04, 0))).toBe(true);
  });
  for (const n of [20, 72, 400]) {
    it(`${n} 棟：蓋在八卦山頂往海那側，地板都在山的地形上面，步道從纜車那邊接到門外台階`, () => {
      const city = layoutCity(Array.from({ length: n }, (_, i) => issue(i + 1)));
      const hw = highwayFor(city);
      const s = suburbsFor(city, hw);
      const L = leisureFor(s.bounds, s.plazas.find((z) => z.kind === 'shrine'), hw?.airport?.side, s);
      const c = L.cafe;
      for (let f = 0; f <= CAFE.D; f += 0.5) for (let b = -CAFE.W / 2; b <= CAFE.W / 2; b += 0.5) {
        const p = cafeWorld(c, f, b);
        expect(cafeFloor(c, p)!, `${f},${b}`).toBeGreaterThan(mountainSurface(L.hill, p)!);
      }
      const path = cafePath(c, L.hill.summit, { x: L.hill.summit.x - c.f.x * 7, z: L.hill.summit.z - c.f.z * 7 }, L.hill.summitSlots);
      const end = path[path.length - 1]!;
      expect(Math.abs(cafeLocal(c, end).f + CAFE.ramp)).toBeLessThan(0.1);
    });
  }
});
