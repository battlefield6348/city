import type { SiteKind } from '../suburbs';

// 四座聖地 NPC 的像素人物（2026-11-12）：同神社巫女（mikoSprite.ts）只換色票，輪廓與走路動畫照 Kenney 人物。
// 廟公、神父、祭司用第 0 個人物（頭髮、上衣、褲子換色），僧人用第 4 個（本來就光頭，只換衣服）；顏色照 3D 的 npcModel CLOTHES。
type RGB = [number, number, number];
const HAIR0 = ['220,134,82', '197,118,82'], SHIRT0 = ['66,163,121', '54,144,105'], PANTS0 = ['214,212,170', '197,185,147'];
const SHIRT4 = ['170,168,189', '137,140,166'], PANTS4 = ['96,96,90', '84,84,78'];
const pair = (keys: string[], a: RGB, b: RGB) => ({ [keys[0]!]: a, [keys[1]!]: b });

export const NPC_PALETTES: Record<Exclude<SiteKind, 'shrine'>, Record<string, RGB>> = {
  mazu: { ...pair(HAIR0, [52, 42, 44], [40, 32, 34]), ...pair(SHIRT0, [36, 72, 132], [25, 52, 100]), ...pair(PANTS0, [34, 37, 46], [24, 26, 33]) },
  church: { ...pair(HAIR0, [74, 62, 58], [58, 48, 45]), ...pair(SHIRT0, [36, 38, 46], [24, 26, 32]), ...pair(PANTS0, [30, 32, 40], [20, 22, 28]) },
  pyramid: { ...pair(HAIR0, [40, 34, 32], [30, 25, 24]), ...pair(SHIRT0, [236, 224, 196], [204, 190, 160]), ...pair(PANTS0, [226, 212, 182], [196, 182, 152]) },
  sansa: { ...pair(SHIRT4, [136, 140, 139], [104, 108, 107]), ...pair(PANTS4, [112, 116, 115], [88, 92, 91]) }
};
/** 每座用哪個 Kenney 人物（grid.ts 的 charTile 編號）。 */
export const NPC_CHAR: Record<Exclude<SiteKind, 'shrine'>, number> = { mazu: 0, church: 0, pyramid: 0, sansa: 4 };

/** 整張人物圖照色票換色（只用到那個人物的格子）。 */
export function npcSheet(source: HTMLImageElement | HTMLCanvasElement, palette: Record<string, RGB>) {
  const c = document.createElement('canvas');
  c.width = source.width;
  c.height = source.height;
  const g = c.getContext('2d')!;
  g.drawImage(source, 0, 0);
  const image = g.getImageData(0, 0, c.width, c.height);
  const d = image.data;
  for (let i = 0; i < d.length; i += 4) {
    if (!d[i + 3]) continue;
    const to = palette[`${d[i]},${d[i + 1]},${d[i + 2]}`];
    if (to) [d[i], d[i + 1], d[i + 2]] = to;
  }
  g.putImageData(image, 0, 0);
  return c;
}
