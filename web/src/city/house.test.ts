import { describe, expect, it } from 'vitest';

import type { Building, District } from './layout';
import { FLOOR_HEIGHT, PARTS, doorSide, housePieces, type HousePiece } from './house';

function building(floors: number, builtFloors: number, size = 2, x = 0, z = 0): Building {
  return {
    key: 'IINI-1',
    summary: 'IINI-1',
    type: 'story',
    status: floors === 0 ? 'todo' : builtFloors === floors ? 'done' : 'in_progress',
    stage: floors === 0 ? 'lot' : builtFloors === floors ? 'done' : 'construction',
    districtKey: null,
    x,
    z,
    floors,
    builtFloors,
    size
  };
}

const onFloor = (ps: HousePiece[], f: number) =>
  ps.filter((p) => p.y >= f * FLOOR_HEIGHT - 1e-9 && p.y < (f + 1) * FLOOR_HEIGHT - 1e-9);
const walls = (ps: HousePiece[]) => ps.filter((p) => p.part === 'window' || p.part === 'door');

// 牆的外側法線（模型 +x 轉 rotY 之後）四捨五入成四個方向之一
function facing(p: HousePiece) {
  return `${Math.round(Math.cos(p.rotY))},${Math.round(-Math.sin(p.rotY))}`;
}

// 零件轉向後在 x、z 上的半寬（旋轉都是 90° 的倍數）
function halfExtents(p: HousePiece): [number, number] {
  const d = PARTS[p.part];
  const hx = d.halfX * p.sx;
  const hz = d.halfZ * p.sz;
  const turned = Math.abs(Math.round(Math.sin(p.rotY))) === 1;
  return turned ? [hz, hx] : [hx, hz];
}

describe('housePieces', () => {
  it('蓋好的每一層四面都有牆', () => {
    const ps = housePieces(building(3, 3), 's');
    for (let f = 0; f < 3; f++) {
      const sides = new Set(walls(onFloor(ps, f)).map(facing));
      expect(sides.size).toBe(4);
    }
  });

  it('只有一樓有門，開在指定的那一面', () => {
    const ps = housePieces(building(3, 3), 'e');
    const doors = ps.filter((p) => p.part === 'door');
    expect(doors).toHaveLength(1);
    expect(doors[0]!.y).toBe(0);
    expect(facing(doors[0]!)).toBe('1,0');
  });

  it('屋頂只在全部樓層蓋好時加，放在最上面', () => {
    const done = housePieces(building(3, 3), 's').filter((p) => p.part === 'roof');
    expect(done).toHaveLength(1);
    expect(done[0]!.y).toBeCloseTo(3 * FLOOR_HEIGHT);
    expect(housePieces(building(3, 1), 's').some((p) => p.part === 'roof')).toBe(false);
  });

  it('藍圖樓層（還沒蓋好的）不放牆', () => {
    const ps = housePieces(building(4, 2), 's');
    expect(walls(onFloor(ps, 2))).toHaveLength(0);
    expect(walls(onFloor(ps, 3))).toHaveLength(0);
    expect(walls(onFloor(ps, 1)).length).toBeGreaterThan(0);
  });

  it('零件縮放後不超出占地', () => {
    for (const size of [1.2, 2, 2.5]) {
      for (const p of housePieces(building(2, 2, size), 'n')) {
        const [hx, hz] = halfExtents(p);
        expect(Math.abs(p.x) + hx).toBeLessThanOrEqual(size / 2 + 1e-9);
        expect(Math.abs(p.z) + hz).toBeLessThanOrEqual(size / 2 + 1e-9);
      }
    }
  });

  it('To Do 空地（0 層）沒有零件', () => {
    expect(housePieces(building(0, 0), 's')).toHaveLength(0);
  });
});

describe('doorSide', () => {
  const district: District = { key: 'IINI-9', name: 'x', status: null, x: 0, z: 0, width: 12, depth: 9, buildingCount: 4 };

  it('門朝離街區外緣最近的那一面', () => {
    expect(doorSide(building(1, 1, 2, 2, 4.5), district)).toBe('w');
    expect(doorSide(building(1, 1, 2, 10, 4.5), district)).toBe('e');
    expect(doorSide(building(1, 1, 2, 6, 1.5), district)).toBe('n');
    expect(doorSide(building(1, 1, 2, 6, 7.5), district)).toBe('s');
  });
});
