import { describe, expect, it } from 'vitest';

import type { IssueSummary } from '@/api/issues';
import { baseBoxes, baseSolids, inBase, onBase, TOWER_H } from './base';
import { rayBox } from './combat';
import { highwayFor } from './highway';
import { layoutCity } from './layout';
import { leisureFor } from './leisure';
import { onSuburb, onSuburbRoad, suburbsFor } from './suburbs';
import type { Box, Point } from './walk';

function issue(n: number): IssueSummary {
  return { key: `IINI-${n}`, type: 'story', status: 'todo', priority: 'medium', summary: '', parent_key: null, assignee_id: null, reporter_id: null, labels: [], due_date: null, sprint_id: null, story_points: 3, created_at: '2026-10-01T00:00:00Z', updated_at: '2026-10-01T00:00:00Z', deleted_at: null };
}
const boxOf = (pts: Point[]): Box => ({ minX: Math.min(...pts.map((p) => p.x)), maxX: Math.max(...pts.map((p) => p.x)), minZ: Math.min(...pts.map((p) => p.z)), maxZ: Math.max(...pts.map((p) => p.z)) });
const overlap = (a: Box, b: Box) => a.minX < b.maxX && b.minX < a.maxX && a.minZ < b.maxZ && b.minZ < a.maxZ;
const inside = (b: Box, p: Point) => p.x > b.minX && p.x < b.maxX && p.z > b.minZ && p.z < b.maxZ;

describe('軍事基地（S128）', () => {
  for (const n of [60, 120, 250, 450]) {
    it(`${n} 棟：在郊區裡、不碰園區賽道機場八卦山，載具停在圍牆裡、不壓建築`, () => {
      const layout = layoutCity(Array.from({ length: n }, (_, i) => issue(i + 1)));
      const hw = highwayFor(layout);
      const s = suburbsFor(layout, hw);
      const b = s.base!;
      expect(b).toBeTruthy();
      expect(b.box.minX >= s.bounds.minX && b.box.maxX <= s.bounds.maxX && b.box.minZ >= s.bounds.minZ && b.box.maxZ <= s.bounds.maxZ).toBe(true);
      for (const a of [...s.plazas.map((z) => z.area), ...s.tracks.map((t) => t.area)]) expect(overlap(b.box, boxOf(a))).toBe(false);
      if (s.airport) expect(overlap(b.box, s.airport)).toBe(false);
      const leisure = leisureFor(s.bounds, s.plazas.find((z) => z.kind === 'shrine'), hw?.airport?.side, s);
      for (const site of leisure.sites) expect(overlap(b.box, site.box)).toBe(false);
      const solid = baseBoxes(b, 0, 'drive');
      for (const st of [...b.stands, ...b.parkedJets]) {
        expect(inBase(b, st)).toBe(true);
        for (const q of solid) expect(inside(q, st)).toBe(false);
      }
      for (const g of b.guards) expect(onBase(b, g)).toBe(true);
    });
  }

  it('人走得進大門、車被柵欄擋；門前廣場能下車', () => {
    const layout = layoutCity(Array.from({ length: 120 }, (_, i) => issue(i + 1)));
    const s = suburbsFor(layout, highwayFor(layout));
    const b = s.base!;
    const door = b.door;
    expect(baseBoxes(b, 0.12, 'walk').some((q) => inside(q, door))).toBe(false);
    expect(baseBoxes(b, 0, 'drive').some((q) => inside(q, door))).toBe(true);
    const fore = { x: door.x - b.out.x * 3, z: door.z - b.out.z * 3 };
    expect(onSuburb(s, fore, 0.1, true)).toBe(true);
    expect(onSuburbRoad(s, fore, s.city)).toBe(false);
    expect(inBase(b, fore)).toBe(false);
    expect(inBase(b, { x: door.x + b.out.x * 3, z: door.z + b.out.z * 3 })).toBe(true);
  });

  it('沒有高架（小城市、沒機場）就沒有基地', () => {
    const layout = layoutCity(Array.from({ length: 6 }, (_, i) => issue(i + 1)));
    expect(suburbsFor(layout, null).base).toBeNull();
  });
  it('瞭望塔、圍牆擋子彈火箭：從塔外平射塔頂高度打得到（S128 使用者回報穿過去）', () => {
    const layout = layoutCity(Array.from({ length: 120 }, (_, i) => issue(i + 1)));
    const b = suburbsFor(layout, highwayFor(layout)).base!;
    const t = b.towers[0]!;
    const c = { x: (t.minX + t.maxX) / 2, z: (t.minZ + t.maxZ) / 2 };
    const eye = { x: c.x - 10, y: TOWER_H + 0.5, z: c.z };
    const hits = baseSolids(b).map((q) => rayBox(eye, { x: 1, y: 0, z: 0 }, q.box, q.top)).filter((h) => h && h.dist < 11);
    expect(hits.length).toBeGreaterThan(0);
  });
});
