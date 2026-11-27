import { describe, expect, it } from 'vitest';

import type { Building, CityLayout } from './layout';
import { ROAD, ROADSIDE, lampPosts, layoutCity } from './layout';
import { decorSpots } from './decor';
import { PLAYER_RADIUS, blockers, clearDistance, landingSpot, moveWithin, propBlockers, sidewalkSpot, walkBounds } from './walk';

// built：蓋好了（Done）；沒蓋好的有樓層也只是藍圖
function building(key: string, x: number, z: number, floors: number, size = 2, built = floors > 0): Building {
  return {
    key,
    summary: key,
    assignee: null,
    type: 'story',
    status: built ? 'done' : floors > 0 ? 'in_progress' : 'todo',
    stage: built ? 'done' : floors > 0 ? 'construction' : 'lot',
    districtKey: null,
    x,
    z,
    floors,
    builtFloors: built ? floors : 0,
    size
  };
}

// 20 x 20 的城市：原點一棟 2 x 2 蓋好的建築、(6, 0) 一塊 To Do 空地、(-6, 0) 一棟 3 層藍圖
function city(): CityLayout {
  return {
    districts: [],
    buildings: [building('IINI-1', 0, 0, 3), building('IINI-2', 6, 0, 0), building('IINI-3', -6, 0, 3, 2, false)],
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

  it('蓋好的建築擋路，To Do 空地與藍圖走得過去', () => {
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

describe('clearDistance', () => {
  const boxes = blockers(city());
  const edge = 1 + PLAYER_RADIUS;

  it('中間沒有建築時回全長', () => {
    expect(clearDistance({ x: -5, z: 3 }, { x: 5, z: 3 }, boxes)).toBeCloseTo(10);
    expect(clearDistance({ x: 6, z: 0 }, { x: 6, z: 4 }, boxes)).toBeCloseTo(4);
  });

  it('中間有建築時停在牆前', () => {
    // 從西邊往東看向建築：牆在 x = -edge
    expect(clearDistance({ x: -5, z: 0 }, { x: 5, z: 0 }, boxes)).toBeCloseTo(5 - edge);
    // 斜的：從 (-5, -5) 往 (5, 5)，先碰到 x = -edge 或 z = -edge（兩者同時）
    expect(clearDistance({ x: -5, z: -5 }, { x: 5, z: 5 }, boxes)).toBeCloseTo((5 - edge) * Math.SQRT2);
    // 從南邊往北
    expect(clearDistance({ x: 0.5, z: 4 }, { x: 0.5, z: -4 }, boxes)).toBeCloseTo(4 - edge);
  });

  it('角色貼著牆、鏡頭在牆裡時回 0，不回負值', () => {
    const d = clearDistance({ x: -edge - 0.001, z: 0 }, { x: 2, z: 0 }, boxes);
    expect(d).toBeGreaterThanOrEqual(0);
    expect(d).toBeLessThan(0.01);
    // 起點已在方框裡（不該發生）也不回負值
    expect(clearDistance({ x: 0, z: 0 }, { x: 3, z: 0 }, boxes)).toBe(0);
  });
});

describe('路燈、紅綠燈、樹、花台也擋（S33）', () => {
  // 一條 20 長的東西向路（放得下路燈）、一座紅綠燈
  const layout: CityLayout = {
    districts: [], buildings: [], roads: [{ x1: -10, z1: -10, x2: 10, z2: -10 }], intersections: [],
    signals: [{ x: 3, z: 3, axis: 'ew' }], width: 30, depth: 30
  };

  it('路燈立在路邊（離路中心線 ROADSIDE），靠城市中心那側', () => {
    const lamps = lampPosts(layout);
    expect(lamps.length).toBeGreaterThan(0);
    for (const l of lamps) expect(l.z).toBeCloseTo(-10 + ROADSIDE);
  });

  it('走向紅綠燈桿、路燈桿會停在前面', () => {
    const boxes = propBlockers(layout);
    const bounds = walkBounds(layout);
    const p = moveWithin({ x: 0, z: 3 }, 5, 0, boxes, bounds);
    expect(p.x).toBeLessThan(3);
    expect(p.x).toBeGreaterThan(2.5);
    const lamp = lampPosts(layout)[0]!;
    const q = moveWithin({ x: lamp.x, z: lamp.z + 1 }, 0, -2, boxes, bounds);
    expect(q.z).toBeGreaterThan(lamp.z);
  });

  it('每棵樹、每個花台都有擋路的方框（真實佈局）', () => {
    const issues = Array.from({ length: 12 }, (_, i) => ({
      key: `IINI-${i + 1}`, type: i < 2 ? 'epic' : 'story', status: 'done', priority: 'medium', summary: 'x',
      parent_key: i < 2 ? null : `IINI-${(i % 2) + 1}`, assignee_id: null, reporter_id: null, labels: [], due_date: null,
      sprint_id: null, story_points: null, children_total: 0, children_done: 0,
      created_at: '2026-10-01T00:00:00Z', updated_at: '2026-10-01T00:00:00Z', deleted_at: null
    })) as Parameters<typeof layoutCity>[0];
    const real = layoutCity(issues);
    const boxes = propBlockers(real, 0);
    const spots = decorSpots(real);
    expect(spots.length).toBeGreaterThan(0);
    for (const s of spots) expect(boxes.some((b) => s.x > b.minX && s.x < b.maxX && s.z > b.minZ && s.z < b.maxZ)).toBe(true);
    // 建築方框照舊只有建築，加上市政大樓本體（S130 起主樓兩翼一塊、柱廊台階一塊；S185 加後方的夜店一塊）
    expect(blockers(real).length).toBe(real.buildings.filter((b) => b.floors > 0).length + 3);
  });
});

describe('sidewalkSpot（S33 復活點）', () => {
  const layout: CityLayout = {
    districts: [{ key: 'A', name: 'A', status: null, x: 0, z: 0, width: 10, depth: 10, buildingCount: 0 }],
    buildings: [], roads: [], intersections: [], signals: [], width: 30, depth: 30
  };
  const bounds = walkBounds(layout);

  it('在路上死掉：推到最近的街區邊緣人行道上', () => {
    const p = sidewalkSpot({ x: 5, z: -1.2 }, layout, [], bounds);
    expect(p.x).toBeCloseTo(5);
    expect(p.z).toBeGreaterThan(0);
    expect(p.z).toBeLessThan(0.6);
  });

  it('人行道上有東西擋著就推到旁邊', () => {
    const box = { minX: 4, maxX: 6, minZ: -1, maxZ: 1 };
    const p = sidewalkSpot({ x: 5, z: -1.2 }, layout, [box], bounds);
    expect(p.x < 4 || p.x > 6 || p.z < -1 || p.z > 1).toBe(true);
  });
});
