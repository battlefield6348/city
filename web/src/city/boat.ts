// 開船（S139，純函式；規格 docs/designs/2026-11-16-sea-extension.md §4.3）：照 drive.ts 的寫法，操作跟開車一樣（W/S 油門、A/D 轉向、空白鍵急轉）。
// 水上沒有路面摩擦：推力對抗跟速度成正比的水阻（放開油門滑很遠）、要有速度才轉得動、轉彎時船照原本的方向滑（側滑慢慢被水收掉＝慣性）；
// 只能待在海上（離海岸線 BOAT_SHALLOW 外，碰到岸照 scrape 沿岸滑），碰到碼頭、別艘船照 moveCar 沿邊滑或停。
// 起伏、搖晃只是畫面（bobbing），不影響物理。燃料（§4.4）之後加：stepBoat 的推力乘上 BoatInput.power（沒油時 0）就好，這裡先留著欄位。
import { shoreOf, type Beach } from './beach';
import { VEHICLE_HP } from './combat';
import { hitCar, moveCar, scrape, type Body, type Pose } from './drive';
import type { Box, Point } from './walk';

const clamp = (v: number, lo: number, hi: number) => Math.min(Math.max(v, lo), hi);

export type BoatKind = 'cruiser' | 'speedboat';
/** 線上同步用索引（`PeerWire.v`）；新種類只往後加。 */
export const BOAT_KINDS: BoatKind[] = ['cruiser', 'speedboat'];
/** 每個泊位是獨立船隻；保留舊的 0 郵輪、1 快艇編號。 */
export const BOAT_FLEET: BoatKind[] = ['cruiser', 'speedboat', 'cruiser', 'speedboat', 'speedboat'];

/** 一種船怎麼開。 */
export interface BoatHandling {
  body: Body; // 船身半長、半寬
  top: number; // 全油門最後會到的速度（推力 = 水阻）
  accel: number; // 起步加速度（停著時全油門）
  brake: number; // 往前開時按 S 的反推力；停下來後倒退的加速度也是它
  reverse: number; // 倒退最快
  turnRate: number; // 速度到 turnFull 以上時的轉向（弧度/秒）
  turnFull: number; // 低於這個速度轉得比較慢，停著不能轉
  grip: number; // 側滑每秒被水收掉幾成（小＝慣性大，轉彎時船身斜著滑）
  hp: number; // 火神機砲打幾下才爆（同 VEHICLE_HP 的算法）
}

// 郵輪：極速低、加速慢（到九成約 18 秒，放開油門滑約 20 單位）、轉彎半徑大（全速約 10 單位）、慣性大（側滑收得慢），比 air 還耐打
export const CRUISER: BoatHandling = { body: { len: 5.3, w: 1.15 }, top: 5, accel: 0.9, brake: 1.5, reverse: 1.7, turnRate: 0.3, turnFull: 1.5, grip: 0.8, hp: VEHICLE_HP.air * 2 };
// 快艇：極速約郵輪 2.8 倍（約時速 120 公里）、轉彎急、血量同車
export const SPEEDBOAT: BoatHandling = { body: { len: 0.8, w: 0.42 }, top: 14, accel: 4.5, brake: 5, reverse: 3.5, turnRate: 1.5, turnFull: 2.5, grip: 3, hp: VEHICLE_HP.car };
export const BOATS: Record<BoatKind, BoatHandling> = { cruiser: CRUISER, speedboat: SPEEDBOAT };

export const COAST_DRAG = 0.04; // 放開油門時除了水阻，每秒再少這麼多（最後真的停得下來）
export const SHARP_TURN = 1.8; // 空白鍵急轉：轉向是平常的幾倍
export const SHARP_GRIP = 0.4; // 急轉時側滑收回只剩幾成（甩尾）
export const SHARP_DRAG = 0.4; // 急轉時速度每秒少幾成
export const BOAT_SHALLOW = 2; // 船離海岸線至少多遠（再近就擱淺，照 scrape 沿岸滑）
export const BOAT_RANGE = 150; // 從海岸線往外最遠開到哪
export const BOAT_RETURN = 30; // 沒人開、不在碼頭旁停這麼久就回碼頭（同小飛機的 PLANE_RETURN）
export const BOAT_RESPAWN = 20; // 沉了幾秒後碼頭換一艘新的
export const BOARD_SPEED = 0.6; // 船速超過這個不能上下船

export interface BoatState {
  x: number;
  z: number;
  heading: number; // 0 朝 +z，同 drive.ts
  speed: number; // 往船頭為正，倒退為負
  slip: number; // 往船的左邊（heading 0 時是 +x）的側滑速度
}

export interface BoatInput {
  throttle: number; // 1 油門、-1 倒退
  steer: number; // 1 往左（往前開時船頭往 +x 偏）、-1 往右
  sharp?: boolean; // 空白鍵急轉
  power?: number; // 引擎出力 0～1（§4.4 燃料用：沒油時 0），沒給是 1
}

export interface BoatEnv {
  boxes: Box[]; // 擋船的方框（碼頭）
  bounds: Box; // 範圍
  others: Pose[]; // 別艘船
  afloat: (p: Point, heading: number, body: Body) => Point; // 推回海上（keepAfloat）
}

/** 船推回海上：離海岸線 BOAT_SHALLOW 加上船身往岸那邊伸出多少，以內就沿 out 推出去（沿岸方向不變）。 */
export function keepAfloat(b: Pick<Beach, 'shore' | 'out'>, p: Point, heading: number, body: Body): Point {
  const f = { x: Math.sin(heading), z: Math.cos(heading) };
  const along = Math.abs(f.x * b.out.x + f.z * b.out.z);
  const m = body.len * along + body.w * Math.sqrt(Math.max(0, 1 - along * along));
  const limit = shoreOf(b, p) + BOAT_SHALLOW + m;
  const d = p.x * b.out.x + p.z * b.out.z;
  return d < limit ? { x: p.x + b.out.x * (limit - d), z: p.z + b.out.z * (limit - d) } : p;
}

/** 船能開的範圍：走路範圍沿 out 往海伸到海岸線外 BOAT_RANGE。 */
export function boatBounds(area: Box, b: Pick<Beach, 'shore' | 'out'>, range = BOAT_RANGE): Box {
  const far = b.shore + range;
  const r = { ...area };
  if (b.out.x > 0) r.maxX = Math.max(r.maxX, far);
  else if (b.out.x < 0) r.minX = Math.min(r.minX, -far);
  else if (b.out.z > 0) r.maxZ = Math.max(r.maxZ, far);
  else r.minZ = Math.min(r.minZ, -far);
  return r;
}

/**
 * 開 dt 秒（場景切小步呼叫，同 driveCar）。回傳新狀態、撞到 others 的第幾艘（沒有是 null）、被擋掉的速度 impact。
 * 速度：推力（油門 × accel，倒退 × brake）減掉水阻 accel / top × 速度，全油門最後停在 top；放開油門只剩水阻加 COAST_DRAG。
 */
export function stepBoat(s: BoatState, input: BoatInput, dt: number, h: BoatHandling, env: BoatEnv): BoatState & { hit: number | null; impact: number } {
  const power = clamp(input.power ?? 1, 0, 1);
  const throttle = clamp(input.throttle, -1, 1) * power;
  const sharp = !!input.sharp;
  const k = h.accel / h.top;
  const thrust = throttle > 0 ? h.accel * throttle : throttle * h.brake;
  let speed = s.speed + (thrust - k * s.speed) * dt;
  if (!thrust) speed = Math.sign(speed) * Math.max(0, Math.abs(speed) - COAST_DRAG * dt);
  if (sharp) speed *= Math.max(0, 1 - SHARP_DRAG * dt);
  speed = Math.max(speed, -h.reverse);
  // 轉向照速度（停著不能轉、倒退時方向盤反過來）
  const steer = clamp(input.steer, -1, 1);
  const heading = s.heading + steer * h.turnRate * (sharp ? SHARP_TURN : 1) * clamp(speed / h.turnFull, -1, 1) * dt;
  // 慣性：船照原本的方向滑，船頭轉過去的部分變成側滑，再被水慢慢收掉
  const f0 = { x: Math.sin(s.heading), z: Math.cos(s.heading) };
  const vx = f0.x * speed + f0.z * s.slip;
  const vz = f0.z * speed - f0.x * s.slip;
  const f = { x: Math.sin(heading), z: Math.cos(heading) };
  const l = { x: f.z, z: -f.x };
  speed = vx * f.x + vz * f.z;
  let slip = (vx * l.x + vz * l.z) * Math.max(0, 1 - h.grip * (sharp ? SHARP_GRIP : 1) * dt);
  // 碰碼頭沿邊滑、碰別艘船停住；被擋掉的速度扣掉
  let p: Point = moveCar(s, (f.x * speed + l.x * slip) * dt, (f.z * speed + l.z * slip) * dt, heading, h.body, env.boxes, env.bounds);
  const hit = hitCar(s, { ...p, heading, body: h.body }, env.others);
  if (hit >= 0) p = { x: s.x, z: s.z };
  let impact = 0;
  if (dt > 0) {
    const ax = (p.x - s.x) / dt;
    const az = (p.z - s.z) / dt;
    const fwd = ax * f.x + az * f.z;
    const side = ax * l.x + az * l.z;
    if (Math.abs(fwd) < Math.abs(speed) - 1e-6) [impact, speed] = [Math.abs(speed - fwd), fwd];
    if (Math.abs(side) < Math.abs(slip) - 1e-6) [impact, slip] = [Math.max(impact, Math.abs(slip - side)), side];
  }
  let out: BoatState = { x: p.x, z: p.z, heading, speed, slip };
  // 碰到岸：推回海上，船頭轉成順著岸、速度只留順著走的那部分（同高架護欄 scrape）
  const q = env.afloat(p, heading, h.body);
  if (q.x !== p.x || q.z !== p.z) {
    const before = out.speed;
    out = { ...scrape(out, q), slip: slip * 0.5 };
    impact = Math.max(impact, Math.abs(before - out.speed));
  }
  return { ...out, hit: hit >= 0 ? hit : null, impact };
}

/** 點 p 離船身（旋轉長方形）多遠，碰到或在裡面是 0。 */
export function toBoat(p: Point, s: Pose, body: Body): number {
  const f = { x: Math.sin(s.heading), z: Math.cos(s.heading) };
  const dx = p.x - s.x;
  const dz = p.z - s.z;
  const a = Math.abs(dx * f.x + dz * f.z) - body.len;
  const b = Math.abs(dx * f.z - dz * f.x) - body.w;
  return Math.hypot(Math.max(0, a), Math.max(0, b));
}

/** 船上下起伏、前後俯仰（船頭往上為正）、左右搖晃（往左傾為正）：幾個 sin 疊起來，只是畫面。快艇高速時船頭抬起、偶爾跳浪。 */
export function bobbing(kind: BoatKind, t: number, speed: number, seed = 0): { y: number; pitch: number; roll: number } {
  const big = kind === 'cruiser';
  const v = clamp(Math.abs(speed) / BOATS[kind].top, 0, 1);
  const w = big ? 0.6 : 1;
  let y = (big ? 0.05 : 0.04) * Math.sin(1.1 * t * w + seed) + 0.02 * Math.sin(2.3 * t * w + seed * 1.7);
  let pitch = (big ? 0.008 : 0.025) * Math.sin(1.3 * t * w + seed * 0.6);
  const roll = (big ? 0.012 : 0.04) * Math.sin(0.9 * t * w + seed * 2.1) * (1 - 0.5 * v);
  if (!big) {
    pitch += 0.09 * v; // 高速船頭抬起來
    const hop = v > 0.6 ? Math.max(0, Math.sin(4.2 * t + seed)) ** 6 : 0; // 跳浪：浪頭那一下往上彈
    y += hop * 0.18 * v;
    pitch += hop * 0.06;
  }
  return { y, pitch, roll };
}

export const WAKE_LIFE = 1.6; // 尾浪一團留幾秒
export const WAKE_EVERY = 0.07; // 快艇多久冒一團（照速度比例，慢的冒得少）

/** 尾浪一團的大小與亮度：一冒出來就往外擴散、淡掉。 */
export function wakePuff(age: number): { scale: number; fade: number } {
  const k = clamp(age / WAKE_LIFE, 0, 1);
  return { scale: 0.35 + 1.4 * k, fade: (1 - k) * (1 - k) };
}
