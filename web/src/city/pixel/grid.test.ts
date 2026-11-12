import { describe, expect, it } from 'vitest';
import type { Building } from '../layout';
import { buildingAt, buildingHeight, pixelY, drawnHeight, carSprite, snapHeading, CAR_SPRITES, charTile, facing, snap, stepZoom, OBLIQUE, ROOFS, ROOF_OF, PX } from './grid';

const b = (key: string, x: number, z: number, size = 2): Building => ({
  key, x, z, size, summary: '', type: 'task', status: 'todo', stage: 'lot', districtKey: null, floors: 0, builtFloors: 0, assignee: null
});

describe('stepZoom', () => {
  it('往上、往下一級', () => {
    expect(stepZoom(1, 1)).toBe(2);
    expect(stepZoom(1, -1)).toBe(0.5);
  });
  it('到底就停', () => {
    expect(stepZoom(4, 1)).toBe(4);
    expect(stepZoom(0.25, -1)).toBe(0.25);
  });
  it('走路時最少 1 倍', () => {
    expect(stepZoom(1, -1, 1)).toBe(1);
    expect(stepZoom(0.5, 1, 1)).toBe(1);
  });
});

describe('snap', () => {
  it('對齊到螢幕整數像素', () => {
    expect(snap(0.51, 1)).toBeCloseTo(8 / PX);
    expect(snap(0.51, 2)).toBeCloseTo(16 / (PX * 2));
  });
});

describe('facing', () => {
  it('四個方向（北是 −z、畫面上方）', () => {
    expect(facing(0, -1, 'down')).toBe('up');
    expect(facing(0, 1, 'up')).toBe('down');
    expect(facing(1, 0, 'down')).toBe('right');
    expect(facing(-1, 0, 'down')).toBe('left');
  });
  it('斜走取比較大的那一軸', () => expect(facing(0.8, -0.3, 'down')).toBe('right'));
  it('沒動就維持原本的方向', () => expect(facing(0.0001, 0, 'left')).toBe('left'));
});

describe('charTile', () => {
  it('第一個人物：前、後、側', () => {
    expect(charTile(0, 'down', 0)).toEqual({ tile: 24, flip: false });
    expect(charTile(0, 'up', 0)).toEqual({ tile: 25, flip: false });
    expect(charTile(0, 'right', 0)).toEqual({ tile: 26, flip: false });
    expect(charTile(0, 'left', 0)).toEqual({ tile: 23, flip: false });
  });
  it('走路的格往下一列；人物每 3 列一個、6 個循環', () => {
    expect(charTile(0, 'down', 1).tile).toBe(51);
    expect(charTile(1, 'down', 0).tile).toBe(105);
    expect(charTile(6, 'down', 0).tile).toBe(24);
  });
});

describe('屋頂表', () => {
  it('五種狀態都有 3×3 拼圖', () => {
    for (const set of Object.values(ROOF_OF)) {
      expect(ROOFS[set]).toHaveLength(3);
      for (const row of ROOFS[set]) expect(row).toHaveLength(3);
    }
  });
});

describe('buildingAt', () => {
  const list = [b('A', 0, 0), b('B', 3, 0)];
  it('點在占地裡', () => expect(buildingAt(list, 0.9, 0.9)?.key).toBe('A'));
  it('點在空地', () => expect(buildingAt(list, 1.5, 0)).toBeNull());
  it('略過指定的（篩選掉的）', () => expect(buildingAt(list, 3, 0, new Set(['B']))).toBeNull());
  it('斜俯視：點到往北多出來的牆面、屋頂也算', () => {
    const tall = { ...b('T', 0, 0), floors: 5 };
    const top = -1 - OBLIQUE * buildingHeight(tall);
    expect(buildingAt([tall], 0, top + 0.05)?.key).toBe('T');
    expect(buildingAt([tall], 0, top - 0.05)).toBeNull();
  });
  it('疊在一起取南邊（畫在前面）那棟', () => {
    const north = { ...b('N', 0, -2), floors: 0 };
    const south = { ...b('S', 0, 0), floors: 5 };
    expect(buildingAt([south, north], 0, -1.5)?.key).toBe('S');
  });
});

describe('buildingHeight', () => {
  it('矮樓照比例、高樓壓縮', () => {
    expect(buildingHeight({ ...b('A', 0, 0), floors: 2 })).toBeCloseTo(1.6);
    const h50 = buildingHeight({ ...b('A', 0, 0), floors: 50 });
    const h4 = buildingHeight({ ...b('A', 0, 0), floors: 4 });
    expect(h50 / h4).toBeGreaterThan(2.5);
    expect(h50 / h4).toBeLessThan(4);
  });
});

describe('pixelY', () => {
  it('地形照真實高度，高出地形的部分才壓縮', () => {
    expect(pixelY(12, 12)).toBe(12); // 山路上的車
    expect(pixelY(12, 13)).toBeCloseTo(13); // 地形上一點點（跳起來）
    expect(pixelY(0, 40)).toBeCloseTo(drawnHeight(40)); // 城裡 50 層屋頂
    expect(pixelY(10, 50)).toBeCloseTo(10 + drawnHeight(40));
  });
});

describe('carSprite', () => {
  it('計程車是黃的、其他車款也都有圖', () => {
    expect(carSprite(1)).toBe(CAR_SPRITES.yellowA);
    for (let v = 0; v < 8; v++) expect(Object.values(CAR_SPRITES)).toContain(carSprite(v));
  });
  it('超出範圍的車款循環', () => expect(carSprite(9)).toBe(carSprite(1)));
});

describe('snapHeading', () => {
  it('對齊到 16 方向', () => {
    expect(snapHeading(0.1)).toBe(0);
    expect(snapHeading(Math.PI / 2 + 0.05)).toBeCloseTo(Math.PI / 2);
    expect(snapHeading(0.3)).toBeCloseTo(Math.PI / 8);
  });
});
