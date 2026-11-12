// 鎖定與追蹤彈（2026-11-12 使用者要求：武器都是直線的不好瞄準，戰鬥機鎖地面的人車、地面火箭筒鎖天上的戰鬥機；純函式）
// 準心對著同一個目標 LOCK_SECONDS 才鎖上，換目標或離開就從頭算；鎖上後發射的飛彈每秒最多轉 MISSILE_TURN 追過去（不是瞬間轉向）

type V3 = { x: number; y: number; z: number };

export const LOCK_SECONDS = 1.5; // 使用者：一秒太快改兩秒，之後又改 1.5 秒
// 3D：目標離準心射線幾弧度內開始鎖（約 15°）；鎖著的那個在 LOCK_HOLD（約 25°）內都不放（使用者：要準心一直瞄著太嚴苛，飛機也在動，大概附近就好）
export const LOCK_ANGLE = 0.26;
export const LOCK_HOLD = 0.44;
export const LOCK_RANGE = 120; // 戰鬥機鎖得到多遠；火箭筒照它自己的射程（場景給 range），超出就鎖不到、鎖著的也會掉
export const MISSILE_SPEED = 40; // 比戰鬥機最快的 30 快，追得上
export const MISSILE_TURN = 2.5; // 每秒最多轉幾弧度（轉彎半徑約 16）
export const MISSILE_RANGE = 240; // 鎖定飛彈最多飛多遠（約 6 秒）
export const MISSILE_HIT = 1.2; // 離目標中心這麼近就炸
export const MISSILE_BOOST = 6; // 出手後先直直往前飛這麼遠才開始轉（使用者：先從飛機往前飛出再轉彎）

export interface Lock { key: string | null; t: number }
export const NO_LOCK: Lock = { key: null, t: 0 };

/**
 * 準心（射線，dir 單位向量）要鎖誰：正在鎖的 keep 還在 LOCK_HOLD 內就繼續鎖它（附近有更靠準心的也不換，不然兩台車並排時一直換、永遠鎖不上）；
 * 不然挑 LOCK_ANGLE、range 內離準心最近的；沒有是 null。
 */
export function pickTarget(origin: V3, dir: V3, list: { key: string; at: V3 }[], keep: string | null = null, range = LOCK_RANGE): string | null {
  const angle = (at: V3) => {
    const v = { x: at.x - origin.x, y: at.y - origin.y, z: at.z - origin.z };
    const d = Math.hypot(v.x, v.y, v.z);
    return d < 1e-6 || d > range ? Infinity : Math.acos(Math.max(-1, Math.min(1, (v.x * dir.x + v.y * dir.y + v.z * dir.z) / d)));
  };
  const held = keep === null ? undefined : list.find((t) => t.key === keep);
  if (held && angle(held.at) < LOCK_HOLD) return keep;
  let best: string | null = null;
  let bestA = LOCK_ANGLE;
  for (const { key, at } of list) {
    const a = angle(at);
    if (a < bestA) [best, bestA] = [key, a];
  }
  return best;
}

/**
 * 近炸引信：這一步從 pos 沿 dir（單位向量）飛 far 的路上，離目標最近那點在 MISSILE_HIT 內就回那點離 pos 多遠，不然 null。
 * 只看這格結束的位置的話，一格飛好幾單位（掉格時 dt 0.1 就是 4）會從目標旁邊擦過去（瀏覽器實測追警用直升機擦身而過）
 */
export function fuse(pos: V3, dir: V3, far: number, target: V3): number | null {
  const s = Math.max(0, Math.min(far, (target.x - pos.x) * dir.x + (target.y - pos.y) * dir.y + (target.z - pos.z) * dir.z));
  return Math.hypot(pos.x + dir.x * s - target.x, pos.y + dir.y * s - target.y, pos.z + dir.z * s - target.z) < MISSILE_HIT ? s : null;
}

/** 這格準心對著 key：同一個就累計，換了或沒有就從頭算。 */
export function stepLock(lock: Lock, key: string | null, dt: number): Lock {
  if (key === null) return NO_LOCK;
  return key === lock.key ? { key, t: lock.t + dt } : { key, t: 0 };
}

export const isLocked = (l: Lock) => l.key !== null && l.t >= LOCK_SECONDS;

/** 飛彈方向（單位向量）往目標轉，這格最多轉 MISSILE_TURN × dt；回傳新的單位向量。 */
export function steer(dir: V3, pos: V3, target: V3, dt: number): V3 {
  const w = { x: target.x - pos.x, y: target.y - pos.y, z: target.z - pos.z };
  const len = Math.hypot(w.x, w.y, w.z);
  if (len < 1e-6) return dir;
  const want = { x: w.x / len, y: w.y / len, z: w.z / len };
  const cos = Math.max(-1, Math.min(1, dir.x * want.x + dir.y * want.y + dir.z * want.z));
  const a = Math.acos(cos);
  const max = MISSILE_TURN * dt;
  if (a <= max) return want;
  // 在 dir 與 want 張成的平面上轉 max（正後方時 sin a 是 0，隨便挑一個垂直方向轉）
  let p = { x: want.x - dir.x * cos, y: want.y - dir.y * cos, z: want.z - dir.z * cos };
  let pl = Math.hypot(p.x, p.y, p.z);
  if (pl < 1e-6) [p, pl] = [Math.abs(dir.y) < 0.9 ? { x: -dir.z, y: 0, z: dir.x } : { x: 1, y: 0, z: 0 }, 1];
  const [c, s] = [Math.cos(max), Math.sin(max) / Math.hypot(p.x, p.y, p.z)];
  const out = { x: dir.x * c + p.x * s, y: dir.y * c + p.y * s, z: dir.z * c + p.z * s };
  const ol = Math.hypot(out.x, out.y, out.z);
  return { x: out.x / ol, y: out.y / ol, z: out.z / ol };
}

// 被鎖定警告（2026-11-12 使用者要求，只要畫面不要聲音）：開火的人狀態帶 lw: [[被鎖的連線編號, 等級], …]，
// 被鎖的人照最高的等級顯示：1 鎖定中、2 已鎖定、3 飛彈來襲。沒在鎖就不帶，收到不帶的那則就是解除
export type LockWarn = 0 | 1 | 2 | 3;
export type LockWire = [number, LockWarn][];
const MAX_LOCK_WIRE = 4;

/** 別人送的 lw（不可信）裡打給 me 的最高等級；沒有是 0。 */
export function parseLockWarn(data: unknown, me: number): LockWarn {
  const lw = (data as { lw?: unknown } | null)?.lw;
  if (!Array.isArray(lw)) return 0;
  let max: LockWarn = 0;
  for (const w of lw.slice(0, MAX_LOCK_WIRE)) {
    if (!Array.isArray(w) || w[0] !== me || ![1, 2, 3].includes(w[1])) continue;
    max = Math.max(max, w[1]) as LockWarn;
  }
  return max;
}

/** 照被鎖的人合併成線上格式（同一個人取最高），最多 MAX_LOCK_WIRE 個；空的回 null（不帶）。 */
export function packLockWarn(list: [number, LockWarn][]): LockWire | null {
  const best = new Map<number, LockWarn>();
  for (const [to, lv] of list) if (lv > (best.get(to) ?? 0)) best.set(to, lv);
  return best.size ? [...best].slice(0, MAX_LOCK_WIRE) : null;
}
