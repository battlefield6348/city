// 巨人身邊飛來飛去的鉤索兵（S197，純函式）：城裡有巨人時（自己變的、別人變的、電腦叫的），從玩家身邊冒出一小隊穿披風的 NPC，
// 用鉤索在巨人身上與四周建築之間來回盪（2026-11-26 使用者：只在巨人跟周邊建築之間飛、不攻擊巨人，巨人的爆炸炸得死他們）。
// 飛行沿用玩家鉤索的 stepOdm（往釘點拉、繩子只收不放），釘點輪流換：巨人身上 → 附近建築 → 巨人身上……
// 只是畫面，每台電腦各自算（不同步、不擋人車、打不到）。
import { ODM_GRAVITY, stepOdm } from './odm';

type V3 = { x: number; y: number; z: number };

export const SCOUT_COUNT = 6; // 每隻巨人身邊幾個
export const SCOUT_AREA = 26; // 巨人中心多遠內的建築拿來當釘點
export const SCOUT_HOLD = 3.5; // 同一個釘點最多盪幾秒就換
export const SCOUT_ARRIVE = 2.6; // 離釘點這麼近就換下一個
export const SCOUT_LIFT = 0.4; // 離地至少多高（太低就往上噴氣）
export const SCOUT_DEAD_KEEP = 4; // 被炸死後屍體留幾秒
export const SCOUT_RESPAWN = 8; // 死掉幾秒後從玩家身邊補一個
const GAS_UP = 1; // 太低時往上噴氣的方向分量（stepOdm 的 gas 乘 ODM_GAS）

/** 巨人：腳底中心、高、身體圓柱半徑（都已經乘上長大的倍率）。 */
export interface TitanFrame { x: number; y: number; z: number; height: number; radius: number }

export interface Scout {
  id: number;
  pos: V3; // 腰的位置
  vel: V3;
  rope: number;
  // 釘點：巨人身上記角度與高度比例（巨人會走，每步照它重算）；建築記世界座標
  hook: { titan: true; ang: number; h: number } | { titan: false; at: V3 } | null;
  hold: number;
  dead: number | null; // 死了幾秒；活著 null
}

/** 從 origin（玩家身邊）冒出一隊：散開一點、先往上往巨人那邊彈出去。rand 回 0～1。 */
export function spawnScouts(origin: V3, titan: TitanFrame, count: number, firstId: number, rand: () => number): Scout[] {
  return Array.from({ length: count }, (_, i) => spawnScout(origin, titan, firstId + i, rand));
}

export function spawnScout(origin: V3, titan: TitanFrame, id: number, rand: () => number): Scout {
  const a = rand() * Math.PI * 2;
  const d = 1 + rand() * 2;
  const pos = { x: origin.x + Math.cos(a) * d, y: origin.y + 0.3, z: origin.z + Math.sin(a) * d };
  const tx = titan.x - pos.x, tz = titan.z - pos.z;
  const len = Math.hypot(tx, tz) || 1;
  return { id, pos, vel: { x: (tx / len) * 6, y: 7 + rand() * 3, z: (tz / len) * 6 }, rope: Infinity, hook: null, hold: 0, dead: null };
}

/** 巨人身上的釘點換成世界座標：角度 ang 那一面的表面、高度比例 h。 */
export function titanPoint(t: TitanFrame, ang: number, h: number): V3 {
  return { x: t.x + Math.cos(ang) * t.radius, y: t.y + t.height * h, z: t.z + Math.sin(ang) * t.radius };
}

export function hookPoint(s: Scout, t: TitanFrame): V3 | null {
  if (!s.hook) return null;
  return s.hook.titan ? titanPoint(t, s.hook.ang, s.hook.h) : s.hook.at;
}

/**
 * 換下一個釘點：剛從巨人身上來就去建築（spots 是附近建築朝巨人那面的點，沒有就繞到巨人另一面），剛從建築來就回巨人身上。
 * 巨人身上挑離自己近的那半邊（不會穿過身體盪到背面）、高度 0.35～0.85。
 */
export function nextHook(s: Scout, t: TitanFrame, spots: V3[], rand: () => number): Scout['hook'] {
  const fromTitan = s.hook?.titan ?? false;
  if (fromTitan && spots.length) return { titan: false, at: spots[Math.floor(rand() * spots.length)]! };
  const mine = Math.atan2(s.pos.z - t.z, s.pos.x - t.x);
  const swing = fromTitan ? Math.PI * (0.5 + rand() * 0.5) * (rand() < 0.5 ? -1 : 1) : (rand() - 0.5) * Math.PI * 0.8; // 沒建築可去就繞到側面
  return { titan: true, ang: mine + swing, h: 0.35 + rand() * 0.5 };
}

/** 一步：活著的照鉤索飛、到了或盪太久換釘點、太低往上噴、不穿進巨人身體；死了的照重力掉到 floor。 */
export function stepScout(s: Scout, t: TitanFrame, spots: V3[], floor: number, dt: number, rand: () => number) {
  if (s.dead !== null) {
    s.dead += dt;
    if (s.pos.y > floor) {
      s.vel.y -= ODM_GRAVITY * dt;
      for (const k of ['x', 'y', 'z'] as const) s.pos[k] += s.vel[k] * dt;
    }
    if (s.pos.y <= floor) { s.pos.y = floor; s.vel = { x: 0, y: 0, z: 0 }; }
    return;
  }
  s.hold += dt;
  let at = hookPoint(s, t);
  if (!at || s.hold > SCOUT_HOLD || Math.hypot(at.x - s.pos.x, at.y - s.pos.y, at.z - s.pos.z) < SCOUT_ARRIVE) {
    s.hook = nextHook(s, t, spots, rand);
    s.hold = 0;
    at = hookPoint(s, t)!;
    s.rope = Math.hypot(at.x - s.pos.x, at.y - s.pos.y, at.z - s.pos.z);
  }
  const low = s.pos.y < floor + SCOUT_LIFT + 1;
  const r = stepOdm(s.pos, s.vel, at, s.rope, { steer: null, reel: true, gas: low ? { x: 0, y: GAS_UP, z: 0 } : null }, dt);
  s.pos = r.pos; s.vel = r.vel; s.rope = r.rope;
  if (s.pos.y < floor + SCOUT_LIFT) { s.pos.y = floor + SCOUT_LIFT; s.vel.y = Math.max(s.vel.y, 0); }
  // 巨人身體是直立圓柱：推到表面外、往裡的速度消掉
  const dx = s.pos.x - t.x, dz = s.pos.z - t.z, d = Math.hypot(dx, dz);
  const R = t.radius * 0.9;
  if (d < R && s.pos.y < t.y + t.height) {
    const nx = d > 1e-6 ? dx / d : 1, nz = d > 1e-6 ? dz / d : 0;
    s.pos.x = t.x + nx * R; s.pos.z = t.z + nz * R;
    const inward = s.vel.x * nx + s.vel.z * nz;
    if (inward < 0) { s.vel.x -= nx * inward; s.vel.z -= nz * inward; }
  }
}

/** 巨人的爆炸：半徑 r 內活著的全倒，往外彈飛；回傳倒了幾個。 */
export function blastScouts(scouts: Scout[], at: V3, r: number) {
  let n = 0;
  for (const s of scouts) {
    if (s.dead !== null) continue;
    const dx = s.pos.x - at.x, dz = s.pos.z - at.z, d = Math.hypot(dx, dz);
    if (d > r) continue;
    s.dead = 0;
    s.hook = null;
    const k = d > 1e-6 ? 8 / d : 0;
    s.vel = { x: dx * k, y: 6, z: dz * k };
    n++;
  }
  return n;
}
