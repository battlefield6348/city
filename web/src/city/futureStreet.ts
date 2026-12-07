// AI 城代表性街區的 Cyberpunk 道路（S228，規格 docs/future-city/specs/05）：深灰青工業柏油、黃黑／紅黑斑馬線、粗黃停止線、
// 工業方向箭頭與 STOP／WAIT／區域編號、排水孔與金屬蓋板、路口附近一段段的嵌入式導引燈、跟號誌同步的行人地面燈。
// 疊在原本的路面零件上面，只在走進城市時顯示（俯瞰維持原樣，2026-12-03 使用者）；`streetPlan` 是純函式，模型由 `mountFutureStreet` 掛到城市。
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { inRegion, type Region } from './futureLook';
import { ROAD, ROADSIDE, type CityLayout } from './layout';
import { GREEN_SECONDS, LANE_OFFSET, signalColor, YELLOW_SECONDS } from './traffic';
import { CORNER, DECK_WIDTH, HIGHWAY_HEIGHT, LANE_WIDTH, MEDIAN, type Highway } from './highway';

export type CrossStyle = 'hazard' | 'red' | 'white'; // 黃黑、紅黑、一般白
export type Decal = 'stop' | 'wait' | 'arrow' | 'zoneA' | 'zoneB' | 'zoneC' | 'slow';

export interface Quad { x: number; z: number; ry: number; len: number; w: number } // len 沿 ry 方向（模型 z）
export interface Crossing extends Quad { style: CrossStyle; carAxis: 'ew' | 'ns' }
export interface DecalSpot { x: number; z: number; ry: number; kind: Decal; size: number; walk?: boolean } // walk：畫在人行道上
export interface WalkPad { x: number; z: number; carAxis: 'ew' | 'ns' }

export interface StreetPlan {
  asphalt: { minX: number; minZ: number; maxX: number; maxZ: number }[]; // 路段（扣掉路口）與路口方塊，互不重疊
  crossings: Crossing[];
  stopLines: Quad[];
  centerDashes: Quad[];
  decals: DecalSpot[];
  guides: { x: number; z: number }[];
  drains: Quad[];
  covers: { x: number; z: number }[];
  pads: WalkPad[];
  sidewalks: { minX: number; minZ: number; maxX: number; maxZ: number }[]; // 街區外圈人行道（模組地磚）
  tactile: Quad[]; // 斑馬線兩端的黃色導盲磚
  curbPaint: { x: number; z: number; nx: number; nz: number; len: number }[]; // 路口轉角的黃黑路緣（立面，法線朝路）
  edges: Quad[]; // 人行道靠路那緣的金屬邊條
  countdowns: { x: number; z: number; nx: number; nz: number; carAxis: 'ew' | 'ns' }[]; // 行人倒數號誌柱（面板法線朝路對面）
}

/** 行人號誌：過 carAxis 那條路的行人，t 秒時能不能走、這個狀態還剩幾秒（車那個方向紅燈＝行人可走，同 traffic.ts 的週期） */
export function walkSignal(carAxis: 'ew' | 'ns', t: number): { walk: boolean; left: number } {
  const half = GREEN_SECONDS + YELLOW_SECONDS;
  const cycle = half * 2;
  const k = ((t % cycle) + cycle) % cycle;
  const ewGo = k < half;
  const walk = carAxis === 'ew' ? !ewGo : ewGo;
  const end = (carAxis === 'ew') === walk ? cycle : half; // 這個狀態在週期的哪裡結束
  return { walk, left: Math.max(1, Math.ceil(end - k)) };
}

const ZEBRA = 0.9; // 斑馬線深
const STOP_W = 0.22; // 粗黃停止線寬
const PAD = ROAD; // 街區範圍往外放一個路寬：市政旁的路中心線在街區邊外

const ZONES: Decal[] = ['zoneA', 'zoneB', 'zoneC'];
const SIDEWALK = 0.6; // 同 CityScene 的 CURB_WIDTH（街區外圈人行道寬）

/** 代表性街區裡的道路規劃（純函式）：哪些路段、路口、斑馬線樣式、標線與設備放哪 */
export function streetPlan(layout: CityLayout, region: Region): StreetPlan {
  const plan: StreetPlan = { asphalt: [], crossings: [], stopLines: [], centerDashes: [], decals: [], guides: [], drains: [], covers: [], pads: [], sidewalks: [], tactile: [], curbPaint: [], edges: [], countdowns: [] };
  for (const d of layout.districts) {
    if (!inRegion(region, d.x + d.width / 2, d.z + d.depth / 2, PAD)) continue;
    const w = SIDEWALK;
    plan.sidewalks.push(
      { minX: d.x, maxX: d.x + d.width, minZ: d.z, maxZ: d.z + w },
      { minX: d.x, maxX: d.x + d.width, minZ: d.z + d.depth - w, maxZ: d.z + d.depth },
      { minX: d.x, maxX: d.x + w, minZ: d.z + w, maxZ: d.z + d.depth - w },
      { minX: d.x + d.width - w, maxX: d.x + d.width, minZ: d.z + w, maxZ: d.z + d.depth - w }
    );
    const cx = d.x + d.width / 2;
    const cz = d.z + d.depth / 2;
    plan.edges.push(
      { x: cx, z: d.z + 0.03, ry: Math.PI / 2, len: d.width, w: 0.05 },
      { x: cx, z: d.z + d.depth - 0.03, ry: Math.PI / 2, len: d.width, w: 0.05 },
      { x: d.x + 0.03, z: cz, ry: 0, len: d.depth, w: 0.05 },
      { x: d.x + d.width - 0.03, z: cz, ry: 0, len: d.depth, w: 0.05 }
    );
  }
  const roads = layout.roads.filter((r) => inRegion(region, (r.x1 + r.x2) / 2, (r.z1 + r.z2) / 2, PAD));
  const node = (x: number, z: number) => layout.intersections.find((n) => n.x === x && n.z === z);
  const civic = layout.districts.find((d) => d.civic);
  const nodes = new Map<string, { x: number; z: number; arms: number }>();
  roads.forEach((r, ri) => {
    const ew = r.z1 === r.z2;
    const len = ew ? r.x2 - r.x1 : r.z2 - r.z1;
    const half = ROAD / 2;
    // 路段扣掉兩端路口方塊
    if (len > ROAD) plan.asphalt.push(ew ? { minX: r.x1 + half, maxX: r.x2 - half, minZ: r.z1 - half, maxZ: r.z1 + half } : { minX: r.x1 - half, maxX: r.x1 + half, minZ: r.z1 + half, maxZ: r.z2 - half });
    const carAxis = ew ? 'ew' : 'ns';
    const ry = ew ? Math.PI / 2 : 0; // 模型 z 沿路
    const ux = ew ? 1 : 0;
    const uz = ew ? 0 : 1;
    // 中心虛線（保留白線，只在路口斑馬線之外）
    const start = ROADSIDE + ZEBRA + 0.9;
    for (let t = start; t + 0.8 <= len - start; t += 1.8) plan.centerDashes.push({ x: r.x1 + ux * (t + 0.4), z: r.z1 + uz * (t + 0.4), ry, len: 0.8, w: 0.1 });
    // 排水孔沿兩側路緣、金屬蓋板在路中間偏一側
    for (let t = 3; t < len - 3; t += 6) for (const s of [-1, 1]) plan.drains.push({ x: r.x1 + ux * t + uz * s * (half - 0.18), z: r.z1 + uz * t + ux * s * (half - 0.18), ry, len: 0.5, w: 0.18 });
    for (let t = len * 0.5; t < len - 4; t += 14) plan.covers.push({ x: r.x1 + ux * t - uz * LANE_OFFSET, z: r.z1 + uz * t - ux * LANE_OFFSET });
    for (const end of [0, 1] as const) {
      const ex = end ? r.x2 : r.x1;
      const ez = end ? r.z2 : r.z1;
      const n = node(ex, ez);
      if (!n) continue;
      nodes.set(`${ex},${ez}`, n);
      if (n.arms < 3) continue;
      // d：往路口開的方向；p：那個方向的右手邊（進路口的車道在這側，同 traffic.ts）
      const dx = end ? ux : -ux;
      const dz = end ? uz : -uz;
      const px = -dz;
      const pz = dx;
      const at = (back: number, side = 0) => ({ x: ex - dx * back + px * side, z: ez - dz * back + pz * side });
      const nearCivic = !!civic && inRegion({ minX: civic.x, minZ: civic.z, maxX: civic.x + civic.width, maxZ: civic.z + civic.depth }, ex, ez, ROAD * 2);
      const style: CrossStyle = nearCivic ? 'hazard' : (ri + end) % 3 === 0 ? 'red' : 'white';
      plan.crossings.push({ ...at(ROADSIDE + ZEBRA / 2), ry: ry + Math.PI / 2, len: ROAD, w: ZEBRA, style, carAxis });
      plan.stopLines.push({ ...at(ROADSIDE + ZEBRA + 0.35, LANE_OFFSET), ry: ry + Math.PI / 2, len: half - 0.1, w: STOP_W });
      const facing = Math.atan2(dx, dz); // 字頭朝路口：開車往前看讀得到
      if (len > 9) {
        plan.decals.push({ ...at(ROADSIDE + ZEBRA + 1.5, LANE_OFFSET), ry: facing, kind: 'stop', size: 1.1 });
        plan.decals.push({ ...at(ROADSIDE + ZEBRA + 3.2, LANE_OFFSET), ry: facing, kind: 'arrow', size: 1.1 });
        plan.decals.push({ ...at(ROADSIDE + ZEBRA + 1.6, -LANE_OFFSET), ry: facing + Math.PI, kind: ZONES[(ri + end) % ZONES.length]!, size: 0.9 });
      }
      if (len > 14 && nearCivic) plan.decals.push({ ...at(ROADSIDE + ZEBRA + 6, LANE_OFFSET), ry: facing, kind: 'slow', size: 1.1 });
      // 行人等候區：斑馬線兩端人行道上的導盲磚、WAIT（在人行道上、斑馬線旁）與路面邊的地面燈；轉角路緣漆黃黑
      for (const s of [-1, 1]) {
        plan.tactile.push({ ...at(ROADSIDE + ZEBRA / 2, s * (half + 0.24)), ry, len: ZEBRA, w: 0.36 });
        plan.decals.push({ ...at(ROADSIDE + ZEBRA + 0.45, s * (half + 0.3)), ry: facing + Math.PI / 2 * s, kind: 'wait', size: 0.42, walk: true });
        plan.pads.push({ ...at(ROADSIDE + ZEBRA / 2, s * (half - 0.08)), carAxis });
        plan.curbPaint.push({ ...at(half + 1.3, s * (half + 0.002)), nx: s * dz, nz: -s * dx, len: 2.6 });
        plan.countdowns.push({ ...at(ROADSIDE + ZEBRA + 0.05, s * (half + 0.48)), nx: s * dz, nz: -s * dx, carAxis });
      }
      // 嵌入式導引燈：只在進路口前一段（局部，不做整條）
      for (let b = ROADSIDE + ZEBRA + 0.8; b < Math.min(len / 2, ROADSIDE + ZEBRA + 8); b += 1.4) for (const s of [-1, 1]) plan.guides.push(at(b, s * (half - 0.06)));
    }
  });
  for (const n of nodes.values()) plan.asphalt.push({ minX: n.x - ROAD / 2, maxX: n.x + ROAD / 2, minZ: n.z - ROAD / 2, maxZ: n.z + ROAD / 2 });
  return plan;
}

/** 環城高架貼著街區東邊的那段直線（S228 快速道路）：中心線 x、z 範圍；城市太小沒高架、或直線段不夠長是 null */
export interface Expressway { x: number; z0: number; z1: number }
export function expresswayPlan(hw: Pick<Highway, 'hx' | 'hz'> | null, region: Region): Expressway | null {
  if (!hw) return null;
  const z0 = Math.max(region.minZ, -hw.hz + CORNER + 1);
  const z1 = Math.min(region.maxZ, hw.hz - CORNER - 1);
  return z1 - z0 > 10 ? { x: hw.hx, z0, z1 } : null;
}

export const STREET_COLORS = {
  wet: '#202B32', // 濕柏油（規格色票）
  road: '#303D46',
  white: '#E1E5E3',
  yellow: '#F2C230',
  red: '#C8323C',
  metal: '#56636A',
  grate: '#12181C',
  guide: '#9fe8ff',
  walk: '#45e08a',
  stop: '#ff3b30'
} as const;

// 柏油貼圖：深灰青、細顆粒、補丁與接縫（世界座標 4×4 一格）
function asphaltTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d')!;
  g.fillStyle = STREET_COLORS.road;
  g.fillRect(0, 0, 256, 256);
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 9000; i++) {
    const v = rnd();
    g.fillStyle = v < 0.5 ? 'rgba(10,16,20,0.35)' : 'rgba(120,140,150,0.12)';
    g.fillRect(rnd() * 256, rnd() * 256, 1, 1);
  }
  for (let i = 0; i < 5; i++) {
    g.fillStyle = `rgba(20,30,36,${0.25 + rnd() * 0.2})`;
    g.fillRect(rnd() * 200, rnd() * 200, 30 + rnd() * 50, 20 + rnd() * 40);
  }
  g.strokeStyle = 'rgba(8,12,15,0.7)';
  g.lineWidth = 2;
  g.beginPath();
  g.moveTo(0, 128);
  g.lineTo(256, 128);
  g.moveTo(128, 0);
  g.lineTo(128, 256);
  g.stroke();
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

const DECALS: Decal[] = ['stop', 'wait', 'arrow', 'zoneA', 'zoneB', 'zoneC', 'slow'];
// 快速道路的模組化工業路面：六角形鋪面（世界座標 2×2 一格）
function hexTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 222;
  const g = c.getContext('2d')!;
  g.fillStyle = '#2a363e';
  g.fillRect(0, 0, c.width, c.height);
  const r = 32;
  const h = (Math.sqrt(3) / 2) * r;
  let seed = 11;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let col = -1; col < 6; col++)
    for (let row = -1; row < 5; row++) {
      const cx = col * r * 1.5;
      const cy = row * h * 2 + (col % 2 ? h : 0);
      g.beginPath();
      for (let k = 0; k < 6; k++) g.lineTo(cx + Math.cos((k * Math.PI) / 3) * (r - 2), cy + Math.sin((k * Math.PI) / 3) * (r - 2));
      g.closePath();
      const v = 44 + Math.floor(rnd() * 10);
      g.fillStyle = `rgb(${v - 6},${v + 6},${v + 12})`;
      g.fill();
      g.strokeStyle = '#151c21';
      g.lineWidth = 3;
      g.stroke();
    }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

// 電子方向看板：深底、LED 字（黃綠白），不是整片霓虹
function signTexture(lines: [string, string, string]) {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 160;
  const g = c.getContext('2d')!;
  g.fillStyle = '#0a1418';
  g.fillRect(0, 0, 512, 160);
  g.strokeStyle = '#2c3b42';
  g.lineWidth = 6;
  g.strokeRect(3, 3, 506, 154);
  g.textBaseline = 'middle';
  g.font = 'bold 54px "Microsoft JhengHei", "Noto Sans TC", sans-serif';
  g.fillStyle = '#ffd34a';
  g.fillText(lines[0], 24, 54);
  g.font = 'bold 34px "Microsoft JhengHei", "Noto Sans TC", sans-serif';
  g.fillStyle = '#d8f3ff';
  g.fillText(lines[1], 24, 118);
  g.textAlign = 'right';
  g.fillStyle = '#6dff9a';
  g.font = 'bold 60px Arial, sans-serif';
  g.fillText(lines[2], 490, 80);
  // 點陣感：每隔幾像素蓋一條暗線
  g.fillStyle = 'rgba(0,0,0,0.35)';
  for (let y = 0; y < 160; y += 4) g.fillRect(0, y, 512, 1);
  for (let x = 0; x < 512; x += 4) g.fillRect(x, 0, 1, 160);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

// 人行道模組地磚：石材灰大磚、細縫，夾幾塊金屬磚
function paverTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d')!;
  g.fillStyle = '#3a454b';
  g.fillRect(0, 0, 256, 256);
  let seed = 23;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let y = 0; y < 4; y++)
    for (let x = 0; x < 4; x++) {
      const metal = rnd() < 0.12;
      const v = metal ? 0 : Math.floor(rnd() * 14);
      g.fillStyle = metal ? '#8b979c' : `rgb(${104 + v},${120 + v},${126 + v})`;
      g.fillRect(x * 64 + 2, y * 64 + 2, 60, 60);
      if (metal) {
        g.fillStyle = 'rgba(40,50,56,0.6)';
        for (let k = 8; k < 60; k += 10) g.fillRect(x * 64 + 2, y * 64 + k, 60, 2);
      }
    }
  for (let i = 0; i < 3000; i++) {
    g.fillStyle = rnd() < 0.5 ? 'rgba(20,28,32,0.25)' : 'rgba(200,210,215,0.08)';
    g.fillRect(rnd() * 256, rnd() * 256, 1, 1);
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

// 導盲磚：黃底、凸點
function tactileTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d')!;
  g.fillStyle = '#d9a92a';
  g.fillRect(0, 0, 64, 64);
  g.fillStyle = '#f4cf55';
  for (let y = 8; y < 64; y += 16) for (let x = 8; x < 64; x += 16) {
    g.beginPath();
    g.arc(x, y, 4, 0, Math.PI * 2);
    g.fill();
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// 黃黑斜紋（路緣立面）
function stripeTexture() {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 16;
  const g = c.getContext('2d')!;
  g.fillStyle = '#111';
  g.fillRect(0, 0, 64, 16);
  g.fillStyle = STREET_COLORS.yellow;
  for (let x = -16; x < 80; x += 16) {
    g.beginPath();
    g.moveTo(x, 16);
    g.lineTo(x + 8, 16);
    g.lineTo(x + 16, 0);
    g.lineTo(x + 8, 0);
    g.fill();
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// 行人倒數面板：綠色走路人形＋秒數、紅色站立人形＋秒數（點陣感）；狀態沒變不重畫
function countTexture() {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 104;
  const g = c.getContext('2d')!;
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  let last = '';
  const draw = (st: { walk: boolean; left: number }) => {
    const key = `${st.walk}|${st.left}`;
    if (key === last) return;
    last = key;
    g.fillStyle = '#05080a';
    g.fillRect(0, 0, 128, 104);
    const col = st.walk ? '#45e08a' : '#ff3b30';
    g.fillStyle = col;
    g.strokeStyle = col;
    g.lineWidth = 6;
    g.lineCap = 'round';
    // 人形
    g.beginPath();
    g.arc(30, 22, 8, 0, Math.PI * 2);
    g.fill();
    g.beginPath();
    if (st.walk) {
      g.moveTo(30, 32); g.lineTo(26, 58); g.lineTo(14, 84);
      g.moveTo(26, 58); g.lineTo(40, 84);
      g.moveTo(29, 40); g.lineTo(16, 52);
      g.moveTo(29, 40); g.lineTo(42, 50);
    } else {
      g.moveTo(30, 32); g.lineTo(30, 62); g.lineTo(24, 86);
      g.moveTo(30, 62); g.lineTo(36, 86);
      g.moveTo(30, 40); g.lineTo(20, 60);
      g.moveTo(30, 40); g.lineTo(40, 60);
    }
    g.stroke();
    g.font = 'bold 56px Arial, sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(String(st.left).padStart(2, '0'), 90, 56);
    g.fillStyle = 'rgba(0,0,0,0.4)';
    for (let y = 0; y < 104; y += 4) g.fillRect(0, y, 128, 1);
    for (let x = 0; x < 128; x += 4) g.fillRect(x, 0, 1, 104);
    map.needsUpdate = true;
  };
  return { map, draw };
}

// 地面字與箭頭的圖集：一格 256×128，漆面黃白（不發光）
function decalAtlas() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128 * DECALS.length;
  const g = c.getContext('2d')!;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  DECALS.forEach((k, i) => {
    const y = i * 128 + 64;
    g.fillStyle = k === 'wait' ? STREET_COLORS.white : STREET_COLORS.yellow;
    if (k === 'arrow') {
      g.beginPath();
      g.moveTo(128, y - 56);
      g.lineTo(184, y - 4);
      g.lineTo(150, y - 4);
      g.lineTo(150, y + 56);
      g.lineTo(106, y + 56);
      g.lineTo(106, y - 4);
      g.lineTo(72, y - 4);
      g.closePath();
      g.fill();
      return;
    }
    const text = { stop: 'STOP', wait: 'WAIT', zoneA: 'A-07', zoneB: 'B-12', zoneC: 'C-03', slow: 'SLOW' }[k];
    g.font = 'bold 84px "Arial Narrow", Arial, sans-serif';
    g.fillText(text, 128, y + 4, 236);
  });
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

// 一塊平放的四邊形：中心 (x,z)、模型 z 沿 ry、大小 w×len，y 高；uv 給 [u0,v0,u1,v1]
function flatQuad(q: Quad, y: number, uv?: [number, number, number, number]) {
  const geo = new THREE.PlaneGeometry(q.w, q.len).rotateX(-Math.PI / 2).rotateY(q.ry).translate(q.x, y, q.z);
  if (uv) {
    const a = geo.getAttribute('uv') as THREE.BufferAttribute;
    for (let i = 0; i < a.count; i++) a.setXY(i, uv[0] + a.getX(i) * (uv[2] - uv[0]), uv[1] + a.getY(i) * (uv[3] - uv[1]));
  }
  return geo;
}

// 斑馬線條紋：沿路寬排 n 條，每條沿行車方向（模型 x 寬 → 這裡 q.len 是橫跨路寬）
function crossingStripes(c: Crossing, y: number) {
  const n = 6;
  const out: THREE.BufferGeometry[] = [];
  const sx = Math.sin(c.ry);
  const sz = Math.cos(c.ry);
  for (let k = 0; k < n; k++) {
    const t = -c.len / 2 + (c.len / n) * (k + 0.5);
    out.push(flatQuad({ x: c.x + sx * t, z: c.z + sz * t, ry: c.ry, len: (c.len / n) * 0.55, w: c.w }, y));
  }
  return out;
}

export interface FutureStreet {
  root: THREE.Group;
  /** 俯瞰隱藏，步行時用同一格的車流時間更新地面燈與倒數。 */
  update(walking: boolean, t: number): void;
  dispose(): void;
}

// 原本的路面零件頂在 0.012：柏油要高過它、標線再高一點，太貼會閃
const Y_ASPHALT = 0.016;
const Y_MARK = 0.02;
const Y_WALK = 0.073; // 人行道（路緣 PLATE_TOP + 0.02）上面

export function mountFutureStreet(parent: THREE.Object3D, layout: CityLayout, region: Region, highway: Highway | null): FutureStreet {
  const plan = streetPlan(layout, region);
  const express = expresswayPlan(highway, region);
  const root = new THREE.Group();
  root.name = 'future-street';
  const owned: { dispose(): void }[] = [];
  const mesh = (geos: THREE.BufferGeometry[], mat: THREE.Material, name: string, paint = false) => {
    if (!geos.length) return null;
    const geo = mergeGeometries(geos)!;
    for (const g of geos) g.dispose();
    const m = new THREE.Mesh(geo, mat);
    m.name = name;
    m.receiveShadow = true;
    // 標線不吃濕地倒影（2026-12-03 使用者：倒影照舊，只有斑馬線、停止線、字不被洗白）
    if (paint) m.userData.noWeather = true;
    root.add(m);
    owned.push(geo, mat);
    return m;
  };
  const decalMat = (color: string) => new THREE.MeshLambertMaterial({ color, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });

  // 柏油：uv 照世界座標，每 4 單位一格
  const asphaltMap = asphaltTexture();
  owned.push(asphaltMap);
  const asphalt = plan.asphalt.map((b) => {
    const w = b.maxX - b.minX;
    const d = b.maxZ - b.minZ;
    const geo = new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2).translate(b.minX + w / 2, Y_ASPHALT, b.minZ + d / 2);
    const pos = geo.getAttribute('position') as THREE.BufferAttribute;
    const uv = geo.getAttribute('uv') as THREE.BufferAttribute;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, pos.getX(i) / 4, pos.getZ(i) / 4);
    return geo;
  });
  mesh(asphalt, new THREE.MeshLambertMaterial({ map: asphaltMap, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }), 'asphalt');

  // 斑馬線：黃黑、紅黑先鋪一層黑底再畫色條；白的直接畫
  const black = plan.crossings.filter((c) => c.style !== 'white').map((c) => flatQuad({ ...c, w: c.w + 0.12, len: c.len }, Y_MARK - 0.001));
  mesh(black, decalMat('#0b0d0f'), 'crossing-base', true);
  for (const style of ['hazard', 'red', 'white'] as const) {
    const color = style === 'hazard' ? STREET_COLORS.yellow : style === 'red' ? STREET_COLORS.red : STREET_COLORS.white;
    mesh(plan.crossings.filter((c) => c.style === style).flatMap((c) => crossingStripes(c, Y_MARK)), decalMat(color), `crossing-${style}`, true);
  }
  mesh(plan.stopLines.map((q) => flatQuad(q, Y_MARK)), decalMat(STREET_COLORS.yellow), 'stop-line', true);
  mesh(plan.centerDashes.map((q) => flatQuad(q, Y_MARK)), decalMat(STREET_COLORS.white), 'center-dash', true);

  // 地面字與箭頭（圖集）
  const atlas = decalAtlas();
  owned.push(atlas);
  const cell = 1 / DECALS.length;
  const decals = plan.decals.map((d) => {
    const i = DECALS.indexOf(d.kind);
    const v0 = 1 - (i + 1) * cell;
    // 圖集一格 2:1；字沿行車方向拉長（路面字的透視補償）
    // 圖的上緣在平面的 −z：轉半圈讓字頭朝 d.ry 那邊
    return flatQuad({ x: d.x, z: d.z, ry: d.ry + Math.PI, len: d.size * (d.kind === 'arrow' || d.kind === 'wait' ? 1 : 1.4), w: d.size * (d.kind === 'arrow' ? 0.5 : 1) }, (d.walk ? Y_WALK + 0.004 : Y_MARK) + 0.001, [0, v0, 1, v0 + cell]);
  });
  const decalM = new THREE.MeshLambertMaterial({ map: atlas, transparent: true, alphaTest: 0.3, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
  mesh(decals, decalM, 'decals', true);

  // 排水孔（深色鐵格）與金屬蓋板
  mesh(plan.drains.map((q) => flatQuad(q, Y_MARK)), decalMat(STREET_COLORS.grate), 'drains');
  mesh(plan.covers.map((c) => new THREE.CircleGeometry(0.3, 16).rotateX(-Math.PI / 2).translate(c.x, Y_MARK, c.z)), decalMat(STREET_COLORS.metal), 'covers');

  // 導引燈：路面嵌入的小燈（發光但很小，不是整條霓虹）
  const studGeo = new THREE.BoxGeometry(0.1, 0.012, 0.05);
  const studMat = new THREE.MeshBasicMaterial({ color: STREET_COLORS.guide, toneMapped: false });
  owned.push(studGeo, studMat);
  if (plan.guides.length) {
    const im = new THREE.InstancedMesh(studGeo, studMat, plan.guides.length);
    const m4 = new THREE.Matrix4();
    plan.guides.forEach((g, i) => im.setMatrixAt(i, m4.makeTranslation(g.x, Y_MARK + 0.004, g.z)));
    im.name = 'guides';
    root.add(im);
  }

  // 人行道：模組地磚（世界座標 2×2 一格）、靠路那緣的金屬邊條、導盲磚、轉角黃黑路緣
  const paverMap = paverTexture();
  owned.push(paverMap);
  const walks = plan.sidewalks.map((b) => {
    const w = b.maxX - b.minX;
    const d = b.maxZ - b.minZ;
    const geo = new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2).translate(b.minX + w / 2, Y_WALK, b.minZ + d / 2);
    const pos = geo.getAttribute('position') as THREE.BufferAttribute;
    const uv = geo.getAttribute('uv') as THREE.BufferAttribute;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, pos.getX(i) / 2, pos.getZ(i) / 2);
    return geo;
  });
  mesh(walks, new THREE.MeshLambertMaterial({ map: paverMap, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }), 'sidewalk');
  mesh(plan.edges.map((q) => flatQuad(q, Y_WALK + 0.002)), decalMat('#8b979c'), 'curb-edge');
  const tactileMap = tactileTexture();
  owned.push(tactileMap);
  const tact = plan.tactile.map((q) => {
    const geo = flatQuad(q, Y_WALK + 0.003);
    const uv = geo.getAttribute('uv') as THREE.BufferAttribute;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 2, uv.getY(i) * 5);
    return geo;
  });
  mesh(tact, new THREE.MeshLambertMaterial({ map: tactileMap, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), 'tactile', true);
  const hazardMap = stripeTexture();
  owned.push(hazardMap);
  const curbH = Y_WALK - 0.01;
  const curb = plan.curbPaint.map((c) => {
    const geo = new THREE.PlaneGeometry(c.len, curbH).rotateY(Math.atan2(c.nx, c.nz)).translate(c.x, 0.01 + curbH / 2, c.z);
    const uv = geo.getAttribute('uv') as THREE.BufferAttribute;
    for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * c.len * 2);
    return geo;
  });
  mesh(curb, new THREE.MeshLambertMaterial({ map: hazardMap, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }), 'curb-paint', true);

  // 行人倒數號誌柱：細柱、上面一塊 LED 面板（兩個方向各一張貼圖，每秒重畫）
  const count = { ew: countTexture(), ns: countTexture() };
  owned.push(count.ew.map, count.ns.map);
  const postMat = new THREE.MeshLambertMaterial({ color: '#2b343a' });
  owned.push(postMat);
  mesh(plan.countdowns.map((c) => new THREE.BoxGeometry(0.05, 0.62, 0.05).translate(c.x, Y_WALK + 0.31, c.z)), postMat, 'countdown-post');
  mesh(plan.countdowns.map((c) => new THREE.BoxGeometry(0.2, 0.17, 0.05).rotateY(Math.atan2(c.nx, c.nz)).translate(c.x, Y_WALK + 0.68, c.z)), postMat, 'countdown-box');
  for (const axis of ['ew', 'ns'] as const) {
    const list = plan.countdowns.filter((c) => c.carAxis === axis);
    const mat = new THREE.MeshBasicMaterial({ map: count[axis].map, toneMapped: false });
    owned.push(mat);
    // 面板朝路對面（法線方向），背面也貼一張給同側路人看
    mesh(list.flatMap((c) => [1, -1].map((f) => new THREE.PlaneGeometry(0.17, 0.14).rotateY(Math.atan2(c.nx * f, c.nz * f)).translate(c.x + c.nx * f * 0.027, Y_WALK + 0.68, c.z + c.nz * f * 0.027))), mat, `countdown-${axis}`);
  }

  if (express) addExpressway(express, root, owned, mesh, decalMat);

  // 行人地面燈：斑馬線兩端，跟號誌同步
  const padGeo = new THREE.BoxGeometry(0.5, 0.012, 0.12);
  const padMat = new THREE.MeshBasicMaterial({ toneMapped: false });
  owned.push(padGeo, padMat);
  const pads = plan.pads.length ? new THREE.InstancedMesh(padGeo, padMat, plan.pads.length) : null;
  if (pads) {
    const m4 = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const up = new THREE.Vector3(0, 1, 0);
    plan.pads.forEach((p, i) => {
      q.setFromAxisAngle(up, p.carAxis === 'ew' ? Math.PI / 2 : 0);
      pads.setMatrixAt(i, m4.compose(new THREE.Vector3(p.x, Y_MARK + 0.004, p.z), q, new THREE.Vector3(1, 1, 1)));
      pads.setColorAt(i, new THREE.Color(STREET_COLORS.stop));
    });
    pads.name = 'walk-pads';
    root.add(pads);
  }
  let phase = '';
  const walk = new THREE.Color(STREET_COLORS.walk);
  const stop = new THREE.Color(STREET_COLORS.stop);
  const amber = new THREE.Color(STREET_COLORS.yellow);
  root.visible = false;
  parent.add(root);
  return {
    root,
    update(walking: boolean, t: number) {
      root.visible = walking;
      if (!walking) return;
      for (const axis of ['ew', 'ns'] as const) count[axis].draw(walkSignal(axis, t));
      if (!pads) return;
      const ew = signalColor('ew', t);
      const ns = signalColor('ns', t);
      const key = `${ew}|${ns}`;
      if (key === phase) return;
      phase = key;
      // 車那個方向紅燈才能過；黃燈時行人燈閃黃提醒
      plan.pads.forEach((p, i) => {
        const car = p.carAxis === 'ew' ? ew : ns;
        pads.setColorAt(i, car === 'red' ? walk : car === 'yellow' ? amber : stop);
      });
      pads.instanceColor!.needsUpdate = true;
    },
    dispose() {
      root.removeFromParent();
      for (const o of new Set(owned)) o.dispose();
      root.traverse((o) => o instanceof THREE.InstancedMesh && o.dispose());
    }
  };
}


type MeshFn = (geos: THREE.BufferGeometry[], mat: THREE.Material, name: string, paint?: boolean) => THREE.Mesh | null;

// 快速道路（環城高架東側直線段）：六角形工業路面、重畫車道線、局部導引燈、工業護欄與黃黑反光板、電子方向看板門架
function addExpressway(e: Expressway, root: THREE.Group, owned: { dispose(): void }[], mesh: MeshFn, decalMat: (c: string) => THREE.Material) {
  const H = HIGHWAY_HEIGHT;
  const half = DECK_WIDTH / 2;
  const len = e.z1 - e.z0;
  const zc = (e.z0 + e.z1) / 2;
  const along = (x: number, w: number, z: number, l: number, y: number): Quad & { y: number } => ({ x, z, ry: 0, len: l, w, y });
  const quad = (q: Quad & { y: number }) => flatQuad(q, q.y);

  // 路面：分隔島兩邊各一塊
  const hexMap = hexTexture();
  owned.push(hexMap);
  const deck = [-1, 1].map((s) => {
    const w = half - MEDIAN / 2 - 0.08;
    const cx = e.x + s * (MEDIAN / 2 + 0.04 + w / 2);
    const geo = flatQuad({ x: cx, z: zc, ry: 0, len, w }, H + 0.012);
    const pos = geo.getAttribute('position') as THREE.BufferAttribute;
    const uv = geo.getAttribute('uv') as THREE.BufferAttribute;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, pos.getX(i) / 2, pos.getZ(i) / 2.3);
    return geo;
  });
  mesh(deck, new THREE.MeshLambertMaterial({ map: hexMap, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }), 'express-deck');

  // 車道線：兩側邊線、分隔島旁邊線（白），每個方向中間的虛線
  const y = H + 0.016;
  const lines = [half - 0.21, -half + 0.15, MEDIAN / 2 + 0.1, -MEDIAN / 2 - 0.16].map((o) => quad(along(e.x + o + 0.03, 0.06, zc, len, y)));
  mesh(lines, decalMat(STREET_COLORS.white), 'express-lines', true);
  const dashes: THREE.BufferGeometry[] = [];
  for (const o of [MEDIAN / 2 + LANE_WIDTH / 2, -MEDIAN / 2 - LANE_WIDTH / 2]) for (let z = e.z0 + 1; z + 1 < e.z1; z += 3) dashes.push(quad(along(e.x + o, 0.06, z + 0.5, 1, y)));
  mesh(dashes, decalMat(STREET_COLORS.white), 'express-dashes', true);
  // 工業方向箭頭：每個方向兩個（只是畫面，車流不上高架）
  const arrows: THREE.BufferGeometry[] = [];
  // 靠右行駛：往 +z 的車在 x 小的那側（同 traffic.ts 的右手邊）
  for (const [o, dir] of [[MEDIAN / 2 + LANE_WIDTH / 2 + 0.5, -1], [-MEDIAN / 2 - LANE_WIDTH / 2 - 0.5, 1]] as const)
    for (const f of [0.3, 0.7]) {
      const z = e.z0 + len * f;
      // 箭頭：桿＋三角形
      arrows.push(quad(along(e.x + o, 0.12, z, 0.9, y)));
      const tri = new THREE.BufferGeometry();
      const tip = z + dir * 0.85;
      const base = z + dir * 0.45;
      tri.setAttribute('position', new THREE.Float32BufferAttribute([e.x + o - 0.28, y, base, e.x + o + 0.28, y, base, e.x + o, y, tip], 3));
      tri.setAttribute('normal', new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0], 3));
      tri.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0.5, 1], 2));
      if (dir < 0) tri.index = new THREE.BufferAttribute(new Uint16Array([0, 1, 2]), 1);
      else tri.index = new THREE.BufferAttribute(new Uint16Array([0, 2, 1]), 1);
      arrows.push(tri);
    }
  mesh(arrows, decalMat(STREET_COLORS.yellow), 'express-arrows', true);

  // 局部嵌入式導引燈：三組，每組沿兩側邊線一排，不做整條連續
  const studs: THREE.Vector3[] = [];
  for (const f of [0.15, 0.5, 0.85]) for (let k = -3; k <= 3; k++) for (const o of [half - 0.3, -half + 0.24, MEDIAN / 2 + 0.2, -MEDIAN / 2 - 0.26]) studs.push(new THREE.Vector3(e.x + o, y + 0.004, e.z0 + len * f + k * 0.9));
  const studGeo = new THREE.BoxGeometry(0.05, 0.01, 0.12);
  const studMat = new THREE.MeshBasicMaterial({ color: '#c99a48', toneMapped: false });
  owned.push(studGeo, studMat);
  const im = new THREE.InstancedMesh(studGeo, studMat, studs.length);
  const m4 = new THREE.Matrix4();
  studs.forEach((p, i) => im.setMatrixAt(i, m4.makeTranslation(p.x, p.y, p.z)));
  im.name = 'express-guides';
  root.add(im);

  // 工業護欄：原本的矮牆上加鋼柱、雙橫樑，每 2 單位一塊黃黑反光板
  const steel = new THREE.MeshLambertMaterial({ color: '#59666d' });
  const railGeos: THREE.BufferGeometry[] = [];
  const plates: THREE.BufferGeometry[] = [];
  for (const s of [-1, 1]) {
    const x = e.x + s * (half - 0.03);
    for (const by of [H + 0.22, H + 0.32]) railGeos.push(new THREE.BoxGeometry(0.04, 0.04, len).translate(x, by, zc));
    for (let z = e.z0; z <= e.z1; z += 1) railGeos.push(new THREE.BoxGeometry(0.05, 0.24, 0.05).translate(x, H + 0.24, z));
    for (let z = e.z0 + 0.5; z < e.z1; z += 2) plates.push(new THREE.PlaneGeometry(0.3, 0.1).rotateY(-s * Math.PI / 2).translate(x - s * 0.035, H + 0.13, z));
  }
  mesh(railGeos, steel, 'express-rail');
  // 反光板：黃黑斜紋貼圖
  const pc = document.createElement('canvas');
  pc.width = 64;
  pc.height = 32;
  const pg = pc.getContext('2d')!;
  pg.fillStyle = '#111';
  pg.fillRect(0, 0, 64, 32);
  pg.fillStyle = STREET_COLORS.yellow;
  for (let x = -32; x < 96; x += 16) {
    pg.beginPath();
    pg.moveTo(x, 32);
    pg.lineTo(x + 8, 32);
    pg.lineTo(x + 24, 0);
    pg.lineTo(x + 16, 0);
    pg.fill();
  }
  const plateMap = new THREE.CanvasTexture(pc);
  plateMap.colorSpace = THREE.SRGBColorSpace;
  owned.push(plateMap);
  mesh(plates, new THREE.MeshLambertMaterial({ map: plateMap, side: THREE.DoubleSide }), 'express-plates', true);

  // 電子方向看板門架：跨整個橋面，兩面各一塊（兩個方向的車都看得到）
  const gz = e.z0 + len * 0.78; // 避開原本交流道的綠色指示牌（在交流道前後）
  const postH = 2.1;
  const frame: THREE.BufferGeometry[] = [];
  for (const s of [-1, 1]) frame.push(new THREE.BoxGeometry(0.12, postH, 0.12).translate(e.x + s * (half + 0.08), H + postH / 2, gz));
  frame.push(new THREE.BoxGeometry(DECK_WIDTH + 0.3, 0.1, 0.1).translate(e.x, H + postH - 0.05, gz));
  frame.push(new THREE.BoxGeometry(DECK_WIDTH + 0.3, 0.06, 0.06).translate(e.x, H + postH - 0.55, gz));
  mesh(frame, steel, 'express-gantry');
  const boards: [number, number, [string, string, string]][] = [
    [1, -1, ['東門 EXIT 2', '市政中心 →', '60']],
    [-1, 1, ['B 線轉乘', '西區工單街廓 ←', '60']]
  ];
  for (const [side, face, text] of boards) {
    const map = signTexture(text);
    const mat = new THREE.MeshBasicMaterial({ map, color: '#c8c8c8' });
    owned.push(map, mat);
    const w = LANE_WIDTH - 0.2;
    const geo = new THREE.PlaneGeometry(w, w * (160 / 512)).rotateY(face > 0 ? Math.PI : 0).translate(e.x + side * (MEDIAN / 2 + LANE_WIDTH / 2), H + postH - 0.3, gz - face * 0.07);
    const back = new THREE.BoxGeometry(w + 0.06, w * (160 / 512) + 0.06, 0.1).translate(e.x + side * (MEDIAN / 2 + LANE_WIDTH / 2), H + postH - 0.3, gz);
    mesh([back], new THREE.MeshLambertMaterial({ color: '#1b2328' }), 'express-board-back');
    const m = new THREE.Mesh(geo, mat);
    m.name = 'express-board';
    root.add(m);
    owned.push(geo);
  }
}
