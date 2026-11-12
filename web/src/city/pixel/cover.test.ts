import { describe, expect, it } from 'vitest';
import { coveredBy, fillsView } from './cover';

const area = { x: -10, z: -5, width: 20, depth: 10 };
const box = (x0: number, z0: number, x1: number, z1: number) => ({ min: { x: x0, z: z0 }, max: { x: x1, z: z1 } });

describe('coveredBy', () => {
  it('整個在範圍裡才算', () => {
    expect(coveredBy(box(-10, -5, 10, 5), area)).toBe(true);
    expect(coveredBy(box(-2, -2, 2, 2), area)).toBe(true);
  });
  it('跨出任何一邊都不算（高架、草地這種一半在城外的照畫）', () => {
    expect(coveredBy(box(-11, 0, 0, 1), area)).toBe(false);
    expect(coveredBy(box(0, 0, 10.1, 1), area)).toBe(false);
    expect(coveredBy(box(0, -6, 1, 1), area)).toBe(false);
    expect(coveredBy(box(0, 0, 1, 5.5), area)).toBe(false);
  });
});

describe('fillsView', () => {
  const rect = (x0: number, y0: number, x1: number, y1: number) => [{ x: x0, y: y0 }, { x: x1, y: y0 }, { x: x0, y: y1 }, { x: x1, y: y1 }];
  it('地面四角都在畫面外、包住整個畫面才算', () => {
    expect(fillsView(rect(-3, -2, 4, 5))).toBe(true);
    expect(fillsView(rect(-1, -1, 1, 1))).toBe(true);
  });
  it('看得到地面以外（任何一邊露出來）就不算', () => {
    expect(fillsView(rect(-0.5, -2, 4, 5))).toBe(false);
    expect(fillsView(rect(-3, -2, 0.9, 5))).toBe(false);
    expect(fillsView(rect(-3, -0.2, 4, 5))).toBe(false);
    expect(fillsView(rect(-3, -2, 4, 0.99))).toBe(false);
  });
});
