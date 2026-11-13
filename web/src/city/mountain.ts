// 八卦山（S122）：山形、山路、山腳停車場與接外環的平面道路。純函式，不碰 Three.js。
// 局部座標：x 從城市往外、z 側向（右手系，跟世界一樣是 y 軸旋轉；可能左右鏡射，讓接外環的那條路落在 z ≤ 0）。
// 渲染與物理共用同一張 1 單位一格的高度網格（`groundLocal`），路面、停車場、山頂平台都比網格高 ROAD_LIFT，
// 畫的時候也照這個高度、用 polygonOffset 壓在地形上，人車在路上的高度跟畫出來的柏油一致。
import type { Side } from './highway';
import { SUB_ROAD_W, type Plaza, type RoadPt, type SubRoad } from './suburbs';
import type { Box, Point } from './walk';

/** 山區外框（局部）：整座山（含山腳緩坡）都在裡面，邊緣高度是 0。 */
export const MOUNTAIN_BOX: Box = { minX: -10, maxX: 170, minZ: -90, maxZ: 90 };
export const SUMMIT_Y = 27; // 山頂平台高（約 100 公尺，真實八卦山 97 公尺）
export const SUMMIT_R = 11; // 山頂平台半徑
export const MOUNTAIN_ROAD_W = SUB_ROAD_W; // 山路寬，同郊區公路
export const ROAD_LIFT = 0.02; // 路面、停車場、山頂平台比地形高多少（畫的跟物理同值）
const GAP = 2; // 郊區外框到山區外框
// 之字路：五排直道，相鄰兩排在髮夾彎那頭相距 2 × HAIRPIN_R、另一頭相距 2 × ROW_PITCH − 2 × HAIRPIN_R（排成 V 字，
// 兩排之間的坡才不會變成一層一層的擋土牆）。直道約 68 長、半徑 5 的髮夾彎四個。
const ROW_X0 = 22;
const ROW_PITCH = 15;
const ROW_Z = 34;
const HAIRPIN_R = 5;
const ROW_TILT = (ROW_PITCH - 2 * HAIRPIN_R) / (2 * ROW_Z);
const APEX_Z = ROW_PITCH / (2 * ROW_TILT); // 相鄰兩排直線的交點（髮夾彎的轉折點）
const rowX = (k: number, z: number) => ROW_X0 + ROW_PITCH * k + (k % 2 ? -ROW_TILT : ROW_TILT) * z;
const SUMMIT_Z = 0;
export const SUMMIT: Point = { x: rowX(4, SUMMIT_Z) + 20, z: SUMMIT_Z };
const CLIMB_X = 8; // 停車場之後才開始爬
const EASE = 8; // 起爬與到頂各用多長的路把坡度漸變（不然坡腳、坡頂折一下）
const STEP = 0.5; // 山路取樣間距
// 地形：路寬內再加一格對角線（1.42）都精確等於路面高——網格三角形只要碰到路面，三個頂點都在這一圈裡，路面在網格上是平的
const EXACT = MOUNTAIN_ROAD_W / 2 + 1;
const EXACT_BLEND = EXACT + 2;
const FACE_NEAR = 6; // 離山路這麼近照道路取樣的反距離插值，再遠漸漸換成自然山形
const FACE_FAR = 30;
const SMOOTH_PASSES = 4;
const LOT = { x0: -6, x1: 6, z0: -7.2, z1: -1.5 }; // 停車場（相對接路的 z）
const LOT_BLEND = 3;
// 山腳平地（停車場對面、接路的 +z 側）：支線捷運終點站月台（約 8 × 3）與纜車山腳站，走幾步就轉乘（2026-11-10 使用者決定）
const FOOT = { x0: -9, x1: 6, z0: 2.5, z1: 15 }; // 相對接路的 z
const BRANCH_STOP = { x: -2, dz: 5 }; // 月台中心；月台沿局部 +x（從城市往山）延伸
const GONDOLA_BASE = { x: -2, dz: 11.5 }; // 纜車山腳站中心
const SLOTS_LOCAL = [{ x: 0, dz: -3.1 }, { x: 0, dz: -5.6 }]; // AE86、NSR 車位（車頭朝山，局部 +x）
const CELL = 1; // 高度網格一格

export interface MountainPoint extends Point { y: number }
export interface MountainFrame {
  side: Side;
  flip: 1 | -1;
  world: (p: Point) => Point;
  local: (p: Point) => Point;
  heading: (local: Point) => number; // 局部方向 → 世界的車頭方向（往前是 (sin, cos)）
}
/** 局部設計（只跟接路的 z 有關，同一個 z 共用快取）。 */
interface Design {
  zg: number;
  route: MountainPoint[]; // 中心線（局部），每 STEP 一點
  arcs: (Point | null)[]; // 每點若在髮夾彎上，彎心（局部）
  cols: number;
  rows: number;
  heights: Float32Array; // (rows + 1) × (cols + 1)，row 沿 z、col 沿 x
  segIndex: Map<number, number[]>; // 路段的格子索引（4 單位一格）
  rails: MountainPoint[][];
}
export interface Mountain {
  frame: MountainFrame;
  box: Box; // 世界座標外框
  road: SubRoad; // 山路（世界座標，含護欄），畫法同郊區公路
  connector: SubRoad; // 外環 → 山腳的平面道路（場景併進郊區公路）
  lot: Box; // 山腳停車場（世界）
  slots: (Point & { heading: number })[]; // 山腳 [AE86, NSR]
  summitSlots: (Point & { heading: number })[]; // 山頂備用 [AE86, NSR]
  parking: Point & { heading: number }; // 停車場中心
  branchStop: Point & { heading: number }; // 預留的支線捷運終點站月台中心，heading 是月台延伸方向（從城市往山）
  gondolaBase: Point; // 纜車山腳站中心（月台旁邊）
  summit: Point; // 山頂平台中心（世界）
  entry: Point; // 山腳入口（停車場旁的路上）
  design: Design;
}

const clamp01 = (t: number) => Math.max(0, Math.min(1, t));
const smooth = (a: number, b: number, t: number) => {
  const k = clamp01((t - a) / (b - a));
  return k * k * (3 - 2 * k);
};

// —— 山路中心線 ——
interface Corner { x: number; z: number; r?: number }
/** 折線轉角換成真正的圓弧（髮夾彎轉將近 180°，二次貝茲近似會歪掉），回傳每 STEP 一點與每點所在圓弧的圓心。 */
function filletRoute(corners: Corner[]) {
  const pts: Point[] = [];
  const arcs: (Point | null)[] = [];
  const line = (a: Point, b: Point) => {
    const len = Math.hypot(b.x - a.x, b.z - a.z);
    const n = Math.max(1, Math.ceil(len / STEP));
    for (let k = pts.length ? 1 : 0; k <= n; k++) {
      pts.push({ x: a.x + ((b.x - a.x) * k) / n, z: a.z + ((b.z - a.z) * k) / n });
      arcs.push(null);
    }
  };
  let from: Point = corners[0]!;
  for (let i = 1; i + 1 < corners.length; i++) {
    const [a, b, c] = [corners[i - 1]!, corners[i]!, corners[i + 1]!];
    const r = b.r ?? 0;
    const l1 = Math.hypot(b.x - a.x, b.z - a.z);
    const l2 = Math.hypot(c.x - b.x, c.z - b.z);
    const u1 = { x: (b.x - a.x) / l1, z: (b.z - a.z) / l1 };
    const u2 = { x: (c.x - b.x) / l2, z: (c.z - b.z) / l2 };
    const cross = u1.x * u2.z - u1.z * u2.x;
    const th = Math.acos(Math.max(-1, Math.min(1, u1.x * u2.x + u1.z * u2.z)));
    const t = r * Math.tan(th / 2);
    const s0 = { x: b.x - u1.x * t, z: b.z - u1.z * t };
    line(from, s0);
    // 往左轉（cross > 0）圓心在左邊 (−u1.z, u1.x)
    const side = cross > 0 ? 1 : -1;
    const center = { x: s0.x - u1.z * r * side, z: s0.z + u1.x * r * side };
    const a0 = Math.atan2(s0.z - center.z, s0.x - center.x);
    const n = Math.max(2, Math.ceil((th * r) / STEP));
    for (let k = 1; k <= n; k++) {
      const ang = a0 + side * th * (k / n);
      pts.push({ x: center.x + Math.cos(ang) * r, z: center.z + Math.sin(ang) * r });
      arcs.push(r <= HAIRPIN_R + 0.5 ? center : null);
    }
    from = pts[pts.length - 1]!;
  }
  line(from, corners[corners.length - 1]!);
  return { pts, arcs };
}

/** 中心線高度：沿路距離等坡度上升（起爬、到頂各 EASE 漸變），不是直道水平、髮夾彎陡爬。 */
function routeOf(zg: number) {
  const corners: Corner[] = [
    { x: MOUNTAIN_BOX.minX, z: zg },
    { x: rowX(0, zg), z: zg, r: 8 },
    { x: rowX(0, APEX_Z), z: APEX_Z, r: HAIRPIN_R },
    { x: rowX(1, -APEX_Z), z: -APEX_Z, r: HAIRPIN_R },
    { x: rowX(2, APEX_Z), z: APEX_Z, r: HAIRPIN_R },
    { x: rowX(3, -APEX_Z), z: -APEX_Z, r: HAIRPIN_R },
    { x: rowX(4, SUMMIT.z), z: SUMMIT.z, r: 7 },
    { x: SUMMIT.x - SUMMIT_R + 1, z: SUMMIT.z }
  ];
  const { pts, arcs } = filletRoute(corners);
  const cum = [0];
  for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1]! + Math.hypot(pts[i]!.x - pts[i - 1]!.x, pts[i]!.z - pts[i - 1]!.z));
  const start = cum[pts.findIndex(p => p.x >= CLIMB_X)]!;
  const end = cum[pts.findIndex(p => Math.hypot(p.x - SUMMIT.x, p.z - SUMMIT.z) <= SUMMIT_R + 4)]!;
  // 漸變段各少爬一半：y = g × (s − EASE/2)，兩頭用二次曲線接
  const grade = SUMMIT_Y / (end - start - EASE);
  const climb = (s: number) => {
    const t = s - start, L = end - start;
    if (t <= 0) return 0;
    if (t >= L) return SUMMIT_Y;
    if (t < EASE) return (grade * t * t) / (2 * EASE);
    if (t > L - EASE) return SUMMIT_Y - (grade * (L - t) ** 2) / (2 * EASE);
    return grade * (t - EASE / 2);
  };
  return { route: pts.map((p, i) => ({ ...p, y: climb(cum[i]!) })), arcs, grade };
}

// —— 自然山形（山坡外）——
// 以山頂為中心的不等軸橢圓（前坡長、後坡短、左右照外框），五道支稜讓山腳不是正圓；高度照 r² 的 smoothstep：
// 山肩寬（山路那片坡兩端的髮夾彎底下也有山），山腳斜率降到 0
const R_FRONT = (SUMMIT.x - MOUNTAIN_BOX.minX - 2) / 1.12;
const R_BACK = (MOUNTAIN_BOX.maxX - 2 - SUMMIT.x) / 1.12;
const R_NEG = (SUMMIT.z - MOUNTAIN_BOX.minZ - 2) / 1.12;
const R_POS = (MOUNTAIN_BOX.maxZ - 2 - SUMMIT.z) / 1.12;
// 側後方一座較低的副峰，稜線從主峰往那邊延伸
const SHOULDER = { x: SUMMIT.x + 22, z: SUMMIT.z - 34, h: SUMMIT_Y * 0.72, rx: 34, rz: 30 };
function natural(x: number, z: number): number {
  const u = (x - SUMMIT.x) / (x < SUMMIT.x ? R_FRONT : R_BACK);
  const v = (z - SUMMIT.z) / (z < SUMMIT.z ? R_NEG : R_POS);
  const a = Math.atan2(v, u);
  const r = Math.hypot(u, v) / (1 + 0.07 * Math.sin(5 * a + 0.8) + 0.04 * Math.sin(3 * a - 0.5));
  let h = r < 1 ? SUMMIT_Y * (1 - smooth(0, 1, r * r)) * (1 + 0.1 * Math.sin(7 * a + 2.1) * Math.sin(Math.PI * Math.min(1, r))) : 0;
  const rs = Math.hypot((x - SHOULDER.x) / SHOULDER.rx, (z - SHOULDER.z) / SHOULDER.rz);
  if (rs < 1) h = Math.max(h, SHOULDER.h * (1 - smooth(0, 1, rs)));
  // 保險：外框邊上一定是 0（支稜、副峰都不會伸出去，這裡只是讓邊緣斜率也是 0）
  const edge = Math.min(x - MOUNTAIN_BOX.minX, MOUNTAIN_BOX.maxX - x, z - MOUNTAIN_BOX.minZ, MOUNTAIN_BOX.maxZ - z);
  return h * smooth(0, 6, edge);
}

// —— 路段索引 ——
const BUCKET = 4;
const bucketKey = (bx: number, bz: number) => bx * 4096 + bz;
function indexSegments(route: Point[]) {
  const index = new Map<number, number[]>();
  for (let i = 1; i < route.length; i++) {
    const a = route[i - 1]!, b = route[i]!;
    const bx = Math.floor((a.x + b.x) / 2 / BUCKET), bz = Math.floor((a.z + b.z) / 2 / BUCKET);
    const key = bucketKey(bx, bz);
    const list = index.get(key);
    if (list) list.push(i);
    else index.set(key, [i]);
  }
  return index;
}
/** 局部點到山路中心線最近的地方：距離、那點的路面高、第幾段。找不到（離路超過 reach）距離是 Infinity。 */
function nearestRoad(d: Pick<Design, 'route' | 'segIndex'>, p: Point, reach: number) {
  let best = { d: Infinity, y: 0, i: -1 };
  const r = Math.ceil(reach / BUCKET);
  const bx = Math.floor(p.x / BUCKET), bz = Math.floor(p.z / BUCKET);
  for (let ix = bx - r; ix <= bx + r; ix++) for (let iz = bz - r; iz <= bz + r; iz++) {
    for (const i of d.segIndex.get(bucketKey(ix, iz)) ?? []) {
      const a = d.route[i - 1]!, b = d.route[i]!;
      const dx = b.x - a.x, dz = b.z - a.z;
      const t = clamp01(((p.x - a.x) * dx + (p.z - a.z) * dz) / (dx * dx + dz * dz || 1));
      const dist = Math.hypot(p.x - a.x - t * dx, p.z - a.z - t * dz);
      if (dist < best.d) best = { d: dist, y: a.y + (b.y - a.y) * t, i };
    }
  }
  return best.d <= reach ? best : { d: Infinity, y: 0, i: -1 };
}

const inLot = (zg: number, p: Point, m = 0) => p.x >= LOT.x0 + m && p.x <= LOT.x1 - m && p.z >= zg + LOT.z0 + m && p.z <= zg + LOT.z1 - m;
const lotDist = (zg: number, p: Point) => Math.hypot(Math.max(LOT.x0 - p.x, 0, p.x - LOT.x1), Math.max(zg + LOT.z0 - p.z, 0, p.z - zg - LOT.z1));
const footDist = (zg: number, p: Point) => Math.hypot(Math.max(FOOT.x0 - p.x, 0, p.x - FOOT.x1), Math.max(zg + FOOT.z0 - p.z, 0, p.z - zg - FOOT.z1));

// —— 地形網格 ——
const designs = new Map<number, Design>();
function designFor(zg: number): Design {
  const cached = designs.get(zg);
  if (cached) return cached;
  const { route, arcs } = routeOf(zg);
  const segIndex = indexSegments(route);
  const cols = Math.round((MOUNTAIN_BOX.maxX - MOUNTAIN_BOX.minX) / CELL);
  const rows = Math.round((MOUNTAIN_BOX.maxZ - MOUNTAIN_BOX.minZ) / CELL);
  const heights = new Float32Array((rows + 1) * (cols + 1));
  // 插值用的取樣：每 1 單位一點（STEP 的兩倍），照格子分好
  const samples = new Map<number, MountainPoint[]>();
  route.forEach((p, i) => {
    if (i % 2) return;
    const key = bucketKey(Math.floor(p.x / BUCKET), Math.floor(p.z / BUCKET));
    const list = samples.get(key);
    if (list) list.push(p);
    else samples.set(key, [p]);
  });
  const reach = Math.ceil(FACE_FAR / BUCKET);
  const d: Design = { zg, route, arcs, cols, rows, heights, segIndex, rails: [] };
  // lock：1 是一定要等於路面、停車場、山頂平台的地方（之後平滑不動它），0 是可以自由抹平的山坡
  const lock = new Float32Array(heights.length);
  for (let row = 0; row <= rows; row++) for (let col = 0; col <= cols; col++) {
    const p = { x: MOUNTAIN_BOX.minX + col * CELL, z: MOUNTAIN_BOX.minZ + row * CELL };
    let y = natural(p.x, p.z);
    let locked = 0;
    const near = nearestRoad(d, p, FACE_FAR);
    if (near.d < FACE_FAR) {
      // 山路那片山坡：附近道路取樣的反距離加權（權重 1/d³；一整排路的總權重約 1/d²），兩排之間是連續的坡，
      // 不是高斯那樣每排一塊平台、中間一道陡坎
      let sw = 0, sy = 0;
      const bx = Math.floor(p.x / BUCKET), bz = Math.floor(p.z / BUCKET);
      for (let ix = bx - reach; ix <= bx + reach; ix++) for (let iz = bz - reach; iz <= bz + reach; iz++) {
        for (const q of samples.get(bucketKey(ix, iz)) ?? []) {
          const dd = (q.x - p.x) ** 2 + (q.z - p.z) ** 2;
          if (dd > FACE_FAR * FACE_FAR) continue;
          const w = 1 / (dd + 1) ** 1.5;
          sw += w;
          sy += w * q.y;
        }
      }
      const face = sw > 0 ? sy / sw : near.y;
      const k = 1 - smooth(FACE_NEAR, FACE_FAR, near.d);
      y = y * (1 - k) + face * k;
      // 路寬再加一格對角線內精確是路面高
      const e = 1 - smooth(EXACT, EXACT_BLEND, near.d);
      y = y * (1 - e) + near.y * e;
      locked = Math.max(locked, e);
    }
    const s = 1 - smooth(SUMMIT_R, SUMMIT_R + 4, Math.hypot(p.x - SUMMIT.x, p.z - SUMMIT.z));
    y = y * (1 - s) + SUMMIT_Y * s;
    const l = 1 - smooth(0, LOT_BLEND, Math.min(lotDist(zg, p), footDist(zg, p)));
    y *= 1 - l;
    const edge = Math.min(p.x - MOUNTAIN_BOX.minX, MOUNTAIN_BOX.maxX - p.x, p.z - MOUNTAIN_BOX.minZ, MOUNTAIN_BOX.maxZ - p.z);
    heights[row * (cols + 1) + col] = Math.max(0, y);
    lock[row * (cols + 1) + col] = Math.max(locked, s, l, edge < 1 ? 1 : 0);
  }
  // 幾次 3×3 平均把自然山形與山路坡面接起來的折線抹平（路面、停車場、山頂、外框邊不動）
  const tmp = new Float32Array(heights.length);
  for (let pass = 0; pass < SMOOTH_PASSES; pass++) {
    for (let row = 0; row <= rows; row++) for (let col = 0; col <= cols; col++) {
      const k = row * (cols + 1) + col;
      if (lock[k]! >= 1 || row === 0 || col === 0 || row === rows || col === cols) { tmp[k] = heights[k]!; continue; }
      let sum = 0;
      for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) sum += heights[k + dr * (cols + 1) + dc]!;
      tmp[k] = heights[k]! * lock[k]! + (sum / 9) * (1 - lock[k]!);
    }
    heights.set(tmp);
  }
  // 外框邊緣收到 0（山路取樣的插值在山腳也會帶一點高度）
  for (let row = 0; row <= rows; row++) for (let col = 0; col <= cols; col++) {
    const edge = Math.min(col, cols - col, row, rows - row) * CELL;
    if (edge < 4) heights[row * (cols + 1) + col]! *= smooth(0, 4, edge);
  }
  // 護欄：彎道在外側，直道在下坡那側；平地與山頂不放；換邊就斷開（同山寺 Hill 的規則）
  const rails: MountainPoint[][] = [];
  let run: MountainPoint[] = [];
  let last = 0;
  const flush = () => {
    if (run.length > 1) rails.push(run);
    run = [];
  };
  const off = MOUNTAIN_ROAD_W / 2 + 0.15;
  route.forEach((q, k) => {
    const nb = route[Math.min(k + 1, route.length - 1)]!;
    const pb = route[Math.max(k - 1, 0)]!;
    const l = Math.hypot(nb.x - pb.x, nb.z - pb.z) || 1;
    const n = { x: -(nb.z - pb.z) / l, z: (nb.x - pb.x) / l };
    const a = { x: q.x + n.x * off, z: q.z + n.z * off };
    const b = { x: q.x - n.x * off, z: q.z - n.z * off };
    const c = arcs[k];
    const probe = (side: number) => groundAt(d, { x: q.x + n.x * side * (EXACT_BLEND + 1), z: q.z + n.z * side * (EXACT_BLEND + 1) });
    const side = c ? (Math.hypot(a.x - c.x, a.z - c.z) > Math.hypot(b.x - c.x, b.z - c.z) ? 1 : -1) : (probe(1) ?? 0) < (probe(-1) ?? 0) ? 1 : -1;
    const flat = q.y <= 0.05 || q.y >= SUMMIT_Y - 0.05;
    if (flat || side !== last) flush();
    last = side;
    if (flat) return;
    const pick = side > 0 ? a : b;
    run.push({ ...pick, y: q.y + ROAD_LIFT }); // 路面高度＋路緣，不用山坡高度
  });
  flush();
  d.rails = rails;
  designs.set(zg, d);
  return d;
}

/** 局部點的地形高度：跟畫出來的網格同一種三角形切法（每格沿 (col, row+1)–(col+1, row) 對角線切兩半）。外框外回 null。 */
function groundAt(d: Design, p: Point): number | null {
  const gx = (p.x - MOUNTAIN_BOX.minX) / CELL, gz = (p.z - MOUNTAIN_BOX.minZ) / CELL;
  if (gx < 0 || gz < 0 || gx > d.cols || gz > d.rows) return null;
  const col = Math.min(d.cols - 1, Math.floor(gx)), row = Math.min(d.rows - 1, Math.floor(gz));
  const u = gx - col, v = gz - row, s = d.cols + 1, h = d.heights;
  const a = h[row * s + col]!, b = h[row * s + col + 1]!, c = h[(row + 1) * s + col]!, e = h[(row + 1) * s + col + 1]!;
  return u + v <= 1 ? a + (b - a) * u + (c - a) * v : e + (c - e) * (1 - u) + (b - e) * (1 - v);
}

// —— 放到世界 ——
const OUT: Record<Side, Point> = { n: { x: 0, z: -1 }, s: { x: 0, z: 1 }, e: { x: 1, z: 0 }, w: { x: -1, z: 0 } };
const OPP: Record<Side, Side> = { n: 's', s: 'n', e: 'w', w: 'e' };
const dot = (a: Point, b: Point) => a.x * b.x + a.z * b.z;
/** 外環、園區、賽道（只用到這幾個欄位，測試可以只給這些）。 */
export interface MountainSuburbs { roads: SubRoad[]; plazas: Pick<Plaza, 'area'>[]; tracks: { area: Point[] }[] }

/**
 * 八卦山放在機場對面那一邊（沒有機場是東邊，郊區那邊空著）、郊區外框外 GAP，整座山都在郊區範圍外。
 * 給了郊區（sub）時，山的中線對齊外環那一邊的中間，接外環的平面道路從外環直直往外到山腳，避開園區與賽道（媽祖廟與賽道中間的空地）。
 */
export function mountainFor(bounds: Box, airportSide?: Side, sub?: MountainSuburbs): Mountain {
  const side: Side = airportSide ? OPP[airportSide] : 'e';
  const out = OUT[side];
  const lat = { x: -out.z, z: out.x }; // 局部 z 軸（未鏡射）：out 往左轉 90°（右手系，跟 y 軸旋轉一致）
  const corners = [{ x: bounds.minX, z: bounds.minZ }, { x: bounds.maxX, z: bounds.maxZ }];
  const edge = Math.max(...corners.map(c => dot(c, out)));
  const ring = sub?.roads[0]?.pts;
  const latSpan = (ring ?? corners).map(p => dot(p, lat));
  const mid = (Math.min(...latSpan) + Math.max(...latSpan)) / 2;
  const base = edge + GAP - MOUNTAIN_BOX.minX; // 局部 x = 0 的位置（沿 out）
  const ringEdge = ring ? Math.max(...ring.map(p => dot(p, out))) : edge - 20;
  const at = (o: number, l: number): Point => ({ x: out.x * o + lat.x * l, z: out.z * o + lat.z * l });
  // 接路的位置：離中線最近、整條直路離園區與賽道至少半個路寬 + 1.5
  const blocks = sub ? [...sub.plazas.map(z => z.area), ...sub.tracks.map(t => t.area)] : [];
  const margin = MOUNTAIN_ROAD_W / 2 + 1.5;
  const clear = (l: number) => {
    for (let o = ringEdge; o <= base + MOUNTAIN_BOX.minX; o += 1) {
      const p = at(o, mid + l);
      for (const area of blocks) {
        const xs = area.map(q => q.x), zs = area.map(q => q.z);
        if (p.x > Math.min(...xs) - margin && p.x < Math.max(...xs) + margin && p.z > Math.min(...zs) - margin && p.z < Math.max(...zs) + margin) return false;
      }
    }
    return true;
  };
  let offset = 0;
  for (let k = 0; k <= 60; k++) {
    const l = (k % 2 ? -1 : 1) * Math.ceil(k / 2) * -1; // 0, -1, 1, -2, 2, …
    if (clear(l)) {
      offset = l;
      break;
    }
  }
  const flip: 1 | -1 = offset > 0 ? -1 : 1;
  const zg = flip * offset;
  const origin = at(base, mid);
  const world = (p: Point): Point => ({ x: origin.x + out.x * p.x + lat.x * flip * p.z, z: origin.z + out.z * p.x + lat.z * flip * p.z });
  const local = (p: Point): Point => {
    const q = { x: p.x - origin.x, z: p.z - origin.z };
    return { x: dot(q, out), z: flip * dot(q, lat) };
  };
  const heading = (dir: Point) => {
    const w = { x: out.x * dir.x + lat.x * flip * dir.z, z: out.z * dir.x + lat.z * flip * dir.z };
    return Math.atan2(w.x, w.z);
  };
  const frame: MountainFrame = { side, flip, world, local, heading };
  const design = designFor(zg);
  const boxOf = (pts: Point[]): Box => ({ minX: Math.min(...pts.map(p => p.x)), maxX: Math.max(...pts.map(p => p.x)), minZ: Math.min(...pts.map(p => p.z)), maxZ: Math.max(...pts.map(p => p.z)) });
  const B = MOUNTAIN_BOX;
  const toWorld = (p: MountainPoint): RoadPt => ({ ...world(p), y: p.y });
  const forward = heading({ x: 1, z: 0 });
  const slots = SLOTS_LOCAL.map(s => ({ ...world({ x: s.x, z: zg + s.dz }), heading: forward }));
  return {
    frame,
    box: boxOf([{ x: B.minX, z: B.minZ }, { x: B.maxX, z: B.maxZ }].map(world)),
    road: { pts: design.route.map(toWorld), w: MOUNTAIN_ROAD_W, rails: design.rails.map(r => r.map(toWorld)) },
    connector: { pts: [{ ...at(ringEdge, mid + offset), y: 0 }, { ...world({ x: B.minX, z: zg }), y: 0 }], w: SUB_ROAD_W },
    lot: boxOf([{ x: LOT.x0, z: zg + LOT.z0 }, { x: LOT.x1, z: zg + LOT.z1 }].map(world)),
    slots,
    summitSlots: [-2.2, 2.2].map(z => ({ ...world({ x: SUMMIT.x + 5, z: SUMMIT.z + z }), heading: heading({ x: -1, z: 0 }) })),
    parking: { ...world({ x: (LOT.x0 + LOT.x1) / 2, z: zg + (LOT.z0 + LOT.z1) / 2 }), heading: forward },
    branchStop: { ...world({ x: BRANCH_STOP.x, z: zg + BRANCH_STOP.dz }), heading: forward },
    gondolaBase: world({ x: GONDOLA_BASE.x, z: zg + GONDOLA_BASE.dz }),
    summit: world(SUMMIT),
    entry: world({ x: 0, z: zg }),
    design
  };
}

/** 世界座標的地形高度（網格本身，不含路面 ROAD_LIFT）；外框外回 null。 */
export function mountainGround(m: Mountain, p: Point): number | null {
  return groundAt(m.design, m.frame.local(p));
}
/** 到山路中心線的距離（世界）；遠於 reach 回 Infinity。 */
export function mountainRoadDistance(m: Mountain, p: Point, reach = 6): number {
  return nearestRoad(m.design, m.frame.local(p), reach).d;
}
/** 人車站在這裡的高度：地形，路面、停車場、山頂平台再高 ROAD_LIFT（跟畫的一樣）；外框外回 null。 */
export function mountainSurface(m: Mountain, p: Point): number | null {
  const q = m.frame.local(p);
  const g = groundAt(m.design, q);
  if (g === null) return null;
  const paved = inLot(m.design.zg, q) || Math.hypot(q.x - SUMMIT.x, q.z - SUMMIT.z) <= SUMMIT_R || nearestRoad(m.design, q, MOUNTAIN_ROAD_W).d <= MOUNTAIN_ROAD_W / 2;
  return g + (paved ? ROAD_LIFT : 0);
}
/** 鋪過的地面（山路、停車場、山頂平台）：限速、濺泥巴不算（山頂平台原本被當草地減速，使用者回報）。 */
export function mountainPaved(m: Mountain, p: Point): boolean {
  const q = m.frame.local(p);
  return inLot(m.design.zg, q) || Math.hypot(q.x - SUMMIT.x, q.z - SUMMIT.z) <= SUMMIT_R || nearestRoad(m.design, q, MOUNTAIN_ROAD_W).d <= MOUNTAIN_ROAD_W / 2 + 0.2;
}

/**
 * 開車在山區能去哪：山路（車身不超出護欄那條線）、停車場、山頂平台、山腳還平的地方；
 * 開出山路邊就推回路邊（順著路滑，不會一碰就停死），離路太遠（從山坡別處開進來）退回上一步。
 */
/** 測試、畫地形用：局部網格與換到世界的方法。 */
export function mountainGrid(m: Mountain) {
  const { cols, rows, heights } = m.design;
  return { cols, rows, heights, cell: CELL, origin: { x: MOUNTAIN_BOX.minX, z: MOUNTAIN_BOX.minZ }, world: m.frame.world };
}
/**
 * 畫地形用的頂點（世界座標 xyz）與三角形索引：跟 `groundAt` 同一種切法；整個三角形都是平地（山腳外圍，< 0.03）的不畫，露出郊區草地。
 * 鏡射那一側的三角形會是順時針，這裡一律排成從上面看逆時針（法線朝上）。
 */
/** 把地形削低到 cap 給的高度以下（cap 回 null 的地方不動）：S133 咖啡廳兩側與前面的山坡削平，畫面與走路開車同一份高度。 */
export function carveMountain(m: Mountain, cap: (p: Point) => number | null) {
  // 地形照 zg 快取、不同城市共用：削在複本上，不然換了機場方向後上一次削的山谷還留著
  m.design = { ...m.design, heights: m.design.heights.slice() };
  const { cols, rows, heights } = m.design;
  for (let row = 0; row <= rows; row++) for (let col = 0; col <= cols; col++) {
    const k = row * (cols + 1) + col;
    const c = cap(m.frame.world({ x: MOUNTAIN_BOX.minX + col * CELL, z: MOUNTAIN_BOX.minZ + row * CELL }));
    if (c !== null && heights[k]! > c) heights[k] = Math.max(0, c);
  }
}
/** hole：這些地方的三角形不畫（S133 咖啡廳嵌進山坡，地形在建築範圍裡挖空），照三角形中心判斷。 */
export function mountainMesh(m: Mountain, hole?: (p: Point) => boolean) {
  const { cols, rows, heights } = m.design;
  const pos = new Float32Array((cols + 1) * (rows + 1) * 3);
  for (let row = 0; row <= rows; row++) for (let col = 0; col <= cols; col++) {
    const k = row * (cols + 1) + col;
    const w = m.frame.world({ x: MOUNTAIN_BOX.minX + col * CELL, z: MOUNTAIN_BOX.minZ + row * CELL });
    pos[k * 3] = w.x;
    pos[k * 3 + 1] = heights[k]!;
    pos[k * 3 + 2] = w.z;
  }
  // 局部 (x, z) 換到世界時 flip = 1 是旋轉（不改繞向）；從上面看（−y 方向），x→z 逆時針是 (a, c, b)
  const ccw = m.frame.flip === 1;
  const index: number[] = [];
  const flat = (...v: number[]) => v.every((k) => heights[k]! < 0.03);
  const tri = (a: number, b: number, c: number) => {
    if (flat(a, b, c)) return;
    if (hole && hole({ x: (pos[a * 3]! + pos[b * 3]! + pos[c * 3]!) / 3, z: (pos[a * 3 + 2]! + pos[b * 3 + 2]! + pos[c * 3 + 2]!) / 3 })) return;
    index.push(...(ccw ? [a, b, c] : [a, c, b]));
  };
  for (let row = 0; row < rows; row++) for (let col = 0; col < cols; col++) {
    const a = row * (cols + 1) + col, b = a + 1, c = a + cols + 1, d = c + 1;
    tri(a, c, b);
    tri(c, d, b);
  }
  return { pos, index };
}
/** 局部座標的停車場、山頂（測試用）。 */
export const mountainLocal = { lot: LOT, foot: FOOT, summit: SUMMIT, inLot };
