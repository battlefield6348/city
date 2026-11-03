// 在聖地打掃消通緝（S50-7，使用者 2026-11-03 決定，純函式）：被通緝時躲進聖地園區，通緝不會自己退掉；
// 要先找那座的 NPC 領打掃用具，把園區地上的幾堆髒東西掃乾淨（按一下 E 就開始掃那一堆、走開會中斷、進度保留），
// 全部掃完才清掉通緝。要掃多久照通緝星數（同 S56 自己退掉要躲的秒數 EVADE_SECONDS），平均分到每一堆。
// NPC 頭上的表情跟著進度換（使用者定的表）。
import { EVADE_SECONDS } from './wanted';
import { siteToWorld, type Plaza, type SiteKind } from './suburbs';
import type { Point } from './walk';

export const DIRT_PILES = 4; // 每座園區幾堆
export const DIRT_REACH = 1.2; // 離一堆這麼近按 E 才掃得到
export const TOOL_REACH = 2; // 離 NPC 這麼近按 E 才領得到用具
export const SWEEP_MIN = 10; // 至少要掃幾秒（通緝星數查不到時）

export const TOOLS: Record<SiteKind, string> = { mazu: '掃帚', sansa: '竹掃把', church: '拖把', shrine: '竹耙', pyramid: '刷子' };

// 髒東西放在建築前的廣場上（建築座標：正面 +z、原點是建築中心；平台 22×22、建築往後退 3，所以廣場在 z 約 4～10）
const DIRT_LOCAL: Point[] = [
  { x: -3.2, z: 6.2 },
  { x: 3.4, z: 7.4 },
  { x: -1.4, z: 9.2 },
  { x: 1.8, z: 4.8 }
];

/** 這座園區的幾堆髒東西（世界座標）。 */
export const dirtSpots = (plaza: Plaza): Point[] => DIRT_LOCAL.slice(0, DIRT_PILES).map((p) => siteToWorld(plaza, p));

/** 照通緝星數要掃幾秒（全部加起來）。 */
export const sweepTotal = (stars: number) => Math.max(SWEEP_MIN, EVADE_SECONDS[Math.min(stars, EVADE_SECONDS.length - 1)] ?? SWEEP_MIN);

export interface Cleaning {
  kind: SiteKind;
  tool: boolean; // 領了用具沒
  need: number; // 每一堆要掃幾秒
  swept: number[]; // 每一堆掃了幾秒（進度保留）
}

export const startCleaning = (kind: SiteKind, stars: number): Cleaning => ({ kind, tool: false, need: sweepTotal(stars) / DIRT_PILES, swept: Array(DIRT_PILES).fill(0) });

/** 掃第 i 堆 dt 秒；回傳新狀態與這堆是不是剛好掃完。 */
export function sweep(c: Cleaning, i: number, dt: number): { c: Cleaning; pileDone: boolean } {
  const before = c.swept[i] ?? 0;
  const swept = c.swept.map((s, k) => (k === i ? Math.min(c.need, s + dt) : s));
  return { c: { ...c, swept }, pileDone: before < c.need && swept[i]! >= c.need };
}

export const progress = (c: Cleaning) => c.swept.reduce((t, s) => t + s, 0) / (c.need * c.swept.length);
export const pilesLeft = (c: Cleaning) => c.swept.filter((s) => s < c.need).length;
export const finished = (c: Cleaning) => pilesLeft(c) === 0;

/** 最近一堆還沒掃完、在 DIRT_REACH 內的；沒有是 -1。 */
export function pileNear(spots: Point[], c: Cleaning, p: Point): number {
  let best = -1;
  let bd = DIRT_REACH;
  spots.forEach((s, i) => {
    const d = Math.hypot(s.x - p.x, s.z - p.z);
    if ((c.swept[i] ?? 0) < c.need && d <= bd) {
      best = i;
      bd = d;
    }
  });
  return best;
}

// NPC 的表情（使用者定的表）：被通緝進園區 😠、領走用具 😤、掃不到一半 🤨、過半 🙂、剩最後一堆 😌、掃完 😊、之後 🙏、掃到一半跑掉 😒
export type Mood = 'angry' | 'huff' | 'doubt' | 'ok' | 'relief' | 'happy' | 'pray' | 'meh';
export const MOOD_EMOJI: Record<Mood, string> = { angry: '😠', huff: '😤', doubt: '🤨', ok: '🙂', relief: '😌', happy: '😊', pray: '🙏', meh: '😒' };

/** 打掃中的表情（還沒掃完）。 */
export function cleaningMood(c: Cleaning): Mood {
  if (!c.tool) return 'angry';
  const p = progress(c);
  if (pilesLeft(c) === 1 && p > 0) return 'relief';
  if (p >= 0.5) return 'ok';
  return p > 0 ? 'doubt' : 'huff';
}

// 每座 NPC 在幾個時機說的話（沒列的時機只換表情）
type Line = 'enter' | 'tool' | 'half' | 'done' | 'quit';
const LINES: Record<SiteKind, Record<Line, string>> = {
  mazu: { enter: '又是你，把廟弄得亂七八糟！', tool: '掃乾淨再說。', half: '嗯，還算認真。', done: '媽祖會保佑你的。', quit: '還沒掃完呢。' },
  sansa: { enter: '施主，佛門清淨地，莫要帶著業障進來。', tool: '掃地即是修行。', half: '心靜了些。', done: '阿彌陀佛，放下了。', quit: '修行不可半途而廢。' },
  church: { enter: '孩子，你惹了麻煩吧？', tool: '先把這裡打掃乾淨，再來懺悔。', half: '做得很好。', done: '主原諒你了。', quit: '還沒結束喔。' },
  shrine: { enter: '請不要把穢氣帶進神域！', tool: '用竹耙把落葉掃乾淨。', half: '神明在看著呢。', done: '祓除乾淨了，請慢走。', quit: '還有落葉沒掃喔。' },
  pyramid: { enter: '法老的陵墓不容褻瀆！', tool: '把沙子刷乾淨。', half: '還不錯。', done: '法老寬恕你了。', quit: '還有沙子。' }
};
export const cleaningLine = (kind: SiteKind, when: Line) => LINES[kind][when];
