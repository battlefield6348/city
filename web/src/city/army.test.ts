import { describe, expect, it } from 'vitest';
import { ARMY_SIZE, beamHits, blastUnits, DRIVER_TIMEOUT, driveUnit, fallWreck, packArmy, PARKED_JETS, parseArmy, spawnArmy, stepArmy, UNIT_ALT, UNIT_KINDS, WRECK_KEEP } from './army';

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
    expect(parseArmy([[1, 9, 0, 0, 0, 0, 0, -1, 0]])).toBeNull();
    expect(parseArmy([[1, 0, 'x', 0, 0, 0, 0, -1, 0]])).toBeNull();
    expect(parseArmy([[1, 0, 0, 0, 0, 0, 0]])).toBeNull(); // 舊格式
    a.units[0]!.driver = 7;
    expect(parseArmy(packArmy(a))![0]!.driver).toBe(7);
    // 砲塔方向（2026-11-17）：玩家開的照 av 第 7 欄、跟著 ar 傳出去；舊版 9 欄當朝車頭
    const tank = a.units.find((x) => x.kind === 'tank')!;
    tank.driver = null;
    expect(driveUnit(a, 9, [tank.id, tank.x, 0, tank.z, 0.5, 0, 2])).toBe(true);
    expect(parseArmy(packArmy(a))!.find((x) => x.id === tank.id)!.turret).toBe(2);
    expect(parseArmy([packArmy(a)[0]!.slice(0, 9)])![0]!.turret).toBe(packArmy(a)[0]![5]);
    expect(parseArmy('no')).toBeNull();
  });

  it('機場停的戰鬥機：不動、不開火、不算進要補的數量', () => {
    const stands = [{ x: 100, z: 0, heading: 1 }, { x: 100, z: 5, heading: 1 }, { x: 100, z: 10, heading: 1 }, { x: 100, z: 15, heading: 1 }];
    const a = spawnArmy(t, seq(3), stands);
    const parked = a.units.filter((u) => u.parked);
    expect(parked).toHaveLength(PARKED_JETS);
    const shots = [];
    for (let i = 0; i < 200; i++) shots.push(...stepArmy(a, t, 0.1, seq(i)));
    for (const u of parked) expect([u.x, u.y, u.z]).toEqual([100, 0, stands[parked.indexOf(u)]!.z]);
    expect(a.units.filter((u) => u.kind === 'jet' && !u.parked && u.dead === null)).toHaveLength(ARMY_SIZE.jet);
  });

  it('機場的戰鬥機打爆了馬上在原位補，開走的不補', () => {
    const stands = [{ x: 100, z: 0, heading: 1 }, { x: 100, z: 5, heading: 1 }, { x: 100, z: 10, heading: 1 }];
    const a = spawnArmy(t, seq(3), stands);
    const parked = () => a.units.filter((u) => u.parked && u.dead === null);
    const first = parked()[0]!;
    blastUnits(a, { x: 100, y: 0, z: 0 }, 1);
    stepArmy(a, t, 0.1, seq(1));
    expect(parked()).toHaveLength(3);
    expect(a.units.some((u) => u.id === first.id)).toBe(false); // 殘骸換掉
    const jet = parked()[1]!;
    expect(driveUnit(a, 7, [jet.id, 100, 0, 5, 1, 0])).toBe(true);
    stepArmy(a, t, 0.1, seq(2));
    expect(parked()).toHaveLength(2); // 開走不補
    expect(driveUnit(a, 7, [jet.id, 300, 20, 5, 1, 1])).toBe(true); // 墜毀
    stepArmy(a, t, 0.1, seq(3));
    expect(parked()).toHaveLength(3);
  });

  it('先搶先贏：第一個在旁邊的人拿到，別人搶不走；沒送位置就交還給電腦', () => {
    const a = spawnArmy(t, seq(6));
    const tank = a.units.find((u) => u.kind === 'tank')!;
    const soldier = a.units.find((u) => u.kind === 'soldier')!;
    expect(driveUnit(a, 1, [tank.id, tank.x + 30, 0, tank.z, 0, 0])).toBe(false); // 太遠
    expect(driveUnit(a, 1, [soldier.id, soldier.x, 0, soldier.z, 0, 0])).toBe(false); // 士兵不能開
    expect(driveUnit(a, 1, [tank.id, tank.x, 0, tank.z, 0, 0])).toBe(true);
    expect(driveUnit(a, 2, [tank.id, tank.x, 0, tank.z, 0, 0])).toBe(false);
    expect(driveUnit(a, 1, [tank.id, 5, 0, 6, 2, 0])).toBe(true);
    expect([tank.x, tank.z, tank.heading, tank.driver]).toEqual([5, 6, 2, 1]);
    // 開走的不算數，電腦補一台；開的人一直送位置就一直是他的
    for (let i = 0; i < 100; i++) {
      stepArmy(a, t, 0.1, seq(i));
      driveUnit(a, 1, [tank.id, 5, 0, 6, 2, 0]);
    }
    expect(a.units.filter((u) => u.kind === 'tank' && u.dead === null && u.driver === null)).toHaveLength(ARMY_SIZE.tank);
    expect([tank.x, tank.z, tank.driver]).toEqual([5, 6, 1]);
    for (let i = 0; i <= DRIVER_TIMEOUT * 10; i++) stepArmy(a, t, 0.1, seq(i));
    expect(tank.driver).toBeNull();
    expect(driveUnit(a, 1, ['x', 0, 0, 0, 0, 0])).toBe(false);
  });

  it('開的人墜毀：那台算打爆；天上的戰鬥機搶不到', () => {
    const a = spawnArmy(t, seq(8), [{ x: 100, z: 0, heading: 0 }]);
    const jet = a.units.find((u) => u.parked)!;
    const flying = a.units.find((u) => u.kind === 'jet' && !u.parked)!;
    expect(driveUnit(a, 3, [flying.id, flying.x, flying.y, flying.z, 0, 0])).toBe(false);
    expect(driveUnit(a, 3, [jet.id, 100, 0, 0, 0, 0])).toBe(true);
    expect(jet.parked).toBe(false);
    expect(driveUnit(a, 3, [jet.id, 120, 20, 0, 0, 1])).toBe(true);
    expect(jet.dead).toBe(0);
  });
  it('從軍事基地出動（S128）：有停車位的從基地出發、地面部隊遠的時候開快一點、飛的從地面爬升；士兵照舊在外圍', () => {
    const depot = [{ kind: 'tank' as const, x: 300, z: 0, heading: 0 }, { kind: 'heli' as const, x: 300, z: 10, heading: 0 }];
    const a = spawnArmy(t, seq(9), [], depot);
    const tanks = a.units.filter((u) => u.kind === 'tank');
    expect(tanks.every((u) => u.x === 300 && u.z === 0)).toBe(true);
    const heli = a.units.find((u) => u.kind === 'heli')!;
    expect([heli.x, heli.y, heli.z]).toEqual([300, 0, 10]);
    expect(a.units.filter((u) => u.kind === 'soldier').every((u) => Math.hypot(u.x - t.x, u.z - t.z) < 70)).toBe(true);
    stepArmy(a, t, 0.5, seq(1));
    expect(300 - tanks[0]!.x).toBeGreaterThan(2.5 * 0.5 * 2); // 照打仗速度只走 1.25
    expect(heli.y).toBeGreaterThan(0);
    for (let i = 0; i < 40; i++) stepArmy(a, t, 0.1, seq(i));
    expect(heli.y).toBe(UNIT_ALT.heli);
  });

  it('打下來的戰鬥機帶著慣性往前下墜、落地停住；直升機邊掉邊打轉（2026-11-27 使用者：不是原地掉）', () => {
    const a = spawnArmy(t, seq(3));
    const jet = a.units.find((u) => u.kind === 'jet')!;
    for (let i = 0; i < 30; i++) stepArmy(a, t, 1 / 30, seq(9)); // 飛一秒，量出速度
    const v0 = Math.hypot(jet.vel!.x, jet.vel!.z);
    expect(v0).toBeGreaterThan(15); // 戰鬥機速度 26
    jet.dead = 0;
    const start = { x: jet.x, z: jet.z };
    for (let i = 0; i < 300 && jet.y > 0; i++) stepArmy(a, t, 1 / 30, seq(9));
    expect(jet.y).toBe(0);
    expect(Math.hypot(jet.x - start.x, jet.z - start.z)).toBeGreaterThan(30); // 往前滑了一大段，不是原地掉
    const landed = { x: jet.x, z: jet.z };
    for (let i = 0; i < 30; i++) stepArmy(a, t, 1 / 30, seq(9));
    expect(jet.x).toBe(landed.x); // 落地停住
    const heli = { ...a.units.find((u) => u.kind === 'heli')!, dead: 0, y: 10, vel: { x: 3, y: 0, z: 0 } };
    const h0 = heli.heading, x0 = heli.x;
    fallWreck(heli, 0.5);
    expect(heli.heading).not.toBe(h0);
    expect(heli.x).toBeGreaterThan(x0);
    expect(heli.y).toBeLessThan(10);
  });
});
