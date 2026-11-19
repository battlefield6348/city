import { describe, expect, it } from 'vitest';
import type { IssueSummary } from '@/api/issues';
import { bikewayOf, onBikeway, PATH_HALF, pathD } from './bikeway';
import { highwayFor } from './highway';
import { layoutCity } from './layout';
import { leisureFor } from './leisure';
import { seaLayout } from './seaLayout';
import { asideOf, BELL_WINDOW, isStreak, lookBlend, LOOK_SECONDS, BACK_SECONDS, strollerAt, strollersFor, STROLL_SPEED } from './strollers';
import { addBeach, suburbsFor } from './suburbs';

function issue(n: number): IssueSummary {
  return { key: `IINI-${n}`, type: 'story', status: 'todo', priority: 'medium', summary: '', parent_key: null, assignee_id: null, reporter_id: null, labels: [], due_date: null, sprint_id: null, story_points: 3, created_at: '2026-10-01T00:00:00Z', updated_at: '2026-10-01T00:00:00Z', deleted_at: null };
}

describe('車道上散步的人（S159）', () => {
  for (const n of [20, 129, 840]) {
    it(`${n} 棟：人數 3～8、一直在車道上、來回走不跳、同一條車道每次一樣`, () => {
      const city = layoutCity(Array.from({ length: n }, (_, i) => ({ ...issue(i + 1), parent_key: `E-${i % 12}` })));
      const hw = highwayFor(city);
      const s = suburbsFor(city, hw);
      const leisure = leisureFor(s.bounds, s.plazas.find((z) => z.kind === 'shrine'), hw?.airport?.side, s);
      addBeach(s, [leisure.mountain, ...leisure.sites.map((x) => x.box)]);
      const w = bikewayOf(seaLayout(s))!;
      const b = s.beach!;
      const list = strollersFor(w);
      expect(list.length).toBeGreaterThanOrEqual(3);
      expect(list.length).toBeLessThanOrEqual(8);
      expect(strollersFor(w)).toEqual(list);
      for (const st of list) {
        let prev = strollerAt(st, w, b, 0);
        for (let t = 0.5; t < 600; t += 0.5) {
          const p = strollerAt(st, w, b, t);
          expect(onBikeway(w, b, p)).toBe(true);
          expect(Math.hypot(p.x - prev.x, p.z - prev.z)).toBeLessThan(STROLL_SPEED * 1.2 * 0.5 + 0.7); // 折返換邊最多跨過兩線
          prev = p;
        }
      }
      // 讓到路邊：在車道外
      const p = strollerAt(list[0]!, w, b, 10);
      const q = asideOf(p, w, b);
      const u = q.x * w.lat.x + q.z * w.lat.z;
      expect(Math.abs(q.x * w.out.x + q.z * w.out.z - pathD(b, u))).toBeGreaterThan(PATH_HALF);
    });
  }

  it('連按：窗口內滿三下才算', () => {
    expect(isStreak([10, 10.5], 10.5)).toBe(false);
    expect(isStreak([10, 10.5, 11], 11)).toBe(true);
    expect(isStreak([10, 10.5, 11 + BELL_WINDOW], 11 + BELL_WINDOW)).toBe(false);
  });

  it('看完慢慢回到原本路線', () => {
    expect(lookBlend(5, 4)).toBeNull();
    expect(lookBlend(5, 5 + LOOK_SECONDS / 2)).toBe(0);
    expect(lookBlend(5, 5 + LOOK_SECONDS + BACK_SECONDS / 2)).toBeCloseTo(0.5);
    expect(lookBlend(5, 5 + LOOK_SECONDS + BACK_SECONDS + 0.01)).toBeNull();
  });
});
