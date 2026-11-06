// 賽道（S88，使用者 2026-11-05 要在郊區空地做賽道、分汽車與機車、可多人競賽，「不要只有一個環，要多點變化」）：
// 媽祖廟那一邊（機場對面）媽祖廟兩側的空地，一側汽車、一側機車越野。純函式，不碰 Three.js。
// 局部座標同園區（campusRoads.ts）：u 沿外環方向（賽道中線 0）、s 從外環往外；Q(u, s) 換到世界座標。
// 一條賽道＝一圈轉折點（四捨五入成圓弧）＋直路上的地形（坡、桌台跳台、連續起伏）＋要做外側土堤的彎。
// 賽道就是帶高度的郊區道路（SubRoad），畫路面、車跟著路面高度走、衝坡飛起來都沿用郊區的程式；樣子在 trackDecor.ts。
import type { RoadPt, SubRoad } from './suburbs';
import type { Box, Point } from './walk';

export type TrackKind = 'car' | 'moto';
export const TRACK_W = 60; // 賽道範圍沿外環的寬
export const TRACK_D = 90; // 往外的深（園區是 52）
export const TRACK_ROAD_W = 3.2; // 賽道路寬（郊區公路 2.2；起跑格兩台並排）
const ENTRY_W = 2.2; // 入口的路寬（同郊區公路 SUB_ROAD_W；suburbs.ts 會 import 這裡，反過來 import 會循環）
const NEAR = 14; // 近側直線（起終點）離賽道前緣多遠；入口從外環直直接到這裡的 u = 0，前面留給停車場
// 入口旁的停車場（使用者 2026-11-05 要求，各停四台該賽道的車）：入口路右邊一排，車頭朝入口路
export const LOT_SLOTS = 4;
const LOT_S = 7; // 車位那排離賽道前緣
const LOT_U0 = 3; // 第一格離入口路中線
const LOT_GAP = 1.6; // 車位間距
const STEP = 0.5; // 取樣間距：高度照位置算，取樣太疏的話坡頂、坡底會折一下
const FINISH_U = 14; // 終點線在近側直線上的 u
const GRID_ROW = 2; // 起跑格前後間距
const GRID_SIDE = 0.75; // 兩台並排，各偏中線多少
export const GRID_SLOTS = 6;
const BERM_OFF = TRACK_ROAD_W / 2 + 0.6; // 土堤離中心線（擋車的方框中心）
const BERM_BOX = 0.35; // 土堤方框半邊

type UV = readonly [number, number];
/** 直路上的一段地形：seg 是從第幾個轉折點出發的那段直路，from 是離那個轉折點多遠開始，len 多長，y(x) 是這段的高度（x 從 0 到 len）。 */
interface Feature {
  seg: number;
  from: number;
  len: number;
  y: (x: number) => number;
}
interface Spec {
  kind: TrackKind;
  pts: UV[]; // 轉折點（局部 u、s 離賽道前緣），第一點是起終點直線上的 (0, NEAR)、要跟前後兩點在同一直線上
  r: number; // 轉角圓弧半徑
  features: Feature[];
  berms: number[]; // 哪幾個轉折點的彎外側做土堤
}

export interface TrackPose {
  x: number;
  z: number;
  heading: number; // 同車的 heading：往前是 (sin, cos)
}
export interface Track {
  kind: TrackKind;
  area: Point[]; // 賽道範圍（矩形）
  gate: Point; // 外環上的入口
  loop: RoadPt[]; // 迴圈中心線（頭尾同一點），行進方向就是點的順序
  finish: TrackPose; // 終點線中點與行進方向
  grid: TrackPose[]; // 起跑格：終點線後面兩台一排
  props: Box[]; // 彎道外側的土堤（擋車），世界座標
  lot: Box; // 入口旁的停車場（柏油，可以下車走）
  slots: TrackPose[]; // 停車格
}

const smooth = (t: number) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));
/** 0 → 1 → 0 的土丘：前後各 ramp 比例平滑爬升、下降，中間平頂；t 在 0～1 以外是 0。 */
export function bump(t: number, ramp = 0.4): number {
  return Math.min(smooth(t / ramp), smooth((1 - t) / ramp));
}
// 地形的形狀（x 從 0 到 len）
const hill = (h: number, ramp = 0.4) => (len: number) => (x: number) => h * bump(x / len, ramp);
/** 桌台跳台：up 長的上坡、top 長的平台、其餘是下坡（衝太快會從上坡頂飛過平台）。 */
const table = (h: number, up: number, top: number) => (len: number) => (x: number) =>
  x < up ? h * smooth(x / up) : x < up + top ? h : h * smooth((len - x) / (len - up - top));
/** 連續小起伏（whoops）：每 wave 一個，高 h。 */
const whoops = (h: number, wave: number) => () => (x: number) => h * Math.sin((Math.PI * x) / wave) ** 2;
const feat = (seg: number, from: number, len: number, shape: (len: number) => (x: number) => number): Feature => ({ seg, from, len, y: shape(len) });

// 汽車賽道（S88-1）：起跑直線、右側 S 彎、爬坡直線（坡頂會稍微騰空）、遠側髮夾彎、回程直線上兩個小坡頂
const CAR: Spec = {
  kind: 'car',
  pts: [[0, NEAR], [26, NEAR], [26, 30], [14, 40], [26, 52], [26, 84], [4, 84], [4, 62], [-8, 62], [-8, 84], [-26, 84], [-26, NEAR]],
  r: 5,
  features: [feat(4, 4, 21, hill(2, 0.45)), feat(10, 18, 10, hill(0.6)), feat(10, 40, 10, hill(0.6))],
  berms: []
};
// 機車越野賽道（S88-2）：來回折返的四排直路，桌台跳台、連續小起伏、大桌台、回程三個土丘；折返的彎外側都是土堤
const MOTO: Spec = {
  kind: 'moto',
  pts: [[0, NEAR], [24, NEAR], [24, 26], [-16, 26], [-16, 46], [24, 46], [24, 66], [-16, 66], [-16, 86], [-26, 86], [-26, NEAR]],
  r: 4,
  // 2026-11-06 車子沒有極速、空中不減速後調緩：時速 190 起跳也落在桌台下坡或下坡後的直路上，不會飛進彎道（raceTrack.test.ts 照 stepAir 模擬）
  features: [feat(2, 6, 20, table(0.9, 6, 6)), feat(4, 4, 20, whoops(0.25, 4)), feat(6, 5, 23, table(1.2, 7, 7)), feat(9, 10, 10, hill(0.5)), feat(9, 30, 10, hill(0.5)), feat(9, 50, 10, hill(0.5))],
  berms: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]
};

// 轉折點換成圓弧（二次貝茲近似，同 suburbs.ts 的 fillet），頭尾回到起點；arcs 記每個轉折點的圓弧取樣（畫土堤用）
function rounded(pts: UV[], r: number) {
  const n = pts.length;
  const out: UV[] = [pts[0]!];
  const arcs = new Map<number, UV[]>();
  for (let i = 1; i < n; i++) {
    const [a, b, c] = [pts[i - 1]!, pts[i]!, pts[(i + 1) % n]!];
    const l1 = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const l2 = Math.hypot(c[0] - b[0], c[1] - b[1]);
    const u1 = [(b[0] - a[0]) / l1, (b[1] - a[1]) / l1] as const;
    const u2 = [(c[0] - b[0]) / l2, (c[1] - b[1]) / l2] as const;
    const th = Math.acos(Math.min(1, Math.max(-1, u1[0] * u2[0] + u1[1] * u2[1])));
    const t = Math.min(r * Math.tan(th / 2), l1 / 2, l2 / 2);
    const s0: UV = [b[0] - u1[0] * t, b[1] - u1[1] * t];
    const s1: UV = [b[0] + u2[0] * t, b[1] + u2[1] * t];
    const k = Math.max(2, Math.ceil(th / 0.15));
    const arc = Array.from({ length: k + 1 }, (_, j): UV => {
      const f = j / k;
      const g = 1 - f;
      return [g * g * s0[0] + 2 * g * f * b[0] + f * f * s1[0], g * g * s0[1] + 2 * g * f * b[1] + f * f * s1[1]];
    });
    arcs.set(i, arc);
    out.push(...arc);
  }
  out.push(pts[0]!);
  return { pts: out, arcs };
}

// 每 STEP 取一點（直線只有頭尾兩點，高度要沿路變化就得切細）；長度 0 的段落略過
function resample(pts: UV[]): UV[] {
  const out: UV[] = [pts[0]!];
  for (let i = 1; i < pts.length; i++) {
    const [a, b] = [pts[i - 1]!, pts[i]!];
    const d = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (d < 1e-6) continue;
    const n = Math.ceil(d / STEP);
    for (let k = 1; k <= n; k++) out.push([a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n]);
  }
  return out;
}

// 中心線上這一點的高度：落在哪段地形的直路上（離那段直線 0.3 內）就照那段的形狀
function heightAt(spec: Spec, p: UV): number {
  for (const f of spec.features) {
    const a = spec.pts[f.seg]!;
    const b = spec.pts[(f.seg + 1) % spec.pts.length]!;
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const d = [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
    const t = (p[0] - a[0]) * d[0]! + (p[1] - a[1]) * d[1]!;
    const off = Math.abs((p[0] - a[0]) * d[1]! - (p[1] - a[1]) * d[0]!);
    if (off < 0.3 && t >= f.from && t <= f.from + f.len) return f.y(t - f.from);
  }
  return 0;
}

// 架高的地方（土丘、跳台）兩側的護欄，一段一段（回到平地就斷開）；越野賽道不放（跳台旁邊有護欄不像越野場）
function railsOf(pts: RoadPt[], w: number): RoadPt[][] {
  const rails: RoadPt[][] = [];
  for (const side of [1, -1]) {
    let run: RoadPt[] = [];
    pts.forEach((p, k) => {
      if (p.y <= 0.3) {
        if (run.length > 1) rails.push(run);
        run = [];
        return;
      }
      const a = pts[Math.max(k - 1, 0)]!;
      const b = pts[Math.min(k + 1, pts.length - 1)]!;
      const l = Math.hypot(b.x - a.x, b.z - a.z) || 1;
      const o = side * (w / 2 + 0.15);
      run.push({ x: p.x - ((b.z - a.z) / l) * o, z: p.z + ((b.x - a.x) / l) * o, y: p.y });
    });
    if (run.length > 1) rails.push(run);
  }
  return rails;
}

// 彎道外側的土堤：沿圓弧每隔約 0.6 放一個方框（世界座標算外側：Q 可能左右翻）
function bermsOf(arc: Point[]): Box[] {
  if (arc.length < 3) return [];
  const [a, m, b] = [arc[0]!, arc[Math.floor(arc.length / 2)]!, arc[arc.length - 1]!];
  const turn = Math.sign((m.x - a.x) * (b.z - m.z) - (m.z - a.z) * (b.x - m.x)); // > 0：往左彎（x→z 為正向），外側在右
  const out: Box[] = [];
  let acc = Infinity;
  for (let k = 1; k < arc.length; k++) {
    const [p, q] = [arc[k - 1]!, arc[k]!];
    const l = Math.hypot(q.x - p.x, q.z - p.z);
    acc += l;
    if (acc < 0.6 || l < 1e-6) continue;
    acc = 0;
    // 往右的法線是 (dz, −dx)
    const c = { x: q.x + ((q.z - p.z) / l) * BERM_OFF * turn, z: q.z - ((q.x - p.x) / l) * BERM_OFF * turn };
    out.push({ minX: c.x - BERM_BOX, maxX: c.x + BERM_BOX, minZ: c.z - BERM_BOX, maxZ: c.z + BERM_BOX });
  }
  return out;
}

/** 照 spec 產生一條賽道：s0 是賽道前緣離外環多遠。 */
function buildTrack(spec: Spec, Q: (u: number, s: number) => Point, s0: number): { track: Track; roads: SubRoad[] } {
  const W = (p: UV) => Q(p[0], s0 + p[1]);
  const { pts, arcs } = rounded(spec.pts, spec.r);
  const loop = resample(pts).map((p): RoadPt => ({ ...W(p), y: heightAt(spec, p) }));
  loop[loop.length - 1] = { ...loop[0]! }; // 頭尾同一點，路面閉合
  const a = W([0, NEAR]);
  const b = W([1, NEAR]);
  const heading = Math.atan2(b.x - a.x, b.z - a.z);
  const grid = Array.from({ length: GRID_SLOTS }, (_, i) => ({ ...W([FINISH_U - GRID_ROW * (1 + Math.floor(i / 2)), NEAR + (i % 2 ? GRID_SIDE : -GRID_SIDE)]), heading }));
  const rails = spec.kind === 'car' ? railsOf(loop, TRACK_ROAD_W) : [];
  const toEntry = Math.atan2(W([-1, LOT_S]).x - W([0, LOT_S]).x, W([-1, LOT_S]).z - W([0, LOT_S]).z);
  const slots = Array.from({ length: LOT_SLOTS }, (_, i) => ({ ...W([LOT_U0 + i * LOT_GAP, LOT_S]), heading: toEntry }));
  const [l0, l1] = [W([LOT_U0 - 1.2, LOT_S - 1.8]), W([LOT_U0 + (LOT_SLOTS - 1) * LOT_GAP + 1.2, LOT_S + 1.8])];
  return {
    track: {
      kind: spec.kind,
      area: [Q(-TRACK_W / 2, s0), Q(TRACK_W / 2, s0), Q(TRACK_W / 2, s0 + TRACK_D), Q(-TRACK_W / 2, s0 + TRACK_D)],
      gate: Q(0, 0),
      loop,
      finish: { ...W([FINISH_U, NEAR]), heading },
      grid,
      props: spec.berms.flatMap((i) => bermsOf((arcs.get(i) ?? []).map(W))),
      lot: { minX: Math.min(l0.x, l1.x), maxX: Math.max(l0.x, l1.x), minZ: Math.min(l0.z, l1.z), maxZ: Math.max(l0.z, l1.z) },
      slots
    },
    roads: [
      { pts: resample([[0, -s0], [0, NEAR]]).map((p) => ({ ...W(p), y: 0 })), w: ENTRY_W },
      { pts: loop, w: TRACK_ROAD_W, race: true, ...(rails.length ? { rails } : {}) }
    ]
  };
}

/** 汽車賽道（S88-1）。 */
export const carTrack = (Q: (u: number, s: number) => Point, s0: number) => buildTrack(CAR, Q, s0);
/** 機車越野賽道（S88-2）。 */
export const motoTrack = (Q: (u: number, s: number) => Point, s0: number) => buildTrack(MOTO, Q, s0);
