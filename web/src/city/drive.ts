import { moveWithin, type Box, type Point } from './walk';

// 開車的移動：純函式，不碰 Three.js。油門、煞車／倒車、轉向；撞建築沿牆滑（跟行走同一套方框，只是半徑換成車的），
// 撞到別的車就停。heading 0 朝 +z，跟 traffic.ts 的 carPose 一樣。

// shortcut: 車身用圓近似（車長約 1.2、寬約 0.6），正面撞牆時車頭會略伸進牆；要準就改成旋轉方框
export const CAR_RADIUS = 0.55;
export const MAX_SPEED = 14; // 單位/秒，比跑步（10）快
export const REVERSE_SPEED = 3;
const ACCEL = 8;
const BRAKE = 16;
const DRAG = 4; // 放開油門時每秒少多少
const TURN_RATE = 2.2; // 弧度/秒（速度到 TURN_FULL 以上）
const TURN_FULL = 3; // 低於這個速度轉得比較慢，停著不能原地轉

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

/** 開 dt 秒。boxes 是加上 CAR_RADIUS 的擋路方框；others 是別的車的中心（兩車中心近於 2 × CAR_RADIUS 就不再靠近）。 */
export function drive(s: DriveState, input: DriveInput, dt: number, boxes: Box[], bounds: Box, others: Point[]): DriveState {
  let speed = s.speed;
  if (input.throttle > 0) speed = speed < 0 ? Math.min(0, speed + BRAKE * dt) : Math.min(MAX_SPEED, speed + ACCEL * dt);
  else if (input.throttle < 0) speed = speed > 0 ? Math.max(0, speed - BRAKE * dt) : Math.max(-REVERSE_SPEED, speed - ACCEL * dt);
  else speed = Math.sign(speed) * Math.max(0, Math.abs(speed) - DRAG * dt);
  // 倒車時 speed 是負的，方向盤自然反過來
  const heading = s.heading + input.steer * TURN_RATE * dt * clamp(speed / TURN_FULL, -1, 1);
  const f = { x: Math.sin(heading), z: Math.cos(heading) };
  let p = moveWithin(s, f.x * speed * dt, f.z * speed * dt, boxes, bounds);
  p = stopAtCars(s, p, others, 2 * CAR_RADIUS);
  // 被擋住時速度只剩實際沿車頭方向走的那部分：正面撞到歸零，斜著擦牆變慢
  if (dt > 0) {
    const actual = ((p.x - s.x) * f.x + (p.z - s.z) * f.z) / dt;
    if (Math.abs(actual) < Math.abs(speed)) speed = actual;
  }
  return { x: p.x, z: p.z, heading, speed };
}

/** 從 from 移到 to 會撞進別的車（中心近於 reach 而且還在靠近）就留在 from；往遠離的方向走得開。開車、走路共用。 */
export function stopAtCars(from: Point, to: Point, cars: Point[], reach: number): Point {
  const dist = (q: Point, o: Point) => Math.hypot(q.x - o.x, q.z - o.z);
  return cars.some((o) => dist(to, o) < reach && dist(to, o) < dist(from, o)) ? { x: from.x, z: from.z } : to;
}

/** 停著的車擋人：以車身中心為準的方框（radius 是人的半徑）。 */
export function carBox(p: Point, radius: number): Box {
  const h = CAR_RADIUS + radius;
  return { minX: p.x - h, maxX: p.x + h, minZ: p.z - h, maxZ: p.z + h };
}
