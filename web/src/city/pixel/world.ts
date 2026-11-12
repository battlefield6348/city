// 2D 城外的像素地面（S125 第 4 段延伸：郊區第 1 段「地面」）：郊區公路、聖地腹地、停車場、機場、賽道、高架底下的地面道路。
// 整個世界很大，照城裡的解析度一張烤不完（上百 MB），切成 CHUNK × CHUNK 的區塊，只烤鏡頭附近的（PixelView 管）。
// 這裡只描述要畫什麼（純資料），paintChunk 照描述畫一塊；建築、山、樹還是 3D（第 2、3 段才換）。
import type { Box, Point } from '../walk';
import type { Highway } from '../highway';
import { SITE_GROUND, type Suburbs } from '../suburbs';
import { PX, TILE } from './grid';

export const CHUNK = 32; // 一塊幾個世界單位（16px × 32 = 512px 見方）

/** 一塊面：多邊形填一種格子；tint 是蓋一層半透明顏色（森林、竹林把草地壓暗一點） */
export interface WorldFill { poly: Point[]; tile: number; surface?: 'stone'; tint?: string; box?: Rect }
/** 一條路：中心線、寬；road 有白邊線與中間虛線，race 只有邊線，runway 中間是長虛線 */
export interface WorldStrip { pts: Point[]; w: number; kind: 'road' | 'race' | 'runway' | 'path'; box?: Rect }
export interface WorldGround { fills: WorldFill[]; strips: WorldStrip[] }

// 腹地地面（suburbs.ts 的 SITE_GROUND）換成哪一格
export const GROUND_TILE = { desert: 110, forest: TILE.grass, bamboo: TILE.grass, grass: TILE.grass, gravel: 117 } as const;
export const GROUND_TINT: Partial<Record<keyof typeof GROUND_TILE, string>> = { forest: 'rgba(10,60,30,0.28)', bamboo: 'rgba(60,90,20,0.2)' };
export const PLATFORM_TILE = 36; // 聖地平台、機場水泥地
const EDGE = '#e9ece6'; // 路邊線（同 3D 的 KR.line，偏白）
const EDGE_W = 0.12; // 邊線寬（世界單位）
const DASH: [number, number] = [1, 1]; // 中間虛線一段、一空（世界單位）
const RUNWAY_DASH: [number, number] = [4, 3];

export const boxPoly = (b: { minX: number; maxX: number; minZ: number; maxZ: number }): Point[] => [
  { x: b.minX, z: b.minZ },
  { x: b.maxX, z: b.minZ },
  { x: b.maxX, z: b.maxZ },
  { x: b.minX, z: b.maxZ },
];

interface Rect { minX: number; maxX: number; minZ: number; maxZ: number }
const bounds = (pts: Point[], pad: number): Rect => ({
  minX: Math.min(...pts.map((p) => p.x)) - pad,
  maxX: Math.max(...pts.map((p) => p.x)) + pad,
  minZ: Math.min(...pts.map((p) => p.z)) - pad,
  maxZ: Math.max(...pts.map((p) => p.z)) + pad,
});
const fillBox = (f: WorldFill) => (f.box ??= bounds(f.poly, 0));
const stripBox = (s: WorldStrip) => (s.box ??= bounds(s.pts, s.w / 2));
const overlaps = (a: Rect, b: Rect) => a.minX < b.maxX && a.maxX > b.minX && a.minZ < b.maxZ && a.maxZ > b.minZ;

/** 第 (cx, cz) 塊的世界範圍：左上角是 CHUNK 的整數倍，格子跟世界整數座標對齊，相鄰兩塊接得起來 */
export const chunkRect = (cx: number, cz: number): Rect => ({ minX: cx * CHUNK, maxX: (cx + 1) * CHUNK, minZ: cz * CHUNK, maxZ: (cz + 1) * CHUNK });

/** 範圍（世界座標）蓋到哪些塊，近的（離 center 近）排前面：一格只烤得了幾塊時先烤畫面中間的 */
export function chunksIn(view: Rect, center: Point): { cx: number; cz: number }[] {
  const out: { cx: number; cz: number; d: number }[] = [];
  for (let cz = Math.floor(view.minZ / CHUNK); cz * CHUNK < view.maxZ; cz++) {
    for (let cx = Math.floor(view.minX / CHUNK); cx * CHUNK < view.maxX; cx++) {
      out.push({ cx, cz, d: Math.hypot((cx + 0.5) * CHUNK - center.x, (cz + 0.5) * CHUNK - center.z) });
    }
  }
  return out.sort((a, b) => a.d - b.d).map(({ cx, cz }) => ({ cx, cz }));
}

/** 這一塊有沒有要畫的東西（沒有的話整塊是草地，可以共用同一張圖） */
export function chunkHasContent(w: WorldGround, cx: number, cz: number) {
  const r = chunkRect(cx, cz);
  return w.fills.some((f) => overlaps(fillBox(f), r)) || w.strips.some((s) => overlaps(stripBox(s), r));
}

const tileCanvas = (img: CanvasImageSource, n: number, cols: number, size: number) => {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d')!;
  g.drawImage(img, (n % cols) * size, Math.floor(n / cols) * size, size, size, 0, 0, size, size);
  return c;
};

/**
 * 畫第 (cx, cz) 塊到 g（512 × 512）：先整塊草地，再依序填面（腹地、平台、停車場、機場），最後畫路（白邊、柏油、虛線）。
 * 格子用 pattern 鋪，原點在這塊左上角（世界座標是 CHUNK 的整數倍），所以跟相鄰的塊、世界格線對齊；
 * 路每塊都從頭畫整條（裁在這塊裡），虛線的相位才接得起來。
 */
export function paintChunk(g: CanvasRenderingContext2D, img: CanvasImageSource, sheet: { cols: number; tile: number }, w: WorldGround, cx: number, cz: number) {
  const r = chunkRect(cx, cz);
  const size = CHUNK * PX;
  const patterns = new Map<number, CanvasPattern>();
  const pattern = (n: number) => {
    let p = patterns.get(n);
    if (!p) patterns.set(n, (p = g.createPattern(tileCanvas(img, n, sheet.cols, sheet.tile), 'repeat')!));
    return p;
  };
  const X = (x: number) => (x - r.minX) * PX;
  const Z = (z: number) => (z - r.minZ) * PX;
  const path = (pts: Point[], close: boolean) => {
    g.beginPath();
    pts.forEach((p, i) => (i ? g.lineTo(X(p.x), Z(p.z)) : g.moveTo(X(p.x), Z(p.z))));
    if (close) g.closePath();
  };
  const stone = document.createElement('canvas');
  stone.width = stone.height = 16;
  const sg = stone.getContext('2d')!;
  sg.fillStyle='#9a9e9c';sg.fillRect(0,0,16,16);
  sg.fillStyle='#c4c9c5';sg.fillRect(1,1,14,6);sg.fillRect(1,9,6,6);sg.fillRect(9,9,6,6);
  sg.fillStyle='#d7d9ce';sg.fillRect(2,1,12,1);sg.fillRect(2,9,4,1);sg.fillRect(10,9,4,1);
  const stonePattern=g.createPattern(stone,'repeat')!;
  g.imageSmoothingEnabled = false;
  g.fillStyle = pattern(TILE.grass);
  g.fillRect(0, 0, size, size);
  for (const f of w.fills) {
    if (!overlaps(fillBox(f), r)) continue;
    path(f.poly, true);
    g.fillStyle = f.surface === 'stone' ? stonePattern : pattern(f.tile);
    g.fill();
    if (f.tint) {
      g.fillStyle = f.tint;
      g.fill();
    }
  }
  g.lineCap = 'butt';
  g.lineJoin = 'round';
  // 分三輪畫：全部的路先畫白邊、再畫柏油、最後畫虛線——一條一條畫完的話，路口那條路的白邊會畫過另一條的柏油面
  const near = w.strips.filter((s) => overlaps(stripBox(s), r));
  const stroke = (s: WorldStrip, style: string | CanvasPattern, width: number, dash: number[] = []) => {
    path(s.pts, false);
    g.setLineDash(dash.map((v) => v * PX));
    g.strokeStyle = style;
    g.lineWidth = width * PX;
    g.stroke();
  };
  for (const s of near) stroke(s, EDGE, s.w);
  for (const s of near) stroke(s, s.kind === 'path' ? stonePattern : pattern(TILE.asphalt), s.w - EDGE_W * 2);
  for (const s of near) if (s.kind !== 'race' && s.kind !== 'path') stroke(s, EDGE, EDGE_W, s.kind === 'runway' ? RUNWAY_DASH : DASH);
  g.setLineDash([]);
}

/**
 * 照郊區、高架（含機場）組出要畫的東西。順序就是畫的順序：城市整片地面（base）→ 腹地 → 聖地平台 → 停車場（聖地、賽道、八卦山）→ 機場地面 → 路。
 * 高架只取貼地的帶狀路面（交流道、穿越道：整條高度都是 0），爬升的匝道、橋面還是 3D（畫在 HIGH_LAYER）。
 */
export function worldGround(s: Suburbs | null, hw: Highway | null, lots: Box[] = [], base: Box | null = null): WorldGround {
  const fills: WorldFill[] = base ? [{ poly: boxPoly(base), tile: TILE.asphalt }] : []; // 城市整片 3D 地面（路面色，比城市大一圈）
  const strips: WorldStrip[] = [];
  for (const z of s?.plazas ?? []) {
    const g = SITE_GROUND[z.kind];
    fills.push({ poly: z.area, tile: GROUND_TILE[g], tint: z.kind === 'shrine' ? 'rgba(109,157,46,0.65)' : GROUND_TINT[g] });
  }
  for (const z of s?.plazas ?? []) fills.push({ poly: boxPoly(z.box), tile: PLATFORM_TILE, ...(z.kind === 'shrine' ? { surface: 'stone' as const } : {}) });
  for (const b of [...(s?.plazas ?? []).map((z) => z.lot), ...(s?.tracks ?? []).map((t) => t.lot), ...lots]) fills.push({ poly: boxPoly(b), tile: TILE.asphalt });
  const ap = hw?.airport;
  if (ap) for (const b of ap.pads) fills.push({ poly: boxPoly(b), tile: PLATFORM_TILE });
  for (const r of hw?.ribbons ?? []) if ((r.kind === 'cross' || r.kind === 'link') && r.ys.every((y) => Math.abs(y) < 0.02)) strips.push({ pts: r.pts, w: r.width, kind: 'road' });
  const shrine=s?.plazas.find(p=>p.kind==='shrine');
  const shrineArea=shrine ? bounds(shrine.area,0) : null;
  for (const r of s?.roads ?? []) {
    const path=shrineArea && r.pts.every(p=>p.x>=shrineArea.minX-8&&p.x<=shrineArea.maxX+8&&p.z>=shrineArea.minZ-8&&p.z<=shrineArea.maxZ+8);
    strips.push({pts:r.pts,w:r.w,kind:r.race?'race':path?'path':'road'});
  }
  if (ap) strips.push({ pts: [ap.runway.a, ap.runway.b], w: ap.runway.width, kind: 'runway' });
  return { fills, strips };
}
