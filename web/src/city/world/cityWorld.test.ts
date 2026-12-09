import { describe, expect, it } from 'vitest';
import type { IssueSummary } from '@/api/issues';
import { RUBBLE } from '../collapse';
import { homeAt, HOME_STORY } from '../costco';
import { highwayFor, HIGHWAY_HEIGHT } from '../highway';
import { layoutCity } from '../layout';
import { FLOOR_HEIGHT } from '../model';
import { freshSwim } from '../swimming';
import { UNDER_DEPTH } from '../underpass';
import { ROOM_Y, ROOMS } from '../warshipRooms';
import { blockers, PLAYER_RADIUS, walkBounds } from '../walk';
import { CityWorld, EYE_HEIGHT, feetY, PLATE_TOP, WorldGeometry } from './cityWorld';

function builtCity() {
  const issues: IssueSummary[] = Array.from({ length: 80 }, (_, i) => ({
    key: `IINI-${i + 1}`, summary: '測試建築', type: 'story', status: 'done',
    priority: 'medium', parent_key: null, story_points: 4, labels: [], assignee_id: null,
    reporter_id: null, due_date: null, sprint_id: null, created_at: '', updated_at: '', deleted_at: null,
  }));
  return layoutCity(issues);
}

describe('城市世界查詢', () => {
  it('依腳下高度區分地面、地下道路口、地下房間與高架', () => {
    const layout = builtCity();
    const geometry = new WorldGeometry(layout);
    geometry.unders = [{ x: 0, z: 0, axis: 'ew' }];
    const highway = highwayFor(layout)!;
    expect(highway).toBeTruthy();
    geometry.highway = { ...highway, airport: null, ribbons: [] };
    const world = new CityWorld(geometry, new Set());
    const node = { x: 0, z: 0 };
    const ground = world.groundAt(node, 0);
    expect(ground).toBeGreaterThanOrEqual(0);
    expect(world.underNodeAt(node)).toBe(true);
    expect(world.walkGround(node, ground, false, freshSwim())).toBe(ground);
    expect(world.walkGround(node, -UNDER_DEPTH, true, freshSwim())).toBe(-UNDER_DEPTH);
    expect(world.roadY(node, true, -UNDER_DEPTH)).toBe(-UNDER_DEPTH);
    expect(world.groundAt(ROOMS.turret.center, ROOM_Y)).toBe(ROOM_Y);
    const deck = { x: highway.hx + 1, z: 0 };
    expect(world.deckAt(deck, HIGHWAY_HEIGHT)).toBeCloseTo(HIGHWAY_HEIGHT);
    expect(world.deckAt(deck, 0)).toBeNull();
    expect(world.onDeck(HIGHWAY_HEIGHT, deck)).toBe(true);
    expect(world.sameLevel(0, HIGHWAY_HEIGHT)).toBe(false);
    expect(feetY(EYE_HEIGHT + 1.1 + 0.4, 0.4)).toBeCloseTo(1.1);
  });

  it('區分建築屋頂、航空器的碰撞外緣與倒塌後的瓦礫', () => {
    const layout = builtCity();
    const b = layout.buildings[0]!;
    const collapsed = new Set<string>();
    const geometry = new WorldGeometry(layout);
    const world = new CityWorld(geometry, collapsed);
    const roof = world.roofTop(b);
    expect(roof).toBeGreaterThan(PLATE_TOP);
    expect(world.landingFloor(b)).toEqual({ floor: roof, roof: b });
    expect(world.buildingAbove(b, roof - 0.01, 0)).toBe(b);
    expect(world.buildingAbove(b, roof, 0)).toBeUndefined();
    expect(world.heliFloor({ ...b, x: b.x + b.size / 2 + 0.25 })).toBe(roof);
    expect(world.airBoxes(roof - 0.01)).toContainEqual({
      minX: b.x - b.size / 2 - PLAYER_RADIUS, maxX: b.x + b.size / 2 + PLAYER_RADIUS,
      minZ: b.z - b.size / 2 - PLAYER_RADIUS, maxZ: b.z + b.size / 2 + PLAYER_RADIUS,
    });
    collapsed.add(b.key);
    expect(world.heliFloor(b)).toBeCloseTo(world.groundAt(b) + b.builtFloors * FLOOR_HEIGHT * RUBBLE);
    collapsed.clear();
    expect(world.heliFloor(b)).toBe(roof);
  });

  it('重建時用新佈局與獨立的碰撞方框', () => {
    const layout = builtCity();
    const old = new WorldGeometry(layout);
    old.buildingBoxes = blockers(layout);
    old.walkArea = walkBounds(layout);
    const parked = { minX: -1, maxX: 1, minZ: -2, maxZ: -1 };
    const dynamic = { parked: [parked], poolDoor: [], pigPenFence: [], laborBoxes: [], baseParked: [], bouncers: [] };
    old.updateCollisionBoxes(dynamic);
    const before = new CityWorld(old, new Set());
    const home = homeAt(layout.districts)!;
    old.home = home;
    expect(before.insideHome(home.center)).toBe(true);
    const upstairs = { x: home.center.x, z: home.box.minZ + 0.2 };
    expect(before.groundAt(upstairs, HOME_STORY + 0.1)).toBe(HOME_STORY);
    expect(before.groundAt(upstairs, 0)).toBe(0);

    const next = new WorldGeometry(layoutCity([]));
    next.updateCollisionBoxes({ ...dynamic, parked: [] });
    const after = new CityWorld(next, new Set());
    expect(before.walkBoxes).toContain(parked);
    expect(after.walkBoxes).toHaveLength(0);
    expect(after.walkBoxes).not.toBe(before.walkBoxes);
    expect(after.walkArea).toBeNull();
    expect(after.insideHome(home.center)).toBe(false);
    expect(after.airBoxes(0)).toHaveLength(0);
  });
});
