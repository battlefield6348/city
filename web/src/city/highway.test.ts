import { describe, expect, it } from 'vitest';
import type { CityLayout } from './layout';
import { CORNER, DECK_WIDTH, HIGHWAY_HEIGHT as H, highwayFor, highwayHeight, keepOnRoad, MEDIAN, RAMP_WIDTH, ribbonNormal, ringOffset } from './highway';

// walkBounds 只看寬深（再加外圍道路）
const city = (width: number, depth: number) => ({ width, depth }) as CityLayout;
const ramps = (hw: NonNullable<ReturnType<typeof highwayFor>>) => hw.ribbons.filter((r) => r.kind === 'ramp');
const crosses = (hw: NonNullable<ReturnType<typeof highwayFor>>) => hw.ribbons.filter((r) => r.kind === 'cross');

describe('highwayFor（環城高架，S35）', () => {
  it('小城市不蓋；城市越大交流道越多（每邊至少一個；菱形：一條穿過高架下的道路、四條匝道）', () => {
    expect(highwayFor(city(10, 40))).toBeNull();
    const small = highwayFor(city(40, 40))!;
    const big = highwayFor(city(200, 120))!;
    expect(crosses(small)).toHaveLength(4);
    expect(ramps(small)).toHaveLength(16);
    expect(ramps(big).length).toBeGreaterThan(ramps(small).length);
  });

  it('高架是圓角：直線段中間在路面上，轉角的直角尖端不在', () => {
    const hw = highwayFor(city(40, 40))!;
    expect(highwayHeight(hw, { x: 0, z: -hw.hz + 1 })).toBe(H);
    expect(highwayHeight(hw, { x: hw.hx, z: -hw.hz })).toBeNull(); // 直角的尖端
    const c = Math.SQRT1_2 * CORNER;
    expect(highwayHeight(hw, { x: hw.hx - CORNER + c, z: -(hw.hz - CORNER + c) })).toBe(H); // 圓弧上
    expect(Math.abs(ringOffset(hw, { x: 0, z: -hw.hz }))).toBeLessThan(1e-9);
  });

  it('匝道：從交流道道路（地面）一路往上爬到橋面高度，最後一段貼著橋面、同高度', () => {
    const hw = highwayFor(city(40, 40))!;
    for (const r of ramps(hw)) {
      const hs = r.pts.slice(1, -1).map((p, k) => highwayHeight(hw, p, r.ys[k + 1]!));
      expect(hs.every((h) => h !== null)).toBe(true);
      expect(hs[0]!).toBeLessThan(0.1);
      for (let i = 1; i < hs.length; i++) expect(hs[i]!).toBeGreaterThanOrEqual(hs[i - 1]! - 1e-9);
      // 最後一段疊進橋面內緣或外緣（內側匝道接內側車道、外側接外側），沒有碰到分隔島
      const end = Math.abs(ringOffset(hw, r.pts[r.pts.length - 1]!));
      expect(end).toBeLessThan(DECK_WIDTH / 2 + RAMP_WIDTH / 2);
      expect(end - RAMP_WIDTH / 2).toBeGreaterThan(MEDIAN / 2);
    }
    expect(highwayHeight(hw, { x: hw.city.minX - 3, z: hw.city.minZ - 3 })).toBeNull();
  });

  it('沒有落差：匝道碰到橋面範圍的地方一定已經是橋面高度；從加減速車道橫移進橋面一路不被擋、高度不變', () => {
    const hw = highwayFor(city(40, 40))!;
    for (const r of ramps(hw)) {
      r.pts.forEach((p, k) => {
        const n = ribbonNormal(r.pts, k);
        for (const s of [-1, 1]) {
          const q = { x: p.x + n.x * s * RAMP_WIDTH * 0.5, z: p.z + n.z * s * RAMP_WIDTH * 0.5 };
          if (Math.abs(ringOffset(hw, q)) <= DECK_WIDTH / 2) expect(r.ys[k]).toBeCloseTo(H, 6);
        }
      });
      // 加減速車道中間往橋面走過去
      const k = r.pts.length - 2;
      const p = r.pts[k]!;
      const n = ribbonNormal(r.pts, k);
      const s = Math.abs(ringOffset(hw, { x: p.x + n.x, z: p.z + n.z })) < Math.abs(ringOffset(hw, p)) ? 1 : -1;
      for (let d = 0; d <= RAMP_WIDTH / 2 + 0.3; d += 0.05) { // 走到內側車道中間（再過去是分隔島）
        const q = { x: p.x + n.x * s * d, z: p.z + n.z * s * d };
        expect(keepOnRoad(hw, q, 0.3, H)).toEqual(q);
        expect(highwayHeight(hw, q, H)).toBeCloseTo(H, 6);
      }
    }
  });

  it('交流道道路從橋面下穿過：在地面照地面、在橋面照橋面，兩層互不相通', () => {
    const hw = highwayFor(city(40, 40))!;
    const c = crosses(hw).find((r) => r.side === 'n')!;
    const x = c.pts[0]!.x;
    const under = { x, z: -hw.hz - 0.8 }; // 外側車道正下方
    expect(highwayHeight(hw, under, 0)).toBe(0);
    expect(highwayHeight(hw, under, H)).toBe(H);
    expect(highwayHeight(hw, under)).toBe(H); // 從上面掉下來的東西落在橋面
    // 地面往旁邊走出交流道道路：橋面在頭上，推回道路
    const side = { x: x + RAMP_WIDTH / 2 + 0.2, z: under.z };
    const back = keepOnRoad(hw, side, 0.3, 0);
    expect(Math.abs(back.x - x)).toBeLessThanOrEqual(RAMP_WIDTH / 2 - 0.3 + 1e-6);
    // 橋面上走過交流道道路上方照走
    expect(keepOnRoad(hw, side, 0.3, H)).toEqual(side);
  });

  it('中央分隔島：從一邊的車道推不過去另一邊', () => {
    const hw = highwayFor(city(40, 40))!;
    const m = 0.3;
    const p = keepOnRoad(hw, { x: 0, z: -hw.hz + 0.05 }, m, H); // 內側車道往外撞進分隔島
    expect(ringOffset(hw, p)).toBeCloseTo(-(MEDIAN / 2 + m), 3);
    const q = keepOnRoad(hw, { x: 0, z: -hw.hz - 0.05 }, m, H);
    expect(ringOffset(hw, q)).toBeCloseTo(MEDIAN / 2 + m, 3);
  });

  it('keepOnRoad：路面上不動；空地推回最近的同一層路面', () => {
    const hw = highwayFor(city(40, 40))!;
    const m = 0.3;
    expect(keepOnRoad(hw, { x: 0, z: -hw.hz + 1 }, m, H)).toEqual({ x: 0, z: -hw.hz + 1 });
    expect(keepOnRoad(hw, { x: 0, z: 0 }, m, 0)).toEqual({ x: 0, z: 0 });
    // 高架外側一點點：推回外側車道內 m
    const p = keepOnRoad(hw, { x: 5, z: -hw.hz - DECK_WIDTH / 2 + 0.1 }, m, H);
    expect(Math.abs(ringOffset(hw, p))).toBeCloseTo(DECK_WIDTH / 2 - m, 3);
    // 城市外緣外面一點點的空地（不在交流道上）：推回城市
    const q = keepOnRoad(hw, { x: hw.city.maxX - 1, z: hw.city.maxZ + 0.2 }, m, 0);
    expect(q.z).toBeCloseTo(hw.city.maxZ, 5);
  });
});
