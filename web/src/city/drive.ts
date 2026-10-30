import { moveWithin, PLAYER_RADIUS, type Box, type Point } from './walk';

// 開車的移動：純函式，不碰 Three.js。油門、煞車／倒車、轉向、手煞車側滑；撞建築沿牆滑（跟行走同一套方框，只是半徑換成車的），
// 撞到別的車就停並回報撞到哪一台（場景用 knock 把它撞開、slide 讓它滑）。heading 0 朝 +z，跟 traffic.ts 的 carPose 一樣。

// shortcut: 車身用圓近似（車長約 1.2、寬約 0.6），正面撞牆時車頭會略伸進牆；要準就改成旋轉方框
export const CAR_RADIUS = 0.55;
export const MAX_SPEED = 14; // 單位/秒，比跑步（10）快
export const REVERSE_SPEED = 3;
const ACCEL = 5; // 起步的加速度；越快加得越慢（S33：像真的車慢慢起步，0 到最高速約 5 秒）
const ACCEL_FADE = 0.05; // 每單位車速少幾成加速度
const BRAKE = 16;
const DRAG = 4; // 放開油門時每秒少多少
const TURN_RATE = 2.2; // 弧度/秒（速度到 TURN_FULL 以上）
const TURN_FULL = 3; // 低於這個速度轉得比較慢，停著不能原地轉
export const KILL_SPEED = 1.5; // 撞到人時車速超過這個會撞死（約 20 公里/時；S33 使用者決定慢的只推開）
const CAR_HALF_LEN = 0.6; // 車身長約 1.2、寬約 0.6（車撞人時用旋轉長方形，比圓準）
const CAR_HALF_W = 0.3;
const KNOCK = 0.5; // 被撞的車拿到撞上時車速的幾成（兩台車差不多重，大約平分；0.9 時最高速撞上去會滑約 50 公尺，使用者回報太遠）
const KNOCK_SPIN = 0.5; // 偏離車頭方向撞時轉多快（乘上被撞的速度）
const FRICTION = 10; // 滑行每秒少多少速度（輪胎磨地面：最高速撞上去約滑 9 公尺、時速 80 公里約 2 公尺）
const SPIN_DRAG = 3; // 轉速每秒少幾成
const HANDBRAKE = 7; // 拉手煞車時車速每秒少多少（不吃油門）
const DRIFT_TURN = 1.6; // 拉手煞車時轉向是平常的幾倍
const GRIP = 10; // 側滑速度每秒收回幾成（沒拉手煞車，很快拉正）
const DRIFT_GRIP = 1.2; // 拉手煞車時側滑速度每秒收回幾成

export interface DriveState {
  x: number;
  z: number;
  heading: number;
  speed: number; // 往車頭方向為正，倒車為負
  slip: number; // 側滑速度：往車的左邊（heading 0 時是 +x）為正
  // 拉手煞車那一刻是往前（1）還是倒車（-1），放開前方向盤都照這個方向轉；沒拉時沒有
  drift?: 1 | -1;
}

export interface DriveInput {
  throttle: number; // 1 油門、-1 煞車／倒車
  steer: number; // 1 往左（往前開時車頭往 +x 偏）、-1 往右
  handbrake?: boolean;
}

const clamp = (v: number, lo: number, hi: number) => Math.min(Math.max(v, lo), hi);

/** 被撞開、正在滑的車：速度（單位/秒）與轉速（弧度/秒）。 */
export interface Slide {
  vx: number;
  vz: number;
  spin: number;
}

/** 開 dt 秒；hit 是這格撞到 others 裡的哪一台（沒撞到是 null）。boxes 是加上 CAR_RADIUS 的擋路方框；others 是別的車的中心（兩車中心近於 2 × CAR_RADIUS 就不再靠近）。 */
export function drive(
  s: DriveState,
  input: DriveInput,
  dt: number,
  boxes: Box[],
  bounds: Box,
  others: Point[]
): DriveState & { hit: number | null } {
  const handbrake = !!input.handbrake;
  let speed = s.speed;
  if (handbrake) speed = Math.sign(speed) * Math.max(0, Math.abs(speed) - HANDBRAKE * dt);
  else if (input.throttle > 0) speed = speed < 0 ? Math.min(0, speed + BRAKE * dt) : Math.min(MAX_SPEED, speed + ACCEL * (1 - ACCEL_FADE * speed) * dt);
  else if (input.throttle < 0) speed = speed > 0 ? Math.max(0, speed - BRAKE * dt) : Math.max(-REVERSE_SPEED, speed - ACCEL * dt);
  else speed = Math.sign(speed) * Math.max(0, Math.abs(speed) - DRAG * dt);
  // 倒車時 speed 是負的，方向盤自然反過來；側滑中車身打橫、往前的速度很小，轉向改看整體速度。
  // 甩尾時方向照拉手煞車那一刻記下的 drift：車身轉過 90 度後 speed 變負，跟著 speed 的正負會把方向盤反過來，車頭每格左右抖
  const drift = handbrake ? (s.drift ?? (s.speed < 0 ? -1 : 1)) : undefined;
  const turnSpeed = drift ? drift * Math.hypot(speed, s.slip) : speed;
  const heading = s.heading + input.steer * TURN_RATE * (handbrake ? DRIFT_TURN : 1) * dt * clamp(turnSpeed / TURN_FULL, -1, 1);
  let slip = s.slip;
  if (handbrake) {
    // 後輪鎖死：車照原本的方向滑，車身轉過去的那部分變成側滑
    const vx = Math.sin(s.heading) * speed + Math.cos(s.heading) * slip;
    const vz = Math.cos(s.heading) * speed - Math.sin(s.heading) * slip;
    speed = vx * Math.sin(heading) + vz * Math.cos(heading);
    slip = (vx * Math.cos(heading) - vz * Math.sin(heading)) * Math.max(0, 1 - DRIFT_GRIP * dt);
  } else slip *= Math.max(0, 1 - GRIP * dt);
  const f = { x: Math.sin(heading), z: Math.cos(heading) };
  const l = { x: f.z, z: -f.x };
  let p = moveWithin(s, (f.x * speed + l.x * slip) * dt, (f.z * speed + l.z * slip) * dt, boxes, bounds);
  const hit = hitCar(s, p, others, 2 * CAR_RADIUS);
  if (hit >= 0) p = { x: s.x, z: s.z };
  // 被擋住時只剩實際走得出去的那部分：正面撞到歸零，斜著擦牆變慢；側滑撞牆一樣
  if (dt > 0) {
    const ax = (p.x - s.x) / dt;
    const az = (p.z - s.z) / dt;
    const forward = ax * f.x + az * f.z;
    const side = ax * l.x + az * l.z;
    if (Math.abs(forward) < Math.abs(speed)) speed = forward;
    if (Math.abs(side) < Math.abs(slip)) slip = side;
  }
  return { x: p.x, z: p.z, heading, speed, slip, ...(drift && { drift }), hit: hit >= 0 ? hit : null };
}

/** 撞上 o 那台車時它拿到的速度：沿兩車中心連線、加上一半車頭（倒車是車尾）方向；偏離車頭方向撞會轉，車頭往被推開的那一側甩。 */
export function knock(s: DriveState, o: Point): Slide {
  const f = { x: Math.sin(s.heading), z: Math.cos(s.heading) };
  const back = s.speed < 0 ? -1 : 1;
  // 實際行進方向（往前加側滑；S30 使用者決定打橫滑過去也照這個撞開），沒在動時當成車頭（倒車是車尾）方向
  const vx = f.x * s.speed + f.z * s.slip;
  const vz = f.z * s.speed - f.x * s.slip;
  const speed = Math.hypot(vx, vz);
  const t = speed ? { x: vx / speed, z: vz / speed } : { x: f.x * back, z: f.z * back };
  const len = Math.hypot(o.x - s.x, o.z - s.z) || 1;
  const n = { x: (o.x - s.x) / len, z: (o.z - s.z) / len };
  const dx = n.x + t.x * 0.5;
  const dz = n.z + t.z * 0.5;
  const d = Math.hypot(dx, dz) || 1;
  const v = speed * KNOCK;
  // 撞點在它中心往 −n 的地方，力朝 u：力矩 = r × F，heading 往 +x 轉為正（審查抓到一開始算反，車頭甩回你的路線上）。
  // u 乘回 back：沒側滑時 u 就是車頭方向，倒車撞的轉向跟 S29 一樣
  const u = { x: t.x * back, z: t.z * back };
  return { vx: (dx / d) * v, vz: (dz / d) * v, spin: (u.z * n.x - u.x * n.z) * v * KNOCK_SPIN };
}

/** 又被撞到一次時用哪個滑行速度：原本在滑而且比較快就照舊（你追上去再撞一次不會讓它急停；KNOCK 0.5 時你和它一樣快，一定會追上）。 */
export function stronger(cur: Slide | undefined, next: Slide): Slide {
  return cur && Math.hypot(cur.vx, cur.vz) >= Math.hypot(next.vx, next.vz) ? cur : next;
}

/** 被撞開的車滑 dt 秒：摩擦減速、邊滑邊轉；撞到建築沿牆滑（被擋的那個方向速度歸零），撞到別的車就停。 */
export function slide(
  p: { x: number; z: number; heading: number },
  v: Slide,
  dt: number,
  boxes: Box[],
  bounds: Box,
  others: Point[]
): { pose: { x: number; z: number; heading: number }; v: Slide } {
  const speed = Math.hypot(v.vx, v.vz);
  const k = speed > 0 ? Math.max(0, speed - FRICTION * dt) / speed : 0;
  let vx = v.vx * k;
  let vz = v.vz * k;
  const to = stopAtCars(p, moveWithin(p, vx * dt, vz * dt, boxes, bounds), others, 2 * CAR_RADIUS);
  if (dt > 0) {
    if (Math.abs((to.x - p.x) / dt) < Math.abs(vx)) vx = (to.x - p.x) / dt;
    if (Math.abs((to.z - p.z) / dt) < Math.abs(vz)) vz = (to.z - p.z) / dt;
  }
  // 停下來就不再轉；轉速太小直接歸零，才停得下來
  let spin = vx || vz ? v.spin * Math.max(0, 1 - SPIN_DRAG * dt) : 0;
  if (Math.abs(spin) < 0.05) spin = 0;
  return { pose: { x: to.x, z: to.z, heading: p.heading + spin * dt }, v: { vx, vz, spin } };
}

/**
 * 車撞人（S33）：人（半徑 PLAYER_RADIUS 的圓）碰到車身（旋轉的長方形）時，車往人衝過來的速度（vel 投影到車中心→人）
 * 超過 KILL_SPEED 撞死——是車撞人才算，自己跑去撞側面、車尾不會死（使用者回報）；其他碰到的把人推到車身側面外；
 * 沒碰到或車停著回 null。vel 是車實際移動的速度（被撞開滑行的車不一定朝車頭方向）。
 */
export function runOver(p: Point, car: { x: number; z: number; heading: number }, vel: Point): { kill: boolean; push?: Point } | null {
  if (!vel.x && !vel.z) return null;
  const f = { x: Math.sin(car.heading), z: Math.cos(car.heading) };
  const l = { x: f.z, z: -f.x };
  const dx = p.x - car.x;
  const dz = p.z - car.z;
  const a = dx * f.x + dz * f.z;
  const b = dx * l.x + dz * l.z;
  const ha = CAR_HALF_LEN + PLAYER_RADIUS;
  const hb = CAR_HALF_W + PLAYER_RADIUS;
  if (Math.abs(a) >= ha || Math.abs(b) >= hb) return null;
  const dist = Math.hypot(dx, dz);
  const toward = dist > 1e-6 ? (vel.x * dx + vel.z * dz) / dist : Math.hypot(vel.x, vel.z);
  if (toward > KILL_SPEED) return { kill: true };
  // 一律往車側推（使用者決定：慢的把人推開、人活下來；往前推的話會被車一路推著加速到撞死）
  const nb = (b < 0 ? -1 : 1) * (hb + 0.01);
  return { kill: false, push: { x: car.x + f.x * a + l.x * nb, z: car.z + f.z * a + l.z * nb } };
}

/** 從 from 移到 to 會撞進別的車（中心近於 reach 而且還在靠近）就留在 from；往遠離的方向走得開。開車、走路共用。 */
export function stopAtCars(from: Point, to: Point, cars: Point[], reach: number): Point {
  return hitCar(from, to, cars, reach) >= 0 ? { x: from.x, z: from.z } : to;
}

// 從 from 移到 to 撞進哪一台（中心近於 reach 而且還在靠近），沒有回 −1
function hitCar(from: Point, to: Point, cars: Point[], reach: number): number {
  const dist = (q: Point, o: Point) => Math.hypot(q.x - o.x, q.z - o.z);
  return cars.findIndex((o) => dist(to, o) < reach && dist(to, o) < dist(from, o));
}

/** 停著的車擋人：以車身中心為準的方框（radius 是人的半徑）。 */
export function carBox(p: Point, radius: number): Box {
  const h = CAR_RADIUS + radius;
  return { minX: p.x - h, maxX: p.x + h, minZ: p.z - h, maxZ: p.z + h };
}
