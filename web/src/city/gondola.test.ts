import { describe, it, expect } from 'vitest';
import { gondolaMapRoute, poleRoadClearance, GONDOLA_POLE_CLEARANCE, cableAt, boardAt, BOARD_POINT, CABIN, cabinAt, cabinStep, doorsAt, DOOR_PASS, fenceAt, fenceOut, fromCabin, gondolaFor, GONDOLA_CABINS, GONDOLA_LANE, GONDOLA_PERIOD, GONDOLA_TRAVEL, GONDOLA_TURN, GONDOLA_DWELL, openCabinAt, stationLocal, toCabin } from './gondola';
import { leisureFor, leisureHeight } from './leisure';
import { ROAD_LIFT, SUMMIT_Y } from './mountain';
import { highwayFor, highwayHeight, type Side } from './highway';
import { layoutCity } from './layout';
import { mountainBranch, railFor, trainsAt, TRANSFER_GAP, PLAT_OUT, STAIR_OUT } from './rail';
import type { IssueSummary } from '@/api/issues';

describe('機場分隔與八卦山交通', () => {
  const bounds = { minX: -100, maxX: 100, minZ: -80, maxZ: 80 };
  it('機場四種方向都把山區放在相反側，不落在機場後方', () => {
    for (const side of ['n', 's', 'e', 'w'] as Side[]) {
      const l = leisureFor(bounds, undefined, side);
      if (side === 'e') expect(l.mountain.maxX).toBeLessThan(bounds.minX);
      if (side === 'w') expect(l.mountain.minX).toBeGreaterThan(bounds.maxX);
      if (side === 'n') expect(l.mountain.minZ).toBeGreaterThan(bounds.maxZ);
      if (side === 's') expect(l.mountain.maxZ).toBeLessThan(bounds.minZ);
      expect(leisureHeight(l, l.sites.find(s => s.kind === 'gossip')!.center)).toBeCloseTo(SUMMIT_Y + ROAD_LIFT, 4);
    }
  });
  it('中間支柱避開山路、引道及額外公路，纜線經過調整後的支點', () => {
    for (const side of ['n', 's', 'e', 'w'] as Side[]) {
      const l = leisureFor(bounds, undefined, side);
      const initial = gondolaFor(l);
      const p = initial.poles[3]!;
      const road = { pts: [{ x: p.x - 30, z: p.z, y: 0 }, { x: p.x + 30, z: p.z, y: 0 }], w: 3 };
      const g = gondolaFor(l, [road]);
      for (const pole of g.poles.slice(1, -1)) {
        expect(poleRoadClearance(pole, [l.hill.road, l.hill.connector, road])).toBeGreaterThanOrEqual(GONDOLA_POLE_CLEARANCE);
        expect(pole.ground).toBe(leisureHeight(l, pole) ?? 0);
        expect(cableAt(g, pole.u).x).toBeCloseTo(pole.x);
        expect(cableAt(g, pole.u).z).toBeCloseTo(pole.z);
      }
    }
  });
  it('纜車有雙向停靠與連續移動，玩家在到站期間才上下車', () => {
    const g = gondolaFor(leisureFor(bounds));
    expect(cabinAt(g, 0, 0).stop).toBe(0);
    expect(cabinAt(g, GONDOLA_DWELL + GONDOLA_TRAVEL, 0).stop).toBe(1);
    let prev = cabinAt(g, 0, 0);
    for (let t = 0.1; t <= GONDOLA_PERIOD; t += 0.1) {
      const next = cabinAt(g, t, 0);
      expect(Math.hypot(next.x - prev.x, next.y - prev.y, next.z - prev.z)).toBeLessThan(2);
      prev = next;
    }
    expect(Array.from({ length: GONDOLA_CABINS }, (_, i) => cabinAt(g, 3, i)).some(c => c.stop === 0)).toBe(true);
  });
  it('捷運支線獨立於環狀線，從西門站接到山腳獨立纜車站旁', () => {
    const issues: IssueSummary[] = Array.from({ length: 12 }, (_, i) => ({ key: `IINI-${i + 1}`, type: 'epic', summary: 'test', status: 'done', priority: 'medium', parent_key: null, assignee_id: null, reporter_id: null, labels: [], due_date: null, sprint_id: null, story_points: null, children_total: 0, children_done: 0, created_at: '', updated_at: '', deleted_at: null }));
    const layout = layoutCity(issues); const hw = highwayFor(layout)!; expect(hw).not.toBeNull();
    const l = leisureFor(bounds, undefined, hw.airport?.side);
    const clear = (p: { x: number; z: number }) => highwayHeight(hw, p) === null;
    const ring = railFor(hw, clear)!;
    const rail = mountainBranch(ring, l.hill.branchStop, l.hill.gondolaBase)!;
    expect(rail).not.toBeNull();
    expect(ring.stations.some(s => s.name === '機場站')).toBe(true);
    expect(ring.stations.some(s => s.name.includes('八卦山'))).toBe(false);
    // 轉乘站是環狀線面向山的那一站，哪一站看城市的方向
    expect(rail.stations.map(s => s.name)[1]).toBe('八卦山站');
    expect(ring.stations.map(s => s.name)).toContain(rail.stations[0]!.name);
    const i = rail.stations.findIndex(s => s.name === '八卦山站');
    const terminal = rail.stations[i]!;
    expect(Math.hypot(terminal.center.x - l.hill.branchStop.x, terminal.center.z - l.hill.branchStop.z)).toBeLessThan(1);
    expect(Math.hypot(terminal.center.x - l.hill.gondolaBase.x, terminal.center.z - l.hill.gondolaBase.z)).toBeGreaterThan(5);
    expect(Math.hypot(terminal.entry.x - l.hill.gondolaBase.x, terminal.entry.z - l.hill.gondolaBase.z)).toBeLessThan(12);
    let stops = false;
    for (let t = 0; t < rail.period; t++) if (trainsAt(rail, t).some(tr => tr.stop === i)) stops = true;
    expect(stops).toBe(true);
  });
});

describe('八卦山支線轉乘站與路線（S125）', () => {
  const issues: IssueSummary[] = Array.from({ length: 12 }, (_, i) => ({ key: `IINI-${i + 1}`, type: 'epic', summary: 'test', status: 'done', priority: 'medium', parent_key: null, assignee_id: null, reporter_id: null, labels: [], due_date: null, sprint_id: null, story_points: null, children_total: 0, children_done: 0, created_at: '', updated_at: '', deleted_at: null }));
  const layout = layoutCity(issues);
  const hw = highwayFor(layout)!;
  const l = leisureFor({ minX: -100, maxX: 100, minZ: -80, maxZ: 80 }, undefined, hw.airport?.side);
  const ring = () => railFor(hw, (p) => highwayHeight(hw, p) === null)!;
  it('轉乘站：支線軌道跟環狀線那站平行、同方向，兩站樓梯重疊（共用）', () => {
    const r = ring();
    const b = mountainBranch(r, l.hill.branchStop, l.hill.gondolaBase)!;
    const t = b.stations.find((st) => st.transfer === 'platform')!;
    const rs = r.stations.find((st) => st.transfer === 'stairs')!;
    expect(t.name).toBe(rs.name);
    expect(t.dir.x * rs.dir.x + t.dir.z * rs.dir.z).toBeCloseTo(1);
    // 支線軌道在環狀線外側 TRANSFER_GAP，月台朝環狀線
    expect((t.center.x - rs.center.x) * rs.side.x + (t.center.z - rs.center.z) * rs.side.z).toBeCloseTo(TRANSFER_GAP);
    expect(t.side.x * rs.side.x + t.side.z * rs.side.z).toBeCloseTo(-1);
    // 兩站的樓梯（b 在 PLAT_OUT～STAIR_OUT）落在同一條帶子上
    const stairMid = (st: typeof t) => ({ x: st.center.x + st.side.x * (PLAT_OUT + STAIR_OUT) / 2, z: st.center.z + st.side.z * (PLAT_OUT + STAIR_OUT) / 2 });
    expect(Math.hypot(stairMid(t).x - stairMid(rs).x, stairMid(t).z - stairMid(rs).z)).toBeLessThan(1e-6);
    expect(t.entry.x).toBeCloseTo(rs.entry.x);
    expect(t.entry.z).toBeCloseTo(rs.entry.z);
  });
  it('中段避開不能過的地方；山腳站在預留位置、折返不深入山裡', () => {
    const t = l.hill.branchStop;
    // 假設中段有一大塊不能過（在轉乘站與山中間、兩站連線上）
    const ws = mountainBranch(ring(), t, l.hill.gondolaBase)!.stations.find((st) => st.transfer === 'platform')!;
    const mid = { x: (ws.center.x + t.x) / 2, z: (ws.center.z + t.z) / 2 };
    const blocked = (p: { x: number; z: number }) => Math.hypot(p.x - mid.x, p.z - mid.z) < 12;
    const b = mountainBranch(ring(), t, l.hill.gondolaBase, () => true, (p) => !blocked(p))!;
    expect(b.pts.some((p) => blocked(p))).toBe(false);
    const hill = b.stations.find((st) => st.name === '八卦山站')!;
    expect(Math.hypot(hill.center.x - t.x, hill.center.z - t.z)).toBeLessThan(0.5);
    // 月台朝纜車那側
    expect(hill.side.x * (l.hill.gondolaBase.x - hill.center.x) + hill.side.z * (l.hill.gondolaBase.z - hill.center.z)).toBeGreaterThan(0);
    // 折返離山腳站不超過 12（原本衝進山裡）
    const f = { x: Math.sin(t.heading), z: Math.cos(t.heading) };
    const deepest = Math.max(...b.pts.map((p) => (p.x - t.x) * f.x + (p.z - t.z) * f.z));
    expect(deepest).toBeLessThan(12);
  });
});

describe('纜車車廂走進走出（S122）', () => {
  const g = gondolaFor(leisureFor({ minX: -100, maxX: 100, minZ: -80, maxZ: 80 }));
  it('車廂局部座標換世界再換回來一樣；x 是月台那側、z 往山頂', () => {
    const c = cabinAt(g, 5, 0);
    for (const l of [{ x: 0.2, z: -0.3 }, { x: -0.35, z: 0.5 }, { x: 0.7, z: 0.1 }]) {
      const back = toCabin(c, fromCabin(c, l));
      expect(back.x).toBeCloseTo(l.x, 9);
      expect(back.z).toBeCloseTo(l.z, 9);
    }
    const up = fromCabin(c, { x: 0, z: 1 });
    expect(Math.atan2(up.x - c.x, up.z - c.z)).toBeCloseTo(g.heading, 9);
    const side = stationLocal(g, 0, fromCabin(c, { x: 1, z: 0 }));
    expect(side.b - stationLocal(g, 0, c).b).toBeCloseTo(1, 9);
  });
  it('停站時停在月台那側（+LANE）、車門只在迴轉完、出站前開著，行進中一定關著', () => {
    for (let t = 0; t < GONDOLA_PERIOD; t += 0.05) {
      const c = cabinAt(g, t, 0);
      if (c.stop === null) expect(c.doors).toBe(0);
      if (c.doors > 0) {
        expect(c.lane).toBeCloseTo(GONDOLA_LANE, 6);
        expect(c.along).toBeCloseTo(0, 6);
      }
    }
    expect(doorsAt(0, GONDOLA_TURN / 2)).toBe(0); // 山腳站還在繞迴轉輪
    expect(doorsAt(0, GONDOLA_DWELL / 2)).toBe(1);
    expect(doorsAt(0, GONDOLA_DWELL - 0.1)).toBe(0);
    expect(doorsAt(1, GONDOLA_DWELL / 2 - 1)).toBe(1);
    expect(doorsAt(1, GONDOLA_DWELL - GONDOLA_TURN / 2)).toBe(0); // 山頂站已經在繞迴轉輪
    // 兩站開門時都停在同一側（車廂不轉向，車門一律朝 +side 的月台）
    const at0 = cabinAt(g, GONDOLA_DWELL / 2, 0), at1 = cabinAt(g, GONDOLA_DWELL + GONDOLA_TRAVEL + 3, 0);
    expect(stationLocal(g, 0, at0).b).toBeCloseTo(GONDOLA_LANE, 6);
    expect(stationLocal(g, 1, at1).b).toBeCloseTo(GONDOLA_LANE, 6);
    // 每站開門的時間夠走進走出
    let open = 0;
    for (let t = 0; t < GONDOLA_DWELL; t += 0.01) if (doorsAt(0, t) >= DOOR_PASS) open += 0.01;
    expect(open).toBeGreaterThan(5);
  });
  it('門關著時車廂裡怎麼走都出不去；門開著從門口走得出去、從側面牆走不出去', () => {
    let l = { x: 0, z: 0.3 };
    for (let i = 0; i < 200; i++) {
      const r = cabinStep(l, { x: 0.05, z: (i % 7) * 0.01 - 0.03 }, false);
      expect(r.out).toBe(false);
      l = r.l;
      expect(Math.abs(l.x)).toBeLessThanOrEqual(CABIN.inner);
      expect(l.z).toBeGreaterThan(CABIN.back);
      expect(l.z).toBeLessThan(CABIN.front);
    }
    // 門開著：門口那段往 +x 走得出去
    let m = { x: 0, z: (CABIN.door[0] + CABIN.door[1]) / 2 }, out = false;
    for (let i = 0; i < 40 && !out; i++) ({ l: m, out } = cabinStep(m, { x: 0.05, z: 0 }, true));
    expect(out).toBe(true);
    expect(m.x).toBeGreaterThan(CABIN.halfW);
    // 門開著但站在長椅那頭（門外面是牆）：出不去；往 −x（另一側沒門）也出不去
    for (const [start, d] of [[{ x: 0, z: CABIN.back + 0.2 }, { x: 0.05, z: 0 }], [{ x: 0, z: 0.35 }, { x: -0.05, z: 0 }]] as const) {
      let q: { x: number; z: number } = { ...start }, gone = false;
      for (let i = 0; i < 40; i++) ({ l: q, out: gone } = cabinStep(q, d, true));
      expect(gone).toBe(false);
      expect(Math.abs(q.x)).toBeLessThanOrEqual(CABIN.inner);
    }
    // 站在門口時門關上：退回車廂裡
    const back = cabinStep({ x: CABIN.halfW, z: 0.35 }, { x: 0, z: 0 }, false);
    expect(back.l.x).toBeLessThanOrEqual(CABIN.inner);
  });
  it('按 F 上車站的位置在車廂裡：門關上也不會被推動，門開著往外走得出去', () => {
    for (const open of [false, true]) {
      const r = cabinStep(BOARD_POINT, { x: 0, z: 0 }, open);
      expect(r.out).toBe(false);
      expect(r.l).toEqual(BOARD_POINT);
    }
    let m = BOARD_POINT, out = false;
    for (let i = 0; i < 40 && !out; i++) ({ l: m, out } = cabinStep(m, { x: 0.05, z: 0 }, true));
    expect(out).toBe(true);
  });
  it('月台旁的軌道區擋人：只有停著、門開著的車廂門口走得進去', () => {
    const t0 = GONDOLA_DWELL / 2; // 車廂 0 停在山腳站、門開著
    const id = openCabinAt(g, t0, 0);
    expect(id).toBe(0);
    const c = cabinAt(g, t0, 0);
    const door = fromCabin(c, { x: CABIN.halfW, z: 0.35 });
    expect(fenceAt(g, door)).toBe(0);
    expect(boardAt(g, t0, door)?.id).toBe(0);
    // 門旁邊的牆、車廂中間：不算門口
    expect(boardAt(g, t0, fromCabin(c, { x: CABIN.halfW, z: -0.3 }))).toBeNull();
    expect(boardAt(g, t0, fromCabin(c, { x: 0, z: 0.35 }))).toBeNull();
    // 門關著（迴轉中）就走不進去
    expect(boardAt(g, 0.5, door)).toBeNull();
    // 月台上（下車的地方）不在軌道區；推出去的點也不在
    expect(fenceAt(g, g.stops[0].exit)).toBeNull();
    const inside = fromCabin(c, { x: 0, z: 0 });
    expect(fenceAt(g, fenceOut(g, 0, inside))).toBeNull();
    // 下車走出門外的位置在月台上（不會被軌道區推回去）
    let m = { x: 0, z: 0.35 }, out = false;
    for (let i = 0; i < 40 && !out; i++) ({ l: m, out } = cabinStep(m, { x: 0.05, z: 0 }, true));
    expect(fenceAt(g, fromCabin(c, m))).toBeNull();
  });
});

it('uses the real stations and reverses the cable points for downhill navigation', () => {
  const gondola = gondolaFor(leisureFor({ minX: -100, maxX: 100, minZ: -80, maxZ: 80 }));
  const [base, summit] = gondola.stops;
  expect(gondolaMapRoute(gondola, base.exit, base.exit)).toBeNull();
  expect(gondolaMapRoute(gondola, base.exit, summit.exit)?.points).toEqual(gondola.poles);
  const downhill = gondolaMapRoute(gondola, summit.exit, base.exit);
  expect(downhill?.start).toEqual(summit.exit);
  expect(downhill?.end).toEqual(base.exit);
  expect(downhill?.points).toEqual([...gondola.poles].reverse());
});
