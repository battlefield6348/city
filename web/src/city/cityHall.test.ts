import { describe, expect, it } from 'vitest';

import { cityHallBlockers, cityHallDoorAt, onCivicPlaza } from './cityHall';
import type { District } from './layout';
import { PLAYER_RADIUS } from './walk';

const plaza: District = { key: 'civic', name: '市政廣場', status: null, x: 10, z: 20, width: 18, depth: 15, buildingCount: 0, civic: true };
const inside = (p: { x: number; z: number }, b: { minX: number; maxX: number; minZ: number; maxZ: number }) => p.x > b.minX && p.x < b.maxX && p.z > b.minZ && p.z < b.maxZ;

describe('市政大樓（S130）', () => {
  const cx = plaza.x + plaza.width / 2;
  const cz = plaza.z + plaza.depth / 2;

  it('大樓本體擋人、都在廣場留白帶裡；大門口站得到', () => {
    const boxes = cityHallBlockers([plaza], PLAYER_RADIUS);
    expect(boxes.length).toBeGreaterThan(0);
    for (const b of boxes) {
      expect(b.minX).toBeGreaterThan(plaza.x);
      expect(b.maxX).toBeLessThan(plaza.x + plaza.width);
      expect(b.minZ).toBeGreaterThan(plaza.z);
      expect(b.maxZ).toBeLessThan(plaza.z + plaza.depth);
    }
    expect(inside({ x: cx, z: cz - 2 }, boxes[0]!)).toBe(true); // 主樓裡面擋
    // 大門口那一條中間每一點都不在擋的方框裡，而且算在門口
    let doors = 0;
    for (let z = cz; z < plaza.z + plaza.depth; z += 0.1) {
      const p = { x: cx, z };
      if (!cityHallDoorAt([plaza], p)) continue;
      doors++;
      expect(boxes.some((b) => inside(p, b))).toBe(false);
    }
    expect(doors).toBeGreaterThan(5);
  });

  it('門口只在大樓正面；其他街區不算', () => {
    expect(cityHallDoorAt([plaza], { x: cx, z: cz - 6 })).toBeNull(); // 背面
    expect(cityHallDoorAt([plaza], { x: cx + 8, z: cz + 4 })).toBeNull(); // 側邊
    expect(cityHallDoorAt([{ ...plaza, civic: false }], { x: cx, z: cz + 4 })).toBeNull();
  });

  it('點廣場地面', () => {
    expect(onCivicPlaza([plaza], { x: cx, z: cz })).toBe(true);
    expect(onCivicPlaza([plaza], { x: plaza.x - 1, z: cz })).toBe(false);
  });
});
