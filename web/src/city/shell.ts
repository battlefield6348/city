// 艦砲的彈道（純函式）：照拋物線飛，落點是彈道第一次碰到地面、屋頂或海面的地方。
// S146 使用者決定拿掉海邊延伸規格 D4（原本落點夾在沙灘內緣、打不進陸地，看起來像空氣牆）：陸地、碼頭、基地、城裡都打得到，撞到山、建築先炸。
import { SEA_DROP, shoreOf, type Beach } from './beach';
import type { Point } from './walk';
export const SHELL_ELEVATION = {min:-15,max:45} as const; // 照準心自動算仰角：近的砲口往下壓，只用低弧那一段（45° 是最遠）
export const SHELL_GRAVITY = 9.8;
export const SHELL_SPEED = 34; // 小船（郵輪、快艇）的船砲：最遠約 118
export const WARSHIP_SHELL_SPEED = 60; // 軍艦主砲（2026-11-17 使用者要大幅加大射程）：最遠 v²/g 約 367，約小船的 3 倍
export const SHELL_COOLDOWN = 3;
export const SHELL_BLAST = 5;
export const SHELL_SEA_Y = 0.06 - SEA_DROP;
const STEP = 0.25; // 沿彈道每走這麼遠（水平）量一次地面
const MAX_SECONDS = 20; // 飛這麼久還沒落地（打出地圖外）就停在那裡
export interface ShellPoint extends Point { y: number }
export interface ShellArc { from: ShellPoint; to: ShellPoint; seconds: number; vy: number; distance: number }
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
/** floor(p, y)：p 那裡、在高度 y 往下看到的面（地面、屋頂；海上是海面）。 */
export function aimShell(from: ShellPoint, heading: number, elevation: number, floor: (p: Point, y: number) => number, speed = SHELL_SPEED): ShellArc {
  const angle = clamp(elevation, SHELL_ELEVATION.min, SHELL_ELEVATION.max) * Math.PI / 180;
  const vh = speed * Math.cos(angle);
  const vy = speed * Math.sin(angle);
  const dir = { x: Math.sin(heading), z: Math.cos(heading) };
  const at = (t: number): ShellPoint => ({ x: from.x + dir.x * vh * t, z: from.z + dir.z * vh * t, y: from.y + vy * t - 0.5 * SHELL_GRAVITY * t * t });
  const below = (t: number) => { const q = at(t); return q.y <= floor(q, q.y); };
  const dt = STEP * (speed / SHELL_SPEED) / vh; // 射得越遠量得越疏，每發量的次數差不多
  let hit = MAX_SECONDS;
  for (let t = dt; t <= MAX_SECONDS; t += dt) {
    if (!below(t)) continue;
    let lo = t - dt, hi = t;
    for (let i = 0; i < 20; i++) { const mid = (lo + hi) / 2; if (below(mid)) hi = mid; else lo = mid; }
    hit = hi;
    break;
  }
  const to = at(hit);
  return { from: { ...from }, to, seconds: hit, vy, distance: vh * hit };
}
export function shellAt(arc: ShellArc, age: number): ShellPoint {
  const t = clamp(age, 0, arc.seconds), k = t / arc.seconds;
  return { x: arc.from.x + (arc.to.x - arc.from.x) * k, z: arc.from.z + (arc.to.z - arc.from.z) * k, y: arc.from.y + arc.vy * t - 0.5 * SHELL_GRAVITY * t * t };
}
export const shellInWater = (b: Beach, p: Point) => p.x * b.out.x + p.z * b.out.z >= shoreOf(b, p);

/** 準心對到 target：回朝向與仰角（低弧）。瞄準不看沿途碰撞，實際彈道才會被地形、屋頂提前擋下。 */
export function aimAt(from: ShellPoint, target: Point, speed = SHELL_SPEED): { heading: number; elevation: number } {
  const heading = Math.atan2(target.x - from.x, target.z - from.z);
  const want = Math.hypot(target.x - from.x, target.z - from.z);
  const targetPlane = () => SHELL_SEA_Y;
  let lo: number = SHELL_ELEVATION.min, hi: number = SHELL_ELEVATION.max;
  if (aimShell(from, heading, lo, targetPlane, speed).distance >= want) return { heading, elevation: lo };
  for (let i = 0; i < 20; i++) { const mid = (lo + hi) / 2; if (aimShell(from, heading, mid, targetPlane, speed).distance < want) lo = mid; else hi = mid; }
  return { heading, elevation: hi };
}
