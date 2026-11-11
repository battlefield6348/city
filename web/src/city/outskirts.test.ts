import { describe, expect, it } from 'vitest';
import { featherRing, valueNoise } from './outskirts';

describe('漸層帶與雜訊', () => {
  it('雜訊在 0～1、相鄰點連續', () => {
    for (let x = 0; x < 50; x += 0.7) {
      const v = valueNoise(x, 3, 10);
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThanOrEqual(1);
      expect(Math.abs(valueNoise(x + 0.01, 3, 10) - v)).toBeLessThan(0.02);
    }
  });
  it('漸層帶的外圈都在多邊形外面', () => {
    const sq = [{ x: 0, z: 0 }, { x: 10, z: 0 }, { x: 10, z: 10 }, { x: 0, z: 10 }];
    const { inner, outer } = featherRing(sq, 4);
    expect(inner.length).toBe(outer.length);
    for (const p of outer) expect(p.x < 0 || p.x > 10 || p.z < 0 || p.z > 10).toBe(true);
    // 凹的 L 形、反方向繞：缺角那兩條邊的外圈也要在外面（不在 L 裡）
    const L = [{ x: 0, z: 0 }, { x: 0, z: 10 }, { x: 10, z: 10 }, { x: 10, z: 8 }, { x: 2, z: 8 }, { x: 2, z: 0 }];
    const inL = (p: { x: number; z: number }) => p.x > 0 && p.z > 0 && p.z < 10 && p.x < 10 && (p.x < 2 || p.z > 8);
    for (const p of featherRing(L, 1, 1.5, 0).outer) expect(inL(p)).toBe(false);
  });
});
