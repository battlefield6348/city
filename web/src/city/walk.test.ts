import { describe, expect, it } from 'vitest';

import type { Building, CityLayout } from './layout';
import { ROAD } from './layout';
import { PLAYER_RADIUS, blockers, landingSpot, moveWithin, walkBounds } from './walk';

function building(key: string, x: number, z: number, floors: number, size = 2): Building {
  return {
    key,
    summary: key,
    type: 'story',
    status: floors > 0 ? 'in_progress' : 'todo',
    stage: floors > 0 ? 'construction' : 'lot',
    districtKey: null,
    x,
    z,
    floors,
    builtFloors: 0,
    size
  };
}

// 20 x 20 的城市：原點一棟 2 x 2 的建築、(6, 0) 一塊 To Do 空地
function city(): CityLayout {
  return {
    districts: [],
    buildings: [building('IINI-1', 0, 0, 3), building('IINI-2', 6, 0, 0)],
    roads: [],
    intersections: [],
    signals: [],
    width: 20,
    depth: 20
  };
}

describe('walk', () => {
  const layout = city();
  const boxes = blockers(layout);
  const bounds = walkBounds(layout);
  const edge = 1 + PLAYER_RADIUS; // 建築半寬加上人的半徑

  it('有樓層的建築擋路，To Do 空地走得過去', () => {
    expect(boxes).toHaveLength(1);
    // 從空地西邊一路往東走過整塊空地
    const p = moveWithin({ x: 4, z: 0 }, 4, 0, boxes, bounds);
    expect(p).toEqual({ x: 8, z: 0 });
  });

  it('撞到建築停在牆前，不穿過去', () => {
    // 一步跨很大也不能穿過（不會因為一格移動太遠而跳過建築）
    const p = moveWithin({ x: -5, z: 0 }, 10, 0, boxes, bounds);
    expect(p.x).toBeLessThanOrEqual(-edge);
    expect(p.x).toBeGreaterThan(-edge - 0.01);
    expect(p.z).toBe(0);
    // 反方向、沿 z 軸也一樣擋住
    expect(moveWithin({ x: 5, z: 0 }, -10, 0, boxes, bounds).x).toBeGreaterThanOrEqual(edge);
    expect(moveWithin({ x: 0, z: -5 }, 0, 10, boxes, bounds).z).toBeLessThanOrEqual(-edge);
    expect(moveWithin({ x: 0, z: 5 }, 0, -10, boxes, bounds).z).toBeGreaterThanOrEqual(edge);
  });

  it('斜著撞牆時沿牆滑', () => {
    const p = moveWithin({ x: -5, z: 0 }, 10, 0.5, boxes, bounds);
    expect(p.x).toBeLessThanOrEqual(-edge);
    expect(p.z).toBeCloseTo(0.5);
  });

  it('走不出城市邊界（外圍道路的外緣）', () => {
    const half = 10 + ROAD;
    expect(bounds).toEqual({ minX: -half, maxX: half, minZ: -half, maxZ: half });
    const p = moveWithin({ x: 0, z: 9 }, 100, 100, boxes, bounds);
    expect(p).toEqual({ x: half - PLAYER_RADIUS, z: half - PLAYER_RADIUS });
  });

  it('落地點在建築上時推到最近的可走位置，城外的點拉回城裡', () => {
    const p = landingSpot({ x: 0.9, z: 0.2 }, boxes, bounds);
    expect(p.x).toBeGreaterThanOrEqual(edge);
    expect(p.x).toBeLessThan(edge + 0.01);
    expect(p.z).toBe(0.2);
    expect(landingSpot({ x: 6, z: 0 }, boxes, bounds)).toEqual({ x: 6, z: 0 });
    expect(landingSpot({ x: 50, z: -50 }, boxes, bounds)).toEqual({
      x: bounds.maxX - PLAYER_RADIUS,
      z: bounds.minZ + PLAYER_RADIUS
    });
  });
});
