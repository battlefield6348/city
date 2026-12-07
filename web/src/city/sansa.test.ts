import { describe, expect, it } from 'vitest';

import { SANSA_HALL, SANSA_INTERIOR } from './sansa';
import { RITE_SPOTS } from './rites';
import { HILL, SITE_INTERIOR, siteBoxes, siteToWorld, suburbsFor } from './suburbs';
import { layoutCity } from './layout';
import { highwayFor } from './highway';
import { grow, moveWithin, PLAYER_RADIUS } from './walk';

const interior = SANSA_INTERIOR;
const bounds = { minX: -20, maxX: 20, minZ: -20, maxZ: 20 };
const boxes = grow([...interior.walls, ...interior.props], { x: PLAYER_RADIUS, z: PLAYER_RADIUS });

describe('sansa 可步入正殿', () => {
  it('門口中線讓有半徑的人從殿前走到殿內，側牆仍擋人', () => {
    expect(moveWithin({ x: 0, z: 3.8 }, 0, -3.8, boxes, bounds)).toEqual({ x: 0, z: 0 });
    expect(moveWithin({ x: 0, z: 0 }, SANSA_HALL.w, 0, boxes, bounds).x).toBeLessThan(SANSA_HALL.w / 2);
  });

  it('參拜定點連同人的半徑不在牆或家具裡', () => {
    for (const p of RITE_SPOTS.sansa!) {
      expect(boxes.some((b) => p.x >= b.minX && p.x <= b.maxX && p.z >= b.minZ && p.z <= b.maxZ)).toBe(false);
    }
  });

  it('接入平台碰撞：走路含家具、鏡頭只有牆、車仍擋整棟', () => {
    expect(SITE_INTERIOR.sansa).toBe(interior);
    const layout = layoutCity([]);
    const all = suburbsFor(layout, highwayFor(layout));
    const plaza = all.plazas.find((p) => p.kind === 'sansa')!;
    // 只計算正殿的碰撞，保留實際園區的坡度與朝向。
    const s = { ...all, plazas: [{ ...plaza, props: [] }], tracks: [], base: null, costco: null, lab: null, beach: null };
    expect(siteBoxes(s, 0, 'walk')).toHaveLength(interior.walls.length + interior.props.length);
    expect(siteBoxes(s, 0, 'camera')).toHaveLength(interior.walls.length);
    expect(siteBoxes(s, 0, 'drive')).toHaveLength(1);
    const start = siteToWorld(plaza, { x: 0, z: 3.8 });
    const end = siteToWorld(plaza, { x: 0, z: 0 });
    const worldBounds = { minX: -10000, maxX: 10000, minZ: -10000, maxZ: 10000 };
    const reached = moveWithin(start, end.x - start.x, end.z - start.z, siteBoxes(s, PLAYER_RADIUS), worldBounds);
    expect(reached.x).toBeCloseTo(end.x);
    expect(reached.z).toBeCloseTo(end.z);
    expect(plaza.y).toBe(HILL);
  });
});
