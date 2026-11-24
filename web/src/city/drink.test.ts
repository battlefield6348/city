import { describe, expect, it } from 'vitest';
import { addDrink, blackedOut, BLACKOUT_AT, drunkAt, SOBER, SOBER_SECONDS, stagger, STAGGER_FROM, swayOf, SWAY_FROM } from './drink';

describe('夜店喝酒（S185）', () => {
  it('一杯一杯加上去，隔一段時間會退', () => {
    let d = SOBER;
    for (let i = 0; i < 3; i++) d = addDrink(d, 100);
    expect(drunkAt(d, 100)).toBe(3);
    expect(drunkAt(d, 100 + SOBER_SECONDS)).toBeCloseTo(2);
    expect(drunkAt(d, 100 + SOBER_SECONDS * 10)).toBe(0);
    expect(drunkAt(addDrink(d, 100 + SOBER_SECONDS), 100 + SOBER_SECONDS)).toBeCloseTo(3); // 退了一杯又喝一杯
  });
  it('幾杯起晃、幾杯起走不穩、幾杯斷片', () => {
    expect(swayOf(SWAY_FROM - 1)).toBe(0);
    expect(swayOf(SWAY_FROM - 0.01)).toBeGreaterThan(0); // 剛喝完第 3 杯（退了一點點）就要開始晃
    expect(swayOf(BLACKOUT_AT - 1)).toBeGreaterThan(swayOf(SWAY_FROM));
    expect(stagger([1, 0], STAGGER_FROM - 1, 1)).toEqual([1, 0]);
    expect(stagger([1, 0], STAGGER_FROM, 1)[1]).not.toBe(0);
    expect(stagger([0, 0], BLACKOUT_AT, 1)).toEqual([0, 0]); // 站著不動不會自己走
    expect(blackedOut(BLACKOUT_AT - 1)).toBe(false);
    expect(blackedOut(BLACKOUT_AT)).toBe(true);
  });
});
