// 自行車道上散步的人（S159，純函式；使用者選「車道加散步的人」）：沿車道來回走，位置照時間算（Date.now），每台電腦一樣、不用同步。
// 連續按鈴（BELL_STREAK 下、BELL_WINDOW 秒內）時，附近的人停下來、往路邊讓一步、轉身看按鈴的人；反應只畫在各自的畫面（別人的鈴照 lt 從無到有知道）。
import { beachWorld, type Beach } from './beach';
import { PATH_HALF, pathD, type Bikeway } from './bikeway';
import type { Point } from './walk';

export const STROLL_SPEED = 0.3; // 散步速度（約時速 4）
const PER = 30; // 每多長的車道一個人
const MIN = 3;
const MAX = 8;
const END_GAP = 6; // 離車道兩端多遠就折返（不走進租車站）
const LANE = 0.28; // 走在車道中線兩側多遠（靠右走）
export const BELL_STREAK = 3; // 連按幾下
export const BELL_WINDOW = 2; // 幾秒內
export const REACT_RANGE = 10; // 多近的人會轉頭
export const LOOK_SECONDS = 3; // 停下來看多久
export const BACK_SECONDS = 1.2; // 看完回到原本的路線花多久
const ASIDE = PATH_HALF + 0.25; // 讓到路邊：離車道中線多遠（車道外的草地上）

export interface StrollerSpec {
  span: [number, number]; // 來回走的沿岸範圍
  speed: number;
  phase: number; // 秒
  lane: number; // 往海那側為正
}

// 固定種子的亂數（同一條車道每台電腦一樣）
function rng(seed: number) {
  let s = seed >>> 0 || 1;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}

/** 照車道長度決定幾個人、各自的速度與起點。 */
export function strollersFor(w: Bikeway): StrollerSpec[] {
  const a = w.u0 + END_GAP;
  const b = w.u1 - END_GAP;
  if (b - a < 10) return [];
  const n = Math.max(MIN, Math.min(MAX, Math.round((w.u1 - w.u0) / PER)));
  const r = rng(Math.round(w.u0 * 7 + w.u1 * 13));
  return Array.from({ length: n }, () => ({ span: [a, b] as [number, number], speed: STROLL_SPEED * (0.8 + r() * 0.4), phase: r() * 1000, lane: (r() < 0.5 ? -1 : 1) * LANE }));
}

/** t 秒時走到哪：沿岸來回（三角波），朝行進方向；lane 跟著方向換邊（一律靠右走）。 */
export function strollerAt(s: StrollerSpec, w: Bikeway, b: Pick<Beach, 'out' | 'sand'>, t: number): Point & { heading: number } {
  const len = s.span[1] - s.span[0];
  const d = ((t + s.phase) * s.speed) % (2 * len);
  const forward = d < len;
  const u = s.span[0] + (forward ? d : 2 * len - d);
  const dir = forward ? 1 : -1;
  const p = beachWorld(b, u, pathD(b, u) + s.lane * dir);
  const ahead = { x: w.lat.x * dir, z: w.lat.z * dir };
  return { ...p, heading: Math.atan2(ahead.x, ahead.z) };
}

/** 這個時候是不是連按（times 是這個人按鈴的時間，含這一下）。 */
export function isStreak(times: number[], now: number): boolean {
  return times.filter((t) => now - t <= BELL_WINDOW).length >= BELL_STREAK;
}

/** 讓到路邊的位置：照他現在在車道哪一側，往那一側的車道外讓。 */
export function asideOf(p: Point, w: Bikeway, b: Pick<Beach, 'out' | 'sand'>): Point {
  const u = p.x * w.lat.x + p.z * w.lat.z;
  const d = p.x * w.out.x + p.z * w.out.z;
  const c = pathD(b, u);
  return beachWorld(b, u, c + (d >= c ? ASIDE : -ASIDE));
}

export const DODGE_RANGE = 6; // 按一下鈴，多近、在前方的人往路邊讓
export const DODGE_SECONDS = 1.6; // 讓到路邊停多久
export const BUMP_SECONDS = 0.8; // 被撞開後停多久
export const STUN_SECONDS = 1.8; // 被腳踏車、滑板車撞倒躺多久再站起來

/** 按一下鈴：from 前方（照按鈴的人的朝向 heading）DODGE_RANGE 內的人才讓。 */
export function shouldDodge(p: Point, from: Point & { heading: number }): boolean {
  const dx = p.x - from.x;
  const dz = p.z - from.z;
  const d = Math.hypot(dx, dz);
  return d <= DODGE_RANGE && (d < 0.8 || dx * Math.sin(from.heading) + dz * Math.cos(from.heading) > 0);
}

/** 反應（閃開、看、被撞開）：從 at 開始停 hold 秒，再 BACK_SECONDS 回到排程；回傳混回排程的比例（0 停著、1 照排程走），結束回 null。 */
export function lookBlend(at: number, now: number, hold = LOOK_SECONDS): number | null {
  const k = now - at;
  if (k < 0 || k >= hold + BACK_SECONDS) return null;
  return k < hold ? 0 : (k - hold) / BACK_SECONDS;
}
