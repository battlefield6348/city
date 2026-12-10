// 渡海到其他城市（S249）
import { describe, expect, it } from 'vitest';
import type { IssueSummary } from '@/api/issues';
import { beachY } from './beach';
import { FERRY_REACH, ferryCities, ferryDesk, nearFerry, sailPose, SAIL_SECONDS } from './ferry';
import { layoutCity } from './layout';
import { BOAT_REACH, makePier, onPier, pierLocal } from './pier';
import { seaLayout } from './seaLayout';
import { addBeach, inSea, onSand, suburbsFor } from './suburbs';
import { FOREST_DEPTH, WALL_GAP } from './titanWall';

function issue(n: number): IssueSummary {
  return { key: `IINI-${n}`, type: 'story', status: 'done', priority: 'medium', summary: '', parent_key: `E-${n % 6}`, assignee_id: null, reporter_id: null, labels: [], due_date: null, sprint_id: null, story_points: 3, created_at: '2026-10-01T00:00:00Z', updated_at: '2026-10-01T00:00:00Z', deleted_at: null };
}

describe('渡海目的地（ferryCities）', () => {
  const teams = [{ id: 1, name: '新人村' }, { id: 3, name: 'AI Team' }];
  it('在團隊城市：列預設城市與其他團隊，不列自己這座', () => {
    expect(ferryCities(teams, 1)).toEqual([{ id: 0, name: '預設城市' }, { id: 3, name: 'AI Team城市' }]);
  });
  it('在預設城市（null）：不列預設城市', () => {
    expect(ferryCities(teams, null).map((c) => c.id)).toEqual([1, 3]);
  });
});

describe('新人村碼頭售票處與出港（S249）', () => {
  for (const n of [12, 80, 200]) {
    const layout = layoutCity(Array.from({ length: n }, (_, i) => issue(i + 1)));
    const s = suburbsFor(layout, null, true, WALL_GAP + FOREST_DEPTH);
    addBeach(s, [], false);
    const lay = seaLayout(s)!;
    const pier = makePier(lay, beachY(s.beach!, lay.pier.root) ?? 0);

    it(`${n} 棟：售票處在棧板上，離停著的船夠遠（不會先跳出上船提示）`, () => {
      const d = ferryDesk(pier);
      expect(onPier(pier, d, 0.1)).toBe(true);
      expect(nearFerry(pier, d)).toBe(true);
      expect(nearFerry(pier, { x: d.x + FERRY_REACH * pier.dir.x * 1.1, z: d.z + FERRY_REACH * pier.dir.z * 1.1 })).toBe(false);
      for (const k of pier.docks) expect(pierLocal(pier, k).a - pierLocal(pier, d).a).toBeGreaterThan(BOAT_REACH + 3);
    });

    it(`${n} 棟：船從碼頭尖端外往海開，一路在海上、越開越遠`, () => {
      let last = -Infinity;
      for (let t = 0; t <= SAIL_SECONDS; t += 0.5) {
        const p = sailPose(pier, t);
        const a = pierLocal(pier, p).a;
        expect(a).toBeGreaterThan(pier.len);
        expect(a).toBeGreaterThanOrEqual(last);
        expect(inSea(s, p) && !onSand(s, p)).toBe(true);
        last = a;
      }
      expect(last - pier.len).toBeGreaterThan(40);
    });
  }
});
