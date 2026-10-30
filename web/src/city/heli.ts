// 直升機（S35，使用者要求：全城最高那棟的樓頂改停機坪，先只當載具移動）：每格的移動與降落（純函式，不碰 Three.js）。
// 單位同場景：1 單位 ≈ 3.75 公尺；y 是機身底（起落架）的世界高度。
import type { Box, Point } from './walk';

export const HELI_SPEED = 10; // 最快往前多快（約時速 135 公里）
const HELI_BACK = 0.4; // 往後飛只有往前的幾成
const HELI_ACCEL = 1.2; // 速度往目標靠的快慢（每秒；越大越靈敏）
const YAW_RATE = 1.4; // 轉向多快（弧度／秒）
const CLIMB = 3; // 上升、下降多快
export const MAX_ALT = 30; // 最高飛到多高（約 110 公尺）
export const LAND_GAP = 0.03; // 離腳下的地面或屋頂多近算著陸
export const AUTO_SINK = 1.5; // 沒人開時慢慢降落的速度

export interface HeliState extends Point {
  y: number;
  heading: number; // 0 朝 +z，同車
  vx: number;
  vz: number;
}

export interface HeliInput {
  throttle: number; // 1 往前、-1 往後
  yaw: number; // 1 往左轉（heading 變大）、-1 往右
  lift: number; // 1 上升、-1 下降
}

/** 腳下（機身範圍內）最高的地面或屋頂高度，由場景照建築給。 */
export type FloorAt = (p: Point) => number;

/** 有沒有停在地面或屋頂上。 */
export const grounded = (s: HeliState, floorAt: FloorAt) => s.y - floorAt(s) < LAND_GAP;

/**
 * 飛 dt 秒：水平速度往「機頭方向 × 油門」平滑靠近、轉向照 yaw、高度照 lift 直接升降；
 * 停在地上時不能平移也不能轉（要先升空），往下最多到腳下的地面或屋頂（降落在屋頂上就停在屋頂）；
 * 往旁邊會撞進比自己高的建築時那一步不動、水平速度歸零；夾在 bounds 與 MAX_ALT 裡。
 */
export function stepHeli(s: HeliState, input: HeliInput, dt: number, floorAt: FloorAt, bounds: Box): HeliState {
  let y = Math.min(MAX_ALT, s.y + input.lift * CLIMB * dt);
  y = Math.max(y, floorAt(s));
  const onGround = y - floorAt(s) < LAND_GAP;
  if (onGround) return { ...s, y, vx: 0, vz: 0 };
  const heading = s.heading + input.yaw * YAW_RATE * dt;
  const speed = input.throttle * HELI_SPEED * (input.throttle < 0 ? HELI_BACK : 1);
  const k = Math.min(1, HELI_ACCEL * dt);
  let vx = s.vx + (Math.sin(heading) * speed - s.vx) * k;
  let vz = s.vz + (Math.cos(heading) * speed - s.vz) * k;
  let x = Math.min(bounds.maxX, Math.max(bounds.minX, s.x + vx * dt));
  let z = Math.min(bounds.maxZ, Math.max(bounds.minZ, s.z + vz * dt));
  if (floorAt({ x, z }) > y + LAND_GAP) {
    // 前面的建築比自己高：停在原地（不穿牆），之後往上飛過去
    [x, z, vx, vz] = [s.x, s.z, 0, 0];
  }
  return { x, y, z, heading, vx, vz };
}
