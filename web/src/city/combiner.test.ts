import { describe, expect, it } from 'vitest';
import type { Airport } from './airport';
import type { Base } from './base';
import { ARRIVE, combinerPads, combinerSites, COUNTDOWN, hatchOpen, leaderGo, packCombiner, parseCombiner, robotHeading, roster, RUN_END, slotOf, SORTIE, TRAVEL, vehicleFrame, vehiclePose } from './combiner';
import { COMBINE, eyesGlow, FORMATION, GROW, partBlend, PARTS, RISE } from './combinerParts';
import type { SeaLayout } from './seaLayout';

const airport = {
  side: 'e',
  world: (u: number, v: number) => ({ x: u, z: v }),
  runway: { a: { x: 60, z: -45 }, b: { x: 60, z: 45 }, width: 4 }
} as unknown as Airport;
const sea = { pier: { u: 0, root: { x: 0, z: 80 }, tip: { x: 0, z: 114 }, heading: 0 } } as unknown as SeaLayout;
const base = { gate: { x: -60, z: 0 }, door: { x: -72, z: 0 }, out: { x: -1, z: 0 } } as unknown as Base;

describe('combinerPads', () => {
  it('三座平台：頭胸在跑道旁、手在碼頭岸上、腳在基地大門外的門前廣場（圍牆裡會被衛兵通緝）', () => {
    const p = combinerPads(airport, sea, base)!;
    expect(p.head.from).toEqual({ x: 60, z: 0 }); // 跑道正中間下沉
    expect(p.head.stand.x).toBeLessThan(60 - 2); // 站在跑道靠城市那側，不在跑道上
    expect(p.arms.from.z).toBeLessThan(80); // 碼頭往內陸
    expect(p.legs.from).toEqual({ x: -66, z: 0 }); // 外環入口與大門中間
    expect(p.legs.stand.x).toBeGreaterThan(-72); // 在大門外
    expect(Math.abs(p.legs.stand.z)).toBeCloseTo(3);
  });
  it('少任何一個地點（小城市沒機場、沒海）就沒有', () => {
    expect(combinerPads(null, sea, base)).toBeNull();
    expect(combinerPads(airport, null, base)).toBeNull();
    expect(combinerPads(airport, sea, null)).toBeNull();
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
    expect(roster([{ id: 3, role: 'head', go: 4000 }, { id: 7, role: 'arms', go: null }]).go).toBeNull();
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
  const pads = combinerPads(airport, sea, base)!;
  const join = { x: -40, z: 0 };
  for (const role of ['head', 'arms', 'legs'] as const) {
    it(`${role}：出擊前在地下、全程不瞬移、最後停在合體位置`, () => {
      expect(vehiclePose(pads[role], join, -1).y).toBeLessThan(-1);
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
  const pads = combinerPads(airport, sea, base)!;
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
    expect(eyesGlow(11)).toBe(0);
    expect(eyesGlow(COMBINE)).toBe(1);
  });
});

describe('出擊不撞東西', () => {
  const pads = combinerPads(airport, sea, base)!;
  const join = { x: -40, z: 0 };
  it('裝甲車、鑽頭戰車出地面後原地升空：出擊期間離出擊口水平不超過 1.5', () => {
    for (const role of ['arms', 'legs'] as const) for (let t = 0; t <= SORTIE; t += 0.1) {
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
        expect(p.y).toBe(0);
        expect(p.x > city.minX + 0.01 && p.x < city.maxX - 0.01 && p.z > city.minZ + 0.01 && p.z < city.maxZ - 0.01).toBe(false);
        expect(Math.hypot(p.x - prev.x, p.z - prev.z)).toBeLessThan(6);
        prev = p;
      }
      const end = vehiclePose(pads[role], join, ARRIVE, 0, ring), slot = slotOf(role, join);
      expect(Math.hypot(end.x - slot.x, end.z - slot.z)).toBeLessThan(0.01);
    }
  });
});
