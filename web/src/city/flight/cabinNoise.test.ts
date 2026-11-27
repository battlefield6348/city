import { describe, expect, it } from 'vitest';
import { noiseLevel } from './cabinNoise';
import { T_END, T_TOUCH } from './route';

describe('cabin noise', () => {
  it('起飛最大、巡航穩定、接地反推力一陣再安靜，整段連續不跳', () => {
    expect(noiseLevel(2)).toBeLessThan(0.3);
    expect(noiseLevel(15)).toBeGreaterThan(0.95);
    expect(noiseLevel(150)).toBeCloseTo(0.65);
    expect(noiseLevel(T_TOUCH + 1.5)).toBeGreaterThan(0.8);
    expect(noiseLevel(T_END)).toBeLessThan(0.35);
    for (let t = 0; t < T_END; t += 0.05) expect(Math.abs(noiseLevel(t + 0.05) - noiseLevel(t))).toBeLessThan(0.08);
  });
});
