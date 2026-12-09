import { describe, expect, it } from 'vitest';
import { GUARD_SPAWN_MAX, GUARD_SPAWN_MIN, guardHitChance, guardSpawnSpot, guardsFor } from './magicGuards';

const seq = (vals: number[]) => {
  let i = 0;
  return () => vals[i++ % vals.length]!;
};

describe('S229 魔法衛兵', () => {
  it('衛兵近距離也會失準，遠距離與對掃把騎士更難命中', () => {
    expect(guardHitChance(0, false)).toBeLessThanOrEqual(0.45);
    expect(guardHitChance(8, false)).toBeLessThan(guardHitChance(2, false));
    expect(guardHitChance(8, true)).toBeLessThan(guardHitChance(8, false));
  });

  it('星數決定人數，最多 3 星', () => {
    expect([0, 1, 2, 3, 5].map(guardsFor)).toEqual([0, 2, 4, 6, 6]);
  });

  it('現身點在範圍內、看不到你的優先', () => {
    const t = { x: 10, z: -4 };
    const p = guardSpawnSpot(t, Math.random, () => true, (q) => q.x > t.x)!;
    const d = Math.hypot(p.x - t.x, p.z - t.z);
    expect(d).toBeGreaterThanOrEqual(GUARD_SPAWN_MIN - 1e-9);
    expect(d).toBeLessThanOrEqual(GUARD_SPAWN_MAX + 1e-9);
    expect(p.x).toBeGreaterThan(t.x);
  });

  it('都看得到就退回第一個站得住的；都站不住回 null', () => {
    const t = { x: 0, z: 0 };
    expect(guardSpawnSpot(t, seq([0, 0.5]), () => true, () => false)).toEqual({ x: 9, z: 0 });
    expect(guardSpawnSpot(t, Math.random, () => false, () => true)).toBeNull();
  });
});
