import { moveWithin, type Box, type Point } from './walk';

// 開車的移動：純函式，不碰 Three.js。油門、煞車／倒車、轉向；撞建築沿牆滑（跟行走同一套方框，只是半徑換成車的），
// 撞到別的車就停並回報撞到哪一台（場景用 knock 把它撞開、slide 讓它滑）。heading 0 朝 +z，跟 traffic.ts 的 carPose 一樣。

// shortcut: 車身用圓近似（車長約 1.2、寬約 0.6），正面撞牆時車頭會略伸進牆；要準就改成旋轉方框
export const CAR_RADIUS = 0.55;
export const MAX_SPEED = 14; // 單位/秒，比跑步（10）快
export const REVERSE_SPEED = 3;
const ACCEL = 8;
const BRAKE = 16;
const DRAG = 4; // 放開油門時每秒少多少
const TURN_RATE = 2.2; // 弧度/秒（速度到 TURN_FULL 以上）
const TURN_FULL = 3; // 低於這個速度轉得比較慢，停著不能原地轉
const KNOCK = 0.9; // 被撞的車拿到撞上時車速的幾成
const KNOCK_SPIN = 0.5; // 偏離車頭方向撞時轉多快（乘上被撞的速度）
const FRICTION = 6; // 滑行每秒少多少速度
const SPIN_DRAG = 3; // 轉速每秒少幾成

export interface DriveState {
  x: number;
  z: number;
  heading: number;
  speed: number; // 往車頭方向為正，倒車為負
}

export interface DriveInput {
  throttle: number; // 1 油門、-1 煞車／倒車
  steer: number; // 1 往左（往前開時車頭往 +x 偏）、-1 往右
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
  let speed = s.speed;
  if (input.throttle > 0) speed = speed < 0 ? Math.min(0, speed + BRAKE * dt) : Math.min(MAX_SPEED, speed + ACCEL * dt);
  else if (input.throttle < 0) speed = speed > 0 ? Math.max(0, speed - BRAKE * dt) : Math.max(-REVERSE_SPEED, speed - ACCEL * dt);
  else speed = Math.sign(speed) * Math.max(0, Math.abs(speed) - DRAG * dt);
  // 倒車時 speed 是負的，方向盤自然反過來
  const heading = s.heading + input.steer * TURN_RATE * dt * clamp(speed / TURN_FULL, -1, 1);
  const f = { x: Math.sin(heading), z: Math.cos(heading) };
  let p = moveWithin(s, f.x * speed * dt, f.z * speed * dt, boxes, bounds);
  const hit = hitCar(s, p, others, 2 * CAR_RADIUS);
  if (hit >= 0) p = { x: s.x, z: s.z };
  // 被擋住時速度只剩實際沿車頭方向走的那部分：正面撞到歸零，斜著擦牆變慢
  if (dt > 0) {
    const actual = ((p.x - s.x) * f.x + (p.z - s.z) * f.z) / dt;
    if (Math.abs(actual) < Math.abs(speed)) speed = actual;
  }
  return { x: p.x, z: p.z, heading, speed, hit: hit >= 0 ? hit : null };
}

/** 撞上 o 那台車時它拿到的速度：沿兩車中心連線、加上一半車頭（倒車是車尾）方向；偏離車頭方向撞會轉，車頭往被推開的那一側甩。 */
export function knock(s: DriveState, o: Point): Slide {
  const f = { x: Math.sin(s.heading), z: Math.cos(s.heading) };
  const back = s.speed < 0 ? -1 : 1;
  const len = Math.hypot(o.x - s.x, o.z - s.z) || 1;
  const n = { x: (o.x - s.x) / len, z: (o.z - s.z) / len };
  const dx = n.x + f.x * back * 0.5;
  const dz = n.z + f.z * back * 0.5;
  const d = Math.hypot(dx, dz) || 1;
  const v = Math.abs(s.speed) * KNOCK;
  // 撞點在它中心往 −n 的地方，力朝 f：力矩 = r × F，heading 往 +x 轉為正（審查抓到一開始算反，車頭甩回你的路線上）
  return { vx: (dx / d) * v, vz: (dz / d) * v, spin: (f.z * n.x - f.x * n.z) * v * KNOCK_SPIN };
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
