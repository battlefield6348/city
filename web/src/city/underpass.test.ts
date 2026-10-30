import { describe, expect, it } from 'vitest';
import type { CityLayout } from './layout';
import { ROAD } from './layout';
import { boxMinus, inTrench, inUnderNode, TRENCH_LEN, UNDER_DEPTH, underpassesFor, underpassHeight, underpassWalls } from './underpass';

// 一個十字路口在原點，東西向的路段長 20、南北向長 8（太短）；建築數決定要幾座
function cross(buildings: number, ew = 20, ns = 8) {
  const roads = [
    { x1: -ew, z1: 0, x2: 0, z2: 0 },
    { x1: 0, z1: 0, x2: ew, z2: 0 },
    { x1: 0, z1: -ns, x2: 0, z2: 0 },
    { x1: 0, z1: 0, x2: 0, z2: ns }
  ];
  return { roads, intersections: [{ x: 0, z: 0, arms: 4 }], buildings: Array(buildings).fill({}) } as unknown as CityLayout;
}
const inBox = (p: { x: number; z: number }, b: { minX: number; maxX: number; minZ: number; maxZ: number }) => p.x > b.minX && p.x < b.maxX && p.z > b.minZ && p.z < b.maxZ;

describe('underpassesFor（車行地下道，S35）', () => {
  it('城市小（建築少）不做；夠大時挑路段夠長的那個方向', () => {
    expect(underpassesFor(cross(30))).toEqual([]);
    expect(underpassesFor(cross(70))).toEqual([{ x: 0, z: 0, axis: 'ew' }]);
    expect(underpassesFor(cross(70, 8, 8))).toEqual([]); // 兩個方向都太短
  });

  it('高度：坑道從路口外緣往外線性回到地面；路口那格要看在哪一層', () => {
    const ups = underpassesFor(cross(70));
    const edge = ROAD / 2;
    expect(underpassHeight(ups, { x: edge + 0.01, z: 0 }, false)).toBeCloseTo(-UNDER_DEPTH, 2);
    expect(underpassHeight(ups, { x: -(edge + TRENCH_LEN / 2), z: 0 }, false)).toBeCloseTo(-UNDER_DEPTH / 2);
    expect(underpassHeight(ups, { x: edge + TRENCH_LEN + 1, z: 0 }, false)).toBeNull();
    expect(underpassHeight(ups, { x: 0, z: 0 }, true)).toBe(-UNDER_DEPTH);
    expect(underpassHeight(ups, { x: 0, z: 0 }, false)).toBeNull();
    expect(underpassHeight(ups, { x: edge + 2, z: ROAD }, false)).toBeNull(); // 路外面
    expect(inTrench(ups, { x: edge + 2, z: 0 })).toBe(true);
    expect(inUnderNode(ups, { x: 0, z: 0.5 })).toBe(true);
  });

  it('牆：坑道兩側一定擋；上層擋洞口、下層擋路口下面的兩側', () => {
    const [u] = underpassesFor(cross(70));
    const hit = (under: boolean, p: { x: number; z: number }) => underpassWalls(u!, under).some((b) => inBox(p, b));
    const side = { x: ROAD / 2 + 2, z: ROAD / 2 + 0.05 };
    expect(hit(false, side) && hit(true, side)).toBe(true);
    const mouth = { x: ROAD / 2 + 0.05, z: 0 };
    expect(hit(false, mouth)).toBe(true);
    expect(hit(true, mouth)).toBe(false);
    const underSide = { x: 0, z: ROAD / 2 + 0.05 };
    expect(hit(true, underSide)).toBe(true);
    expect(hit(false, underSide)).toBe(false); // 上層的南北向車照常過路口
  });
});

describe('boxMinus（地面挖坑道）', () => {
  it('扣掉洞剩下的方框面積對、而且不碰到洞', () => {
    const outer = { minX: 0, maxX: 10, minZ: 0, maxZ: 10 };
    const holes = [{ minX: 2, maxX: 4, minZ: 2, maxZ: 8 }, { minX: 6, maxX: 9, minZ: 5, maxZ: 6 }];
    const rest = boxMinus(outer, holes);
    const area = (b: typeof outer) => (b.maxX - b.minX) * (b.maxZ - b.minZ);
    expect(rest.reduce((s, b) => s + area(b), 0)).toBeCloseTo(100 - 12 - 3);
    for (const b of rest) for (const h of holes) expect(b.maxX <= h.minX || b.minX >= h.maxX || b.maxZ <= h.minZ || b.minZ >= h.maxZ).toBe(true);
    expect(boxMinus(outer, [])).toEqual([outer]);
  });
});
