// 境外客機（S40，使用者決定：照時間表起降、大家看到一樣，只能看）：純函式。照電腦時間算（同紅綠燈），每架一個 CYCLE 秒的循環：
// 從跑道 a 那頭的遠方下滑降落 → 減速滑到跑道中間 → 滑行道 → 停機位停一陣子 → 滑到跑道 a 頭等一下 → 起飛往 b 那頭爬升飛走。兩架錯開半個循環。
import { GATE_U, RUNWAY_LENGTH, RUNWAY_U, TAXI_U, type Airport } from './airport';
import type { Point } from './walk';

export interface AirlinerPose {
  x: number;
  y: number;
  z: number;
  heading: number; // 0 朝 +z（同車）
  pitch: number; // 機頭往上為正
}

export const CYCLE = 120;
export const AIRLINERS = 2;
const APPROACH = 22; // 下滑幾秒
const FAR = 170; // 從跑道頭外面多遠開始下滑
const START_Y = 20;
const ROLL = 8; // 落地減速幾秒
const TAXI_SPEED = 3.5;
const PARK = 25; // 停機位停多久
const HOLD = 6; // 在跑道頭等多久才起飛：等另一架落地滑出跑道（不等的話滑跑時撞上還沒離開的那架，測試抓到）
const TAKEOFF = 12; // 起飛滑跑幾秒（照等加速度算）
const CLIMB = 15; // 爬升飛走幾秒

// 照距離沿折線走：回位置與方向
function alongPath(pts: Point[], d: number): { p: Point; dir: Point } {
  for (let i = 0; i + 1 < pts.length; i++) {
    const a = pts[i]!;
    const b = pts[i + 1]!;
    const l = Math.hypot(b.x - a.x, b.z - a.z);
    if (d <= l || i + 2 === pts.length) {
      const f = l ? Math.min(1, d / l) : 0;
      return { p: { x: a.x + (b.x - a.x) * f, z: a.z + (b.z - a.z) * f }, dir: { x: (b.x - a.x) / (l || 1), z: (b.z - a.z) / (l || 1) } };
    }
    d -= l;
  }
  return { p: pts[0]!, dir: { x: 0, z: 1 } };
}
const pathLength = (pts: Point[]) => pts.reduce((s, p, i) => (i ? s + Math.hypot(p.x - pts[i - 1]!.x, p.z - pts[i - 1]!.z) : 0), 0);
const pose = (p: Point, dir: Point, y = 0, pitch = 0): AirlinerPose => ({ x: p.x, z: p.z, y, heading: Math.atan2(dir.x, dir.z), pitch });

/** 第 i 架在電腦時間 t（秒）的樣子；不在畫面裡（循環最後飛遠了）回 null。 */
export function airlinerAt(ap: Airport, i: number, t: number): AirlinerPose | null {
  const half = RUNWAY_LENGTH / 2;
  const W = (u: number, v: number) => ap.world(ap.u0 + u, v);
  const gv = i % 2 ? 15 : -15;
  const landV = -half + 20; // 落地點離跑道頭遠一點：等著起飛的那架在跑道頭（測試抓到兩架翅膀差點碰到）
  const exitV = 0;
  const taxiIn = [W(RUNWAY_U, exitV), W(TAXI_U, exitV), W(TAXI_U, gv), W(GATE_U, gv)];
  const taxiOut = [W(GATE_U, gv), W(TAXI_U, gv), W(TAXI_U, -half + 1.5), W(RUNWAY_U, -half + 1.5), W(RUNWAY_U, -half + 3)];
  const tIn = pathLength(taxiIn) / TAXI_SPEED;
  const tOut = pathLength(taxiOut) / TAXI_SPEED;
  let s = (((t / CYCLE + i / AIRLINERS) % 1) + 1) % 1 * CYCLE;
  const runway = (v: number) => W(RUNWAY_U, v);
  const fwd = (() => {
    const a = runway(0);
    const b = runway(1);
    return { x: b.x - a.x, z: b.z - a.z };
  })();
  // 下滑：從跑道頭外面 FAR、高 START_Y 等速直線到落地點
  if (s < APPROACH) {
    const f = s / APPROACH;
    return pose(runway(landV - FAR * (1 - f)), fwd, START_Y * (1 - f), 0.06);
  }
  s -= APPROACH;
  // 落地減速：等減速到滑行速度，停在跑道中間的出口
  if (s < ROLL) {
    const dist = exitV - landV;
    const f = s / ROLL;
    return pose(runway(landV + dist * (1 - (1 - f) * (1 - f))), fwd);
  }
  s -= ROLL;
  if (s < tIn) return (({ p, dir }) => pose(p, dir))(alongPath(taxiIn, s * TAXI_SPEED));
  s -= tIn;
  if (s < PARK) return pose(ap.world(ap.u0 + GATE_U, gv), { x: ap.world(ap.u0 + GATE_U - 1, gv).x - ap.world(ap.u0 + GATE_U, gv).x, z: ap.world(ap.u0 + GATE_U - 1, gv).z - ap.world(ap.u0 + GATE_U, gv).z });
  s -= PARK;
  if (s < tOut) return (({ p, dir }) => pose(p, dir))(alongPath(taxiOut, s * TAXI_SPEED));
  s -= tOut;
  if (s < HOLD) return pose(taxiOut[taxiOut.length - 1]!, fwd);
  s -= HOLD;
  // 起飛：從跑道頭等加速滑跑到 b 那頭前 10，最後三成時間抬頭離地
  const startV = -half + 3;
  const runLen = half - 10 - startV;
  if (s < TAKEOFF) {
    const f = s / TAKEOFF;
    const lift = Math.max(0, (f - 0.75) / 0.25);
    return pose(runway(startV + runLen * f * f), fwd, lift * lift * 1.5, lift * 0.15);
  }
  s -= TAKEOFF;
  if (s < CLIMB) {
    const f = s / CLIMB;
    const speed = (2 * runLen) / TAKEOFF; // 滑跑結束時的速度
    return pose(runway(half - 10 + speed * s), fwd, 1.5 + f * 28, 0.15);
  }
  return null; // 這一圈剩下的時間在遠方，等下一圈從另一頭下滑進來
}
