// 海上煙火（S137，純函式）：哪幾晚、幾點放、每一發什麼時候升空、炸成什麼樣。
// 全部由遊戲日期與遊戲分鐘決定（同 season.ts 的天氣）：兩個分頁同一時刻算出同一批煙火，不用同步。
// 時間單位是遊戲分鐘（現實 1 秒＝遊戲 1 分鐘，見 atmosphere.ts），所以一場 30～60 遊戲分鐘＝現實 30～60 秒。

export const SHOW_FROM = 20 * 60; // 每晚最早 20:00 開始
export const SHOW_UNTIL = 23 * 60 + 30; // 23:30 前放完
export const SHOW_MIN = 30; // 一場多久（遊戲分鐘）
export const SHOW_MAX = 60;
export const MAX_SHOWS = 3; // 一晚 1～3 場
export const RISE = 1.6; // 升空到炸開（遊戲分鐘＝現實秒）
export const FADE = 2.6; // 炸開到消失
export const LIFE = RISE + FADE;
export const MAX_SHELLS = 6; // 天上同時最多幾發
const GAP = 0.8; // 相鄰兩發至少隔這麼久（再加減 JITTER）；GAP − JITTER 要大於 LIFE / MAX_SHELLS，同時才不會超過 MAX_SHELLS 發
const JITTER = 0.04;
const SKIP = 0.35; // 每個發射時機有這個機率不放（節奏有疏有密，只會讓間隔變大）

export type Pattern = 'ball' | 'ring' | 'willow';
export const PATTERNS: readonly Pattern[] = ['ball', 'ring', 'willow'];

export interface Show {
  start: number; // 遊戲分鐘
  end: number;
}
/** 一發煙火：at 升空的遊戲分鐘；lat 沿岸偏移（−1～1）；height 炸開的高度比例（0～1）；hue 色相（0～1，柳型固定金色）；seed 決定火花方向。 */
export interface Shell {
  at: number;
  pattern: Pattern;
  lat: number;
  height: number;
  hue: number;
  seed: number;
}

// 整數雜湊 → [0, 1)：同樣的 (day, i, salt) 永遠同一個值
function hash(day: number, i: number, salt: number): number {
  let h = Math.imul(day | 0, 0x27d4eb2d) ^ Math.imul(i | 0, 0x165667b1) ^ Math.imul(salt | 0, 0x9e3779b1);
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return ((h ^ (h >>> 16)) >>> 0) / 2 ** 32;
}

/** 這一晚的煙火場次：20:00～23:30 平分成 n 段，每段放一場；每場最晚在段尾前 LIFE 結束，下一場開始時上一場已經放完（跨場也不會超過 MAX_SHELLS 發）。 */
export function fireworkShows(day: number): Show[] {
  const n = 1 + Math.floor(hash(day, 0, 1) * MAX_SHOWS);
  const slot = (SHOW_UNTIL - SHOW_FROM) / n;
  const shows: Show[] = [];
  for (let k = 0; k < n; k++) {
    const len = Math.min(slot - LIFE, SHOW_MIN + hash(day, k, 2) * (SHOW_MAX - SHOW_MIN));
    const start = SHOW_FROM + k * slot + hash(day, k, 3) * (slot - LIFE - len);
    shows.push({ start, end: start + len });
  }
  return shows;
}

function shellOf(day: number, show: number, k: number, start: number): Shell | null {
  const key = show * 1000 + k;
  if (hash(day, key, 4) < SKIP) return null;
  const pattern = PATTERNS[Math.floor(hash(day, key, 5) * PATTERNS.length)]!;
  return {
    at: start + k * GAP + (hash(day, key, 6) * 2 - 1) * JITTER,
    pattern,
    lat: hash(day, key, 7) * 2 - 1,
    height: hash(day, key, 8),
    hue: hash(day, key, 9),
    seed: (Math.floor(hash(day, key, 10) * 2 ** 31) ^ key) >>> 0
  };
}

/** 遊戲分鐘 minute 時還在天上（升空中或炸開還沒消失）的煙火，照升空時間排。白天、沒有煙火的晚上回空陣列。 */
export function shellsAt(day: number, minute: number): Shell[] {
  const out: Shell[] = [];
  fireworkShows(day).forEach((s, i) => {
    if (minute < s.start - JITTER || minute >= s.end + LIFE + JITTER) return;
    const k0 = Math.max(0, Math.floor((minute - LIFE - s.start) / GAP) - 1);
    const k1 = Math.floor((minute - s.start) / GAP) + 1;
    for (let k = k0; k <= k1; k++) {
      const sh = shellOf(day, i, k, s.start);
      if (sh && sh.at < s.end && sh.at <= minute && minute < sh.at + LIFE) out.push(sh);
    }
  });
  return out;
}

/** 在 (from, to] 之間升空、炸開的煙火（聲音用：兩格之間跨過的事件）。跨很久（例如分頁切回來）只回最後 LIFE 內的。`now` 是已經算好的 `shellsAt(day, to)`。 */
export function shellEvents(day: number, from: number, to: number, now = shellsAt(day, to)): { launch: Shell[]; burst: Shell[] } {
  const launch: Shell[] = [];
  const burst: Shell[] = [];
  if (!(to > from)) return { launch, burst };
  for (const sh of now) {
    if (sh.at > from) launch.push(sh);
    if (sh.at + RISE > from && sh.at + RISE <= to) burst.push(sh);
  }
  return { launch, burst };
}

/** 一發火花的運動：初速 speed、往 dir 方向，空氣阻力 drag、重力 gravity（柳型重力大、阻力大，往下垂）。 */
export interface SparkMotion {
  speed: number;
  drag: number;
  gravity: number;
  fade: number; // 幾秒內消失（≤ FADE）
}
export const MOTION: Record<Pattern, SparkMotion> = {
  ball: { speed: 22, drag: 1.6, gravity: 3, fade: 2.0 },
  ring: { speed: 20, drag: 1.8, gravity: 2.5, fade: 1.8 },
  willow: { speed: 13, drag: 1.0, gravity: 6, fade: FADE }
};

/** 炸開後 t 秒，火花沿方向走了多遠（d）、往下掉多少（drop）：解析解，任何時刻直接算，不用累積狀態。 */
export function sparkOffset(m: SparkMotion, t: number): { d: number; drop: number } {
  const e = Math.exp(-m.drag * t);
  return { d: (m.speed / m.drag) * (1 - e), drop: 0.5 * m.gravity * t * t };
}

/** 火花方向（單位向量），由 seed 決定：ball、willow 是球面均勻分布，ring 是一個傾斜的圓。 */
export function sparkDirs(pattern: Pattern, seed: number, n: number): { x: number; y: number; z: number }[] {
  let s = seed >>> 0 || 1;
  const rnd = () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 2 ** 32);
  const dirs: { x: number; y: number; z: number }[] = [];
  if (pattern === 'ring') {
    const tilt = (rnd() - 0.5) * 1.2; // 圓面繞沿岸軸傾斜
    const spin = rnd() * Math.PI;
    const ct = Math.cos(tilt), st = Math.sin(tilt);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + spin;
      const x = Math.cos(a), y = Math.sin(a);
      dirs.push({ x, y: y * ct, z: y * st });
    }
    return dirs;
  }
  for (let i = 0; i < n; i++) {
    const y = rnd() * 2 - 1, a = rnd() * Math.PI * 2, r = Math.sqrt(1 - y * y);
    dirs.push({ x: Math.cos(a) * r, y, z: Math.sin(a) * r });
  }
  return dirs;
}
