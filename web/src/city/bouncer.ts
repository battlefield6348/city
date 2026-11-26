// 夜店 OFFICE 門口的保鏢與 18+ 年齡確認（S195，純函式）：職場反差彩蛋，不是真的年齡驗證。
// 保鏢站在門口左右；第一次要進門問年齡，選「否」（或手機設定未滿 18）就被保鏢推倒在門外，坐一下再自己爬起來。
import type { OfficeSite } from './office';
import type { Point } from './walk';

/** 年齡確認的三種狀態：沒確認、已滿 18、未滿 18。後端存 adult／minor／null。 */
export type AgeGate = 'unknown' | 'adult' | 'minor';
export function parseAgeGate(v: unknown): AgeGate {
  return v === 'adult' || v === 'minor' ? v : 'unknown';
}
/** 存回後端的值（unknown 存 null）。 */
export const ageGateWire = (g: AgeGate): 'adult' | 'minor' | null => (g === 'unknown' ? null : g);

export const BOUNCER_SIDE = 0.66; // 離門中線左右多遠（門口紅龍柱在 ±0.45，站在柱子外側）
export const BOUNCER_OUT = 0.12; // 站在門外多遠：貼著牆、在紅龍柱起點（門外 0.15）之前
export const BOUNCER_LOOK = 3; // 玩家在這距離內保鏢轉頭盯著看

/** 兩個保鏢站哪：0 左（面向外看的左手邊）、1 右；面向外（heading 同 drive.ts，0 朝 +z）。 */
export function bouncerPosts(site: OfficeSite): Array<Point & { heading: number }> {
  const heading = Math.atan2(site.out.x, site.out.z);
  // 面向 out 時左手邊是 (out.z, −out.x)（heading 0 朝 +z、左手是 +x）
  const left = { x: site.out.z, z: -site.out.x };
  return [1, -1].map((s) => ({
    x: site.at.x + site.out.x * BOUNCER_OUT + left.x * BOUNCER_SIDE * s,
    z: site.at.z + site.out.z * BOUNCER_OUT + left.z * BOUNCER_SIDE * s,
    heading,
  }));
}

// 推人的時間軸（秒）：保鏢轉身跨步 → 接觸（CONTACT）→ 玩家往後踉蹌（STAGGER）→ 跌坐地上（DOWN）→ 自己爬起來（GETUP）→ 恢復操作（PUSH_SECONDS）
export const CONTACT = 0.45;
export const STAGGER = 0.95;
export const DOWN = 1.75;
export const GETUP = 2.35;
export const PUSH_SECONDS = 3;
export const PUSH_BACK = 1.1; // 玩家總共往後退多遠
export const STEP_IN = 0.2; // 保鏢往玩家跨多遠（跨太多會穿過紅龍柱的繩子）
export const PUSH_REARM = 1.5; // 爬起來後至少等這麼久、而且要先離開門口，才會再被擋（不會無限推倒）

export type PushedPose = 'idle' | 'fall' | 'knock' | 'getup';

/** 某個時間點：保鏢跨出去多少（0～1）、手推出去多少（0～1）、轉向玩家多少（0～1），玩家退了幾成、什麼動作。 */
export function pushAt(t: number): { step: number; shove: number; turn: number; back: number; pose: PushedPose } {
  const ease = (x: number) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));
  const turn = ease(t / 0.25) * (1 - ease((t - 1.6) / 0.5));
  // 跨步：0.15～0.45 跨出去，1.3～1.9 退回原位
  const step = ease((t - 0.15) / 0.3) * (1 - ease((t - 1.3) / 0.6));
  // 推：手 0.25～0.45 伸出、接觸後停一下、0.8～1.1 收回
  const shove = ease((t - 0.25) / 0.2) * (1 - ease((t - 0.8) / 0.3));
  // 玩家：接觸後踉蹌往後退（先快後慢），跌坐時再滑一點
  const k = t <= CONTACT ? 0 : Math.min(1, (t - CONTACT) / (DOWN - CONTACT));
  const back = 1 - (1 - k) * (1 - k);
  const pose: PushedPose = t < CONTACT ? 'idle' : t < STAGGER ? 'fall' : t < GETUP ? 'knock' : t < PUSH_SECONDS - 0.05 ? 'getup' : 'idle';
  return { step, shove, turn, back, pose };
}

/** 拒絕進入時保鏢隨機說一句（輔助效果，主角是推倒動畫）。 */
export const BOUNCER_LINES = ['未成年禁止上班。', '等你長大就知道了。', '小朋友，好好珍惜你的暑假。', '這裡不是遊樂場，是辦公室。'] as const;
export function bouncerLine(seed: number): string {
  return BOUNCER_LINES[Math.abs(Math.floor(seed)) % BOUNCER_LINES.length]!;
}

/** 挑哪個保鏢出手：離玩家近的那個；忙著（別人正在被他推）就換另一個，兩個都忙回 null（先擋著）。 */
export function pickBouncer(posts: Point[], p: Point, busy: ReadonlySet<number>): number | null {
  const order = posts.map((q, i) => ({ i, d: Math.hypot(q.x - p.x, q.z - p.z) })).sort((a, b) => a.d - b.d);
  return order.find((o) => !busy.has(o.i))?.i ?? null;
}

/** 線上格式（狀態的 ob）：[哪個保鏢, 推了幾毫秒]；別人照這個在自己畫面上播同一段保鏢動作。 */
export type ShoveWire = [number, number];
export function packShove(side: number, ageMs: number): ShoveWire {
  return [side, Math.round(ageMs)];
}
export function parseShove(v: unknown): { side: number; age: number } | null {
  if (!Array.isArray(v) || v.length !== 2) return null;
  const [side, age] = v;
  if ((side !== 0 && side !== 1) || typeof age !== 'number' || !Number.isFinite(age) || age < 0 || age > PUSH_SECONDS * 1000) return null;
  return { side, age: age / 1000 };
}
