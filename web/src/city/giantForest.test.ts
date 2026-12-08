import { describe, expect, it } from 'vitest';

import { giantTrees, treeBoxes, TRUNK_R_MAX } from './giantForest';
import { layoutCity } from './layout';
import { roadDist, SUB_ROAD_W, suburbsFor } from './suburbs';
import { FOREST_DEPTH, titanWallFor, WALL_GAP, WALL_H, WALL_T } from './titanWall';
import { walkBounds } from './walk';
import type { IssueSummary } from '@/api/issues';

function issue(n: number): IssueSummary {
  return { key: `IINI-${n}`, type: 'story', status: 'done', priority: 'medium', summary: '', parent_key: `E-${n % 6}`, assignee_id: null, reporter_id: null, labels: [], due_date: null, sprint_id: null, story_points: 3, created_at: '2026-10-01T00:00:00Z', updated_at: '2026-10-01T00:00:00Z', deleted_at: null };
}

describe('巨人城牆外的巨木森林（S229）', () => {
  for (const n of [12, 80, 200]) {
    const layout = layoutCity(Array.from({ length: n }, (_, i) => issue(i + 1)));
    const city = walkBounds(layout);
    const wall = titanWallFor(city, [{ minX: city.maxX - 10, maxX: city.maxX - 2, minZ: city.maxZ + 1, maxZ: city.maxZ + 6 }]);
    const sub = suburbsFor(layout, null, true, WALL_GAP + FOREST_DEPTH);
    const trees = giantTrees(wall, sub, 7);

    it(`${n} 棟：有一片森林，樹都在牆外、外環以內`, () => {
      expect(trees.length).toBeGreaterThan(60);
      const ring = sub.roads[0]!.pts;
      const rMinX = Math.min(...ring.map((p) => p.x));
      const rMaxX = Math.max(...ring.map((p) => p.x));
      const rMinZ = Math.min(...ring.map((p) => p.z));
      const rMaxZ = Math.max(...ring.map((p) => p.z));
      for (const t of trees) {
        const l = wall.line;
        const outside = t.x < l.minX - WALL_T / 2 - t.r || t.x > l.maxX + WALL_T / 2 + t.r || t.z < l.minZ - WALL_T / 2 - t.r || t.z > l.maxZ + WALL_T / 2 + t.r;
        expect(outside).toBe(true);
        expect(t.x).toBeGreaterThan(rMinX);
        expect(t.x).toBeLessThan(rMaxX);
        expect(t.z).toBeGreaterThan(rMinZ);
        expect(t.z).toBeLessThan(rMaxZ);
        expect(t.h).toBeGreaterThan(WALL_H); // 比城牆高
      }
    });

    it(`${n} 棟：樹幹不壓到任何一條路、彼此不重疊`, () => {
      for (const t of trees) for (const r of sub.roads) expect(roadDist(r.pts, t)).toBeGreaterThan(SUB_ROAD_W / 2 + t.r);
      for (let i = 0; i < trees.length; i++)
        for (let j = i + 1; j < trees.length; j++) expect(Math.hypot(trees[i]!.x - trees[j]!.x, trees[i]!.z - trees[j]!.z)).toBeGreaterThan(trees[i]!.r + trees[j]!.r + 2);
    });
  }

  it('同樣的輸入同樣的森林；擋人的方框照樹幹加半徑', () => {
    const layout = layoutCity(Array.from({ length: 40 }, (_, i) => issue(i + 1)));
    const wall = titanWallFor(walkBounds(layout));
    const sub = suburbsFor(layout, null, true, WALL_GAP + FOREST_DEPTH);
    expect(giantTrees(wall, sub, 7)).toEqual(giantTrees(wall, sub, 7));
    const t = giantTrees(wall, sub, 7)[0]!;
    const b = treeBoxes([t], 0.2)[0]!;
    expect(b.maxX - b.minX).toBeCloseTo(2 * (t.r + 0.2));
    expect(t.r).toBeLessThanOrEqual(TRUNK_R_MAX);
  });
});
