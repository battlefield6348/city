import { describe, expect, it } from 'vitest';
import type { Airport } from './airport';
import type { Base } from './base';
import { combinerPads, combinerSites, COUNTDOWN, hatchOpen, leaderGo, packCombiner, parseCombiner, roster, RUN_END, slotOf, SORTIE, TRAVEL, vehiclePose } from './combiner';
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
      for (let t = 0.05; t <= RUN_END; t += 0.05) {
        const p = vehiclePose(pads[role], join, t);
        expect(Math.hypot(p.x - prev.x, p.y - prev.y, p.z - prev.z)).toBeLessThan(6); // 0.05 秒最多 6（每秒 120）
        prev = p;
      }
      const end = vehiclePose(pads[role], join, RUN_END);
      const slot = slotOf(role, join);
      expect(Math.hypot(end.x - slot.x, end.y - slot.y, end.z - slot.z)).toBeLessThan(0.01);
      expect(vehiclePose(pads[role], join, SORTIE).y).toBeGreaterThanOrEqual(0); // 出擊完已經出地面
    });
  }
  it('時間軸長度：出擊 6 秒＋前往 12 秒＋停 3 秒', () => {
    expect(SORTIE).toBe(6);
    expect(TRAVEL).toBe(12);
    expect(RUN_END).toBe(21);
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
