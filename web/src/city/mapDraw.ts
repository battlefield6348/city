// 小地圖與全螢幕地圖（S34）共用的 canvas 畫法：街區、建築畫成一張底圖（重建、篩選變了才重畫），每格依 MapView 貼上再疊標記
import { CRANE, FLAG, LOT_COLOR, SCAFFOLD, TYPE_COLORS } from './cityMapPalette';
import { homeAt } from './costco';
import type { Building, CityLayout, Stage } from './layout';
import { mapMatrix, type MapView } from './minimap';
import { CORNER, DECK_WIDTH } from './highway';
import type { Box, Point } from './walk';
import { GROUND_TILE, PLATFORM_TILE, type WorldFill, type WorldGround } from './pixel/world';
import { TILE } from './pixel/grid';

export const MAP_OUTSIDE = '#1b1f24';
const ROAD = '#383e45';
const SIDEWALK = '#6b737c';
export const TASK = '#ffd400';
export const PEER = '#4aa3ff';
const PULSE_PERIOD = 900; // 標記的那張往外擴散的圈多久一次（毫秒）
const PULSE_FROM = 5;
const PULSE_TO = 16;
const GROUND_MARGIN = 12; // 地面比城市每邊多出的寬，同 CityScene 的地面
const BASE_SCALE = 8; // 底圖每單位幾像素（全螢幕地圖也要夠清楚）
const BASE_MAX = 2048; // 邊長上限：大城市降解析度，一張最多約 16 MB

const STAGE_COLOR: Record<Exclude<Stage, 'done'>, string> = { lot: LOT_COLOR, scaffold: SCAFFOLD, construction: CRANE, review: FLAG };
const colorOf = (b: Building) => (b.stage === 'done' ? TYPE_COLORS[b.type as keyof typeof TYPE_COLORS] : STAGE_COLOR[b.stage]);

// 底圖：世界座標 (ox, oz) 起，每單位 k 像素
export interface MapBase {
  img: HTMLCanvasElement;
  ox: number;
  oz: number;
  k: number;
}

export function makeBase(layout: CityLayout, dimmed: Set<string>): MapBase {
  const w = layout.width + GROUND_MARGIN * 2;
  const d = layout.depth + GROUND_MARGIN * 2;
  const k = Math.min(BASE_SCALE, BASE_MAX / Math.max(w, d, 1));
  const img = document.createElement('canvas');
  img.width = Math.ceil(w * k);
  img.height = Math.ceil(d * k);
  const ctx = img.getContext('2d')!;
  const ox = -w / 2;
  const oz = -d / 2;
  ctx.setTransform(k, 0, 0, k, -ox * k, -oz * k);
  // 地面整片是道路，街區是人行道
  ctx.fillStyle = ROAD;
  ctx.fillRect(ox, oz, w, d);
  ctx.fillStyle = SIDEWALK;
  for (const dt of layout.districts) ctx.fillRect(dt.x, dt.z, dt.width, dt.depth);
  for (const b of layout.buildings) {
    ctx.globalAlpha = dimmed.has(b.key) ? 0.3 : 1;
    ctx.fillStyle = colorOf(b);
    ctx.fillRect(b.x - b.size / 2, b.z - b.size / 2, b.size, b.size);
  }
  ctx.globalAlpha = 1;
  // 城市東南邊陲的住家底圖（一般住宅色，不是綠色招牌）
  const home = homeAt(layout.districts);
  if (home) {
    const hw = home.box.maxX - home.box.minX;
    const hd = home.box.maxZ - home.box.minZ;
    ctx.fillStyle = '#d6c3a1';
    ctx.fillRect(home.box.minX, home.box.minZ, hw, hd);
    ctx.strokeStyle = '#78716c';
    ctx.lineWidth = 0.25;
    ctx.strokeRect(home.box.minX, home.box.minZ, hw, hd);
  }
  return { img, ox, oz, k };
}

// ---- 城外（2026-11-17 使用者：小地圖只有城市，城外都沒畫）：郊區地面、路、高架、海，跟 2D 像素模式同一份 worldGround ----

/** 場景給的城外資料（`CityScene.mapWorld()`；同一份城市不變就是同一個物件，底圖照它快取）。 */
export interface MapWorld {
  area: Box; // 畫多大（走路範圍加開船範圍）
  ground: WorldGround;
  ring: { hx: number; hz: number } | null; // 環城高架中心線（圓角矩形，城市中心為原點）
  decks: { pts: Point[]; w: number }[]; // 架高的帶狀路面（匝道、橫貫線）與碼頭
  blocks: Box[]; // 航廈、塔台、基地建築
  hole: Box; // 城市（外圍道路外緣）：挖空，露出底下的城市底圖（它比城市多一圈路面色，會蓋住高架）
}

const GRASS = '#33503a';
const SEA = '#1f4f78';
const SAND = '#b8a06a';
const CONCRETE = '#7d838b';
const GRAVEL = '#857f70';
const DECK = '#4c535c';
const BLOCK = '#a4abb3';
const STRIP_COLOR = { road: ROAD, race: '#45403c', runway: '#2c3036', path: '#9a8f78' } as const;
const OUTER_SCALE = 3; // 城外每單位幾像素（城外大，解析度比城市低）

function fillColor(f: WorldFill): string {
  if (f.art === 'water') return SEA;
  if (f.art === 'sand') return SAND;
  if (f.art || f.surface || f.tile === PLATFORM_TILE) return CONCRETE;
  if (f.tile === TILE.asphalt) return ROAD;
  if (f.tile === GROUND_TILE.gravel) return GRAVEL; // 媽祖廟石子路
  return GRASS;
}

const outerCache = new WeakMap<MapWorld, MapBase>();

/** 城外底圖（低解析度一張，疊在城市底圖上面、城市那塊挖空）；同一份 MapWorld 只畫一次。 */
export function outerBase(w: MapWorld | null): MapBase | null {
  if (!w) return null;
  const hit = outerCache.get(w);
  if (hit) return hit;
  const { area } = w;
  const wd = area.maxX - area.minX;
  const dp = area.maxZ - area.minZ;
  const k = Math.min(OUTER_SCALE, BASE_MAX / Math.max(wd, dp, 1));
  const img = document.createElement('canvas');
  img.width = Math.ceil(wd * k);
  img.height = Math.ceil(dp * k);
  const ctx = img.getContext('2d')!;
  ctx.setTransform(k, 0, 0, k, -area.minX * k, -area.minZ * k);
  ctx.fillStyle = GRASS;
  ctx.fillRect(area.minX, area.minZ, wd, dp);
  const poly = (pts: Point[]) => {
    ctx.beginPath();
    pts.forEach((p, i) => (i ? ctx.lineTo(p.x, p.z) : ctx.moveTo(p.x, p.z)));
    ctx.closePath();
  };
  for (const f of w.ground.fills) {
    poly(f.poly);
    ctx.fillStyle = fillColor(f);
    ctx.fill();
    if (f.tint) {
      ctx.fillStyle = f.tint;
      ctx.fill();
    }
  }
  const line = (pts: Point[], width: number, color: string) => {
    ctx.beginPath();
    pts.forEach((p, i) => (i ? ctx.lineTo(p.x, p.z) : ctx.moveTo(p.x, p.z)));
    ctx.lineWidth = width;
    ctx.strokeStyle = color;
    ctx.lineJoin = ctx.lineCap = 'round';
    ctx.stroke();
  };
  for (const s of w.ground.strips) line(s.pts, s.w, STRIP_COLOR[s.kind]);
  for (const b of w.blocks) {
    ctx.fillStyle = BLOCK;
    ctx.fillRect(b.minX, b.minZ, b.maxX - b.minX, b.maxZ - b.minZ);
  }
  if (w.ring) {
    ctx.beginPath();
    ctx.roundRect(-w.ring.hx, -w.ring.hz, w.ring.hx * 2, w.ring.hz * 2, CORNER);
    ctx.lineWidth = DECK_WIDTH;
    ctx.strokeStyle = DECK;
    ctx.stroke();
  }
  for (const d of w.decks) line(d.pts, d.w, DECK);
  ctx.clearRect(w.hole.minX, w.hole.minZ, w.hole.maxX - w.hole.minX, w.hole.maxZ - w.hole.minZ);
  const out = { img, ox: area.minX, oz: area.minZ, k };
  outerCache.set(w, out);
  return out;
}

/** 切到世界座標（地圖中心在 cx, cy）並貼上底圖（有城外的再疊上去）；之後可以直接用世界座標畫。 */
export function paintBase(ctx: CanvasRenderingContext2D, base: MapBase, v: MapView, dpr: number, cx: number, cy: number, outer: MapBase | null = null) {
  const [a, b, c, d, e, f] = mapMatrix(v);
  ctx.setTransform(dpr * a, dpr * b, dpr * c, dpr * d, dpr * (e + cx), dpr * (f + cy));
  for (const m of outer ? [base, outer] : [base]) ctx.drawImage(m.img, m.ox, m.oz, m.img.width / m.k, m.img.height / m.k);
}

/** 我的任務的黃框（世界座標下畫）；標記的那張框粗一點。 */
export function taskFrame(ctx: CanvasRenderingContext2D, b: Building, on: boolean, scale: number) {
  const pad = on ? 0.6 : 0.3;
  ctx.strokeStyle = TASK;
  ctx.lineWidth = (on ? 3 : 2) / scale;
  ctx.strokeRect(b.x - b.size / 2 - pad, b.z - b.size / 2 - pad, b.size + pad * 2, b.size + pad * 2);
}

// 以下都在像素座標下畫

/** 標記的那張：往外擴散、淡掉的圈。 */
export function pulseRing(ctx: CanvasRenderingContext2D, x: number, y: number, now: number) {
  const t = (now % PULSE_PERIOD) / PULSE_PERIOD;
  ctx.globalAlpha = 1 - t;
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = TASK;
  ctx.beginPath();
  ctx.arc(x, y, PULSE_FROM + (PULSE_TO - PULSE_FROM) * t, 0, Math.PI * 2);
  ctx.stroke();
  ctx.globalAlpha = 1;
}

export function peerDot(ctx: CanvasRenderingContext2D, x: number, y: number) {
  ctx.fillStyle = PEER;
  ctx.beginPath();
  ctx.arc(x, y, 3, 0, Math.PI * 2);
  ctx.fill();
}

/** 自己：走路是箭頭、開車是車，畫在 (x, y)、尖端轉到 angle（0 正上方、順時針為正）。 */
export function selfIcon(ctx: CanvasRenderingContext2D, x: number, y: number, angle: number, driving: boolean) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = MAP_OUTSIDE;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  if (driving) {
    ctx.roundRect(-4.5, -7, 9, 14, 2.5);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = MAP_OUTSIDE;
    ctx.fillRect(-3, -4, 6, 2.5);
  } else {
    ctx.moveTo(0, -7);
    ctx.lineTo(5.5, 6);
    ctx.lineTo(0, 3);
    ctx.lineTo(-5.5, 6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}

/** 在全螢幕地圖或小地圖上畫出醒目的地點標記膠囊（例如「🏠 住家」、「🛒 好市多」）。 */
export function placePin(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  label: string,
  bg = '#1e1b4b',
  border = '#fde047',
  fg = '#ffffff'
) {
  ctx.save();
  ctx.font = 'bold 12px "Segoe UI", "Microsoft JhengHei", sans-serif';
  const padX = 7;
  const h = 22;
  const tw = ctx.measureText(label).width;
  const w = tw + padX * 2;
  ctx.beginPath();
  ctx.roundRect(x - w / 2, y - h - 6, w, h, 6);
  ctx.fillStyle = bg;
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = border;
  ctx.stroke();
  // 下方小三角指標與圓點
  ctx.beginPath();
  ctx.arc(x, y, 4.5, 0, Math.PI * 2);
  ctx.fillStyle = border;
  ctx.fill();
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = fg;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x, y - h / 2 - 5);
  ctx.restore();
}
