import { describe, expect, it } from 'vitest';
import type { IssueSummary } from '@/api/issues';
import { SHALLOW_W, shoreOf } from './beach';
import { highwayFor } from './highway';
import { layoutCity } from './layout';
import { leisureFor } from './leisure';
import { BOARD_STEP, GANG_W, inPort, keepAboard, keepOnQuay, onDeck, onQuay, portBoatBoxes, portBoxes, portOf, shipFloor, SHIP, shipWorld, WATER_Y } from './port';
import { addBeach, suburbsFor } from './suburbs';
import type { Box, Point } from './walk';

function issue(n: number): IssueSummary {
  return { key: `IINI-${n}`, type: 'story', status: 'todo', priority: 'medium', summary: '', parent_key: null, assignee_id: null, reporter_id: null, labels: [], due_date: null, sprint_id: null, story_points: 3, created_at: '2026-10-01T00:00:00Z', updated_at: '2026-10-01T00:00:00Z', deleted_at: null };
}
function city(n: number) {
  const layout = layoutCity(Array.from({ length: n }, (_, i) => ({ ...issue(i + 1), parent_key: `E-${i % 12}` })));
  const hw = highwayFor(layout);
  const s = suburbsFor(layout, hw);
  const leisure = leisureFor(s.bounds, s.plazas.find((z) => z.kind === 'shrine'), hw?.airport?.side, s);
  addBeach(s, [leisure.mountain, ...leisure.sites.map((x) => x.box)]);
  return s;
}
const inside = (b: Box, p: Point) => p.x > b.minX && p.x < b.maxX && p.z > b.minZ && p.z < b.maxZ;
const overlap = (a: Box, b: Box) => a.minX < b.maxX && b.minX < a.maxX && a.minZ < b.maxZ && b.minZ < a.maxZ;

describe('軍港與軍艦（S140）', () => {
  for (const n of [20, 129, 840]) {
    it(`${n} 棟：圍籬、哨塔、貨櫃不壓到碼頭、基地、救生員塔；軍艦在淺水區外`, () => {
      const s = city(n);
      const port = portOf(s)!;
      expect(port).not.toBeNull();
      expect(portOf(s)).toBe(port); // 同一片沙灘只算一次
      const collision = portBoatBoxes(port);
      for (const mz of [SHIP.zMin + 0.01, 0, SHIP.zMax - 0.01]) {
        expect(inside(collision[0]!, shipWorld(port.ship, 0, mz))).toBe(true);
      }
      expect(inside(collision[1]!, port.gangway.root)).toBe(true);
      expect(inside(collision[1]!, port.gangway.tip)).toBe(true);
      const b = s.beach!;
      const d = (p: Point) => p.x * b.out.x + p.z * b.out.z;
      const u = (p: Point) => p.x * port.sea.lat.x + p.z * port.sea.lat.z;
      // 擋的東西都在軍港沿岸範圍裡，不碰基地與救生員塔
      for (const box of portBoxes(port, 0, 'drive')) {
        expect(u({ x: (box.minX + box.maxX) / 2, z: (box.minZ + box.maxZ) / 2 })).toBeGreaterThan(port.u0 - 0.5);
        expect(u({ x: (box.minX + box.maxX) / 2, z: (box.minZ + box.maxZ) / 2 })).toBeLessThan(port.u1 + 0.5);
        if (s.base) expect(overlap(box, s.base.inner)).toBe(false); // S146 合併後圍籬從基地的角接出去，只是不進圍牆裡
      }
      for (const t of b.towers) expect(inPort(port, t)).toBe(false);
      // 碼頭（S139）不在軍港裡
      expect(inPort(port, port.sea.pier.root)).toBe(false);
      // 軍艦最靠岸的地方也在淺水區外面（涉水碰不到）；舷梯從岸上（海岸線往陸地）出發
      for (const mz of [SHIP.zMin, 0, SHIP.zMax]) {
        const near = shipWorld(port.ship, port.ship.side * SHIP.beam, mz);
        expect(d(near)).toBeGreaterThan(shoreOf(b, near) + SHALLOW_W);
      }
      if (port.quay) {
        // 水泥碼頭（S146）：舷梯從碼頭上出發；岸壁在淺水區外緣以外；船殼跟岸壁留 QUAY_GAP；倉庫、司令部、吊車都在碼頭上
        expect(onQuay(port, port.gangway.root)).toBe(true);
        expect(port.quay.d).toBeGreaterThanOrEqual(shoreOf(b, port.gangway.root) + SHALLOW_W - 1e-6);
        expect(d(shipWorld(port.ship, port.ship.side * SHIP.beam, 0))).toBeGreaterThan(port.quay.d);
        for (const q of port.buildings) expect(onQuay(port, q)).toBe(true);
        for (const c of port.cranes) for (const l of c.legs) expect(onQuay(port, { x: (l.minX + l.maxX) / 2, z: (l.minZ + l.maxZ) / 2 })).toBe(true);
        expect(port.buildings.some((q) => q.kind === 'hq')).toBe(true);
        expect(port.cranes.length).toBe(2);
        // 舷梯從岸壁才往下（碼頭上那段不低於碼頭面）；碼頭邊往外走夾在岸壁內側，不瞬移
        expect(port.gangway.hull).toBeGreaterThan(0);
        const edgeU = (port.u0 + port.u1) / 2;
        const atQ = (dd: number) => ({ x: port.sea.lat.x * edgeU + b.out.x * dd, z: port.sea.lat.z * edgeU + b.out.z * dd });
        const kept = keepOnQuay(port, atQ(port.quay.d + 0.3), atQ(port.quay.d - 0.3), 0.12)!;
        expect(d(kept)).toBeCloseTo(port.quay.d - 0.12, 5);
      } else expect(d(port.gangway.root)).toBeLessThan(shoreOf(b, port.gangway.root));
      expect(onDeck(port, port.gangway.tip)).toBe(true);
      // 甲板在海面上
      expect(port.ship.deckY).toBeGreaterThan(WATER_Y + 0.5);
      // 跟軍事基地合併（S146）：沒有自己的大門；基地朝海那面牆拆掉；基地跟軍港中間那塊算軍港（闖入）、基地前門外面不算
      if (!s.base) {
        // 小城市沒有機場就沒有基地：軍港自己圍、有自己的大門
        expect(port.merged).toBeNull();
        expect(port.fences.some((f) => inside(f, port.gate!.at))).toBe(false);
        expect(inside(port.barrier!, port.gate!.at)).toBe(true);
        return;
      }
      const base = s.base;
      expect(port.merged).not.toBeNull();
      expect(port.gate).toBeNull();
      expect(port.barrier).toBeNull();
      expect(base.walls.length).toBe(4);
      const bd = port.merged!.bd;
      expect(base.walls.every((w) => Math.max(d({ x: w.minX, z: w.minZ }), d({ x: w.maxX, z: w.maxZ })) < bd - 0.5 || Math.min(d({ x: w.minX, z: w.minZ }), d({ x: w.maxX, z: w.maxZ })) < bd - 1)).toBe(true);
      const midU = (u(base.door) + port.merged!.uB) / 2;
      const lat = port.sea.lat;
      const at = (uu: number, dd: number) => ({ x: lat.x * uu + b.out.x * dd, z: lat.z * uu + b.out.z * dd });
      expect(inPort(port, at(midU, bd + 0.5))).toBe(true);
      expect(inPort(port, at(midU, bd - 0.5))).toBe(false); // 那是基地裡面（基地自己判）
      expect(inPort(port, base.gate)).toBe(false);
      // 前牆那條線的圍籬從基地角一路到海：基地角上有圍籬
      expect(port.fences.some((f) => inside({ minX: f.minX - 0.2, maxX: f.maxX + 0.2, minZ: f.minZ - 0.2, maxZ: f.maxZ + 0.2 }, at(u(base.door), bd + 0.1)))).toBe(true);
    });
  }

  it('從岸上沿舷梯走上甲板、高度連續，走不出甲板邊、從舷梯岸上那頭走得下去', () => {
    const s = city(129);
    const port = portOf(s)!;
    const g = port.gangway;
    let p: Point = { ...g.root };
    let y = g.y0;
    let prevH = g.y0;
    for (let t = 0.05; t <= g.len; t += 0.05) {
      const q = { x: g.root.x + g.dir.x * t, z: g.root.z + g.dir.z * t };
      const next = keepAboard(port, q, p, 0.15, y) ?? q;
      const h = shipFloor(port, next, y);
      expect(h).not.toBeNull();
      expect(Math.abs(h! - prevH)).toBeLessThan(0.05);
      prevH = h!;
      p = next;
      y = h!;
    }
    expect(y).toBeCloseTo(port.ship.deckY, 5);
    // 甲板上往海那邊一直走：被擋在甲板上
    const out = port.sea.beach.out;
    let q = p;
    for (let i = 0; i < 200; i++) q = keepAboard(port, { x: q.x + out.x * 0.1, z: q.z + out.z * 0.1 }, q, 0.15, y) ?? q;
    expect(onDeck(port, q)).toBe(true);
    // 舷梯兩側走不出去
    const mid = { x: g.root.x + g.dir.x * g.len * 0.5, z: g.root.z + g.dir.z * g.len * 0.5 };
    const yMid = shipFloor(port, mid)!;
    const side = { x: mid.x - g.dir.z * GANG_W, z: mid.z + g.dir.x * GANG_W };
    expect(keepAboard(port, side, mid, 0.15, yMid)).toEqual(mid);
    // 岸上那頭往陸地走出去：放行（回 null 交給一般的 keep）
    const back = { x: g.root.x - g.dir.x * 0.1, z: g.root.z - g.dir.z * 0.1 };
    expect(keepAboard(port, back, { x: g.root.x + g.dir.x * 0.05, z: g.root.z + g.dir.z * 0.05 }, 0.15, g.y0)).toBeNull();
  });

  it('在舷梯底下涉水的人不會被吸上舷梯', () => {
    const s = city(129);
    const port = portOf(s)!;
    const g = port.gangway;
    const t = g.hull * 0.8;
    const under = { x: g.root.x + g.dir.x * t, z: g.root.z + g.dir.z * t };
    const h = shipFloor(port, under)!;
    expect(shipFloor(port, under, h - BOARD_STEP - 0.2)).toBeNull();
    expect(shipFloor(port, under, h)).toBeCloseTo(h, 5);
  });
});
