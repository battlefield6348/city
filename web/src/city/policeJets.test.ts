import { describe, expect, it } from 'vitest';

import { LOCK_SECONDS } from './lockOn';
import { fallJet, JET_FIRE_EVERY, JET_GONE, JET_HIT_CHANCE, JET_MISS_BY, JET_SEE, JET_SPAWN, leaveJet, missOffset, packJets, parseJets, spawnJet, stepJet, type PoliceJet } from './policeJets';

const target = { x: 0, y: 20, z: 0 };

// 跑 seconds 秒，記開火次數與看過的警告等級
function fly(j: PoliceJet, seconds: number, t = target, floor = 0) {
  let fired = 0;
  const locks = new Set<number>();
  for (let s = 0; s < seconds; s += 0.05) {
    const r = stepJet(j, t, floor, 0.05);
    if (r.fire) fired++;
    locks.add(r.lock);
  }
  return { fired, locks };
}

describe('policeJets', () => {
  it('從 JET_SPAWN 外生出來、機頭朝目標', () => {
    const j = spawnJet(1, target, Math.PI / 2);
    expect(Math.hypot(j.x - target.x, j.z - target.z)).toBeCloseTo(JET_SPAWN);
    expect(Math.abs(Math.atan2(Math.sin(j.heading + Math.PI / 2), Math.cos(j.heading + Math.PI / 2)))).toBeLessThan(1e-9);
  });

  it('飛過來、對準滿 LOCK_SECONDS 才開火，警告會經過鎖定中與鎖上', () => {
    const j = spawnJet(1, target, 0);
    const { fired, locks } = fly(j, 8);
    expect(fired).toBeGreaterThanOrEqual(1);
    expect([...locks]).toEqual(expect.arrayContaining([1, 2]));
  });

  it('一直對準也每 JET_FIRE_EVERY 秒最多一枚', () => {
    // 目標在正前方很遠、一直往後退：機頭一直對著
    const j = spawnJet(1, target, 0);
    const moving = { ...target };
    let fired = 0;
    for (let s = 0; s < 20; s += 0.05) {
      moving.z = j.z - 60;
      if (stepJet(j, moving, 0, 0.05).fire) fired++;
    }
    expect(fired).toBeLessThanOrEqual(Math.ceil(20 / JET_FIRE_EVERY) + 1);
    expect(fired).toBeGreaterThanOrEqual(2);
  });

  it('沒對準不累積鎖定（目標在背後）', () => {
    const j: PoliceJet = { ...spawnJet(1, target, 0), x: 0, z: 10, heading: 0 }; // 目標在正後方 10、機頭朝 +z
    const r = stepJet(j, target, 0, 0.05);
    expect([r.fire, r.lock]).toEqual([false, 0]);
    expect(LOCK_SECONDS).toBeGreaterThan(0);
  });

  it('高度往目標靠、不低於 floor', () => {
    const j = spawnJet(1, { x: 0, y: 2, z: 0 }, 0);
    fly(j, 5, { x: 0, y: 2, z: 0 }, 15);
    expect(j.y).toBeGreaterThanOrEqual(15 - 1e-9);
  });

  it('飛走：往外飛，離超過 JET_GONE 才收', () => {
    const j = spawnJet(1, target, 0);
    j.heading = 0; // 從 +z 那邊往外飛
    let gone = false;
    for (let s = 0; s < 10 && !gone; s += 0.1) gone = leaveJet(j, target, 0.1);
    expect(gone).toBe(true);
    expect(Math.hypot(j.x, j.z)).toBeGreaterThan(JET_GONE);
  });

  it('線上格式打包拆開一樣；壞資料整份不收、沒帶是空的', () => {
    const j = { ...spawnJet(3, target, 1), wreck: 2 };
    const [v] = parseJets(packJets([j]))!;
    expect(v).toEqual({ id: 3, x: Math.round(j.x * 100) / 100, y: Math.round(j.y * 100) / 100, z: Math.round(j.z * 100) / 100, heading: Math.round(j.heading * 100) / 100, wreck: true, leaving: false });
    expect(parseJets(undefined)).toEqual([]);
    expect(parseJets([[1, 2, 3]])).toBeNull();
    expect(parseJets([[1.5, 0, 0, 0, 0, 0]])).toBeNull();
    expect(parseJets([[1, NaN, 0, 0, 0, 0]])).toBeNull();
    expect(parseJets(Array(5).fill([1, 0, 0, 0, 0, 0]))).toBeNull();
  });

  it('飛走中的有標記；超過上限時在追的、墜毀的排前面，飛走中的最後截', () => {
    const mk = (id: number, o: Partial<PoliceJet>) => ({ ...spawnJet(id, target, 0), ...o });
    const list = [mk(1, { leaving: true }), mk(2, { leaving: true }), mk(3, { leaving: true }), mk(4, {}), mk(5, { wreck: 1 })];
    const v = parseJets(packJets(list))!;
    expect(v.map((j) => j.id)).toEqual([4, 5, 1, 2]);
    expect(v.map((j) => j.leaving)).toEqual([false, false, true, true]);
  });

  it('看得到的距離比生出來的近（一出現不會就看得到你）', () => {
    expect(JET_SEE).toBeLessThan(JET_SPAWN);
  });

  it('飛彈約兩成照舊追你，其他偏 JET_MISS_BY 追旁邊（炸不到）', () => {
    expect(missOffset(() => JET_HIT_CHANCE - 0.01)).toBeNull();
    for (const r of [JET_HIT_CHANCE, 0.5, 0.99]) {
      const o = missOffset(() => r)!;
      expect(Math.hypot(o.x, o.y, o.z)).toBeCloseTo(JET_MISS_BY);
    }
    let hits = 0;
    let seed = 1;
    const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < 5000; i++) if (!missOffset(rand)) hits++;
    expect(hits / 5000).toBeCloseTo(JET_HIT_CHANCE, 1);
  });

  it('打下來的警方戰鬥機沿航向帶著速度往前衝下去、落地停住、不打轉（2026-11-27 使用者：不是原地掉）', () => {
    const j: PoliceJet = { id: 1, x: 0, y: 30, z: 0, heading: Math.PI / 2, lockT: 0, cool: 0, wreck: 0, leaving: false }; // 朝 +x
    let t = 0;
    while (j.y > 0 && t < 20) { fallJet(j, 0, 1 / 30); t += 1 / 30; }
    expect(j.y).toBe(0);
    expect(j.x).toBeGreaterThan(60); // 往前衝了一大段
    expect(Math.abs(j.z)).toBeLessThan(1e-6);
    expect(j.heading).toBe(Math.PI / 2); // 不打轉
    const x = j.x;
    fallJet(j, 0, 0.5);
    expect(j.x).toBe(x); // 落地停住
  });
});
