import { describe, expect, it } from 'vitest';
import type { IssueSummary } from '@/api/issues';
import { layoutCity, ROADSIDE } from './layout';
import { bridgePlan, freeLot, liftPlan, padPlan, verticalPlan, type TallBuilding } from './futureVertical';
import type { Region } from './futureLook';

function issue(n: number, points = 3): IssueSummary {
  return { key: `IINI-${n}`, type: 'story', status: 'done', priority: 'medium', summary: '', parent_key: null, assignee_id: null, reporter_id: null, labels: [], due_date: null, sprint_id: null, story_points: points, created_at: '2026-10-01T00:00:00Z', updated_at: '2026-10-01T00:00:00Z', deleted_at: null };
}

describe('S228 市區立體化配置', () => {
  const layout = layoutCity(Array.from({ length: 60 }, (_, i) => issue(i + 1, (i % 4) * 2 + 2)));
  const civic = layout.districts.find((d) => d.civic)!;
  const region: Region = { minX: civic.x - 27, minZ: civic.z, maxX: civic.x + civic.width, maxZ: civic.z + 42 };
  const tickets: TallBuilding[] = layout.buildings.map((b) => ({ key: b.key, x: b.x, z: b.z, floors: b.builtFloors, districtKey: b.districtKey }));

  it('空地不壓到街區、道路與人行道', () => {
    const lot = freeLot(layout, region);
    if (!lot) return; // 這份假資料可能排滿，沒有空地就不蓋
    for (const d of layout.districts) {
      const overlap = lot.minX < d.x + d.width && lot.maxX > d.x && lot.minZ < d.z + d.depth && lot.maxZ > d.z;
      expect(overlap, d.name).toBe(false);
    }
    for (const r of layout.roads) {
      for (const [x, z] of [[lot.minX, lot.minZ], [lot.maxX, lot.minZ], [lot.minX, lot.maxZ], [lot.maxX, lot.maxZ], [(lot.minX + lot.maxX) / 2, (lot.minZ + lot.maxZ) / 2]] as const) {
        const dx = Math.max(Math.min(r.x1, r.x2) - x, 0, x - Math.max(r.x1, r.x2));
        const dz = Math.max(Math.min(r.z1, r.z2) - z, 0, z - Math.max(r.z1, r.z2));
        expect(Math.hypot(dx, dz)).toBeGreaterThan(ROADSIDE);
      }
    }
  });

  it('找得到四周都是路的空地', () => {
    const lot = freeLot({ districts: [], roads: [{ x1: 0, z1: 0, x2: 20, z2: 0 }, { x1: 0, z1: 20, x2: 20, z2: 20 }, { x1: 0, z1: 0, x2: 0, z2: 20 }, { x1: 20, z1: 0, x2: 20, z2: 20 }] }, { minX: -5, minZ: -5, maxX: 25, maxZ: 25 });
    expect(lot).not.toBeNull();
    expect(lot!.minX).toBeGreaterThan(ROADSIDE);
    expect(lot!.maxX).toBeLessThan(20 - ROADSIDE);
    expect(lot!.maxX - lot!.minX).toBeGreaterThan(14);
  });

  it('空中走廊只接相鄰、同街區的高樓，每棟最多一條', () => {
    const list: TallBuilding[] = [
      { key: 'a', x: 0, z: 0, floors: 8, districtKey: 'd' },
      { key: 'b', x: 3, z: 0, floors: 6, districtKey: 'd' },
      { key: 'c', x: 0, z: 3, floors: 8, districtKey: 'd' },
      { key: 'e', x: 6, z: 0, floors: 8, districtKey: 'x' },
      { key: 'f', x: 9, z: 0, floors: 2, districtKey: 'x' }
    ];
    const bridges = bridgePlan(list);
    expect(bridges.length).toBe(1);
    expect(bridges[0]!.y).toBeLessThan(6 * 0.8);
    const keys = bridges.flatMap((b) => list.filter((t) => (t.x === b.ax && t.z === b.az) || (t.x === b.bx && t.z === b.bz)).map((t) => t.key));
    expect(new Set(keys).size).toBe(keys.length);
    expect(keys).not.toContain('f');
  });

  it('外掛電梯貼在朝路那面、平台不跟電梯同一棟', () => {
    const d = { key: 'd', name: '', status: null, x: 0, z: 0, width: 12, depth: 12, buildingCount: 0 };
    const list: TallBuilding[] = [{ key: 'a', x: 3, z: 6, floors: 8, districtKey: 'd' }, { key: 'b', x: 6, z: 6, floors: 6, districtKey: 'd' }];
    const lifts = liftPlan(list, [d], new Set());
    const a = lifts.find((l) => l.key === 'a')!;
    expect(a.nx).toBe(-1);
    expect(a.x).toBeLessThan(3 - 0.9);
    expect(lifts.some((l) => l.key === 'b')).toBe(false); // 四面離街區邊都超過一格
    const pads = padPlan(list, new Set(lifts.map((l) => l.key)));
    expect(pads.map((p) => p.key)).toEqual(['b']);
  });

  it('地標的擋路方框都在空地裡', () => {
    const plan = verticalPlan(layout, region, tickets, []);
    const lm = plan.landmark;
    if (!lm) return;
    for (const b of [lm.shops, lm.mega, lm.ring, lm.hub]) {
      expect(b.minX).toBeGreaterThanOrEqual(lm.lot.minX - 1e-6);
      expect(b.maxX).toBeLessThanOrEqual(lm.lot.maxX + 1e-6);
      expect(b.minZ).toBeGreaterThanOrEqual(lm.lot.minZ - 1e-6);
      expect(b.maxZ).toBeLessThanOrEqual(lm.lot.maxZ + 1e-6);
    }
    // 各棟不互相重疊
    const list = [lm.shops, lm.mega, lm.ring, lm.hub];
    for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
      const p = list[i]!, q = list[j]!;
      expect(p.minX < q.maxX && p.maxX > q.minX && p.minZ < q.maxZ && p.maxZ > q.minZ).toBe(false);
    }
  });
});
