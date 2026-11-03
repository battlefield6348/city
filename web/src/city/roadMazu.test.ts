import { describe, expect, it } from 'vitest';

import { stepAir, type Air } from './airborne';
import { highwayFor } from './highway';
import { layoutCity } from './layout';
import { roadMazu, type MazuRoadDecor } from './roadMazu';
import { siteBoxes, suburbHeight, suburbsFor } from './suburbs';
import type { CampusCtx } from './campusRoads';

const ctx: CampusCtx = { Q: (u, s) => ({ x: u, z: s }), len: 32, halfW: 16 };
const road = roadMazu(ctx, 2.2);
const decor = road.decor.mazu as MazuRoadDecor;
const inside = (x: number, z: number, b: (typeof road.props)[number]) => x >= b.minX && x <= b.maxX && z >= b.minZ && z <= b.maxZ;

function height(s: number) {
  const i = Math.min(road.pts.length - 2, Math.max(0, Math.floor((s / ctx.len) * (road.pts.length - 1))));
  const a = road.pts[i]!;
  const b = road.pts[i + 1]!;
  return a.y + ((b.y - a.y) * (s - a.z)) / (b.z - a.z);
}

function drive(speed: number) {
  const dt = 1 / 60;
  let air: Air | null = null;
  let flew = false;
  for (let s = 0; s <= ctx.len; s += speed * dt) {
    air = stepAir(air, height(s), dt).air;
    flew ||= air.air;
  }
  return flew;
}

describe('媽祖廟進香大道', () => {
  it('牌樓柱子擋兩側，中間留車道；燈籠沿路兩側且避開水池', () => {
    expect(road.pts[0]!.y).toBe(0);
    expect(road.pts[road.pts.length - 1]!.y).toBe(0);
    expect(road.props.some((b) => inside(-1.8, decor.gateS, b))).toBe(true);
    expect(road.props.some((b) => inside(1.8, decor.gateS, b))).toBe(true);
    expect(road.props.some((b) => inside(0, decor.gateS, b))).toBe(false);
    expect(decor.lanterns.length).toBeGreaterThan(2);
    expect(decor.lanterns.every((s) => Math.abs(s - decor.bridgeS) > decor.pondHalf)).toBe(true);
  });

  it('橋高約 0.5，水池兩側擋車但橋上可通行', () => {
    expect(Math.max(...road.pts.map((p) => p.y))).toBeCloseTo(0.5, 1);
    expect(road.props.some((b) => inside(-3, decor.bridgeS, b))).toBe(true);
    expect(road.props.some((b) => inside(3, decor.bridgeS, b))).toBe(true);
    expect(road.props.some((b) => inside(0, decor.bridgeS, b))).toBe(false);
  });

  it('照 stepAir 模擬：速度 6 會小跳，速度 2 貼著路面', () => {
    expect(drive(6)).toBe(true);
    expect(drive(2)).toBe(false);
  });

  it('園區轉向時，柱子與水池碰撞範圍一起旋轉', () => {
    const rotated = roadMazu({ ...ctx, Q: (u, s) => ({ x: 100 - s, z: 20 + u }) }, 2.2);
    expect(rotated.props.some((b) => inside(100 - decor.bridgeS, 17, b))).toBe(true);
    expect(rotated.props.some((b) => inside(100 - decor.bridgeS, 20, b))).toBe(false);
  });

  it('實際場景會取橋高，水池與牌樓加入車輛碰撞', () => {
    const layout = layoutCity([]);
    const suburbs = suburbsFor(layout, highwayFor(layout));
    const plaza = suburbs.plazas.find((p) => p.kind === 'mazu')!;
    const d = plaza.decor.mazu as MazuRoadDecor;
    const p = { x: d.origin.x + d.out.x * d.bridgeS, z: d.origin.z + d.out.z * d.bridgeS };
    expect(suburbHeight(suburbs, p)).toBeCloseTo(0.5, 1);
    const pond = { x: p.x + d.side.x * 3, z: p.z + d.side.z * 3 };
    expect(siteBoxes(suburbs, 0, 'drive').some((b) => inside(pond.x, pond.z, b))).toBe(true);
    expect(siteBoxes(suburbs, 0, 'drive').some((b) => inside(p.x, p.z, b))).toBe(false);
  });
});
