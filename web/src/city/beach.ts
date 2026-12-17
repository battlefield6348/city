// 沙灘（S132，純函式）：海岸線的座標、躺椅與防曬傘、救生員塔放在哪裡、擋人擋車的方框、走到哪張躺椅旁邊。
// 範圍與海岸線由 suburbs.ts 的 addBeach 算（它要看所有郊區的東西在哪）。
import type { Side } from './highway';
import type { Box, Point } from './walk';

/**
 * 一條跟那一邊平行的海岸線，往 out 方向依序是沙灘（sand～shore）、淺水（shore～shore + SHALLOW_W，走得進去）、海（再往外，進不去）。
 * 座標是沿 out 的距離 d（點 p 的 d＝p · out）、沿岸的 u（p · lat，lat 是 out 往左轉 90°）。
 */
export interface Beach {
  side: Side;
  out: Point;
  sand: number; // 沙灘內緣最靠陸地的位置（實際照 sandAt 往海那邊彎，草地延伸進來）
  shore: number; // 海岸線的平均位置（實際照 shoreAt 沿岸彎來彎去）
  loungers: Lounger[];
  umbrellas: Point[];
  towers: { x: number; z: number; heading: number }[]; // 救生員塔（面向海）
  noPort?: true; // 不放軍港（S248 新人村：只有碼頭與船）
}
/** 躺椅：x、z 是躺下時屁股的位置，heading 面向海（0 朝 +z，同角色）；y 是那裡沙灘的高度、pitch 是順著坡往海那邊低多少（弧度）。 */
export interface Lounger {
  x: number;
  z: number;
  heading: number;
  y: number;
  pitch: number;
}

export const SHALLOW_W = 5; // 淺水區多寬：走得進去，再往外推回來
export const LOUNGE_AT = 0.35; // 躺椅在沙灘坡上的位置（0 內緣、1 海岸線）：坡的上段，躺著往下看得到整片海與浪（使用者：躺著看不到什麼）
// 沙灘是往海傾斜的坡（使用者要求）：陸地不動，沙灘從內緣 0 往下到海岸線 −SEA_DROP，海面跟著低；靠陸地陡、靠海平（浪漫上來的地方幾乎是平的）
export const SEA_DROP = 1.5; // 約 5.6 公尺
const GROUP_EVERY = 9; // 每組（兩張躺椅夾一支傘）沿岸間隔
const MAX_GROUPS = 2; // 使用者：躺椅跟陽傘少一點，兩組就好
const PAIR = 0.42; // 一組兩張躺椅離傘中心
export const LOUNGER_HALF = { w: 0.13, back: 0.28, front: 0.42 }; // 躺椅半寬、屁股往後（椅背）、往前（腳）多長
export const LOUNGE_REACH = 0.7; // 離躺椅這麼近按 E 躺下
export const TOWER_HALF = 0.35; // 救生員塔底座半邊
const TAKEN = 0.2; // 躺椅上 0.2 內有人就算有人躺

export const beachLat = (b: Pick<Beach, 'out'>): Point => ({ x: -b.out.z, z: b.out.x });

// 海岸線不是直的（S132 使用者：海岸線沒有這麼筆直）：兩個正弦疊出幾處小海灣與岬角，最多離平均 SHORE_WIGGLE。
// beachModel.ts 的著色器 SHORE_GLSL 是同一條式子，改一邊要改另一邊
export const SHORE_WIGGLE = 4;
export const shoreAt = (b: Pick<Beach, 'shore'>, u: number) => b.shore + SHORE_WIGGLE * (0.6 * Math.sin(u * 0.045 + 0.7) + 0.4 * Math.sin(u * 0.11 + 2.1));
// 沙灘內緣（草地到沙灘）也是彎的（使用者：沙灘太筆直），頻率跟海岸線錯開，沙灘一段寬一段窄；只往海那邊彎（不碰到內側的東西）
export const SAND_WIGGLE = 5;
export const sandAt = (b: Pick<Beach, 'sand'>, u: number) => b.sand + SAND_WIGGLE * (0.5 + 0.5 * (0.55 * Math.sin(u * 0.06 + 1.9) + 0.45 * Math.sin(u * 0.023 + 0.4)));
/** 點 p 那裡的沙灘內緣。 */
export const sandOf = (b: Pick<Beach, 'sand' | 'out'>, p: Point) => sandAt(b, p.x * -b.out.z + p.z * b.out.x);
/** 點 p 那裡的海岸線（沿 out 的距離）。 */
export const shoreOf = (b: Pick<Beach, 'shore' | 'out'>, p: Point) => shoreAt(b, p.x * -b.out.z + p.z * b.out.x);

/** 沙灘坡在沿岸 u、往海 d 的高度：內緣以內 null（草地，不歸這裡），內緣 0 往下到海岸線 −SEA_DROP，再往外（淺水區的底）−SEA_DROP。beachModel 的沙灘網格照這條畫。 */
export function slopeAt(b: Pick<Beach, 'sand' | 'shore'>, u: number, d: number): number | null {
  const s0 = sandAt(b, u);
  if (d < s0) return null;
  const sh = shoreAt(b, u);
  if (d >= sh) return -SEA_DROP;
  const k = 1 - (d - s0) / (sh - s0);
  return -SEA_DROP * (1 - k * k);
}
/** 點 p 的沙灘高度（同 slopeAt）。 */
export const beachY = (b: Pick<Beach, 'sand' | 'shore' | 'out'>, p: Point) => slopeAt(b, p.x * -b.out.z + p.z * b.out.x, p.x * b.out.x + p.z * b.out.z);
/** 沿岸 u、往海 d 換成世界座標。 */
export function beachWorld(b: Pick<Beach, 'out'>, u: number, d: number): Point {
  const lat = beachLat(b);
  return { x: lat.x * u + b.out.x * d, z: lat.z * u + b.out.z * d };
}

/** 躺椅、傘、救生員塔沿 [u0, u1]（外環那一段沿岸範圍）排：中間一組一組，兩端各一座救生員塔。 */
export function beachProps(b: Pick<Beach, 'out' | 'shore' | 'sand'>, u0: number, u1: number): Pick<Beach, 'loungers' | 'umbrellas' | 'towers'> {
  const heading = Math.atan2(b.out.x, b.out.z);
  const span = u1 - u0 - 24;
  const n = Math.max(1, Math.min(MAX_GROUPS, Math.floor(span / GROUP_EVERY)));
  const mid = (u0 + u1) / 2;
  const loungers: Lounger[] = [];
  const umbrellas: Point[] = [];
  for (let i = 0; i < n; i++) {
    const u = mid + (i - (n - 1) / 2) * GROUP_EVERY;
    const s0 = sandAt(b, u);
    const d = s0 + (shoreAt(b, u) - s0) * LOUNGE_AT; // 一組跟著那裡的沙灘寬窄進退
    umbrellas.push(beachWorld(b, u, d - 0.15));
    for (const k of [-1, 1]) {
      const y = (uu: number, dd: number) => slopeAt(b, uu, dd) ?? 0;
      const pitch = Math.atan2(y(u + k * PAIR, d - 0.3) - y(u + k * PAIR, d + 0.4), 0.7); // 椅背到腳那段的坡度
      loungers.push({ ...beachWorld(b, u + k * PAIR, d), heading, y: y(u + k * PAIR, d), pitch });
    }
  }
  const half = ((n - 1) / 2) * GROUP_EVERY + GROUP_EVERY;
  const towers = [-1, 1].map((k) => ({ ...beachWorld(b, mid + k * half, shoreAt(b, mid + k * half) - 4), heading }));
  return { loungers, umbrellas, towers };
}

// 躺椅自己的座標（前 +、左右）換到世界的軸對齊外框（heading 是 90° 的倍數）
function loungerBox(l: Lounger, r: number): Box {
  const f = { x: Math.sin(l.heading), z: Math.cos(l.heading) };
  const pts = [-LOUNGER_HALF.back, LOUNGER_HALF.front].flatMap((a) => [-LOUNGER_HALF.w, LOUNGER_HALF.w].map((s) => ({ x: l.x + f.x * a + f.z * s, z: l.z + f.z * a - f.x * s })));
  return { minX: Math.min(...pts.map((p) => p.x)) - r, maxX: Math.max(...pts.map((p) => p.x)) + r, minZ: Math.min(...pts.map((p) => p.z)) - r, maxZ: Math.max(...pts.map((p) => p.z)) + r };
}

/** 擋的方框：救生員塔走路、開車都擋；躺椅與傘只擋車（人走得過去，躺下、起身不會卡在椅子的方框裡）。 */
export function beachBoxes(b: Beach | null, radius: number, use: 'walk' | 'drive' | 'camera'): Box[] {
  if (!b) return [];
  const towers = b.towers.map((t) => ({ minX: t.x - TOWER_HALF - radius, maxX: t.x + TOWER_HALF + radius, minZ: t.z - TOWER_HALF - radius, maxZ: t.z + TOWER_HALF + radius }));
  if (use !== 'drive') return towers;
  return [...towers, ...b.loungers.map((l) => loungerBox(l, radius)), ...b.umbrellas.map((u) => ({ minX: u.x - 0.05 - radius, maxX: u.x + 0.05 + radius, minZ: u.z - 0.05 - radius, maxZ: u.z + 0.05 + radius }))];
}

/** 離 p 最近、LOUNGE_REACH 內、上面沒人（others 是別人的位置）的躺椅；沒有回 null。 */
export function nearLounger(b: Beach | null, p: Point, others: Point[] = []): Lounger | null {
  let best: Lounger | null = null;
  let bd = LOUNGE_REACH;
  for (const l of b?.loungers ?? []) {
    const d = Math.hypot(l.x - p.x, l.z - p.z);
    if (d >= bd || others.some((o) => Math.hypot(o.x - l.x, o.z - l.z) < TAKEN)) continue;
    best = l;
    bd = d;
  }
  return best;
}
