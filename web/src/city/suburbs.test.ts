import { describe, expect, it } from 'vitest';

import { layoutCity } from './layout';
import { highwayFor } from './highway';
import { groundUnder, inCountry, inPolygon, plantSpots, roadDist, SITE_GROUND, suburbsFor } from './suburbs';
import type { IssueSummary } from '@/api/issues';

function issue(n: number): IssueSummary {
  return { key: `IINI-${n}`, type: 'story', status: 'todo', priority: 'medium', summary: '', parent_key: null, assignee_id: null, reporter_id: null, labels: [], due_date: null, sprint_id: null, story_points: 3, created_at: '2026-10-01T00:00:00Z', updated_at: '2026-10-01T00:00:00Z', deleted_at: null };
}

describe('郊區腹地的植物', () => {
  const layout = layoutCity(Array.from({ length: 120 }, (_, i) => issue(i + 1)));
  const s = suburbsFor(layout, highwayFor(layout));

  it('五座各有自己的地面', () => {
    expect(new Set(s.plazas.map((z) => SITE_GROUND[z.kind])).size).toBe(5);
  });

  it('種在腹地裡、不壓平台與公路、彼此隔開，同種子同結果', () => {
    for (const z of s.plazas) {
      const spots = plantSpots(s, z, 40, 1.2, 7);
      expect(spots.length).toBeGreaterThan(0);
      for (const p of spots) {
        expect(inPolygon(z.area, p)).toBe(true);
        expect(p.x > z.box.minX - 1 && p.x < z.box.maxX + 1 && p.z > z.box.minZ - 1 && p.z < z.box.maxZ + 1).toBe(false);
        for (const r of s.roads) expect(roadDist(r.pts, p)).toBeGreaterThanOrEqual(r.w / 2 + 1);
      }
      spots.forEach((p, i) => spots.slice(i + 1).forEach((q) => expect(Math.hypot(p.x - q.x, p.z - q.z)).toBeGreaterThanOrEqual(1.2)));
      expect(plantSpots(s, z, 40, 1.2, 7)).toEqual(spots);
    }
  });

  it('車輪底下的地面：腹地照聖地、平台與公路不算、其他草地是 field', () => {
    for (const z of s.plazas) {
      const p = plantSpots(s, z, 1, 1, 3)[0]!;
      expect(groundUnder(s, p)).toBe(SITE_GROUND[z.kind]);
      expect(groundUnder(s, z.center)).toBeNull();
    }
    const road = s.roads[0]!.pts[1]!;
    expect(groundUnder(s, road)).toBeNull();
    expect(groundUnder(s, { x: 0, z: 0 })).toBeNull();
  });

  it('郊區不跟機場（S40）重疊：公路繞開、機場不是草地、聖地不靠近（四種城市規模）', () => {
    for (const n of [60, 129, 400, 840]) {
      const city = layoutCity(Array.from({ length: n }, (_, i) => ({ ...issue(i + 1), parent_key: `E-${i % 12}` })));
      const sb = suburbsFor(city, highwayFor(city));
      const a = sb.airport;
      if (!a) continue;
      const inA = (p: { x: number; z: number }, m: number) => p.x > a.minX - m && p.x < a.maxX + m && p.z > a.minZ - m && p.z < a.maxZ + m;
      for (const r of sb.roads) for (const p of r.pts) expect(inA(p, -2), `${n} 棟：公路經過機場 ${p.x},${p.z}`).toBe(false);
      for (const z of sb.plazas) expect(inA(z.center, 12)).toBe(false);
      for (let x = a.minX; x < a.maxX; x += 3) for (let z = a.minZ; z < a.maxZ; z += 3) expect(inCountry(sb, { x, z })).toBe(false);
    }
  });
});
