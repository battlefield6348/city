import { describe, expect, it } from 'vitest';
import type { IssueSummary } from '@/api/issues';
import { beachBoxes } from './beach';
import { highwayFor } from './highway';
import { layoutCity } from './layout';
import { leisureFor } from './leisure';
import { PIER_W, PORT_MIN, seaLayout } from './seaLayout';
import { addBeach, suburbsFor } from './suburbs';

function issue(n: number): IssueSummary {
  return { key: `IINI-${n}`, type: 'story', status: 'todo', priority: 'medium', summary: '', parent_key: null, assignee_id: null, reporter_id: null, labels: [], due_date: null, sprint_id: null, story_points: 3, created_at: '2026-10-01T00:00:00Z', updated_at: '2026-10-01T00:00:00Z', deleted_at: null };
}

describe('海邊延伸的位置（碼頭、軍港）', () => {
  for (const n of [20, 60, 129, 400, 840]) {
    it(`${n} 棟：碼頭與軍港都在靠基地那端、互不重疊、不壓救生員塔`, () => {
      const city = layoutCity(Array.from({ length: n }, (_, i) => ({ ...issue(i + 1), parent_key: `E-${i % 12}` })));
      const hw = highwayFor(city);
      const s = suburbsFor(city, hw);
      const leisure = leisureFor(s.bounds, s.plazas.find((z) => z.kind === 'shrine'), hw?.airport?.side, s);
      addBeach(s, [leisure.mountain, ...leisure.sites.map((x) => x.box)]);
      const sea = seaLayout(s)!;
      expect(sea).not.toBeNull();
      const u = (p: { x: number; z: number }) => p.x * sea.lat.x + p.z * sea.lat.z;
      const [r0, r1] = sea.ring;
      const end = sea.toBase > 0 ? r1 : r0;
      // 基地在 toBase 那一端
      if (s.base) {
        const bc = { x: (s.base.box.minX + s.base.box.maxX) / 2, z: (s.base.box.minZ + s.base.box.maxZ) / 2 };
        expect(Math.sign(u(bc) - (r0 + r1) / 2)).toBe(sea.toBase);
      }
      expect(sea.port.u1 - sea.port.u0).toBeGreaterThanOrEqual(PORT_MIN);
      // 碼頭在軍港外面（離盡頭比軍港近、留出寬度）
      const pierEdge = sea.pier.u + (sea.toBase * PIER_W) / 2;
      expect(sea.toBase > 0 ? pierEdge < sea.port.u0 : pierEdge > sea.port.u1).toBe(true);
      // 碼頭靠盡頭、在躺椅那段裡
      expect(Math.abs(sea.pier.u - end)).toBeLessThan(6);
      // 軍港在外環那段外面（不蓋到救生員塔）
      for (const t of s.beach!.towers) expect(u(t) < sea.port.u0 - 1 || u(t) > sea.port.u1 + 1).toBe(true);
      // 碼頭不壓救生員塔
      for (const t of s.beach!.towers) expect(Math.abs(u(t) - sea.pier.u)).toBeGreaterThan(PIER_W / 2 + 2);
      for (const box of beachBoxes(s.beach, 0, 'walk')) {
        const c = { x: (box.minX + box.maxX) / 2, z: (box.minZ + box.maxZ) / 2 };
        expect(Math.abs(u(c) - sea.pier.u)).toBeGreaterThan(PIER_W / 2);
      }
      // 碼頭從岸上伸到海上
      const d = (p: { x: number; z: number }) => p.x * s.beach!.out.x + p.z * s.beach!.out.z;
      expect(d(sea.pier.tip) - d(sea.pier.root)).toBeGreaterThan(10);
    });
  }
});
