// 頂樓跳傘（S35）：哪些建築能上頂樓、站在哪棟門口、自由落體與開傘的每格計算（純函式，不碰 Three.js）。
// 單位同場景：1 單位 ≈ 3.75 公尺，y 是腳底的世界高度。
import type { Building, CityLayout } from './layout';
import { DOOR_DIR, FLOOR_HEIGHT, doorSide } from './model';
import type { Point } from './walk';

export const TOWER_FLOORS = 10; // 蓋好這麼多層才能上頂樓（使用者決定）
const DOOR_RANGE = 0.6; // 離門口多近算站在門口（約 2 公尺）

const FALL_GRAVITY = 2.2; // 約 8 m/s²，比真實慢一點：10 層樓掉到底約 2.7 秒（使用者要約 2 秒反應時間）
export const CHUTE_SINK = 1.1; // 開傘後往下約 4 m/s
export const GLIDE_SPEED = 2.2; // 開傘後往前約時速 30 公里；W 快一半、S 剩四成
const CHUTE_DRAG = 4; // 開傘後速度往目標靠的快慢（每秒）
const LEAP_OUT = 0.8; // 跳下時往前推出去的速度
const LEAP_UP = 0.6;
const SAFE_LANDING = 2; // 落地時往下的速度超過這個就摔死（約 7.5 m/s）

export const canClimb = (b: Building) => b.builtFloors >= TOWER_FLOORS;

/** 頂樓離街區面的高度：蓋好的樓層 × 層高（跟建築模型一樣，藍圖樓層不算）。 */
export const roofHeight = (b: Building) => b.builtFloors * FLOOR_HEIGHT;

/** 門在哪、往外是哪個方向；不在街區裡的建築當門朝南。 */
export function door(b: Building, layout: CityLayout): { at: Point; out: Point } {
  const d = layout.districts.find((x) => x.key === b.districtKey);
  const out = DOOR_DIR[d ? doorSide(b, d) : 's'];
  return { at: { x: b.x + (out.x * b.size) / 2, z: b.z + (out.z * b.size) / 2 }, out };
}

/** 站在哪棟能上頂樓的建築門口；都不是時 null。 */
export function towerAt(p: Point, layout: CityLayout): Building | null {
  let best: Building | null = null;
  let bestDist = DOOR_RANGE;
  for (const b of layout.buildings) {
    if (!canClimb(b)) continue;
    const { at } = door(b, layout);
    const dist = Math.hypot(p.x - at.x, p.z - at.z);
    if (dist < bestDist) {
      best = b;
      bestDist = dist;
    }
  }
  return best;
}

export interface Fall {
  x: number;
  z: number;
  y: number;
  vx: number;
  vz: number;
  vy: number;
  chute: boolean;
}

/** 從頂樓往 heading（0 是 +z）那邊跳下。 */
export function leap(from: Point & { y: number }, heading: number): Fall {
  return { ...from, vx: Math.sin(heading) * LEAP_OUT, vz: Math.cos(heading) * LEAP_OUT, vy: LEAP_UP, chute: false };
}

/**
 * 算一格：沒開傘時只受重力、水平速度不變；開傘後往下的速度靠向 CHUTE_SINK、水平速度靠向面對的方向 × 滑翔速度。
 * throttle：1 是 W（加速）、−1 是 S（減速）。撞牆由呼叫端處理。
 */
export function stepFall(f: Fall, input: { heading: number; throttle: number }, dt: number): Fall {
  let { vx, vz, vy } = f;
  if (!f.chute) vy -= FALL_GRAVITY * dt;
  else {
    const k = 1 - Math.exp(-CHUTE_DRAG * dt);
    const speed = GLIDE_SPEED * (input.throttle > 0 ? 1.5 : input.throttle < 0 ? 0.4 : 1);
    vx += (Math.sin(input.heading) * speed - vx) * k;
    vz += (Math.cos(input.heading) * speed - vz) * k;
    vy += (-CHUTE_SINK - vy) * k;
  }
  return { ...f, vx, vz, vy, x: f.x + vx * dt, z: f.z + vz * dt, y: f.y + vy * dt };
}

/** 落地那格往下的速度夠慢才活著。 */
export const landsAlive = (f: Fall) => -f.vy <= SAFE_LANDING;
