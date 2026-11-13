// 吃瓜小道具與鬼魂；群眾人物沿用既有玩家／居民圖集。
import type { Raster } from './siteRaster';
import { PX } from './grid';

/** 小道具使用人物同一像素尺度；人物本身一律沿用玩家／居民圖集。 */
export function melonCanvas() {
  const canvas = document.createElement('canvas'); canvas.width = 7; canvas.height = 6;
  const g = canvas.getContext('2d')!;
  g.fillStyle = '#edb98e'; g.fillRect(0, 2, 2, 3);
  g.fillStyle = '#db6b59'; g.fillRect(2, 1, 3, 3); g.fillRect(1, 3, 5, 1);
  g.fillStyle = '#d6d4aa'; g.fillRect(1, 4, 5, 1);
  g.fillStyle = '#369069'; g.fillRect(2, 5, 3, 1);
  g.fillStyle = '#59463e'; g.fillRect(3, 2, 1, 1);
  return canvas;
}

export function ghostArt(): Raster {
  const rows = ['....oooo....', '...oWWWWo...', '..oWWWWWWo..', '.oWWWWWWWWo.', '.oWddWWddWo.', '.oWddWWddWo.', '.oWWWWWWWWo.', '.oWWWddWWWo.', '.oWWWWWWWWo.', '.oWWWWWWWWo.', 'oWWWWWWWWWWo', 'oWWooWWooWWo', '.oo..oo..oo.'];
  const palette: Record<string, number[]> = { o: [112, 153, 144, 255], W: [213, 232, 210, 230], d: [62, 86, 91, 255] };
  const rgba = new Uint8ClampedArray(12 * rows.length * 4);
  rows.forEach((row, y) => [...row].forEach((p, x) => { if (palette[p]) rgba.set(palette[p]!, (y * 12 + x) * 4); }));
  return { w: 12, h: rows.length, x0: -6 / PX, z0: -rows.length / PX, rgba, front: 0 };
}
