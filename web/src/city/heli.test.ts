import { describe, expect, it } from 'vitest';
import { HELI_SPEED, LAND_GAP, MAX_ALT, grounded, stepHeli, type HeliInput, type HeliState } from './heli';
import type { Point } from './walk';

const bounds = { minX: -50, maxX: 50, minZ: -50, maxZ: 50 };
// 地面高 0；x 在 4～6 之間是一棟高 5 的建築
const floorAt = (p: Point) => (p.x > 4 && p.x < 6 ? 5 : 0);
const start: HeliState = { x: 0, y: 0, z: 0, heading: Math.PI / 2, vx: 0, vz: 0 }; // 機頭朝 +x

function fly(s: HeliState, input: Partial<HeliInput>, seconds: number) {
  for (let t = 0; t < seconds; t += 1 / 60) s = stepHeli(s, { throttle: 0, yaw: 0, lift: 0, ...input }, 1 / 60, floorAt, bounds);
  return s;
}

describe('stepHeli', () => {
  it('停在地上時不能平移、不能轉，要先升空', () => {
    const s = fly(start, { throttle: 1, yaw: 1 }, 1);
    expect([s.x, s.z, s.heading]).toEqual([0, 0, Math.PI / 2]);
    expect(grounded(s, floorAt)).toBe(true);
  });

  it('升空後往機頭方向飛、慢慢加速到最快；不會超過最高高度', () => {
    const up = fly(start, { lift: 1 }, 20);
    expect(up.y).toBe(MAX_ALT);
    const s = fly(up, { throttle: 1 }, 5);
    expect(s.x).toBeGreaterThan(10);
    expect(Math.abs(s.z)).toBeLessThan(1e-9);
    expect(Math.hypot(s.vx, s.vz)).toBeGreaterThan(HELI_SPEED * 0.9);
    expect(Math.hypot(s.vx, s.vz)).toBeLessThanOrEqual(HELI_SPEED + 1e-9);
  });

  it('飛得比建築低時撞上去停住；飛高一點就過得去，也能降落在屋頂上', () => {
    const low = fly(start, { lift: 1 }, 1); // 高 3，比建築低
    const blocked = fly(low, { throttle: 1 }, 3);
    expect(blocked.x).toBeLessThan(4);
    const high = fly(start, { lift: 1 }, 2.5); // 高 7.5
    const over = fly({ ...high, x: 5 }, { lift: -1 }, 5);
    expect(over.y).toBe(5);
    expect(grounded(over, floorAt)).toBe(true);
  });

  it('下降最多到地面', () => {
    const s = fly({ ...start, y: 2 }, { lift: -1 }, 3);
    expect(s.y).toBe(0);
    expect(s.y).toBeLessThan(LAND_GAP);
  });
});
