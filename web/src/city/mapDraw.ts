// 小地圖與全螢幕地圖（S34）共用的 canvas 畫法：街區、建築畫成一張底圖（重建、篩選變了才重畫），每格依 MapView 貼上再疊標記
import { CRANE, FLAG, LOT_COLOR, SCAFFOLD, TYPE_COLORS } from './CityScene';
import type { Building, CityLayout, Stage } from './layout';
import { mapMatrix, type MapView } from './minimap';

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
  return { img, ox, oz, k };
}

/** 切到世界座標（地圖中心在 cx, cy）並貼上底圖；之後可以直接用世界座標畫。 */
export function paintBase(ctx: CanvasRenderingContext2D, base: MapBase, v: MapView, dpr: number, cx: number, cy: number) {
  const [a, b, c, d, e, f] = mapMatrix(v);
  ctx.setTransform(dpr * a, dpr * b, dpr * c, dpr * d, dpr * (e + cx), dpr * (f + cy));
  ctx.drawImage(base.img, base.ox, base.oz, base.img.width / base.k, base.img.height / base.k);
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
