// 可以開的小飛機（S40-3，使用者決定簡化街機式）：純函式，不碰 Three.js。
// W／S 油門（地上 S 是煞車）、A／D 轉彎（空中機身自動傾斜）、空白鍵拉起、Shift 壓低；
// 地上衝到 TAKEOFF_SPEED 以上拉起才離地；空中不會失速（速度最低 MIN_AIR）；碰到地面時往下掉太快或機身太斜就墜機，不然是降落。
import { KILL_SPEED, runOver, touchesCar, type Pose } from './drive';
import { PLAYER_RADIUS, type Box, type Point } from './walk';

export interface PlaneState {
  x: number;
  y: number; // 輪子底的世界高度
  z: number;
  heading: number; // 0 朝 +z（同車）
  pitch: number; // 機頭往上為正
  roll: number; // 往轉彎那邊傾（轉左為正）
  speed: number;
}
export interface PlaneInput {
  throttle: number; // 1 加速、-1 減速（地上是煞車）
  turn: number; // 1 往左（同車：heading 變大）、-1 往右
  climb: number; // 1 拉起、-1 壓低
}

export const TAKEOFF_SPEED = 14;
export const MAX_AIR = 30;
const MIN_AIR = 11; // 空中最低速度（不會失速）
const ACCEL = 6;
const BRAKE = 10;
const DRAG = 1;
const TAXI_TURN = 1.4; // 地上每秒轉幾弧度（速度到 4 以上）
const AIR_TURN = 0.9; // 空中最大轉彎（弧度／秒）
const MAX_PITCH = 0.4;
const MAX_ROLL = 0.6;
const ATTITUDE = 2.5; // 機頭、機身往目標轉的快慢（每秒）
export const CRASH_SINK = 5; // 碰地時往下超過這個速度就墜機：最慢速（MIN_AIR）按住 Shift 下來約 4.3 不會摔，全速衝下來約 12 會
export const CRASH_ROLL = 0.4; // 碰地時機身斜過這個就墜機
export const CRASH_SLOPE = 0.35; // 碰地時機頭前方 1 單位的地面往上升超過這個坡度（約 19°）就是撞進山坡、墜機（S143：原本平飛撞山只算下沉速度 0，被當成降落、貼著山坡滑上去）
export const MAX_ALT = 55; // 離腳下（含屋頂）最高；多人在線的高度上限 150（peers.ts 的 MAX_JUMP）是離地面算的，飛在高樓上方時別人那邊會被夾低

const toward = (cur: number, target: number, rate: number) => cur + (target - cur) * Math.min(1, rate);

/**
 * 走一步。floorAt 是這一點腳下的地面（含屋頂）；blocked(p, y) 是這個高度撞到建築；bounds 是能飛的範圍（出去就夾回來）。
 * crashed：撞到建築、或碰地太猛；落在地上時 landed。
 */
export function stepPlane(
  s: PlaneState,
  input: PlaneInput,
  dt: number,
  floorAt: (p: Point, y: number) => number,
  blocked: (p: Point, y: number) => boolean,
  bounds: Box
): { state: PlaneState; crashed: boolean } {
  const floor = floorAt(s, s.y);
  const grounded = s.y <= floor + 1e-3;
  let { speed, pitch, roll, heading } = s;
  // 油門：空中速度夾在 MIN_AIR～MAX_AIR，地上最低 0（倒退不行）
  if (input.throttle > 0) speed += ACCEL * dt;
  else if (input.throttle < 0) speed -= (grounded ? BRAKE : ACCEL) * dt;
  else speed -= DRAG * dt;
  speed = Math.min(MAX_AIR, Math.max(grounded ? 0 : MIN_AIR, speed));
  if (grounded) {
    heading += input.turn * TAXI_TURN * Math.min(1, speed / 4) * dt;
    roll = toward(roll, 0, ATTITUDE * dt);
    // 夠快了拉起就抬頭離地，不然機頭貼地
    pitch = toward(pitch, speed >= TAKEOFF_SPEED && input.climb > 0 ? MAX_PITCH : 0, ATTITUDE * dt);
  } else {
    roll = toward(roll, input.turn * MAX_ROLL, ATTITUDE * dt);
    heading += (roll / MAX_ROLL) * AIR_TURN * dt;
    pitch = toward(pitch, input.climb * MAX_PITCH, ATTITUDE * dt);
  }
  const horiz = speed * Math.cos(pitch);
  const next = {
    x: Math.min(Math.max(s.x + Math.sin(heading) * horiz * dt, bounds.minX), bounds.maxX),
    z: Math.min(Math.max(s.z + Math.cos(heading) * horiz * dt, bounds.minZ), bounds.maxZ)
  };
  let y = s.y + speed * Math.sin(pitch) * dt;
  const below = floorAt(next, s.y);
  y = Math.min(y, below + MAX_ALT);
  if (blocked(next, y)) return { state: { ...s, speed: 0 }, crashed: true };
  if (y <= below) {
    // 從空中碰到地面：太猛就墜機，不然落地（機頭、機身放平）
    const sink = (s.y - y) / dt;
    if (!grounded && (sink > CRASH_SINK || Math.abs(roll) > CRASH_ROLL)) return { state: { ...s, ...next, y: below, speed: 0 }, crashed: true };
    // 往前撞進往上升的地面（山坡）：量機頭前方 1 單位，用固定距離不用這格移動量——慢慢滑行時一格只走幾公分，人行道邊也會被當成懸崖
    const ahead = { x: next.x + Math.sin(heading), z: next.z + Math.cos(heading) };
    // 前方是建築（floorAt 含屋頂）不算：交給 blocked 撞樓，樓才會倒（S63）
    if (speed > 0.5 && floorAt(ahead, Math.max(y, below)) - below > CRASH_SLOPE && !blocked(ahead, below)) return { state: { ...s, ...next, y: below, speed: 0 }, crashed: true };
    return { state: { ...next, y: below, heading, pitch: Math.max(0, pitch), roll: grounded ? roll : 0, speed }, crashed: false };
  }
  return { state: { ...next, y, heading, pitch, roll, speed }, crashed: false };
}

// 撞人（S65）：機身當這個大小的長方形（全長 2.4、翼展約 3，翼尖細就不算）
export const PLANE_BODY = { len: 1.2, w: 1.2 };
const SWEEP_STEP = 0.5; // 掃過的路線每隔多遠檢查一次（比人寬）
export const SWEEP_MAX = 8; // 一格移動超過這個當成瞬移（剛出現、換人開），不掃

/**
 * 飛機這一格從 from 開到 to（機頭照 to），整段路線有沒有掃到人 p：速度（這格實際移動 ÷ 秒數）超過 KILL_SPEED 撞死，
 * 慢的推到機身側面外；沒掃到 null。只看這格停在哪一點的話，快的飛機一格就穿過人（別人的畫面每格只更新一次位置，瀏覽器實測抓到）。
 */
export function planeSweep(p: Point, from: Point, to: Pose, speed: number): { kill: boolean; push?: Point } | null {
  const len = Math.hypot(to.x - from.x, to.z - from.z);
  if (len > SWEEP_MAX) return null;
  const n = Math.max(1, Math.ceil(len / SWEEP_STEP));
  const body = to.body ?? PLANE_BODY;
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const at: Pose = { x: from.x + (to.x - from.x) * t, z: from.z + (to.z - from.z) * t, heading: to.heading, body };
    if (!touchesCar(p, at, PLAYER_RADIUS)) continue;
    if (speed > KILL_SPEED) return { kill: true };
    const f = { x: Math.sin(to.heading), z: Math.cos(to.heading) };
    return runOver(p, at, { x: f.x * Math.max(speed, 1e-3), z: f.z * Math.max(speed, 1e-3) }) ?? null;
  }
  return null;
}
