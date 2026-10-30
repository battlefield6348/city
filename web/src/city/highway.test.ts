import { describe, expect, it } from 'vitest';
import type { CityLayout } from './layout';
import { gapBoxes, HIGHWAY_GAP, HIGHWAY_HEIGHT, highwayFor, highwayHeight } from './highway';

// walkBounds 只看寬深（再加外圍道路）
const city = (width: number, depth: number) => ({ width, depth }) as CityLayout;
const inBox = (p: { x: number; z: number }, b: { minX: number; maxX: number; minZ: number; maxZ: number }) => p.x > b.minX && p.x < b.maxX && p.z > b.minZ && p.z < b.maxZ;

describe('highwayFor（環城高架，S35）', () => {
  it('小城市不蓋；城市越大匝道越多（每邊至少一條）', () => {
    expect(highwayFor(city(10, 40))).toBeNull();
    const small = highwayFor(city(40, 40))!;
    const big = highwayFor(city(200, 120))!;
    expect(small.ramps).toHaveLength(4);
    expect(big.ramps.length).toBeGreaterThan(small.ramps.length);
    expect(big.ramps.filter((r) => r.side === 'n').length).toBeGreaterThan(big.ramps.filter((r) => r.side === 'w').length);
  });

  it('高度：城市裡、空地是 null，高架上是高架高度，匝道從城市外緣往外爬', () => {
    const hw = highwayFor(city(40, 40))!;
    const r = hw.ramps.find((x) => x.side === 'n')!;
    expect(highwayHeight(hw, { x: 0, z: 0 })).toBeNull();
    expect(highwayHeight(hw, { x: hw.city.minX - 1, z: 0 + 10 })).toBeNull(); // 西邊空地（匝道在 z = 0）
    expect(highwayHeight(hw, { x: 0, z: hw.inner.minZ - 1 })).toBe(HIGHWAY_HEIGHT);
    expect(highwayHeight(hw, { x: r.at, z: hw.city.minZ - HIGHWAY_GAP / 2 })).toBeCloseTo(HIGHWAY_HEIGHT / 2);
    expect(highwayHeight(hw, { x: r.at, z: hw.city.minZ - 0.01 })).toBeCloseTo(0, 1);
  });

  it('空地方框擋住城市與高架之間，匝道、高架、城市都不擋', () => {
    const hw = highwayFor(city(80, 50))!;
    const gaps = gapBoxes(hw);
    const blocked = (p: { x: number; z: number }) => gaps.some((b) => inBox(p, b));
    for (const r of hw.ramps) expect(blocked({ x: (r.box.minX + r.box.maxX) / 2, z: (r.box.minZ + r.box.maxZ) / 2 })).toBe(false);
    expect(blocked({ x: 0, z: 0 })).toBe(false);
    expect(blocked({ x: 0, z: hw.inner.minZ - 1 })).toBe(false);
    expect(blocked({ x: hw.inner.minX + 0.5, z: hw.inner.minZ + 0.5 })).toBe(true); // 西北角的空地
    expect(blocked({ x: hw.city.maxX + 1, z: hw.city.maxZ - 1 })).toBe(true);
  });
});
