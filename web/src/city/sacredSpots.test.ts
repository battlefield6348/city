import { describe, expect, it } from 'vitest';

import { CHURCH_INTERIOR } from './church';
import { MAZU_INTERIOR } from './mazu';
import { SANSA_INTERIOR } from './sansa';
import { pyramidParts } from './pyramid';
import { SACRED_SPOTS, spotPath } from './sacredSpots';
import { shrineParts } from './shrine';
import type { Box } from './walk';

const R = 0.15; // 人的半徑
const blocked = (p: { x: number; z: number }, boxes: Box[]) => boxes.some((b) => p.x > b.minX - R && p.x < b.maxX + R && p.z > b.minZ - R && p.z < b.maxZ + R);

describe('聖地的動作點位', () => {
  it('走得進去的聖地：點位不在牆或家具裡', () => {
    const sh = shrineParts();
    const py = pyramidParts();
    const sets: [string, Box[]][] = [
      ['church', [...CHURCH_INTERIOR.walls, ...CHURCH_INTERIOR.props]],
      ['mazu', [...MAZU_INTERIOR.walls, ...MAZU_INTERIOR.props]],
      ['sansa', [...SANSA_INTERIOR.walls, ...SANSA_INTERIOR.props]],
      ['shrine', [...sh.walls, ...sh.props]],
      ['pyramid', [...py.walls, ...py.props]]
    ];
    for (const [kind, boxes] of sets)
      for (const [id, s] of Object.entries(SACRED_SPOTS[kind as 'church'])) expect(blocked(s, boxes), `${kind}.${id}`).toBe(false);
  });

  it('每個點都面向一個不是自己的點', () => {
    for (const spots of Object.values(SACRED_SPOTS)) for (const s of Object.values(spots)) expect(Math.hypot(s.look.x - s.x, s.look.z - s.z)).toBeGreaterThan(0.3);
  });

  it('從外面走到建築裡的點位先經過門口，同一邊直接走', () => {
    const tomb = SACRED_SPOTS.pyramid.tomb!;
    expect(spotPath('pyramid', { x: 3, z: 9 }, tomb)).toEqual([{ x: 0, z: 5.6 }, { x: 0, z: 4.4 }, tomb]);
    expect(spotPath('pyramid', tomb, { x: 3, z: 9 })).toEqual([{ x: 0, z: 4.4 }, { x: 0, z: 5.6 }, { x: 3, z: 9 }]);
    expect(spotPath('church', { x: 0, z: 2 }, SACRED_SPOTS.church.votive!)).toEqual([SACRED_SPOTS.church.votive]);
  });

  it('兩點都在外面但直線穿過建築時，從側邊繞過去，每一段都不穿過建築', () => {
    const behind = { x: 1, z: -4 };
    const path = spotPath('mazu', behind, SACRED_SPOTS.mazu.censer!);
    expect(path.length).toBeGreaterThan(1);
    let p = behind;
    for (const q of path) {
      for (let k = 1; k < 20; k++) {
        const x = p.x + ((q.x - p.x) * k) / 20;
        const z = p.z + ((q.z - p.z) * k) / 20;
        expect(Math.abs(x) < 3.8 && z > -2.7 && z < 1.5, `${x},${z}`).toBe(false);
      }
      p = q;
    }
  });
});
