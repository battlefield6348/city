import { describe, expect, it } from 'vitest';

import type { Building, District } from './layout';
import { FLOOR_HEIGHT, MODELS, STACKS, doorSide, pickModel, setUrbanOnly, stackedSize } from './model';

function building(key: string, floors: number, builtFloors: number, size = 2): Building {
  return {
    key,
    summary: key,
    assignee: null,
    type: 'story',
    status: floors === 0 ? 'todo' : builtFloors === floors ? 'done' : 'in_progress',
    stage: floors === 0 ? 'lot' : builtFloors === floors ? 'done' : 'construction',
    districtKey: null,
    x: 0,
    z: 0,
    floors,
    builtFloors,
    size
  };
}

const keys = Array.from({ length: 40 }, (_, i) => `IINI-${i + 1}`);

describe('pickModel', () => {
  it('只用大樓（S225 賽博龐克）：1、2 層也挑商業大樓，高度照樣等於蓋好層數', () => {
    setUrbanOnly(true);
    try {
      for (const key of keys) for (const f of [1, 2, 5]) {
        const p = pickModel(building(key, f, f), 's')!;
        expect(MODELS[p.model]!.kit).toBe('commercial');
        expect(stackedSize(p).height * p.sy).toBeCloseTo(f * FLOOR_HEIGHT);
      }
    } finally {
      setUrbanOnly(false);
    }
  });
  it('依蓋好的層數挑對應區間的模型：1 層是住宅、3 層以上是大樓、很高的是摩天樓', () => {
    for (const key of keys) {
      expect(MODELS[pickModel(building(key, 1, 1), 's')!.model]!.kit).toBe('suburban');
      expect(MODELS[pickModel(building(key, 4, 4), 's')!.model]!.kit).toBe('commercial');
      expect(pickModel(building(key, 13, 13), 's')!.model).toMatch(/skyscraper/);
    }
    // 同一層數的不同單會用到不只一款，城市才不會整排一樣
    expect(new Set(keys.map((k) => pickModel(building(k, 1, 1), 's')!.model)).size).toBeGreaterThan(1);
    // 挑到的模型層數跟目標最接近
    for (let f = 1; f <= 13; f++) {
      const best = Math.min(...Object.values(MODELS).map((m) => Math.abs(m.floors - f)));
      for (const key of keys) expect(Math.abs(MODELS[pickModel(building(key, f, f), 's')!.model]!.floors - f)).toBe(best);
    }
  });

  it('同一張單永遠挑到同一個模型', () => {
    for (const key of keys) {
      expect(pickModel(building(key, 3, 3), 'e')).toEqual(pickModel(building(key, 3, 3), 'e'));
    }
  });

  it('縮放後不超出占地（轉向後也是）', () => {
    for (const size of [1.2, 2, 2.5]) {
      for (const f of [1, 2, 5, 9, 17]) {
        for (const door of ['n', 'e', 's', 'w'] as const) {
          for (const key of keys) {
            const p = pickModel(building(key, f, f, size), door)!;
            const m = MODELS[p.model]!;
            expect(m.halfX * p.sx).toBeLessThanOrEqual(size / 2 + 1e-9);
            expect(m.halfZ * p.sz).toBeLessThanOrEqual(size / 2 + 1e-9);
          }
        }
      }
    }
  });

  it('高度等於蓋好的層數 × 層高（藍圖樓層接在上面），超過最高摩天樓也一樣', () => {
    for (const f of [1, 2, 3, 7, 13, 17]) {
      const p = pickModel(building('IINI-7', f + 2, f), 's')!;
      expect(stackedSize(p).height * p.sy).toBeCloseTo(f * FLOOR_HEIGHT);
    }
  });

  it('超過最高那款就疊標準層，不把模型拉長', () => {
    for (const f of [14, 30, 50]) {
      for (const key of ['IINI-1', 'IINI-2', 'IINI-3']) {
        const p = pickModel(building(key, f, f), 's')!;
        expect(STACKS[p.model]).toBeDefined();
        expect(MODELS[p.model]!.floors + p.extra).toBe(f);
        // 垂直縮放不超過整棟模型平常的比例（約 2 倍；原本 50 層拉到約 4 倍）
        expect(p.sy / p.sx).toBeLessThan(2);
      }
    }
  });

  it('還沒蓋的（0 層）不放模型', () => {
    expect(pickModel(building('IINI-1', 0, 0), 's')).toBeNull();
    expect(pickModel(building('IINI-1', 3, 0), 's')).toBeNull();
  });

  it('正面（模型 −z）朝門那一面', () => {
    const facing = (door: 'n' | 'e' | 's' | 'w') => {
      const r = pickModel(building('IINI-1', 2, 2), door)!.rotY;
      return `${Math.round(-Math.sin(r)) || 0},${Math.round(-Math.cos(r)) || 0}`;
    };
    expect(facing('s')).toBe('0,1');
    expect(facing('n')).toBe('0,-1');
    expect(facing('e')).toBe('1,0');
    expect(facing('w')).toBe('-1,0');
  });
});

describe('doorSide', () => {
  const district: District = { key: 'IINI-9', name: 'x', status: null, x: 0, z: 0, width: 12, depth: 9, buildingCount: 4 };
  const at = (x: number, z: number) => ({ ...building('IINI-1', 1, 1), x, z });

  it('門朝離街區外緣最近的那一面', () => {
    expect(doorSide(at(2, 4.5), district)).toBe('w');
    expect(doorSide(at(10, 4.5), district)).toBe('e');
    expect(doorSide(at(6, 1.5), district)).toBe('n');
    expect(doorSide(at(6, 7.5), district)).toBe('s');
  });
});
