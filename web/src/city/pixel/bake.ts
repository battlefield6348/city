import type { Building, CityLayout } from '../layout';
import { ROAD, ROADSIDE, lampPosts } from '../layout';
import { decorSpots } from '../decor';
import { ZEBRA_AT } from '../roadTiles';
import { OBLIQUE, OBLIQUE_X, PX, ROOFS, ROOF_OF, SHADOW_LEN, SHEET, TILE, buildingHeight } from './grid';

const T = SHEET.tile;
const MARGIN = 1; // 城市外圍多畫一點草地；再外面是 3D 世界從正上方畫的底（S121 第 4 段）

/** 烤出來的圖覆蓋的世界範圍（左上角與寬深，世界單位）。 */
export interface BakeArea { x: number; z: number; width: number; depth: number }

export function bakeArea(layout: CityLayout): BakeArea {
  return { x: -layout.width / 2 - MARGIN, z: -layout.depth / 2 - MARGIN, width: layout.width + MARGIN * 2, depth: layout.depth + MARGIN * 2 };
}

function canvasFor(a: BakeArea) {
  const c = document.createElement('canvas');
  c.width = Math.ceil(a.width * PX);
  c.height = Math.ceil(a.depth * PX);
  const g = c.getContext('2d')!;
  g.imageSmoothingEnabled = false;
  return { c, g };
}

const tileXY = (n: number) => [(n % SHEET.cols) * T, Math.floor(n / SHEET.cols) * T] as const;

function drawTile(g: CanvasRenderingContext2D, img: CanvasImageSource, n: number, x: number, y: number, rot90 = false) {
  const [sx, sy] = tileXY(n);
  if (!rot90) return g.drawImage(img, sx, sy, T, T, Math.round(x), Math.round(y), T, T);
  g.save();
  g.translate(Math.round(x) + T, Math.round(y));
  g.rotate(Math.PI / 2);
  g.drawImage(img, sx, sy, T, T, 0, 0, T, T);
  g.restore();
}

/** 從圖上 (sx, sy) 取 sw×sh，重複鋪滿畫布上的 dw×dh（超出的裁掉）。 */
function tileRect(g: CanvasRenderingContext2D, img: CanvasImageSource, sx: number, sy: number, sw: number, sh: number, dx: number, dy: number, dw: number, dh: number) {
  if (dw <= 0 || dh <= 0) return;
  g.save();
  g.beginPath();
  g.rect(dx, dy, dw, dh);
  g.clip();
  for (let yy = dy; yy < dy + dh; yy += sh) for (let xx = dx; xx < dx + dw; xx += sw) g.drawImage(img, sx, sy, sw, sh, xx, yy, sw, sh);
  g.restore();
}

/** 一整塊用同一格重複鋪滿（像素座標）。 */
function fillTile(g: CanvasRenderingContext2D, img: CanvasImageSource, n: number, x: number, y: number, w: number, h: number) {
  const [sx, sy] = tileXY(n);
  tileRect(g, img, sx, sy, T, T, Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}

/** 3×3 拼圖鋪成 w×h 像素：四角各取外側 8×8，四邊與中間重複鋪。 */
function drawNine(g: CanvasRenderingContext2D, img: CanvasImageSource, set: number[][], x: number, y: number, w: number, h: number) {
  const H = T / 2;
  const part = (n: number, ox: number, oy: number, sw: number, sh: number, dx: number, dy: number, dw: number, dh: number) => {
    const [tx, ty] = tileXY(n);
    tileRect(g, img, tx + ox, ty + oy, sw, sh, dx, dy, dw, dh);
  };
  const [top, mid, bot] = set as [number[], number[], number[]];
  const iw = w - T;
  const ih = h - T;
  part(top[0]!, 0, 0, H, H, x, y, H, H);
  part(top[1]!, 0, 0, T, H, x + H, y, iw, H);
  part(top[2]!, H, 0, H, H, x + w - H, y, H, H);
  part(mid[0]!, 0, 0, H, T, x, y + H, H, ih);
  part(mid[1]!, 0, 0, T, T, x + H, y + H, iw, ih);
  part(mid[2]!, H, 0, H, T, x + w - H, y + H, H, ih);
  part(bot[0]!, 0, H, H, H, x, y + h - H, H, H);
  part(bot[1]!, 0, H, T, H, x + H, y + h - H, iw, H);
  part(bot[2]!, H, H, H, H, x + w - H, y + h - H, H, H);
}

/** 地面：草地、街區人行道、柏油路、中線虛線、路口斑馬線、樹。路網沒變就不用重烤。 */
export function bakeGround(layout: CityLayout, img: CanvasImageSource) {
  const a = bakeArea(layout);
  const { c, g } = canvasFor(a);
  const px = (x: number) => (x - a.x) * PX;
  const pz = (z: number) => (z - a.z) * PX;
  fillTile(g, img, TILE.grass, 0, 0, c.width, c.height);
  for (const d of layout.districts) fillTile(g, img, TILE.pavement, px(d.x), pz(d.z), d.width * PX, d.depth * PX);
  const half = ROAD / 2;
  for (const r of layout.roads) fillTile(g, img, TILE.asphalt, px(r.x1 - half), pz(r.z1 - half), (r.x2 - r.x1 + ROAD) * PX, (r.z2 - r.z1 + ROAD) * PX);
  const nodes = new Map(layout.intersections.map((n) => [`${n.x},${n.z}`, n.arms]));
  for (const r of layout.roads) {
    const ew = r.z1 === r.z2;
    const len = ew ? r.x2 - r.x1 : r.z2 - r.z1;
    // 中線虛線：每 2 單位一段，路口附近不畫
    for (let s = ROADSIDE + 1; s < len - ROADSIDE - 1; s += 2) {
      const x = ew ? r.x1 + s : r.x1;
      const z = ew ? r.z1 : r.z1 + s;
      drawTile(g, img, TILE.dash, px(x) - T / 2, pz(z) - T / 2, !ew);
    }
    // 斑馬線：路段兩端接的是丁字或十字路口才畫，橫跨整條路寬
    for (const [end, sign] of [[0, 1], [len, -1]] as const) {
      const nx = ew ? r.x1 + end : r.x1;
      const nz = ew ? r.z1 : r.z1 + end;
      if ((nodes.get(`${nx},${nz}`) ?? 0) < 3) continue;
      const at = ew ? nx + sign * ZEBRA_AT : nz + sign * ZEBRA_AT;
      for (let k = -half + 0.5; k < half; k += 1) {
        if (ew) drawTile(g, img, TILE.crosswalk, px(at) - T / 2, pz(nz + k) - T / 2, true);
        else drawTile(g, img, TILE.crosswalk, px(nx + k) - T / 2, pz(at) - T / 2);
      }
    }
  }
  for (const t of decorSpots(layout)) {
    if (t.kind === 'planter') continue; // 花台不畫
    drawTile(g, img, TILE.tree, px(t.x) - T / 2, pz(t.z) - T * 0.75); // 樹幹底部踩在種的位置
  }
  return { canvas: c, area: a };
}

export interface RoofLook { colors: Map<number, string> }

/** 一棟在圖集上的位置（像素）：w × h；dx、dz 是屋頂往東、往北挪了幾像素（牆的寬與高）。 */
export interface BuildingSprite { x: number; y: number; w: number; h: number; dx: number; dz: number }

const SHADOW_MAX = 6; // 影子最長幾單位（約兩個建築格）
const BLUEPRINT = 'rgba(110,160,255,0.45)'; // 還沒蓋好的樓層（同 3D 的藍圖樓層）

/** 牆的材質畫進 wall（w × h，上面是頂樓）：屋頂同一套的中間格乘上顏色、壓暗；蓋好的樓層有窗，上面還沒蓋的是藍圖。 */
function paintWall(wg: CanvasRenderingContext2D, img: CanvasImageSource, b: Building, color: string | undefined, w: number, h: number, dark: number, windows: boolean) {
  wg.globalCompositeOperation = 'source-over';
  wg.clearRect(0, 0, w, h);
  const [mx, my] = tileXY(ROOFS[ROOF_OF[b.stage]][1]![1]!);
  tileRect(wg, img, mx, my, T, T, 0, 0, w, h);
  wg.globalCompositeOperation = 'multiply';
  wg.fillStyle = color ?? '#ffffff';
  wg.fillRect(0, 0, w, h);
  wg.globalCompositeOperation = 'source-over';
  wg.fillStyle = `rgba(0,0,0,${dark})`;
  wg.fillRect(0, 0, w, h);
  if (!windows) return; // 東面牆只要暗色材質（它的直向是南北，不是樓層）
  const floorPx = h / Math.max(1, b.floors);
  const built = Math.round(floorPx * b.builtFloors);
  {
    wg.fillStyle = '#cfe3f2';
    for (let k = 0; k < b.builtFloors; k++) {
      const fy = h - (k + 1) * floorPx;
      for (let wx = 3; wx + 4 <= w - 2; wx += 6) wg.fillRect(wx, Math.round(fy + floorPx * 0.25), 3, Math.max(1, Math.round(floorPx * 0.45)));
    }
  }
  if (built < h) {
    wg.fillStyle = BLUEPRINT;
    wg.fillRect(0, 0, w, h - built);
  }
  wg.fillStyle = 'rgba(0,0,0,0.35)'; // 牆腳一條暗線，看得出貼地
  wg.fillRect(0, h - 1, w, 1);
}

/**
 * 每棟一張斜俯視的圖（S121）：屋頂往北、往東挪（高度 × OBLIQUE、OBLIQUE_X），中間露出南面牆與東面牆（東面較暗）。
 * 全部排進一張圖集，PixelView 每棟一片、跟人車一起照前後排序。狀態、負責人顏色變了就重烤。
 */
export function bakeBuildings(layout: CityLayout, img: CanvasImageSource, look: RoofLook) {
  const items = layout.buildings.map((b) => {
    const s = Math.max(T, Math.round(b.size * PX));
    const h = buildingHeight(b);
    return { b, s, dz: Math.round(OBLIQUE * h * PX), dx: Math.round(OBLIQUE_X * h * PX) };
  });
  const width = 2048;
  const rects = new Map<string, BuildingSprite>();
  let x = 0;
  let y = 0;
  let row = 0;
  for (const it of [...items].sort((p, q) => q.s + q.dz - (p.s + p.dz))) {
    if (x + it.s + it.dx > width) {
      x = 0;
      y += row + 1;
      row = 0;
    }
    rects.set(it.b.key, { x, y, w: it.s + it.dx, h: it.s + it.dz, dx: it.dx, dz: it.dz });
    x += it.s + it.dx + 1;
    row = Math.max(row, it.s + it.dz);
  }
  const c = document.createElement('canvas');
  c.width = width;
  c.height = Math.max(1, y + row);
  const g = c.getContext('2d')!;
  g.imageSmoothingEnabled = false;
  const tmp = document.createElement('canvas');
  const tg = tmp.getContext('2d')!;
  const wall = document.createElement('canvas');
  const wg = wall.getContext('2d')!;
  for (const { b, s, dx, dz } of items) {
    const r = rects.get(b.key)!;
    const color = b.stage === 'done' && b.assignee !== null ? look.colors.get(b.assignee) : undefined;
    if (dz > 0) {
      wall.width = Math.max(s, dx, 1);
      wall.height = Math.max(dz, s, 1);
      wg.imageSmoothingEnabled = false;
      // 南面牆：材質 s × dz，斜切成平行四邊形（上緣往東挪 dx）
      paintWall(wg, img, b, color, s, dz, 0.25, true);
      g.setTransform(1, 0, -dx / dz, 1, r.x + dx, r.y + s);
      g.drawImage(wall, 0, 0, s, dz, 0, 0, s, dz);
      // 東面牆：材質 dx × s（橫的是往上、直的是南北），斜切到南牆右邊；比南牆暗
      if (dx > 0) {
        paintWall(wg, img, b, color, dx, s, 0.5, false);
        g.setTransform(1, -dz / dx, 0, 1, r.x + s, r.y + dz);
        g.drawImage(wall, 0, 0, dx, s, 0, 0, dx, s);
      }
      g.setTransform(1, 0, 0, 1, 0, 0);
    }
    roof(tg, tmp, img, b, s, color);
    g.drawImage(tmp, 0, 0, s, s, r.x + dx, r.y, s, s);
    if (b.stage === 'lot') drawTile(g, img, TILE.sign, r.x + s / 2 - T / 2, r.y + s / 2 - T / 2);
    if (b.stage === 'construction') for (let k = 0; k + T <= s; k += T) drawTile(g, img, TILE.barrier, r.x + k, r.y + s + dz - T);
  }
  return { canvas: c, rects };
}

/** 建築在地上的影子（太陽在西邊，往東拖 高度 × SHADOW_LEN）：一次填滿，重疊的地方不會更黑。 */
export function bakeShadows(layout: CityLayout) {
  const a = bakeArea(layout);
  const { c, g } = canvasFor(a);
  const px = (x: number) => (x - a.x) * PX;
  const pz = (z: number) => (z - a.z) * PX;
  g.beginPath();
  for (const b of layout.buildings) {
    const len = Math.min(SHADOW_MAX, SHADOW_LEN * buildingHeight(b)); // 封頂：50 層的影子會蓋過大半個街區
    if (len <= 0) continue;
    const h = b.size / 2;
    // 占地往東拉長：底邊兩點、頂邊兩點各往東 len（一個長方形就夠，牆擋住的部分本來就看不到）
    g.rect(px(b.x - h), pz(b.z - h), (b.size + len) * PX, b.size * PX);
  }
  g.fillStyle = 'rgba(20,24,40,0.3)';
  g.fill('nonzero');
  return { canvas: c, area: a };
}

// 一棟的屋頂畫進 tmp（左上角 s×s）：完成的灰屋頂乘上負責人顏色，透明的邊角維持透明
function roof(tg: CanvasRenderingContext2D, tmp: HTMLCanvasElement, img: CanvasImageSource, b: Building, s: number, color: string | undefined) {
  if (tmp.width < s) {
    tmp.width = tmp.height = s;
  }
  tg.imageSmoothingEnabled = false;
  tg.globalCompositeOperation = 'source-over';
  tg.clearRect(0, 0, tmp.width, tmp.height);
  drawNine(tg, img, ROOFS[ROOF_OF[b.stage]], 0, 0, s, s);
  if (!color) return;
  tg.globalCompositeOperation = 'multiply';
  tg.fillStyle = color;
  tg.fillRect(0, 0, s, s);
  tg.globalCompositeOperation = 'destination-in';
  drawNine(tg, img, ROOFS.gray, 0, 0, s, s);
  tg.globalCompositeOperation = 'source-over';
}

/** 夜晚路燈的光暈：每盞一圈，整張用加亮疊上去，透明度跟著夜色。 */
export function bakeGlow(layout: CityLayout) {
  const a = bakeArea(layout);
  const { c, g } = canvasFor(a);
  const r = 2.2 * PX;
  for (const l of lampPosts(layout)) {
    const x = (l.x + l.dx * 0.6 - a.x) * PX;
    const y = (l.z + l.dz * 0.6 - a.z) * PX;
    const grad = g.createRadialGradient(x, y, 0, x, y, r);
    grad.addColorStop(0, 'rgba(255,214,130,0.55)');
    grad.addColorStop(1, 'rgba(255,214,130,0)');
    g.fillStyle = grad;
    g.fillRect(x - r, y - r, r * 2, r * 2);
  }
  return { canvas: c, area: a };
}
