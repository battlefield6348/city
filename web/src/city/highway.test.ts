import { describe, expect, it } from 'vitest';
import type { CityLayout } from './layout';
import { CORNER, DECK_WIDTH, HIGHWAY_HEIGHT, highwayFor, highwayHeight, keepOnRoad, ringOffset } from './highway';

// walkBounds 只看寬深（再加外圍道路）
const city = (width: number, depth: number) => ({ width, depth }) as CityLayout;

describe('highwayFor（環城高架，S35）', () => {
  it('小城市不蓋；城市越大交流道越多（每邊至少一個、一個兩條匝道）', () => {
    expect(highwayFor(city(10, 40))).toBeNull();
    const small = highwayFor(city(40, 40))!;
    const big = highwayFor(city(200, 120))!;
    expect(small.ramps).toHaveLength(8);
    expect(big.ramps.length).toBeGreaterThan(small.ramps.length);
  });

  it('高架是圓角：直線段中間在路面上，轉角的直角尖端不在', () => {
    const hw = highwayFor(city(40, 40))!;
    expect(highwayHeight(hw, { x: 0, z: -hw.hz })).toBe(HIGHWAY_HEIGHT);
    expect(highwayHeight(hw, { x: hw.hx, z: -hw.hz })).toBeNull(); // 直角的尖端
    const c = Math.SQRT1_2 * CORNER;
    expect(highwayHeight(hw, { x: hw.hx - CORNER + c, z: -(hw.hz - CORNER + c) })).toBe(HIGHWAY_HEIGHT); // 圓弧上
    expect(Math.abs(ringOffset(hw, { x: 0, z: -hw.hz }))).toBeLessThan(1e-9);
  });

  it('匝道：從城市外緣（地面）爬到高架，一路連得起來；空地不是路面', () => {
    const hw = highwayFor(city(40, 40))!;
    for (const r of hw.ramps) {
      const hs = r.pts.slice(1, -1).map((p) => highwayHeight(hw, p));
      expect(hs.every((h) => h !== null)).toBe(true);
      expect(hs[0]!).toBeLessThan(0.1);
      expect(hs[hs.length - 1]!).toBeGreaterThan(HIGHWAY_HEIGHT * 0.9);
      // 高度一路往上
      for (let i = 1; i < hs.length; i++) expect(hs[i]!).toBeGreaterThanOrEqual(hs[i - 1]! - 1e-9);
    }
    expect(highwayHeight(hw, { x: hw.city.minX - 3, z: hw.city.minZ - 3 })).toBeNull();
  });

  it('keepOnRoad：路面上不動；空地推回最近的路面，推完在路面上', () => {
    const hw = highwayFor(city(40, 40))!;
    const m = 0.3;
    expect(keepOnRoad(hw, { x: 0, z: -hw.hz }, m)).toEqual({ x: 0, z: -hw.hz });
    expect(keepOnRoad(hw, { x: 0, z: 0 }, m)).toEqual({ x: 0, z: 0 });
    // 高架外側一點點：推回路面內 m
    const p = keepOnRoad(hw, { x: 0, z: -hw.hz - DECK_WIDTH / 2 + 0.1 }, m);
    expect(Math.abs(ringOffset(hw, p))).toBeCloseTo(DECK_WIDTH / 2 - m, 3);
    // 城市外緣外面一點點的空地（不在匝道上）：推回城市
    const q = keepOnRoad(hw, { x: hw.city.maxX - 1, z: hw.city.maxZ + 0.2 }, m);
    expect(q.z).toBeCloseTo(hw.city.maxZ, 5);
  });
});
