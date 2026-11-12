import * as THREE from 'three';
import { RUNWAY_LENGTH, RUNWAY_U, RUNWAY_WIDTH, TAXI_U, type Airport } from '../airport';
import type { Box, Point } from '../walk';
import { OBLIQUE, PX, SHEET, TILE, drawnHeight, shown } from './grid';
import { SHEET_URL, sortOrder } from './PixelView';

// 2D 郊區機場（S125，2026-11-12）：航廈、空橋、塔台、雨遮、招牌、行李拖車、風向袋換成 canvas 逐像素畫的斜俯視圖，
// 停機坪、滑行道、跑道頭的標線另外畫一張貼地圖（放在 PixelView.world，城外像素地面上面、底層 3D 下面）。
// 位置一律照 airport.ts 的局部座標（u 從城市往外、v 沿邊）換成世界座標，碰撞、上下飛機、機場站都沒動。
// 每個物件是幾個「方塊」（世界座標的外框 + 高度），畫的時候只畫看得到的頂面與南面（固定北向鏡頭），
// 所以機場在哪一邊（airport.side）都是照實際朝向重畫，不是同一張圖旋轉。3D 那份標了 markAirport，2D 時藏起來。

export const PIXEL_AIRPORT = 'pixelAirport';
/** 標記「2D 時由 AirportPixel 畫」的 3D 物件（要是 city 群組的直接子物件）。 */
export function markAirport<T extends THREE.Object3D | null>(o: T): T {
  if (o) o.userData[PIXEL_AIRPORT] = true;
  return o;
}
/** root 底下（直接子物件）標了 markAirport 的。 */
export const airportMeshes = (root: THREE.Object3D) => root.children.filter((o) => o.userData[PIXEL_AIRPORT]);

export type Mat = 'glass' | 'roof' | 'sky' | 'grey' | 'dark' | 'white' | 'yellow' | 'bridge' | 'canopy' | 'tower' | 'cab' | 'red' | 'orange' | 'sign';
export interface Rect { minX: number; maxX: number; minZ: number; maxZ: number }
/** 一個方塊：世界座標的外框，y0～y1 是畫的高度（已經過 drawnHeight） */
export interface Cube extends Rect { y0: number; y1: number; mat: Mat }
/** 一個獨立物件（一張圖）：box 是占地外框、top 是最高、front 是南緣（排前後用） */
export interface Piece { key: string; cubes: Cube[]; box: Rect; top: number; front: number }

const HALF = RUNWAY_LENGTH / 2;
const HALVES = [[-10, -1], [1, 10]] as const; // 航廈兩半（同 airport.ts）

/** 局部方塊（u 從機場內緣 u0 算）換世界外框 */
export function localBox(ap: Airport, u1: number, u2: number, v1: number, v2: number): Rect {
  const a = ap.world(ap.u0 + u1, v1);
  const b = ap.world(ap.u0 + u2, v2);
  return { minX: Math.min(a.x, b.x), maxX: Math.max(a.x, b.x), minZ: Math.min(a.z, b.z), maxZ: Math.max(a.z, b.z) };
}

/** 世界座標的一點換回局部（u 從 u0 算） */
export function toLocal(ap: Airport, p: Point): { u: number; v: number } {
  const o = ap.world(ap.u0, 0);
  const du = ap.world(ap.u0 + 1, 0);
  const dv = ap.world(ap.u0, 1);
  const ux = du.x - o.x, uz = du.z - o.z, vx = dv.x - o.x, vz = dv.z - o.z;
  return { u: (p.x - o.x) * ux + (p.z - o.z) * uz, v: (p.x - o.x) * vx + (p.z - o.z) * vz };
}

/** 鏡頭看得到的那面牆（朝南）是航廈的哪一面：land 面向城市（下車處）、air 面向停機坪、end 是兩頭 */
export function southFace(ap: Airport): 'land' | 'air' | 'end' {
  const o = ap.world(ap.u0, 0);
  const du = ap.world(ap.u0 + 1, 0).z - o.z; // 往外（+u）是不是往南
  return du > 0.5 ? 'air' : du < -0.5 ? 'land' : 'end';
}

const piece = (key: string, cubes: Cube[]): Piece => {
  const box = { minX: Math.min(...cubes.map((c) => c.minX)), maxX: Math.max(...cubes.map((c) => c.maxX)), minZ: Math.min(...cubes.map((c) => c.minZ)), maxZ: Math.max(...cubes.map((c) => c.maxZ)) };
  return { key, cubes, box, top: Math.max(...cubes.map((c) => c.y1)), front: box.maxZ };
};
// 外框比 inner 大一圈的方塊（塔台底座、走道）：只留南邊突出的那段，畫在本體後面才不會蓋到本體的牆
const lip = (c: Cube, inner: Rect): Cube => ({ ...c, minZ: inner.maxZ });

/** 機場要畫的物件（世界座標，高度已壓縮）；畫的順序就是方塊的順序 */
export function airportPieces(ap: Airport): Piece[] {
  const cube = (u1: number, u2: number, v1: number, v2: number, y0: number, y1: number, mat: Mat): Cube => ({ ...localBox(ap, u1, u2, v1, v2), y0: drawnHeight(y0), y1: drawnHeight(y1), mat });
  const out: Piece[] = [];
  HALVES.forEach(([v0, v1], i) => {
    const ac = (v: number) => cube(5.75, 6.45, v - 0.45, v + 0.45, 2.15, 2.45, 'grey');
    out.push(piece(`terminal${i}`, [
      cube(2.94, 7.06, v0 - 0.03, v1 + 0.03, 0, 0.2, 'dark'), // 底座
      cube(3, 7, v0, v1, 0.2, 2, 'glass'), // 玻璃帷幕
      cube(2.9, 7.1, v0 - 0.1, v1 + 0.1, 2, 2.15, 'roof'), // 屋頂
      cube(4.4, 5.6, v0 + 0.75, v1 - 0.75, 2.15, 2.4, 'sky'), // 天窗
      ac(v0 + 1.8),
      ac(v1 - 1.8)
    ]));
    out.push(piece(`canopy${i}`, [cube(1.2, 3, v0, v1, 1.21, 1.29, 'canopy')])); // 下車處的懸臂雨遮
    for (const v of [v0 + 2.5, v1 - 2.5]) {
      out.push(piece(`bridge${i}${v}`, [
        cube(8.54, 8.66, v - 0.06, v + 0.06, 0, 0.56, 'grey'), // 支柱
        cube(7, 9, v - 0.225, v + 0.225, 0.56, 0.94, 'bridge'), // 通道
        cube(8.9, 9.3, v - 0.325, v + 0.325, 0.48, 0.96, 'dark') // 機門頭
      ]));
    }
    // 行李拖車：車頭加兩節車廂（同 3D 的位置），照前後排
    const bv = (v0 + v1) / 2 > 0 ? 1.8 : -1.8;
    const cart = [cube(7.45, 7.75, bv - 0.11, bv + 0.11, 0.04, 0.2, 'yellow')];
    for (const k of [1, 2]) {
      const v = bv + Math.sign(bv) * k * 0.35;
      cart.push(cube(7.46, 7.74, v - 0.14, v + 0.14, 0.05, 0.19, 'grey'));
    }
    cart.sort((a, b) => a.maxZ - b.maxZ);
    out.push(piece(`cart${i}`, cart));
  });
  // 招牌「IINI 機場」：掛在兩半航廈中間、面向城市（朝南時才看得到字）
  out.push(piece('sign', [cube(2.9, 2.97, -2, 2, 1.33, 2.08, 'sign')]));
  // 塔台：本體、橫帶、底座、塔頂走道、玻璃塔頂、屋頂、天線、紅燈
  const tower = ap.blocks.find((b) => b.kind === 'tower');
  if (tower) {
    const { box: q, height } = tower;
    const cx = (q.minX + q.maxX) / 2, cz = (q.minZ + q.maxZ) / 2, w = q.maxX - q.minX;
    // 這裡的高度直接是畫的高度：塔頂（3D 是 height～height+1）照 drawnHeight 壓縮後只剩幾個像素、被屋頂蓋住看不出是玻璃塔頂，
    // 所以總高照壓縮後的（跟飛機、建築一致），塔頂玻璃固定畫 CAB 那麼高、塔身佔剩下的
    const ring = (size: number, y0: number, y1: number, mat: Mat): Cube => ({ minX: cx - size / 2, maxX: cx + size / 2, minZ: cz - size / 2, maxZ: cz + size / 2, y0, y1, mat });
    const CAB = 1.3;
    const top = drawnHeight(height + 1);
    const neck = top - CAB;
    const body = ring(w, 0, neck, 'tower');
    const cab = ring(w * 1.6, neck, top, 'cab');
    const cubes = [body];
    for (let k = 1; k <= 3; k++) cubes.push(ring(w + 0.06, (neck * k) / 4 - 0.04, (neck * k) / 4 + 0.04, 'grey'));
    cubes.push(lip(ring(w + 0.4, 0, 0.3, 'dark'), body));
    const walk = ring(w * 1.75, neck - 0.08, neck, 'dark');
    const antenna = drawnHeight(height + 2.3);
    cubes.push(walk, cab, lip(walk, cab), ring(w * 1.5, top, top + 0.12, 'white'), ring(0.06, top + 0.12, antenna, 'grey'), ring(0.14, antenna, antenna + 0.14, 'red'));
    out.push(piece('tower', cubes));
  }
  // 風向袋：桿子＋往 +x 飄的袋子（同 3D）
  const sock = ap.world(ap.u0 + RUNWAY_U + RUNWAY_WIDTH / 2 + 3, HALF - 8);
  out.push(piece('sock', [
    { minX: sock.x - 0.04, maxX: sock.x + 0.04, minZ: sock.z - 0.04, maxZ: sock.z + 0.04, y0: 0, y1: 1.2, mat: 'white' },
    { minX: sock.x + 0.04, maxX: sock.x + 0.64, minZ: sock.z - 0.08, maxZ: sock.z + 0.08, y0: 1.0, y1: 1.18, mat: 'orange' }
  ]));
  return out;
}

/** 這張圖在地面上蓋住的範圍（占地往北多畫牆面＋屋頂那段） */
export const pieceRect = (p: Piece): Rect => ({ ...p.box, minZ: p.box.minZ - OBLIQUE * p.top });

/** 畫出來的點 p、腳下 z 在 z 的人，被不被這張圖擋住（圖蓋到那點、而且物件的南緣比他更南） */
export function pieceCovers(p: Piece, at: Point, z: number) {
  const r = pieceRect(p);
  return p.front > z + 0.05 && at.x >= r.minX && at.x <= r.maxX && at.z >= r.minZ && at.z <= r.maxZ;
}

/** 跑道兩頭的編號（照降落方向的方位角，北 = −z，順時針；01～36）：a 是從 a 頭往 b 降落那頭漆的 */
export function runwayNumbers(ap: Airport): { a: string; b: string } {
  const { a, b } = ap.runway;
  const num = (dx: number, dz: number) => {
    const deg = ((Math.atan2(dx, -dz) * 180) / Math.PI + 360) % 360;
    const n = Math.round(deg / 10) % 36 || 36;
    return String(n).padStart(2, '0');
  };
  return { a: num(b.x - a.x, b.z - a.z), b: num(a.x - b.x, a.z - b.z) };
}

// 3×5 的數字字型（漆在地上的跑道編號、停機位編號）
const DIGITS: Record<string, string[]> = {
  '0': ['111', '101', '101', '101', '111'], '1': ['010', '110', '010', '010', '111'], '2': ['111', '001', '111', '100', '111'],
  '3': ['111', '001', '111', '001', '111'], '4': ['101', '101', '111', '001', '001'], '5': ['111', '100', '111', '001', '111'],
  '6': ['111', '100', '111', '101', '111'], '7': ['111', '001', '001', '001', '001'], '8': ['111', '101', '111', '101', '111'],
  '9': ['111', '101', '111', '001', '111']
};

/**
 * 漆在地上的字（局部座標的小方塊）：從 (u, v) 那點（字的左下角）開始，字往 up 方向是上、往 right 方向是右，每個字點 s 見方。
 * up、right 是局部的單位方向（±u 或 ±v），照讀的人站在哪個方向決定——跑道編號給降落的飛機讀，停機位給滑進來的讀。
 */
export function glyphCells(text: string, at: { u: number; v: number }, up: { u: number; v: number }, right: { u: number; v: number }, s: number) {
  const cells: { u1: number; u2: number; v1: number; v2: number }[] = [];
  [...text].forEach((ch, k) => {
    DIGITS[ch]?.forEach((row, r) => {
      [...row].forEach((bit, c) => {
        if (bit !== '1') return;
        const x = k * 4 + c; // 一個字 3 點寬、空 1 點
        const y = 4 - r;
        const u = at.u + right.u * x * s + up.u * y * s;
        const v = at.v + right.v * x * s + up.v * y * s;
        // 這一格往 right、up 各延伸 s
        const u2 = u + (right.u + up.u) * s, v2 = v + (right.v + up.v) * s;
        cells.push({ u1: Math.min(u, u2), u2: Math.max(u, u2), v1: Math.min(v, v2), v2: Math.max(v, v2) });
      });
    });
  });
  return cells;
}

/** 停機位（離內緣 u、沿邊 v）：可以開的那台在 v = 0，S126 戰鬥機停的另外三格 */
export const STAND_VS = [-14, -7, 0, 7];

// ───────────── 以下是畫圖（只在瀏覽器裡跑） ─────────────

const COLORS: Record<Mat, { top: string; south: string }> = {
  glass: { top: '#a9c6dc', south: '#6f9cc0' },
  roof: { top: '#e4e2da', south: '#c4c1b8' },
  sky: { top: '#b9d3e6', south: '#8fb2cf' },
  grey: { top: '#a3a7ac', south: '#7d8186' },
  dark: { top: '#5a6068', south: '#40454c' },
  white: { top: '#f2f3f5', south: '#d0d4d9' },
  yellow: { top: '#f0cc48', south: '#c79e22' },
  bridge: { top: '#d3d6da', south: '#a9adb3' },
  canopy: { top: '#f4f5f6', south: '#c3c6ca' },
  tower: { top: '#e0ded7', south: '#c9c6bd' },
  cab: { top: '#5f8fb4', south: '#3e6d93' },
  red: { top: '#ff3b30', south: '#d02a20' },
  orange: { top: '#ef7d2d', south: '#c45f19' },
  sign: { top: '#1f3b57', south: '#1f3b57' }
};

const shade = (hex: string, k: number) => {
  const n = parseInt(hex.slice(1), 16);
  const f = (v: number) => Math.round(Math.min(255, v * k)).toString(16).padStart(2, '0');
  return `#${f(n >> 16)}${f((n >> 8) & 255)}${f(n & 255)}`;
};

interface Face { x: number; y: number; w: number; h: number }

/** 一個物件畫成一張圖（加一張夜間亮燈圖）：只畫每個方塊的頂面與南面，北緣是圖的上緣 */
function paintPiece(p: Piece, textFront: boolean) {
  const r = pieceRect(p);
  const W = Math.max(1, Math.ceil((r.maxX - r.minX) * PX));
  const H = Math.max(1, Math.ceil((r.maxZ - r.minZ) * PX));
  const make = () => {
    const c = document.createElement('canvas');
    c.width = W;
    c.height = H;
    const g = c.getContext('2d')!;
    g.imageSmoothingEnabled = false;
    return { c, g };
  };
  const base = make();
  const lit = make();
  let anyLit = false;
  const g = base.g, l = lit.g;
  const X = (x: number) => Math.round((x - r.minX) * PX);
  const Y = (z: number, y: number) => Math.round((z - OBLIQUE * y - r.minZ) * PX);
  const rect = (x0: number, x1: number, y0: number, y1: number): Face => ({ x: x0, y: y0, w: Math.max(1, x1 - x0), h: Math.max(1, y1 - y0) });
  const fill = (f: Face, color: string, ctx = g) => {
    ctx.fillStyle = color;
    ctx.fillRect(f.x, f.y, f.w, f.h);
  };
  const outline = (f: Face, color: string) => {
    if (f.w < 3 || f.h < 3) return;
    g.fillStyle = color;
    g.fillRect(f.x, f.y, f.w, 1);
    g.fillRect(f.x, f.y + f.h - 1, f.w, 1);
    g.fillRect(f.x, f.y, 1, f.h);
    g.fillRect(f.x + f.w - 1, f.y, 1, f.h);
  };
  for (const c of p.cubes) {
    const col = COLORS[c.mat];
    const x0 = X(c.minX), x1 = X(c.maxX);
    const top = rect(x0, x1, Y(c.minZ, c.y1), Y(c.maxZ, c.y1));
    const south = rect(x0, x1, Y(c.maxZ, c.y1), Y(c.maxZ, c.y0));
    fill(top, col.top);
    fill(south, col.south);
    // 細節：玻璃帷幕的直條窗框與腰帶、天窗格線、屋頂的防水層紋路、空橋的窗帶、塔頂玻璃
    if (c.mat === 'glass' || c.mat === 'cab') {
      const step = c.mat === 'glass' ? 12 : 4;
      fill(south, c.mat === 'glass' ? '#ffdf9a' : '#bfe6ff', l);
      anyLit = true;
      g.fillStyle = c.mat === 'glass' ? '#e8eef3' : '#2c4f6c';
      l.fillStyle = '#000';
      for (let x = south.x + (step >> 1); x < south.x + south.w - 1; x += step) {
        g.fillRect(x, south.y, 1, south.h);
        l.clearRect(x, south.y, 1, south.h);
      }
      if (c.mat === 'glass') {
        const mid = south.y + Math.floor(south.h / 2);
        g.fillRect(south.x, mid, south.w, 1);
        l.clearRect(south.x, mid, south.w, 1);
        fill({ ...south, h: 1 }, '#cfe0ec');
      }
    } else if (c.mat === 'roof') {
      g.fillStyle = '#d5d2c9';
      for (let y = top.y + 2; y < top.y + top.h - 1; y += 4) for (let x = top.x + 2 + ((y >> 2) % 2) * 2; x < top.x + top.w - 1; x += 4) g.fillRect(x, y, 1, 1);
    } else if (c.mat === 'sky') {
      g.fillStyle = '#8fb2cf';
      for (let y = top.y + 3; y < top.y + top.h - 1; y += 4) g.fillRect(top.x + 1, y, top.w - 2, 1);
      for (let x = top.x + 3; x < top.x + top.w - 1; x += 4) g.fillRect(x, top.y + 1, 1, top.h - 2);
      fill(top, 'rgba(255,231,176,0.55)', l);
      anyLit = true;
    } else if (c.mat === 'bridge' && south.h >= 3) {
      const row = rect(south.x + 1, south.x + south.w - 1, south.y + 1, south.y + 2);
      fill(row, '#58616b');
      fill(row, '#ffe3a0', l);
      anyLit = true;
      if (top.h >= 4) fill(rect(top.x + 1, top.x + top.w - 1, top.y + Math.floor(top.h / 2), top.y + Math.floor(top.h / 2) + 1), '#bcc0c5'); // 通道頂的接縫
    } else if (c.mat === 'red') {
      fill(top, '#ff6050', l);
      fill(south, '#ff6050', l);
      anyLit = true;
    } else if (c.mat === 'sign' && textFront && south.w >= 16) {
      // 招牌字：先用系統字型畫，再把半透明的邊二值化成實心像素（不留模糊的反鋸齒）
      const t = document.createElement('canvas');
      t.width = south.w;
      t.height = south.h;
      const tg = t.getContext('2d')!;
      tg.fillStyle = '#fff';
      tg.font = `bold ${Math.max(7, south.h - 3)}px sans-serif`;
      tg.textAlign = 'center';
      tg.textBaseline = 'middle';
      tg.fillText('IINI 機場', south.w / 2, south.h / 2 + 1);
      const img = tg.getImageData(0, 0, t.width, t.height);
      for (let i = 0; i < img.data.length; i += 4) img.data[i + 3] = img.data[i + 3]! > 110 ? 255 : 0;
      tg.putImageData(img, 0, 0);
      g.drawImage(t, south.x, south.y);
      l.drawImage(t, south.x, south.y);
      anyLit = true;
    }
    outline(top, shade(col.top, 0.72));
    outline(south, shade(col.south, 0.72));
  }
  return { canvas: base.c, lit: anyLit ? lit.c : null, rect: r, w: W / PX, h: H / PX };
}

/** 機場地面的標線（世界座標的整數格對齊，PX 解析度）：回傳畫好的 canvas、夜間燈光 canvas 與世界範圍 */
function paintGround(ap: Airport, sheet: HTMLImageElement | null, hole: Box | null) {
  const MARGIN = 7;
  const all = ap.pads;
  const r = {
    minX: Math.floor(Math.min(...all.map((b) => b.minX)) - MARGIN),
    maxX: Math.ceil(Math.max(...all.map((b) => b.maxX)) + MARGIN),
    minZ: Math.floor(Math.min(...all.map((b) => b.minZ)) - MARGIN),
    maxZ: Math.ceil(Math.max(...all.map((b) => b.maxZ)) + MARGIN)
  };
  const W = (r.maxX - r.minX) * PX, H = (r.maxZ - r.minZ) * PX;
  const mk = () => {
    const c = document.createElement('canvas');
    c.width = W;
    c.height = H;
    const g = c.getContext('2d')!;
    g.imageSmoothingEnabled = false;
    return { c, g };
  };
  const { c, g } = mk();
  const { c: lc, g: l } = mk();
  const px = (b: Rect) => {
    const x0 = Math.round((b.minX - r.minX) * PX), y0 = Math.round((b.minZ - r.minZ) * PX);
    return [x0, y0, Math.max(1, Math.round((b.maxX - r.minX) * PX) - x0), Math.max(1, Math.round((b.maxZ - r.minZ) * PX) - y0)] as const;
  };
  const paint = (b: Rect, color: string | CanvasPattern, ctx = g) => {
    ctx.fillStyle = color;
    ctx.fillRect(...px(b));
  };
  const lb = (u1: number, u2: number, v1: number, v2: number) => localBox(ap, Math.min(u1, u2), Math.max(u1, u2), Math.min(v1, v2), Math.max(v1, v2));
  const YELLOW = '#f2c832', WHITE = '#f2f2ee', RED = '#d8402e';
  // 跑道中線：兩頭（跑道頭標記、編號、著陸區）那段蓋回柏油（world.ts 的長虛線從頭畫到尾）
  if (sheet) {
    const tile = document.createElement('canvas');
    tile.width = tile.height = SHEET.tile;
    tile.getContext('2d')!.drawImage(sheet, (TILE.asphalt % SHEET.cols) * SHEET.tile, Math.floor(TILE.asphalt / SHEET.cols) * SHEET.tile, SHEET.tile, SHEET.tile, 0, 0, SHEET.tile, SHEET.tile);
    const pat = g.createPattern(tile, 'repeat')!; // 圖的原點在世界整數座標上，格子跟城外地面對齊
    for (const s of [-1, 1]) paint(lb(RUNWAY_U - 0.4, RUNWAY_U + 0.4, s * HALF, s * (HALF - 13)), pat);
  }
  // 跑道頭：八條斑馬紋（中間留空）、編號、著陸區的兩對粗白塊、邊線；跑道頭一排綠燈
  const nums = runwayNumbers(ap);
  for (const [s, text] of [[-1, nums.a], [1, nums.b]] as const) {
    const t = (d: number) => s * (HALF - d); // 從這頭往跑道中間 d
    for (let i = 0; i < 4; i++) for (const side of [-1, 1]) {
      const a = side * (0.35 + i * 0.42);
      paint(lb(RUNWAY_U + a - 0.12, RUNWAY_U + a + 0.12, t(0.6), t(3.4)), WHITE);
    }
    paint(lb(RUNWAY_U - 1.85, RUNWAY_U + 1.85, t(0.25), t(0.4)), WHITE); // 跑道頭橫線
    // 編號給從這頭降落的讀：字的上方是往跑道中間（−s），右手邊是降落方向的右手
    const up = { u: 0, v: -s };
    const right = { u: s, v: 0 }; // 往 +v 降落（s = −1）時右手是 −u
    const sz = 0.22, width = 7 * sz;
    const start = { u: RUNWAY_U - (right.u * width) / 2, v: t(4.4) };
    for (const cl of glyphCells(text, start, up, right, sz)) paint(lb(cl.u1, cl.u2, cl.v1, cl.v2), WHITE);
    for (const d of [9, 15]) for (const side of [-1, 1]) paint(lb(RUNWAY_U + side * 0.75, RUNWAY_U + side * 1.25, t(d), t(d + 2.5)), WHITE);
    for (let a = -1.75; a <= 1.76; a += 0.5) {
      const p = lb(RUNWAY_U + a - 0.07, RUNWAY_U + a + 0.07, t(-0.15), t(0.05));
      paint(p, '#3fbf5a');
      const [x, y, w, h] = px(p);
      l.fillStyle = 'rgba(120,255,140,0.9)';
      l.fillRect(x - 1, y - 1, w + 2, h + 2);
    }
  }
  // 跑道邊燈（3D 那排的位置）：白天小白點，晚上亮
  for (let v = -HALF + 1; v <= HALF - 1; v += 5) for (const side of [-1, 1]) {
    const u = RUNWAY_U + side * (RUNWAY_WIDTH / 2 + 0.15);
    const p = lb(u - 0.06, u + 0.06, v - 0.06, v + 0.06);
    paint(p, '#fff6d6');
    const [x, y, w, h] = px(p);
    l.fillStyle = 'rgba(255,240,190,0.55)';
    l.fillRect(x - 2, y - 2, w + 4, h + 4);
    l.fillStyle = '#fff6d6';
    l.fillRect(x - 1, y - 1, w + 2, h + 2);
  }
  // 滑行道：中線（黃、2 像素）、外側邊線（接跑道的三條聯絡道留開口）、聯絡道中線與等待線（兩實兩虛）
  const links = [-HALF + 1.5, 0, HALF - 1.5];
  paint(lb(TAXI_U - 0.06, TAXI_U + 0.06, -HALF + 1.5, HALF - 1.5), YELLOW);
  for (let v = -HALF; v < HALF; v += 0.5) {
    if (links.some((k) => Math.abs(v + 0.25 - k) < 1.8)) continue;
    paint(lb(21.82, 21.9, v, v + 0.5), YELLOW);
  }
  for (const k of links) {
    paint(lb(TAXI_U, RUNWAY_U - 2.3, k - 0.06, k + 0.06), YELLOW);
    const hold = RUNWAY_U - 4;
    for (const [du, dashed] of [[0, false], [0.18, false], [0.42, true], [0.6, true]] as const) {
      const u = hold + du;
      for (let v = k - 1.4; v < k + 1.4; v += dashed ? 0.4 : 2.8) paint(lb(u - 0.04, u + 0.04, v, Math.min(k + 1.4, v + (dashed ? 0.22 : 2.8))), YELLOW);
    }
  }
  // 停機坪：每個停機位一條引導線（從滑行道進來）、停止線、編號牌（黑底黃字，給滑進來的讀：字的上方朝航廈 −u）
  STAND_VS.forEach((v, i) => {
    paint(lb(12.2, TAXI_U, v - 0.05, v + 0.05), YELLOW);
    paint(lb(12.12, 12.28, v - 0.6, v + 0.6), YELLOW);
    const plate = lb(10.4, 11.4, v + 0.5, v + 1.5);
    paint(plate, '#2a2d31');
    const up = { u: -1, v: 0 }, right = { u: 0, v: -1 }; // 從 +u 往 −u 看，右手是 −v
    const label = String(i + 1);
    const sz = 0.13;
    for (const cl of glyphCells(label, { u: 10.9 + (5 * sz) / 2, v: v + 1 + (3 * sz) / 2 }, up, right, sz)) paint(lb(cl.u1, cl.u2, cl.v1, cl.v2), YELLOW);
  });
  // 機具停放限制線（紅白相間）：空橋頭外側、沿整片停機坪
  for (let v = -24, k = 0; v < 24; v += 0.5, k++) paint(lb(9.62, 9.72, v, v + 0.5), k % 2 ? WHITE : RED);
  // 下車處：航廈中間走道口的斑馬線、人行道邊的黃線
  for (let v = -0.9; v < 0.9; v += 0.36) paint(lb(1.1, 2.7, v, v + 0.2), WHITE);
  for (const [v0, v1] of HALVES) paint(lb(1.0, 1.08, v0, v1), YELLOW);
  if (hole) for (const ctx of [g, l]) ctx.clearRect(...px(hole)); // 環狀線機場站的樓梯口
  return { canvas: c, lit: lc, rect: r };
}

const SEE_THROUGH = 0.35; // 同 PixelView：擋住自己的變半透明
const GROUND_ORDER = -0.5; // 城外像素地面（−1）上面

const texture = (c: HTMLCanvasElement) => {
  const t = new THREE.CanvasTexture(c);
  t.magFilter = t.minFilter = THREE.NearestFilter;
  t.generateMipmaps = false;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
};

/** 2D 的機場：建物在 actors（跟人車一起排前後），地面標線在 world（城外像素地面上面）。 */
export class AirportPixel {
  ready = false;
  private ap: Airport | null = null;
  private hole: Box | null = null;
  private sheet: HTMLImageElement | null = null;
  private pieces: { piece: Piece; mesh: THREE.Mesh; lit: THREE.Mesh | null }[] = [];
  private groundMeshes: THREE.Mesh[] = [];
  private glow: THREE.Mesh[] = [];
  private disposed = false;
  constructor(private actors: THREE.Scene, private world: THREE.Scene) {
    if (typeof Image === 'undefined') return;
    const img = new Image();
    img.onload = () => {
      if (this.disposed) return;
      this.sheet = img;
      this.ap = null; // 素材圖來了：重畫一次地面（跑道中線蓋回柏油要用）
    };
    img.src = SHEET_URL;
  }

  private plane(c: HTMLCanvasElement, w: number, h: number, extra: THREE.MeshBasicMaterialParameters = {}) {
    const m = new THREE.MeshBasicMaterial({ map: texture(c), transparent: true, depthTest: false, depthWrite: false, ...extra });
    return new THREE.Mesh(new THREE.PlaneGeometry(w, h).rotateX(-Math.PI / 2), m);
  }

  /** 機場（或樓梯口）換了才重畫；每格呼叫 */
  sync(ap: Airport | null, hole: Box | null) {
    if (ap === this.ap && hole === this.hole) return;
    this.clear();
    this.ap = ap;
    this.hole = hole;
    if (!ap) return;
    const front = southFace(ap);
    for (const piece of airportPieces(ap)) {
      const p = paintPiece(piece, piece.key === 'sign' && front === 'land');
      const cx = p.rect.minX + p.w / 2, cz = p.rect.minZ + p.h / 2;
      const mesh = this.plane(p.canvas, p.w, p.h);
      mesh.position.set(cx, 0.05, cz);
      mesh.renderOrder = sortOrder(piece.front);
      this.actors.add(mesh);
      let lit: THREE.Mesh | null = null;
      if (p.lit) {
        lit = this.plane(p.lit, p.w, p.h, { opacity: 0 });
        lit.position.copy(mesh.position);
        lit.renderOrder = mesh.renderOrder + 0.01;
        this.actors.add(lit);
      }
      this.pieces.push({ piece, mesh, lit });
    }
    const gnd = paintGround(ap, this.sheet, hole);
    const w = gnd.rect.maxX - gnd.rect.minX, h = gnd.rect.maxZ - gnd.rect.minZ;
    for (const [c, order, extra] of [[gnd.canvas, GROUND_ORDER, {}], [gnd.lit, GROUND_ORDER + 0.1, { blending: THREE.AdditiveBlending, opacity: 0 }]] as const) {
      const m = this.plane(c, w, h, extra);
      m.position.set(gnd.rect.minX + w / 2, 0, gnd.rect.minZ + h / 2);
      m.renderOrder = order;
      this.world.add(m);
      (order === GROUND_ORDER ? this.groundMeshes : this.glow).push(m);
    }
    this.ready = true;
  }

  /** 每格：夜色、擋住自己（鏡頭跟的那個）的變半透明。follow 的 y 是畫的高度 */
  frame(night: number, follow: { x: number; y?: number; z: number } | null) {
    const tone = 1 - 0.55 * night;
    const at = follow ? shown({ x: follow.x, z: follow.z - 0.4 }, Math.max(0, follow.y ?? 0)) : null;
    for (const { piece, mesh, lit } of this.pieces) {
      const m = mesh.material as THREE.MeshBasicMaterial;
      m.color.setRGB(tone, tone, Math.min(1, tone * 1.08));
      const see = !!at && !!follow && pieceCovers(piece, at, follow.z);
      m.opacity = see ? SEE_THROUGH : 1;
      if (lit) (lit.material as THREE.MeshBasicMaterial).opacity = night * (see ? SEE_THROUGH : 0.9);
    }
    for (const m of this.groundMeshes) (m.material as THREE.MeshBasicMaterial).color.setRGB(tone, tone, Math.min(1, tone * 1.08));
    for (const m of this.glow) (m.material as THREE.MeshBasicMaterial).opacity = night;
  }

  /** 畫出來的點 p、腳下 z 的人有沒有被機場的建物擋住（PixelView 照這個畫剪影） */
  covers(p: Point, z: number) {
    return this.ready && this.pieces.some(({ piece }) => pieceCovers(piece, p, z));
  }

  private clear() {
    for (const m of [...this.pieces.flatMap((p) => (p.lit ? [p.mesh, p.lit] : [p.mesh])), ...this.groundMeshes, ...this.glow]) {
      m.removeFromParent();
      m.geometry.dispose();
      const mat = m.material as THREE.MeshBasicMaterial;
      mat.map?.dispose();
      mat.dispose();
    }
    this.pieces = [];
    this.groundMeshes = [];
    this.glow = [];
    this.ready = false;
  }

  dispose() {
    this.disposed = true;
    this.clear();
  }
}
