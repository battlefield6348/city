import { describe, expect, it } from 'vitest';
import { boxDistance, featherRing, outskirtFields, valueNoise } from './outskirts';

const city = { minX: -30, maxX: 30, minZ: -30, maxZ: 30 };
const everywhere = () => true;

describe('農田（S125）', () => {
  it('農田在外圍、同一張地圖一樣、ok 不准的不放', () => {
    const fs = outskirtFields(city, everywhere);
    expect(fs.length).toBeGreaterThan(0);
    expect(outskirtFields(city, everywhere)).toEqual(fs);
    for (const f of fs) expect(boxDistance(city, f)).toBeGreaterThanOrEqual(30);
    expect(outskirtFields(city, (p) => p.x > 0).every((f) => f.x > 0)).toBe(true);
  });
});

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
  });
});
