import { describe, expect, it } from 'vitest';
import { grenadeLaunch, grenadePower } from './grenadeCharge';
describe('手榴彈蓄力', () => {
  it('短按到蓄滿距離連續增加，過度長按不再加速', () => {
    const near = grenadeLaunch(grenadePower(0));
    const half = grenadeLaunch(grenadePower(.6));
    const full = grenadeLaunch(grenadePower(1.2));
    expect(near.speed).toBeLessThan(half.speed);
    expect(half.speed).toBeLessThan(full.speed);
    expect(near.up).toBeLessThan(full.up);
    expect(grenadeLaunch(grenadePower(60))).toEqual(full);
  });
  it('無效或負數的時間不會造成無限投擲速度', () => {
    for (const time of [-1, NaN, Infinity]) {
      const launch = grenadeLaunch(grenadePower(time));
      expect(Number.isFinite(launch.speed)).toBe(true);
      expect(launch).toEqual(grenadeLaunch(0));
    }
  });
});
