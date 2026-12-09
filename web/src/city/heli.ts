// 直升機（S35，使用者要求：全城最高那棟樓頂改停機坪，先只當載具移動）：每格的移動、碰撞與墜機（純函式，不碰 Three.js）。
// 單位同場景：1 單位 ≈ 3.75 公尺；y 是機身底（輪子底）的世界高度。
import type { Box, Point } from './walk';

export const HELI_SPEED = 10; // 最快往前多快（約時速 135 公里）
const HELI_BACK = 0.4; // 往後飛只有往前的幾成
const HELI_ACCEL = 1.2; // 速度往目標靠的快慢（每秒；越大越靈敏）
const YAW_RATE = 1.4; // 轉向多快（弧度／秒）
export const HELI_CLIMB = 3; // 上升、下降多快
export const MAX_ALT = 30; // 離腳下（地面或屋頂）最高飛到多高（約 110 公尺）
export const LAND_GAP = 0.03; // 離腳下的地面或屋頂多近算著陸
const GRAVITY = 3; // 沒人開時往下掉的加速度（比跳傘的重力大一點：直升機重）
const AIR_DRAG = 0.3; // 沒人開時水平速度每秒少幾成
export const CRASH_SPEED = 1.2; // 沒人開掉到地上時往下的速度超過這個就墜毀（約 4.5 m/s）
const BOUNCE = 0.4; // 撞到東西時速度反彈剩幾成
const KNOCK_SPIN = 0.5; // 撞上去的速度 × 這個 = 機身被撞得打轉多快（弧度／秒）
const KNOCK_ROLL = 0.08; // 撞上去的速度 × 這個 = 機身晃多大（弧度）
const SPIN_RECOVER = 1.5; // 有人開時打轉每秒收回幾成（沒人開時只收一半）
const ROLL_RECOVER = 2.5; // 機身晃每秒收回幾成

export interface HeliState extends Point {
  y: number;
  heading: number; // 0 朝 +z，同車
  vx: number;
  vz: number;
  vy: number; // 往上為正（沒人開往下掉時才有）
  spin: number; // 被撞得打轉（弧度／秒，疊在操縱的轉向上）
  roll: number; // 被撞得晃（弧度，畫機身用；正的往左傾）
}

export interface HeliInput {
  throttle: number; // 1 往前、-1 往後
  yaw: number; // 1 往左轉（heading 變大）、-1 往右
  lift: number; // 1 上升、-1 下降
}

/** 腳下（機身範圍內）最高的地面或屋頂高度，由場景照建築給。 */
export type FloorAt = (p: Point) => number;
/** 機頭朝 heading、機身中心在 (p, y) 時會不會撞到東西（比自己高的建築、路燈桿、樹）；場景照機頭、機身、機尾幾個點算。 */
export type Blocked = (p: Point, y: number, heading: number) => boolean;

/** 有沒有停在地面或屋頂上。 */
export const grounded = (s: HeliState, floorAt: FloorAt) => s.y - floorAt(s) < LAND_GAP;

export interface HeliStep {
  state: HeliState;
  hit: number; // 這格撞到東西的速度（0 是沒撞到）
  crashed: boolean; // 沒人開掉到地上太快：墜毀
}

/**
 * 飛 dt 秒。input 是 null 時沒人開：受重力往下掉、水平速度慢慢變小，掉到地上太快就墜毀。
 * 有人開：水平速度往「機頭方向 × 油門」平滑靠近、轉向照 yaw、高度照 lift 直接升降；停在地上時不能平移也不能轉（要先升空）。
 * 都一樣：往下最多到腳下的地面或屋頂；這一步會撞到東西時不動、速度反彈、機身被撞得打轉與晃（照撞上去的速度），
 * 之後慢慢收回；夾在 bounds 裡，離腳下最多 MAX_ALT。
 */
export function stepHeli(s: HeliState, input: HeliInput | null, dt: number, floorAt: FloorAt, blocked: Blocked, bounds: Box): HeliStep {
  const recover = (v: number, rate: number) => v * Math.max(0, 1 - rate * dt);
  let { vx, vz, vy, heading } = s;
  const floor = floorAt(s);
  if (input) {
    vy = input.lift * HELI_CLIMB;
    if (s.y + vy * dt - floor < LAND_GAP && vy <= 0) {
      return { state: { ...s, y: floor, vx: 0, vz: 0, vy: 0, spin: 0, roll: recover(s.roll, ROLL_RECOVER) }, hit: 0, crashed: false };
    }
    const speed = input.throttle * HELI_SPEED * (input.throttle < 0 ? HELI_BACK : 1);
    const k = Math.min(1, HELI_ACCEL * dt);
    heading += input.yaw * YAW_RATE * dt;
    vx += (Math.sin(heading) * speed - vx) * k;
    vz += (Math.cos(heading) * speed - vz) * k;
  } else {
    if (s.y - floor < LAND_GAP && vy <= 0) return { state: { ...s, y: floor, vx: 0, vz: 0, vy: 0, spin: 0, roll: 0 }, hit: 0, crashed: false };
    vy -= GRAVITY * dt;
    vx = recover(vx, AIR_DRAG);
    vz = recover(vz, AIR_DRAG);
  }
  heading += s.spin * dt;
  let spin = recover(s.spin, input ? SPIN_RECOVER : SPIN_RECOVER / 2);
  let roll = recover(s.roll, ROLL_RECOVER);
  // 上限從腳下（含屋頂）算：停機坪在 50 層的頂樓時，從地面算的上限比屋頂還低，飛不起來（2026-11-04 使用者回報）。
  // 超過上限只是不能再往上，不往下壓（飛離高樓時不會突然掉一截）
  const ceil = floor + MAX_ALT;
  let y = s.y + vy * dt;
  if (y >= ceil) {
    y = Math.max(ceil, Math.min(y, s.y));
    vy = Math.min(vy, 0);
  }
  let x = Math.min(bounds.maxX, Math.max(bounds.minX, s.x + vx * dt));
  let z = Math.min(bounds.maxZ, Math.max(bounds.minZ, s.z + vz * dt));
  let hit = 0;
  if (blocked({ x, z }, y, heading)) {
    // 撞上去：停在原地、速度反彈，照撞上去的速度打轉、晃（往哪邊轉看撞的方向在機頭的哪一側）
    hit = Math.hypot(vx, vz);
    const side = Math.sign(vx * Math.cos(heading) - vz * Math.sin(heading)) || 1;
    spin += side * hit * KNOCK_SPIN;
    roll += side * hit * KNOCK_ROLL;
    [x, z, vx, vz] = [s.x, s.z, -vx * BOUNCE, -vz * BOUNCE];
  }
  const ground = floorAt({ x, z });
  let crashed = false;
  if (y <= ground) {
    crashed = !input && -vy > CRASH_SPEED;
    y = ground;
    vy = 0;
  }
  return { state: { x, y, z, heading, vx, vz, vy, spin, roll }, hit, crashed };
}
