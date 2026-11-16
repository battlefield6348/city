// 2D 城外的像素地面（S125 第 4 段延伸：郊區第 1 段「地面」）：郊區公路、聖地腹地、停車場、機場、賽道、高架底下的地面道路。
// 整個世界很大，照城裡的解析度一張烤不完（上百 MB），切成 CHUNK × CHUNK 的區塊，只烤鏡頭附近的（PixelView 管）。
// 這裡只描述要畫什麼（純資料），paintChunk 照描述畫一塊；建築、山、樹還是 3D（第 2、3 段才換）。
import { sandAt, shoreAt } from '../beach';
import { WARSHIP_RANGE } from '../warship';
import type { Box, Point } from '../walk';
import type { Highway } from '../highway';
import { SITE_GROUND, type Suburbs } from '../suburbs';
import type { MazuRoadDecor } from '../roadMazu';
import { PX, TILE } from './grid';
import { artCanvas, PLATFORM_RIM, POND_RIM, type Art } from './groundArt';

export const CHUNK = 32; // 一塊幾個世界單位（16px × 32 = 512px 見方）

/**
 * 一塊面：多邊形填一種格子；tint 是蓋一層半透明顏色（森林、竹林把草地壓暗一點）。
 * art（郊外地面第 2 輪）：有的話改用 groundArt.ts 程式畫的圖樣（沙地、水面、各聖地地磚），tile 只留著當種類記號；rim 是外緣描一圈（池岸、平台邊）
 */
export interface WorldFill { poly: Point[]; tile: number; surface?: 'stone'; art?: Art; rim?: string; tint?: string; box?: Rect }
/** 一條路：中心線、寬；road 有白邊線與中間虛線，race 只有邊線，runway 中間是長虛線 */
export interface WorldStrip { pts: Point[]; w: number; kind: 'road' | 'race' | 'runway' | 'path'; box?: Rect; ends?: [number, number] }
/** 收窄的長度（世界單位）：比較寬的路（山寺的髮夾彎）在接到窄路的那頭，這段距離內漸漸收到窄路的寬度 */
export const TAPER = 1.6;

/**
 * 路頭尾接到比較窄的路時記下那頭的寬度（`ends`），畫的時候漸漸收窄。
 * 山寺髮夾彎（HAIRPIN_W 2.8）接直路（SUB_ROAD_W 2.2）原本各畫各的寬度，交接處錯開一個台階（使用者截圖「路斷了」）。
 */
export function taperStrips(strips: WorldStrip[]): WorldStrip[] {
  const near = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z) < 0.05;
  const endWidth = (s: WorldStrip, p: Point) => {
    let w = s.w;
    for (const o of strips) if (o !== s && o.w < w && (near(o.pts[0]!, p) || near(o.pts[o.pts.length - 1]!, p))) w = o.w;
    return w;
  };
  return strips.map((s) => {
    const ends: [number, number] = [endWidth(s, s.pts[0]!), endWidth(s, s.pts[s.pts.length - 1]!)];
    return ends[0] < s.w || ends[1] < s.w ? { ...s, ends } : s;
  });
}

/** 收窄的路在離起點 d、全長 len 那一點的寬度（兩頭照 ends、中間 w，TAPER 內 smoothstep 過渡） */
export function stripWidthAt(s: WorldStrip, d: number, len: number): number {
  if (!s.ends) return s.w;
  const blend = (end: number, dist: number) => {
    const t = Math.min(1, Math.max(0, dist / TAPER));
    return end + (s.w - end) * t * t * (3 - 2 * t);
  };
  return Math.min(blend(s.ends[0], d), blend(s.ends[1], len - d));
}
export interface WorldGround { fills: WorldFill[]; strips: WorldStrip[] }

// 腹地地面（suburbs.ts 的 SITE_GROUND）換成哪一格
export const GROUND_TILE = { desert: 110, forest: TILE.grass, bamboo: TILE.grass, grass: TILE.grass, gravel: 117, sand: 110 } as const;
export const GROUND_TINT: Partial<Record<keyof typeof GROUND_TILE, string>> = { forest: 'rgba(10,60,30,0.28)', bamboo: 'rgba(60,90,20,0.2)' };
export const PLATFORM_TILE = 36; // 聖地平台、機場水泥地
const EDGE = '#e9ece6'; // 路邊線（同 3D 的 KR.line，偏白）
const EDGE_W = 0.12; // 邊線寬（世界單位）
const DASH: [number, number] = [1, 1]; // 中間虛線一段、一空（世界單位）
const RUNWAY_DASH: [number, number] = [4, 3];
const RIM_W = 0.25; // 池岸、平台外緣描邊寬（世界單位，一半在面裡、一半在外）

export const boxPoly = (b: { minX: number; maxX: number; minZ: number; maxZ: number }): Point[] => [
  { x: b.minX, z: b.minZ },
  { x: b.maxX, z: b.minZ },
  { x: b.maxX, z: b.maxZ },
  { x: b.minX, z: b.maxZ },
];

export interface Rect { minX: number; maxX: number; minZ: number; maxZ: number }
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
  paintGround(g, img, sheet, w, chunkRect(cx, cz), true);
}

/**
 * 照描述畫世界範圍 r 到 g（每單位 PX 像素，左上角是 r 的 minX、minZ）。grass 是先整片鋪草地（區塊要；山寺的山只疊路與平台，不鋪）。
 * r 的左上角要是 4 的整數倍：圖樣最大 4 單位一張（沙地），pattern 從左上角開始鋪，才跟相鄰的塊接得起來。
 */
export function paintGround(g: CanvasRenderingContext2D, img: CanvasImageSource, sheet: { cols: number; tile: number }, w: WorldGround, r: Rect, grass: boolean) {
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
  const arts = new Map<Art, CanvasPattern>();
  const art = (a: Art) => {
    let p = arts.get(a);
    if (!p) arts.set(a, (p = g.createPattern(artCanvas(a), 'repeat')!));
    return p;
  };
  g.imageSmoothingEnabled = false;
  if (grass) {
    g.fillStyle = pattern(TILE.grass);
    g.fillRect(0, 0, (r.maxX - r.minX) * PX, (r.maxZ - r.minZ) * PX);
  }
  for (const f of w.fills) {
    if (!overlaps(fillBox(f), r)) continue;
    path(f.poly, true);
    g.fillStyle = f.art ? art(f.art) : f.surface === 'stone' ? stonePattern : pattern(f.tile);
    g.fill();
    if (f.tint) {
      g.fillStyle = f.tint;
      g.fill();
    }
    if (f.rim) {
      g.strokeStyle = f.rim;
      g.lineWidth = RIM_W * PX;
      g.lineJoin = 'miter';
      g.setLineDash([]);
      g.stroke();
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
  // 會收窄的路（ends）一段一段照寬度畫，圓頭接起來；extra 是比路寬少多少（柏油扣掉兩側邊線）
  const band = (s: WorldStrip, style: string | CanvasPattern, extra: number) => {
    if (!s.ends) return stroke(s, style, s.w - extra);
    const cum = [0];
    for (let k = 1; k < s.pts.length; k++) cum.push(cum[k - 1]! + Math.hypot(s.pts[k]!.x - s.pts[k - 1]!.x, s.pts[k]!.z - s.pts[k - 1]!.z));
    const len = cum[cum.length - 1]!;
    g.setLineDash([]);
    g.strokeStyle = style;
    g.lineCap = 'round';
    for (let k = 1; k < s.pts.length; k++) {
      const a = s.pts[k - 1]!, b = s.pts[k]!;
      const n = Math.max(1, Math.ceil((cum[k]! - cum[k - 1]!) / 0.25));
      for (let i = 0; i < n; i++) {
        const t0 = i / n, t1 = (i + 1) / n;
        g.beginPath();
        g.moveTo(X(a.x + (b.x - a.x) * t0), Z(a.z + (b.z - a.z) * t0));
        g.lineTo(X(a.x + (b.x - a.x) * t1), Z(a.z + (b.z - a.z) * t1));
        g.lineWidth = (stripWidthAt(s, cum[k - 1]! + (cum[k]! - cum[k - 1]!) * (t0 + t1) / 2, len) - extra) * PX;
        g.stroke();
      }
    }
    g.lineCap = 'butt';
  };
  for (const s of near) band(s, EDGE, 0);
  for (const s of near) band(s, s.kind === 'path' ? stonePattern : pattern(TILE.asphalt), EDGE_W * 2);
  for (const s of near) if (s.kind !== 'race' && s.kind !== 'path') stroke(s, EDGE, EDGE_W, s.kind === 'runway' ? RUNWAY_DASH : DASH);
  g.setLineDash([]);
}

/**
 * 2D 的沙灘與海：覆蓋整個航行範圍，外側另留鏡頭餘量。
 * 沒有沙灘回 null；`seaPixel.ts`（S138）的海面色調也照這塊海。
 */
export function coastOf(s: Suburbs): { sand: Point[]; coast: Point[]; sea: Point[] } | null {
  const bc = s.beach;
  if (!bc) return null;
  const b = s.bounds;
  const lat = { x: -bc.out.z, z: bc.out.x };
  const us = [b.minX, b.maxX].flatMap((x) => [b.minZ, b.maxZ].map((z) => x * lat.x + z * lat.z));
  const margin = 200;
  const [u0, u1] = [Math.min(...us) - margin, Math.max(...us) + margin];
  const at = (u: number, d: number): Point => ({ x: lat.x * u + bc.out.x * d, z: lat.z * u + bc.out.z * d });
  const us2 = Array.from({ length: Math.ceil((u1 - u0) / 3) + 1 }, (_, i) => Math.min(u1, u0 + i * 3));
  const coast = us2.map((u) => at(u, shoreAt(bc, u)));
  return { sand: us2.map((u) => at(u, sandAt(bc, u))), coast, sea: [...coast, at(u1, bc.shore + WARSHIP_RANGE + margin), at(u0, bc.shore + WARSHIP_RANGE + margin)] }; // 軍艦開得最遠（S147，比小船遠）
}

/**
 * 照郊區、高架（含機場）組出要畫的東西。順序就是畫的順序：城市整片地面（base）→ 腹地 → 聖地平台 → 停車場（聖地、賽道、八卦山）→ 機場地面 → 路。
 * 高架只取貼地的帶狀路面（交流道、穿越道：整條高度都是 0），爬升的匝道、橋面還是 3D（畫在 HIGH_LAYER）。
 */
export function worldGround(s: Suburbs | null, hw: Highway | null, lots: Box[] = [], base: Box | null = null): WorldGround {
  const fills: WorldFill[] = base ? [{ poly: boxPoly(base), tile: TILE.asphalt }] : []; // 城市整片 3D 地面（路面色，比城市大一圈）
  const strips: WorldStrip[] = [];
  // 山寺在山頂（z.y > 0）：平台與停車場畫在山的像素地形上（terrainPixel.ts），平的地面不畫
  const flatPlazas = (s?.plazas ?? []).filter((z) => !z.y);
  // 沙灘與海（S132）：沙灘一條、海岸線往外是水（同媽祖廟水池的 water），沿岸鋪過整個郊區範圍
  const coast = s ? coastOf(s) : null;
  if (coast) {
    fills.push({ poly: [...coast.sand, ...coast.coast.slice().reverse()], tile: GROUND_TILE.sand, art: 'sand' });
    fills.push({ poly: coast.sea, tile: PLATFORM_TILE, art: 'water' });
  }
  for (const z of s?.plazas ?? []) {
    const g = SITE_GROUND[z.kind];
    fills.push({ poly: z.area, tile: GROUND_TILE[g], ...(g === 'desert' ? { art: 'sand' as const } : {}), tint: z.kind === 'shrine' ? 'rgba(109,157,46,0.65)' : GROUND_TINT[g] });
  }
  for (const z of s?.plazas ?? []) for (const poly of pondPolys(z.decor.mazu as MazuRoadDecor | undefined)) fills.push({ poly, tile: PLATFORM_TILE, art: 'water', rim: POND_RIM });
  for (const z of flatPlazas) fills.push({ poly: boxPoly(z.box), tile: PLATFORM_TILE, ...(z.kind === 'shrine' ? { surface: 'stone' as const } : { art: `pave-${z.kind}` as const, rim: PLATFORM_RIM }) });
  for (const b of [...flatPlazas.map((z) => z.lot), ...(s?.tracks ?? []).map((t) => t.lot), ...lots]) fills.push({ poly: boxPoly(b), tile: TILE.asphalt });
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
  return { fills, strips: taperStrips(strips) };
}

/** 媽祖廟拱橋兩側的水池（同 campusDecor.ts 的 drawMazu：橋寬外 0.2 起到 pondSide、橋中心前後 pondHalf） */
export function pondPolys(d: MazuRoadDecor | undefined): Point[][] {
  if (!d) return [];
  const at = (u: number, s: number): Point => ({ x: d.origin.x + d.side.x * u + d.out.x * s, z: d.origin.z + d.side.z * u + d.out.z * s });
  return [-1, 1].map((sign) => {
    const u0 = sign < 0 ? -d.pondSide : d.width / 2 + 0.2;
    const u1 = sign < 0 ? -d.width / 2 - 0.2 : d.pondSide;
    const s0 = d.bridgeS - d.pondHalf;
    const s1 = d.bridgeS + d.pondHalf;
    return [at(u0, s0), at(u1, s0), at(u1, s1), at(u0, s1)];
  });
}
