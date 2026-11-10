import type { Building, CityLayout } from '../layout';
import { ROAD, ROADSIDE, lampPosts } from '../layout';
import { decorSpots } from '../decor';
import { ZEBRA_AT } from '../roadTiles';
import { PX, ROOFS, ROOF_OF, SHEET, TILE, shadowPx } from './grid';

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

/** 地面：草地、街區人行道、柏油路、中線虛線、路口斑馬線。路網沒變就不用重烤。 */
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
  return { canvas: c, area: a };
}

export interface RoofLook { colors: Map<number, string>; dimmed: Set<string> }

/** 建築與樹：狀態、負責人顏色、篩選變淡一改就重烤（地面不用）。 */
export function bakeBuildings(layout: CityLayout, img: CanvasImageSource, look: RoofLook) {
  const a = bakeArea(layout);
  const { c, g } = canvasFor(a);
  const px = (x: number) => (x - a.x) * PX;
  const pz = (z: number) => (z - a.z) * PX;
  const tmp = document.createElement('canvas');
  const tg = tmp.getContext('2d')!;
  // 北邊的先畫，南邊的影子、招牌才蓋在上面
  const list = [...layout.buildings].sort((p, q) => p.z - q.z);
  for (const b of list) {
    const s = Math.max(T, Math.round(b.size * PX));
    const x = Math.round(px(b.x) - s / 2);
    const y = Math.round(pz(b.z) - s / 2);
    g.globalAlpha = look.dimmed.has(b.key) ? 0.3 : 1;
    const sh = shadowPx(b.floors);
    if (sh) {
      g.fillStyle = 'rgba(0,0,0,0.25)';
      g.fillRect(x + sh, y + sh, s, s);
    }
    roof(tg, tmp, img, b, s, look.colors);
    g.drawImage(tmp, 0, 0, s, s, x, y, s, s);
    if (b.stage === 'lot') drawTile(g, img, TILE.sign, x + s / 2 - T / 2, y + s / 2 - T / 2);
    if (b.stage === 'construction') for (let k = 0; k + T <= s; k += T) drawTile(g, img, TILE.barrier, x + k, y + s - T / 2);
  }
  g.globalAlpha = 1;
  for (const t of decorSpots(layout)) {
    if (t.kind === 'planter') continue; // 花台第 1 段不畫
    drawTile(g, img, TILE.tree, px(t.x) - T / 2, pz(t.z) - T * 0.75); // 樹幹底部踩在種的位置
  }
  return { canvas: c, area: a };
}

// 一棟的屋頂畫進 tmp（左上角 s×s）：完成的灰屋頂乘上負責人顏色，透明的邊角維持透明
function roof(tg: CanvasRenderingContext2D, tmp: HTMLCanvasElement, img: CanvasImageSource, b: Building, s: number, colors: Map<number, string>) {
  if (tmp.width < s) {
    tmp.width = tmp.height = s;
  }
  tg.imageSmoothingEnabled = false;
  tg.globalCompositeOperation = 'source-over';
  tg.clearRect(0, 0, tmp.width, tmp.height);
  drawNine(tg, img, ROOFS[ROOF_OF[b.stage]], 0, 0, s, s);
  const color = b.stage === 'done' && b.assignee !== null ? colors.get(b.assignee) : undefined;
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
