import { describe, expect, it } from 'vitest';
import { ART_SIZE, artPixel, hash, type Art } from './groundArt';

const ARTS = Object.keys(ART_SIZE) as Art[];
const key = (c: readonly number[]) => c.join(',');

describe('2D 城外地面的程式圖樣（郊外地面第 2 輪）', () => {
  it('雜湊在 0～1 之間、同一點同一個值', () => {
    for (let i = 0; i < 200; i++) {
      const v = hash(i * 7, i * 13, 3);
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(1);
      expect(hash(i * 7, i * 13, 3)).toBe(v);
    }
  });

  it('每種圖樣的大小是 16 的整數倍、顏色都是 0～255 的整數', () => {
    for (const a of ARTS) {
      expect(ART_SIZE[a] % 16).toBe(0);
      for (let y = 0; y < ART_SIZE[a]; y += 3)
        for (let x = 0; x < ART_SIZE[a]; x += 3) for (const v of artPixel(a, x, y)) expect(Number.isInteger(v) && v >= 0 && v <= 255).toBe(true);
    }
  });

  it('沙地沒有規則的直條紋：沒有任何一欄從頭到尾同一個顏色，而且各欄不是同一個圖案重複', () => {
    const n = ART_SIZE.sand;
    const cols = Array.from({ length: n }, (_, x) => Array.from({ length: n }, (_, y) => key(artPixel('sand', x, y))).join(';'));
    for (const col of cols) expect(new Set(col.split(';')).size).toBeGreaterThan(1);
    expect(new Set(cols).size).toBe(n);
    expect(new Set(cols.flatMap((c) => c.split(';'))).size).toBeGreaterThanOrEqual(3); // 顆粒：至少三種顏色
  });

  it('地磚有灰縫（磚與磚之間顏色不同），水面有波光', () => {
    for (const a of ['pave-mazu', 'pave-sansa', 'pave-church', 'pave-pyramid'] as const) {
      const colors = new Set<string>();
      for (let y = 0; y < ART_SIZE[a]; y++) for (let x = 0; x < ART_SIZE[a]; x++) colors.add(key(artPixel(a, x, y)));
      expect(colors.size).toBeGreaterThanOrEqual(3);
    }
    const water = new Set<string>();
    for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) water.add(key(artPixel('water', x, y)));
    expect(water.size).toBe(3);
  });
});
