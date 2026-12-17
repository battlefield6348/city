// 新人村牆外的海（S248）：巨人城沒有景點（attractions false），沙灘與海照 addBeach 放在外環（森林外圍）外面
import { describe, expect, it } from 'vitest';

import { layoutCity } from './layout';
import { addBeach, inSea, onSand, roadDist, suburbsFor } from './suburbs';
import { seaLayout } from './seaLayout';
import { portOf } from './port';
import { giantTrees } from './giantForest';
import { FOREST_DEPTH, titanWallFor, WALL_GAP } from './titanWall';
import { walkBounds } from './walk';
import type { IssueSummary } from '@/api/issues';

function issue(n: number): IssueSummary {
  return { key: `IINI-${n}`, type: 'story', status: 'done', priority: 'medium', summary: '', parent_key: `E-${n % 6}`, assignee_id: null, reporter_id: null, labels: [], due_date: null, sprint_id: null, story_points: 3, created_at: '2026-10-01T00:00:00Z', updated_at: '2026-10-01T00:00:00Z', deleted_at: null };
}

describe('新人村牆外的海（S248）', () => {
  for (const n of [12, 80, 200]) {
    const layout = layoutCity(Array.from({ length: n }, (_, i) => issue(i + 1)));
    const wall = titanWallFor(walkBounds(layout));
    const s = suburbsFor(layout, null, true, WALL_GAP + FOREST_DEPTH);
    const trees = giantTrees(wall, s, 229);
    const beach = addBeach(s, [], false);
    const sea = seaLayout(s)!;
    const out = (p: { x: number; z: number }) => p.x * beach.out.x + p.z * beach.out.z;

    it(`${n} 棟：沙灘在森林與外環外面，巨木都不在沙灘或海裡`, () => {
      const far = Math.max(...trees.map((t) => out(t) + t.r), ...s.roads[0]!.pts.map(out));
      expect(beach.sand).toBeGreaterThan(far);
      for (const t of trees) {
        expect(onSand(s, t)).toBe(false);
        expect(inSea(s, t)).toBe(false);
      }
    });

    it(`${n} 棟：碼頭從沙灘伸進海裡、不壓到郊區道路`, () => {
      expect(sea).not.toBeNull();
      expect(onSand(s, sea.pier.root)).toBe(true);
      expect(inSea(s, sea.pier.tip)).toBe(true);
      for (const r of s.roads) expect(roadDist(r.pts, sea.pier.root)).toBeGreaterThan(r.w / 2);
    });

    it(`${n} 棟：新人村沒有軍港`, () => {
      expect(portOf(s)).toBeNull();
    });
  }
});
