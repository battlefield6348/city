import { describe, expect, it } from 'vitest';
import { HELI_SPEED, MAX_ALT, grounded, stepHeli, type HeliInput, type HeliState } from './heli';
import type { Point } from './walk';

const bounds = { minX: -50, maxX: 50, minZ: -50, maxZ: 50 };
// 地面高 0；x 在 4～6 之間是一棟高 5 的建築；(−5, 0) 有一根高 2 的桿子
const floorAt = (p: Point) => (p.x > 4 && p.x < 6 ? 5 : 0);
const blocked = (p: Point, y: number) => floorAt(p) > y + 0.03 || (Math.hypot(p.x + 5, p.z) < 0.3 && y < 2);
const start: HeliState = { x: 0, y: 0, z: 0, heading: Math.PI / 2, vx: 0, vz: 0, vy: 0, spin: 0, roll: 0 }; // 機頭朝 +x

function fly(s: HeliState, input: Partial<HeliInput> | null, seconds: number) {
  let hit = 0;
  let crashed = false;
  for (let t = 0; t < seconds; t += 1 / 60) {
    const r = stepHeli(s, input && { throttle: 0, yaw: 0, lift: 0, ...input }, 1 / 60, floorAt, blocked, bounds);
    s = r.state;
    hit = Math.max(hit, r.hit);
    crashed ||= r.crashed;
  }
  return { s, hit, crashed };
}

describe('stepHeli', () => {
  it('停在地上時不能平移、不能轉，要先升空', () => {
    const { s } = fly(start, { throttle: 1, yaw: 1 }, 1);
    expect([s.x, s.z, s.heading]).toEqual([0, 0, Math.PI / 2]);
    expect(grounded(s, floorAt)).toBe(true);
  });

  it('升空後往機頭方向飛、慢慢加速到最快；不會超過最高高度', () => {
    const up = fly(start, { lift: 1 }, 20).s;
    expect(up.y).toBe(MAX_ALT);
    const { s } = fly(up, { throttle: 1 }, 5);
    expect(s.x).toBeGreaterThan(10);
    expect(Math.abs(s.z)).toBeLessThan(1e-9);
    expect(Math.hypot(s.vx, s.vz)).toBeGreaterThan(HELI_SPEED * 0.9);
  });

  it('停在比 MAX_ALT 還高的屋頂上也飛得起來；飛離屋頂不會被往下壓', () => {
    const roof = 40;
    const onRoof = (p: { x: number; z: number }) => (Math.abs(p.x) < 2 && Math.abs(p.z) < 2 ? roof : 0);
    const run = (s: HeliState, input: HeliInput, seconds: number) => {
      for (let t = 0; t < seconds; t += 0.05) s = stepHeli(s, input, 0.05, onRoof, () => false, bounds).state;
      return s;
    };
    const up = run({ ...start, y: roof }, { throttle: 0, yaw: 0, lift: 1 }, 20);
    expect(up.y).toBeCloseTo(roof + MAX_ALT);
    const away = run(up, { throttle: 1, yaw: 0, lift: 0 }, 3);
    expect(Math.hypot(away.x, away.z)).toBeGreaterThan(5);
    expect(away.y).toBeCloseTo(roof + MAX_ALT);
  });

  it('撞到比自己低飛的建築：停在牆前、反彈、機身被撞得打轉與晃，之後慢慢收回', () => {
    const low = fly(start, { lift: 1 }, 1).s; // 高 3，比建築低
    const r = fly(low, { throttle: 1 }, 2);
    expect(r.s.x).toBeLessThan(4);
    expect(r.hit).toBeGreaterThan(1);
    // 剛撞到那一格：打轉、晃都有
    let cur = low;
    for (let i = 0; i < 600; i++) {
      const step = stepHeli(cur, { throttle: 1, yaw: 0, lift: 0 }, 1 / 60, floorAt, blocked, bounds);
      cur = step.state;
      if (step.hit) break;
    }
    expect(Math.abs(cur.spin)).toBeGreaterThan(0.5);
    expect(Math.abs(cur.roll)).toBeGreaterThan(0.05);
    const calm = fly(r.s, {}, 5).s;
    expect(Math.abs(calm.spin)).toBeLessThan(0.05);
    expect(Math.abs(calm.roll)).toBeLessThan(0.01);
  });

  it('桿子也會撞到；飛高過桿子就不會', () => {
    const back = { ...fly(start, { lift: 1 }, 0.5).s, heading: -Math.PI / 2 }; // 高 1.5，機頭朝 −x
    expect(fly(back, { throttle: 1 }, 2).hit).toBeGreaterThan(0);
    const high = { ...fly(start, { lift: 1 }, 1).s, heading: -Math.PI / 2 }; // 高 3
    expect(fly(high, { throttle: 1 }, 2).hit).toBe(0);
  });

  it('飛高過建築就過得去，也能降落在屋頂上', () => {
    const high = fly(start, { lift: 1 }, 2.5).s; // 高 7.5
    const { s } = fly({ ...high, x: 5 }, { lift: -1 }, 5);
    expect(s.y).toBe(5);
    expect(grounded(s, floorAt)).toBe(true);
  });

  it('沒人開時往下掉：從高處掉到地上墜毀；停在地上的不會', () => {
    const high = fly(start, { lift: 1 }, 2).s; // 高 6
    const r = fly(high, null, 4);
    expect(r.s.y).toBe(0);
    expect(r.crashed).toBe(true);
    expect(fly(start, null, 2).crashed).toBe(false);
  });
});
