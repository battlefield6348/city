import { describe, expect, it } from 'vitest';
import { ARMY_SIZE, beamHits, blastUnits, packArmy, parseArmy, spawnArmy, stepArmy, UNIT_KINDS, WRECK_KEEP } from './army';

const seq = (seed = 1) => () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
const t = { x: 0, z: 0, height: 13 };

describe('軍隊', () => {
  it('每種照數量出現在怪獸外圍', () => {
    const a = spawnArmy(t, seq());
    for (const k of UNIT_KINDS) expect(a.units.filter((u) => u.kind === k)).toHaveLength(ARMY_SIZE[k]);
    for (const u of a.units) expect(Math.hypot(u.x, u.z)).toBeGreaterThan(40);
  });

  it('跑一陣子會靠近並開火，打的都是怪獸身上', () => {
    const a = spawnArmy(t, seq(7));
    const rand = seq(3);
    const shots = [];
    for (let i = 0; i < 300; i++) shots.push(...stepArmy(a, t, 0.1, rand));
    expect(shots.length).toBeGreaterThan(20);
    for (const s of shots) {
      expect(Math.hypot(s.to.x, s.to.z)).toBeLessThan(3);
      expect(s.to.y).toBeGreaterThan(0);
      expect(s.to.y).toBeLessThan(13);
    }
    const tanks = a.units.filter((u) => u.kind === 'tank');
    for (const u of tanks) expect(Math.hypot(u.x, u.z)).toBeLessThan(30);
    expect(new Set(shots.map((s) => s.kind))).toEqual(new Set(['shell', 'bullet', 'missile']));
  });

  it('光束打到的打爆，殘骸過一陣子收掉並補新的', () => {
    const a = spawnArmy(t, seq(5));
    const u = a.units[0]!;
    const v = { x: u.x, y: u.y + 0.5 - 10, z: u.z };
    const n = Math.hypot(v.x, v.y, v.z);
    const hit = beamHits(a, { x: 0, y: 10, z: 0 }, { x: v.x / n, y: v.y / n, z: v.z / n }, 200, 1.5);
    expect(hit.map((h) => h.id)).toContain(u.id);
    const rand = seq(9);
    for (let i = 0; i < (WRECK_KEEP + 10) * 10; i++) stepArmy(a, t, 0.1, rand);
    expect(a.units.some((x) => x.id === u.id)).toBe(false);
    expect(a.units.filter((x) => x.dead === null && x.kind === u.kind)).toHaveLength(ARMY_SIZE[u.kind]);
  });

  it('爆炸範圍內的打爆', () => {
    const a = spawnArmy(t, seq(2));
    const u = a.units[3]!;
    expect(blastUnits(a, { x: u.x, y: u.y, z: u.z }, 2).map((h) => h.id)).toContain(u.id);
  });

  it('打包拆開一樣、壞資料整包不收', () => {
    const a = spawnArmy(t, seq(4));
    const back = parseArmy(JSON.parse(JSON.stringify(packArmy(a))))!;
    expect(back).toHaveLength(a.units.length);
    expect(back[0]!.kind).toBe(a.units[0]!.kind);
    expect(parseArmy([[1, 9, 0, 0, 0, 0, 0]])).toBeNull();
    expect(parseArmy([[1, 0, 'x', 0, 0, 0, 0]])).toBeNull();
    expect(parseArmy('no')).toBeNull();
  });
});
