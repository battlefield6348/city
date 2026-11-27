import { describe, expect, it } from 'vitest';
import { HOME_D } from './costco';
import { area, sunnySpot, sunPatches } from './homeSun';

describe('陽光照進住家', () => {
  it('太陽在南邊斜照：南面玻璃在地上投出光斑，都在屋裡、越低越往北拉長', () => {
    const high = sunPatches({ x: 0, y: -1, z: -0.6 }).filter((p) => p.length);
    const low = sunPatches({ x: 0, y: -1, z: -1.6 }).filter((p) => p.length);
    expect(high.length).toBeGreaterThan(0);
    for (const p of [...high, ...low]) for (const q of p) {
      expect(q.z).toBeLessThanOrEqual(HOME_D / 2);
      expect(q.z).toBeGreaterThanOrEqual(-HOME_D / 2);
    }
    const reach = (ps: typeof high) => Math.min(...ps.flat().map((q) => q.z));
    expect(reach(low)).toBeLessThan(reach(high));
    expect(area(low[0]!)).toBeGreaterThan(area(high[0]!));
  });
  it('太陽在北邊、太低或晚上：照不進來', () => {
    expect(sunPatches({ x: 0, y: -1, z: 0.5 }).every((p) => !p.length)).toBe(true);
    expect(sunPatches({ x: 0, y: 0.2, z: -1 }).every((p) => !p.length)).toBe(true);
    expect(sunnySpot([])).toBeNull();
  });
  it('曬太陽的地方在最大那塊光斑裡、屋內', () => {
    const spot = sunnySpot(sunPatches({ x: 0.3, y: -1, z: -0.8 }))!;
    expect(spot).not.toBeNull();
    expect(spot.z).toBeLessThan(HOME_D / 2);
  });
});
