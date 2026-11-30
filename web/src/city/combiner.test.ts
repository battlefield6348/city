import { describe, expect, it } from 'vitest';
import type { Airport } from './airport';
import type { Base } from './base';
import { ARRIVE, combinerPads, combinerSites, COUNTDOWN, crewHost, myRoles, hatchOpen, leaderGo, packCombiner, parseCombiner, robotHeading, roster, RUN_END, slotOf, SORTIE, TRAVEL, vehicleFrame, vehiclePose } from './combiner';
import { COMBINE, eyesGlow, FORMATION, GROW, partBlend, PARTS, RISE } from './combinerParts';
import { mountainSurface, SUMMIT_Y, type Mountain } from './mountain';
import { highwayFor } from './highway';
import { layoutCity } from './layout';
import { leisureFor } from './leisure';
import { suburbsFor } from './suburbs';
import { walkBounds } from './walk';
import { openGround, SITE_R } from './combiner';
import type { IssueSummary } from '@/api/issues';

const airport = {
  side: 'e',
  world: (u: number, v: number) => ({ x: u, z: v }),
  runway: { a: { x: 60, z: -45 }, b: { x: 60, z: 45 }, width: 4 }
} as unknown as Airport;
const issue = (n: number): IssueSummary => ({ key: `IINI-${n}`, type: 'story', status: 'todo', priority: 'medium', summary: '', parent_key: null, assignee_id: null, reporter_id: null, labels: [], due_date: null, sprint_id: null, story_points: 3, created_at: '2026-10-01T00:00:00Z', updated_at: '2026-10-01T00:00:00Z', deleted_at: null });
const layout = layoutCity(Array.from({ length: 120 }, (_, i) => issue(i + 1)));
const hw = highwayFor(layout)!;
const sub = suburbsFor(layout, hw);
const hill: Mountain = leisureFor(sub.bounds, sub.plazas.find((p) => p.kind === 'shrine'), hw.airport?.side, sub).hill;
const base = { gate: { x: -60, z: 0 }, door: { x: -72, z: 0 }, out: { x: -1, z: 0 } } as unknown as Base;

describe('combinerPads', () => {
  it('三座平台：頭胸在跑道旁、手在基地大門外的門前廣場（圍牆裡會被衛兵通緝）、腳在八卦山腳停車場', () => {
    const p = combinerPads(airport, hill, base)!;
    expect(p.head.from).toEqual({ x: 60, z: -45 }); // 從跑道 A 端出發
    expect(p.head.runway!.len).toBeCloseTo(90); // 整條跑道是斜坡
    expect(p.head.stand.x).toBeLessThan(60 - 2); // 站在跑道靠城市那側，不在跑道上
    expect(p.arms.from).toEqual({ x: -66, z: 0 }); // 外環入口與大門中間
    expect(p.arms.stand.x).toBeGreaterThan(-72); // 在大門外
    expect(Math.abs(p.arms.stand.z)).toBeCloseTo(3);
    expect(Math.hypot(p.legs.stand.x - hill.parking.x, p.legs.stand.z - hill.parking.z)).toBeCloseTo(3.5); // 在山腳停車場報到
  });
  it('少任何一個地點（小城市沒機場）就沒有', () => {
    expect(combinerPads(null, hill, base)).toBeNull();
    expect(combinerPads(airport, null, base)).toBeNull();
    expect(combinerPads(airport, hill, null)).toBeNull();
  });
});

describe('combinerSites', () => {
  it('合體地點在機場對面那側城外、怪獸在機場那側，隔著整座城市', () => {
    const s = combinerSites({ minX: -30, maxX: 30, minZ: -20, maxZ: 20 }, 'e');
    expect(s.join.x).toBeLessThan(-30);
    expect(s.monster.x).toBeGreaterThan(30);
    expect(s.join.z).toBe(0);
  });
});

describe('roster／leaderGo', () => {
  it('同一座平台兩人搶，連線編號小的拿到；三座都有人才算齊、由最小編號的人定出擊時間', () => {
    const r = roster([
      { id: 5, role: 'head', go: null },
      { id: 3, role: 'head', go: null },
      { id: 7, role: 'arms', go: null }
    ]);
    expect(r.slots.head).toBe(3);
    expect(r.full).toBe(false);
    expect(leaderGo(r, 3, null, 1000)).toBeNull();
    const full = roster([{ id: 3, role: 'head', go: null }, { id: 7, role: 'arms', go: null }, { id: 9, role: 'legs', go: null }]);
    expect(full.leader).toBe(3);
    expect(leaderGo(full, 3, null, 1000)).toBe(1000 + COUNTDOWN * 1000);
    expect(leaderGo(full, 7, null, 1000)).toBeNull(); // 不是帶頭的人不定時間
    expect(leaderGo(full, 3, 4000, 2000)).toBe(4000); // 定了就不改
  });
  it('出擊時間照帶頭那人送的；有人走掉就沒有', () => {
    const r = roster([{ id: 3, role: 'head', go: 4000 }, { id: 7, role: 'arms', go: null }, { id: 9, role: 'legs', go: null }]);
    expect(r.go).toBe(4000);
    expect(roster([{ id: 3, role: 'head', go: null }, { id: 7, role: 'arms', go: null }]).go).toBeNull();
  });
  it('不齊時有人按 R 不等了：照他送的時間出擊（取最早）；搶輸平台的人送的不算', () => {
    expect(roster([{ id: 3, role: 'head', go: null }, { id: 7, role: 'arms', go: 5000 }]).go).toBe(5000);
    expect(roster([{ id: 3, role: 'arms', go: null }, { id: 7, role: 'arms', go: 5000 }]).go).toBeNull();
  });
  it('缺的部位交給頭胸；頭胸也沒人就交給編號最小的', () => {
    expect(crewHost({ head: 9, arms: 3, legs: null })).toBe(9);
    expect(myRoles({ head: 9, arms: 3, legs: null }, 9, 'head')).toEqual(['head', 'legs']);
    expect(myRoles({ head: 9, arms: 3, legs: null }, 3, 'arms')).toEqual(['arms']);
    expect(myRoles({ head: null, arms: 3, legs: 5 }, 3, 'arms')).toEqual(['head', 'arms']);
    expect(myRoles({ head: null, arms: null, legs: 5 }, 5, 'legs')).toEqual(['head', 'arms', 'legs']);
  });
});

describe('packCombiner／parseCombiner', () => {
  it('來回一樣；壞資料不收', () => {
    expect(parseCombiner(packCombiner('legs', 1700000000000))).toEqual({ role: 'legs', go: 1700000000000 });
    expect(parseCombiner(packCombiner('head', null))).toEqual({ role: 'head', go: null });
    expect(parseCombiner([3])).toBeNull();
    expect(parseCombiner([0, -5])).toBeNull();
    expect(parseCombiner([0.5])).toBeNull();
    expect(parseCombiner('x')).toBeNull();
  });
});

describe('vehiclePose', () => {
  const pads = combinerPads(airport, hill, base)!;
  const join = { x: -40, z: 0 };
  for (const role of ['head', 'arms', 'legs'] as const) {
    it(`${role}：出擊前在地下、全程不瞬移、最後停在合體位置`, () => {
      const hidden = vehiclePose(pads[role], join, -1);
      expect(hidden.y).toBeLessThan(role === 'legs' ? mountainSurface(hill, hidden)! - 1 : -1); // 地下（鑽頭戰車是山體裡）
      let prev = vehiclePose(pads[role], join, 0);
      for (let t = 0.05; t <= ARRIVE; t += 0.05) {
        const p = vehiclePose(pads[role], join, t);
        expect(Math.hypot(p.x - prev.x, p.y - prev.y, p.z - prev.z)).toBeLessThan(6); // 0.05 秒最多 6（每秒 120）
        prev = p;
      }
      const end = vehiclePose(pads[role], join, ARRIVE);
      const slot = slotOf(role, join);
      expect(Math.hypot(end.x - slot.x, end.y - slot.y, end.z - slot.z)).toBeLessThan(0.01);
      expect(vehiclePose(pads[role], join, SORTIE).y).toBeGreaterThanOrEqual(0); // 出擊完已經出地面
    });
  }
  it('時間軸長度：出擊 6 秒＋前往 15 秒＋合體 15 秒＋擺姿勢 4 秒', () => {
    expect(SORTIE).toBe(6);
    expect(TRAVEL).toBe(15);
    expect(COMBINE).toBe(15);
    expect(RUN_END).toBe(40);
  });
});

describe('hatchOpen', () => {
  it('出擊前關著、前 1.5 秒打開、出擊後 2 秒開始合回、4 秒合好', () => {
    expect(hatchOpen(-1)).toBe(0);
    expect(hatchOpen(1.5)).toBe(1);
    expect(hatchOpen(SORTIE + 1)).toBe(1);
    expect(hatchOpen(SORTIE + 3)).toBeGreaterThan(0);
    expect(hatchOpen(SORTIE + 4)).toBe(0);
  });
});

describe('vehicleFrame（合體開始升到定位）', () => {
  const pads = combinerPads(airport, hill, base)!;
  const join = { x: -40, z: 0 };
  const h = robotHeading(join, { x: 100, z: 0 });
  it('機器人面向怪獸', () => expect(h).toBeCloseTo(Math.PI / 2));
  for (const role of ['head', 'arms', 'legs'] as const) {
    it(`${role}：接得上前往那段、RISE 秒後在定位且變大`, () => {
      const a = vehicleFrame(pads[role], join, h, ARRIVE), b = vehicleFrame(pads[role], join, h, ARRIVE + 0.05);
      expect(Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z)).toBeLessThan(0.5);
      const f = vehicleFrame(pads[role], join, h, ARRIVE + RISE);
      expect(f.scale).toBeCloseTo(GROW);
      expect(f.y).toBeCloseTo(FORMATION[role].p[1]);
      expect(Math.abs(Math.atan2(Math.sin(f.heading - h), Math.cos(f.heading - h)))).toBeLessThan(1e-6);
    });
  }
});

describe('PARTS／partBlend', () => {
  it('每塊零件的變形時間在合體動畫裡、名字不重複、不會兩個形態都沒有', () => {
    expect(new Set(PARTS.map((p) => `${p.role}:${p.name}`)).size).toBe(PARTS.length);
    for (const p of PARTS) {
      expect(p.at[0]).toBeGreaterThanOrEqual(RISE);
      expect(p.at[1]).toBeLessThanOrEqual(COMBINE);
      expect(p.v.s.some((n) => n > 0) || p.r.s.some((n) => n > 0)).toBe(true);
    }
  });
  it('時間窗前是載具、後是機器人，中間一路往前不倒退', () => {
    for (const p of PARTS) {
      expect(partBlend(p, 0)).toBe(0);
      expect(partBlend(p, COMBINE)).toBe(1);
      let prev = 0;
      for (let t = 0; t <= COMBINE; t += 0.1) { const k = partBlend(p, t); expect(k).toBeGreaterThanOrEqual(prev); prev = k; }
    }
  });
  it('三種部位都有零件；眼睛最後才亮', () => {
    for (const role of ['head', 'arms', 'legs']) expect(PARTS.some((p) => p.role === role)).toBe(true);
  });
  it('沒有憑空出現或消失的零件（使用者：載具的東西要留到機器人上）：每塊兩個形態都有大小', () => {
    for (const p of PARTS) {
      expect(p.v.s.some((n) => n > 0), `${p.name} 載具時`).toBe(true);
      expect(p.r.s.some((n) => n > 0), `${p.name} 機器人時`).toBe(true);
    }
    expect(eyesGlow(11)).toBe(0);
    expect(eyesGlow(COMBINE)).toBe(1);
  });
});

describe('出擊不撞東西', () => {
  const pads = combinerPads(airport, hill, base)!;
  const join = { x: -40, z: 0 };
  it('裝甲車出地面後原地升空：出擊期間離出擊口水平不超過 1.5', () => {
    for (const role of ['arms'] as const) for (let t = 0; t <= SORTIE; t += 0.1) {
      const p = vehiclePose(pads[role], join, t);
      expect(Math.hypot(p.x - pads[role].from.x, p.z - pads[role].from.z)).toBeLessThan(1.5);
    }
    expect(vehiclePose(pads.arms, join, SORTIE).y).toBe(0);
  });
  it('噴射機前往途中高過 cruise（全城最高的建築）', () => {
    expect(vehiclePose(pads.head, join, SORTIE + TRAVEL / 2, 60).y).toBeGreaterThan(55);
    expect(vehiclePose(pads.head, join, ARRIVE, 60).y).toBeCloseTo(slotOf('head', join).y);
  });
  it('裝甲車、鑽頭戰車在地面開：沿城市外圍那圈繞到合體地點，不穿過城市', () => {
    const ring = { minX: -40, maxX: 40, minZ: -30, maxZ: 30 }; // 城市 ±36、±26 再往外 4
    const city = { minX: -36, maxX: 36, minZ: -26, maxZ: 26 };
    for (const role of ['arms', 'legs'] as const) {
      let prev = vehiclePose(pads[role], join, SORTIE, 0, ring);
      for (let t = SORTIE; t <= ARRIVE; t += 0.05) {
        const p = vehiclePose(pads[role], join, t, 0, ring);
        if (t >= SORTIE + 1) expect(p.y).toBe(0); // 鑽頭戰車落在山腳，第一秒從那個高度開下來
        expect(p.x > city.minX + 0.01 && p.x < city.maxX - 0.01 && p.z > city.minZ + 0.01 && p.z < city.maxZ - 0.01).toBe(false);
        expect(Math.hypot(p.x - prev.x, p.z - prev.z)).toBeLessThan(6);
        prev = p;
      }
      const end = vehiclePose(pads[role], join, ARRIVE, 0, ring), slot = slotOf(role, join);
      expect(Math.hypot(end.x - slot.x, end.z - slot.z)).toBeLessThan(0.01);
    }
  });
});

describe('合體地點找空地（使用者：原本夾在城市與高架中間看不到）', () => {
  const s = sub;
  const open = openGround(s, hw, hill);
  const sites = combinerSites(walkBounds(layout), hw.airport!.side, open);
  it('合體地點整塊 SITE_R 內都是空草地：不在高架、公路、園區、八卦山上', () => {
    for (let a = 0; a < Math.PI * 2; a += 0.2) for (const r of [0, SITE_R / 2, SITE_R]) expect(open({ x: sites.join.x + Math.cos(a) * r, z: sites.join.z + Math.sin(a) * r })).toBe(true);
  });
  it('鑽頭戰車從八卦山山體中間破出來：出口在山坡上、車頭背對山頂，一躍不穿進山坡、落在山腳平地', () => {
    const legs = combinerPads(hw.airport!, hill, s.base)!.legs;
    expect(Math.sin(legs.heading) * (hill.summit.x - legs.from.x) + Math.cos(legs.heading) * (hill.summit.z - legs.from.z)).toBeLessThan(0);
    expect(legs.face!.y).toBeGreaterThan(SUMMIT_Y * 0.3);
    expect(mountainSurface(hill, legs.from)).toBeCloseTo(legs.face!.y, 1);
    for (let t = 2.5; t <= SORTIE; t += 0.05) {
      const p = vehiclePose(legs, { x: 0, z: 0 }, t);
      expect(p.y).toBeGreaterThanOrEqual((mountainSurface(hill, p) ?? 0) - 0.05);
    }
    const end = vehiclePose(legs, { x: 0, z: 0 }, SORTIE);
    expect(end.y).toBeCloseTo(mountainSurface(hill, end) ?? 0, 1); // 落在山腳地面上
  });
  it('還是在機場對面那側（跟怪獸隔著城市）', () => {
    const c = walkBounds(layout), cx = (c.minX + c.maxX) / 2, cz = (c.minZ + c.maxZ) / 2;
    expect((sites.join.x - cx) * (sites.monster.x - cx) + (sites.join.z - cz) * (sites.monster.z - cz)).toBeLessThan(0);
  });
});
