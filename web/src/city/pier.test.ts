import { describe, expect, it } from 'vitest';
import type { IssueSummary } from '@/api/issues';
import { beachY, SHALLOW_W, shoreOf } from './beach';
import { BOATS, keepAfloat } from './boat';
import { carsOverlap } from './drive';
import { highwayFor } from './highway';
import { layoutCity } from './layout';
import { leisureFor } from './leisure';
import { boatToPier, keepOnPier, landingOnPier, makePier, onPier, PIER_DECK_Y, PIER_RAMP, pierBoxes, pierLocal, pierY, SEA_Y } from './pier';
import { seaLayout } from './seaLayout';
import { addBeach, keepAshore, suburbsFor } from './suburbs';

function issue(n: number): IssueSummary {
  return { key: `IINI-${n}`, type: 'story', status: 'todo', priority: 'medium', summary: '', parent_key: null, assignee_id: null, reporter_id: null, labels: [], due_date: null, sprint_id: null, story_points: 3, created_at: '2026-10-01T00:00:00Z', updated_at: '2026-10-01T00:00:00Z', deleted_at: null };
}

function world(n: number) {
  const city = layoutCity(Array.from({ length: n }, (_, i) => ({ ...issue(i + 1), parent_key: `E-${i % 12}` })));
  const hw = highwayFor(city);
  const s = suburbsFor(city, hw);
  const leisure = leisureFor(s.bounds, s.plazas.find((z) => z.kind === 'shrine'), hw?.airport?.side, s);
  addBeach(s, [leisure.mountain, ...leisure.sites.map((x) => x.box)]);
  const lay = seaLayout(s)!;
  const pier = makePier(lay, beachY(s.beach!, lay.pier.root) ?? 0);
  return { s, b: s.beach!, lay, pier };
}

describe('碼頭（pier.ts）', () => {
  for (const n of [20, 129, 840]) {
    it(`${n} 棟：棧板從沙灘斜上去、整段走得上去，走到邊不會掉進深海`, () => {
      const { s, b, pier } = world(n);
      const out = (p: { x: number; z: number }) => p.x * b.out.x + p.z * b.out.z;
      // 岸上那頭在沙灘上、海上那頭在淺水區外
      expect(out(pier.root)).toBeLessThan(shoreOf(b, pier.root));
      expect(out(pier.tip)).toBeGreaterThan(shoreOf(b, pier.tip) + SHALLOW_W);
      // 高度：斜坡從沙灘爬到棧板，之後平的；棧板在海面上
      expect(pierY(pier, pier.root)).toBeCloseTo(pier.rootY);
      expect(pierY(pier, pier.tip)).toBe(PIER_DECK_Y);
      expect(PIER_DECK_Y).toBeGreaterThan(SEA_Y);
      for (let a = 0; a <= pier.len; a += 0.25) {
        const p = { x: pier.root.x + pier.dir.x * a, z: pier.root.z + pier.dir.z * a };
        const next = { x: p.x + pier.dir.x * 0.25, z: p.z + pier.dir.z * 0.25 };
        if (a + 0.25 <= pier.len) expect(Math.abs(pierY(pier, next)! - pierY(pier, p)!)).toBeLessThan(0.1); // 斜坡每步只升一點
      }
      expect(pierY(pier, { x: pier.tip.x + pier.side.x * 5, z: pier.tip.z + pier.side.z * 5 })).toBeNull();
      // 在棧板上往深海那邊走出邊：夾回棧板上（不會像 keepAshore 一樣被拉回淺水區）
      const ashore = (q: { x: number; z: number }) => keepAshore(s, q, 0.15, true);
      const edge = { x: pier.tip.x + pier.side.x * (pier.halfW + 0.5), z: pier.tip.z + pier.side.z * (pier.halfW + 0.5) };
      const kept = keepOnPier(pier, edge, 0.15, ashore);
      expect(onPier(pier, kept)).toBe(true);
      expect(Math.abs(pierLocal(pier, kept).b)).toBeCloseTo(pier.halfW - 0.15);
      // 往前走出碼頭盡頭也夾回來
      const beyond = { x: pier.tip.x + pier.dir.x, z: pier.tip.z + pier.dir.z };
      expect(onPier(pier, keepOnPier(pier, beyond, 0.15, ashore))).toBe(true);
      // 從岸上那頭走下去（沙灘）照走
      const back = { x: pier.root.x - pier.dir.x * 0.5, z: pier.root.z - pier.dir.z * 0.5 };
      expect(keepOnPier(pier, back, 0.15, ashore)).toEqual(back);
    });

    it(`${n} 棟：郵輪、快艇停在碼頭兩側，在海上、不壓碼頭、不互相重疊、靠得到碼頭`, () => {
      const { b, pier } = world(n);
      const [box] = pierBoxes(pier);
      const poses = pier.docks.map((d) => ({ x: d.x, z: d.z, heading: d.heading, body: BOATS[d.kind].body }));
      expect(pier.docks.map((d) => d.kind).sort()).toEqual(['cruiser', 'cruiser', 'speedboat', 'speedboat', 'speedboat']);
      for (const d of pier.docks) {
        const body = BOATS[d.kind].body;
        // 停的位置不會被 keepAfloat 推（已經在海上夠遠）
        const k = keepAfloat(b, d, d.heading, body);
        expect([k.x, k.z]).toEqual([d.x, d.z]);
        // 兩艘在碼頭兩側
        expect(Math.abs(pierLocal(pier, d).b)).toBeGreaterThan(pier.halfW + body.w);
        // 船身不碰碼頭方框、但下得了船
        const gap = boatToPier(pier, { ...d, len: body.len, w: body.w });
        expect(gap).toBeGreaterThan(0);
        expect(gap).toBeLessThan(0.5);
        const near = { x: Math.min(Math.max(d.x, box!.minX), box!.maxX), z: Math.min(Math.max(d.z, box!.minZ), box!.maxZ) };
        expect(Math.hypot(near.x - d.x, near.z - d.z)).toBeGreaterThan(body.w - 1e-6);
      }
      expect(Math.sign(pierLocal(pier, pier.docks[0]!).b)).not.toBe(Math.sign(pierLocal(pier, pier.docks[1]!).b));
      for (let i = 0; i < poses.length; i++) for (let j = i + 1; j < poses.length; j++) expect(carsOverlap(poses[i]!, poses[j]!)).toBe(false);
      expect(new Set(pier.docks.map(d => d.slot)).size).toBe(5);
      // 加油機的位置在棧板上
      expect(onPier(pier, pier.fuel)).toBe(true);
    });
  }

  it('下船站的地方在棧板上、過了斜坡', () => {
    const { pier } = world(129);
    for (const d of pier.docks) {
      const p = landingOnPier(pier, d, 0.15);
      expect(onPier(pier, p, 0.15 - 1e-9)).toBe(true);
      expect(pierY(pier, p)).toBe(PIER_DECK_Y);
    }
  });
});
