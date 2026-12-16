import { existsSync } from 'node:fs';
import { expect, it } from 'vitest';
import pixelFx from './spells/pixelFx.json';
import { pixelUv, type PixelName } from './spellView';

it('像素特效：圖檔都在、格子放得下，UV 從左上往右往下走', () => {
  for (const [name, s] of Object.entries(pixelFx.sheets)) {
    expect(existsSync(`public/textures/pixelfx/${name}.png`)).toBe(true);
    expect(s.frames).toBeLessThanOrEqual(s.cols * s.rows);
    const first = pixelUv(name as PixelName, 0);
    expect([first[6], first[7]]).toEqual([0, 1]); // 左上角
    const below = pixelUv(name as PixelName, s.cols);
    expect(below[0]).toBe(0);
    expect(below[7]).toBeCloseTo(1 - 1 / s.rows);
  }
});
