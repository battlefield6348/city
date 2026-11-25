// 大樓擺盪重蓋（S189）的遊戲進行（純函式）：吊著擺、放下、落地判定、太歪掉下去重丟。
// 位置都是占地寬的比例（離地基中心），高度是「離它該在的那層高多少」（樓層高為單位）。
import { land, swingAt, type Offset } from './rebuild';

export const HANG = 2; // 吊著時離該在的高度多高（層）
export const DROP_SECONDS = 0.45; // 放開到落定
export const FALL_SECONDS = 1.1; // 太歪翻下去的時間
export const FLASH_SECONDS = 0.9; // 「完美！」「太歪了」顯示多久

export type GameEvent = 'perfect' | 'placed' | 'miss' | 'done';

export interface RebuildGame {
  total: number;
  axis: Offset; // 擺盪方向（世界水平單位向量，鏡頭的右手邊）
  placed: Offset[]; // 已放好的每層位置
  t: number; // 這一層吊上來幾秒（擺盪照它算）
  phase: 'swing' | 'drop' | 'fall' | 'done';
  at: Offset; // 這層現在的水平位置
  lift: number; // 這層現在離該在的高度多高（層）
  phaseT: number; // 這個階段過了幾秒
  tilt: number; // 翻下去時的傾斜（弧度）
}

export function startGame(total: number, axis: Offset): RebuildGame {
  return { total, axis, placed: [], t: 0, phase: 'swing', at: [0, 0], lift: HANG, phaseT: 0, tilt: 0 };
}

const below = (g: RebuildGame): Offset => g.placed[g.placed.length - 1] ?? [0, 0];

function swingPos(g: RebuildGame): Offset {
  const s = swingAt(g.placed.length, g.t);
  const [bx, bz] = below(g);
  return [bx + g.axis[0] * s, bz + g.axis[1] * s];
}

/** 鬆鉤：擺盪中才有效 */
export function release(g: RebuildGame): boolean {
  if (g.phase !== 'swing') return false;
  g.phase = 'drop';
  g.phaseT = 0;
  return true;
}

/** 往前推 dt 秒；這格發生的事（放好、完美、太歪、全部蓋完）回傳一個，沒有回 null */
export function stepGame(g: RebuildGame, dt: number): GameEvent | null {
  if (g.phase === 'done') return null;
  g.phaseT += dt;
  if (g.phase === 'swing') {
    g.t += dt;
    g.at = swingPos(g);
    g.lift = HANG;
    return null;
  }
  if (g.phase === 'drop') {
    const k = Math.min(1, g.phaseT / DROP_SECONDS);
    g.lift = HANG * (1 - k * k); // 往下加速
    if (k < 1) return null;
    const r = land(below(g), g.at);
    if (!r) {
      g.phase = 'fall';
      g.phaseT = 0;
      return 'miss';
    }
    g.placed.push(r.pos);
    g.at = r.pos;
    if (g.placed.length === g.total) {
      g.phase = 'done';
      g.lift = 0;
      return 'done';
    }
    nextFloor(g);
    return r.perfect ? 'perfect' : 'placed';
  }
  // fall：往錯開那邊翻、掉到地上，之後再吊一層
  const k = Math.min(1, g.phaseT / FALL_SECONDS);
  g.tilt = k * 1.4;
  g.lift = -k * k * (g.placed.length + 1) * 1.05;
  if (k >= 1) nextFloor(g);
  return null;
}

function nextFloor(g: RebuildGame) {
  g.phase = 'swing';
  g.phaseT = 0;
  g.t = 0;
  g.tilt = 0;
  g.lift = HANG;
  g.at = swingPos(g);
}
