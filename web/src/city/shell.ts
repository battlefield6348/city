// 艦砲的彈道與海岸射程夾限（純函式）。落點最遠只到沙灘內緣，不進入陸地。
import { beachY, sandAt, SEA_DROP, shoreOf, type Beach } from './beach';
import type { Point } from './walk';
export const SHELL_ELEVATION = {min:8,max:65} as const;
export const SHELL_GRAVITY = 9.8;
export const SHELL_SPEED = 34;
export const SHELL_COOLDOWN = 3;
export const SHELL_BLAST = 5;
export const SHELL_SEA_Y = 0.06 - SEA_DROP;
export interface ShellPoint extends Point { y: number }
export interface ShellArc { from: ShellPoint; to: ShellPoint; seconds: number; vy: number; distance: number; clamped: boolean }
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
export function aimShell(from: ShellPoint, heading: number, elevation: number, beach: Beach): ShellArc {
  const angle = clamp(elevation, SHELL_ELEVATION.min, SHELL_ELEVATION.max) * Math.PI / 180;
  const vy = SHELL_SPEED * Math.sin(angle);
  const time = (vy + Math.sqrt(vy * vy + 2 * SHELL_GRAVITY * Math.max(0, from.y - SHELL_SEA_Y))) / SHELL_GRAVITY;
  const range = SHELL_SPEED * Math.cos(angle) * time;
  const dir = { x: Math.sin(heading), z: Math.cos(heading) };
  const point = (r: number) => ({ x: from.x + dir.x * r, z: from.z + dir.z * r });
  const allowed = (p: Point) => p.x * beach.out.x + p.z * beach.out.z >= sandAt(beach, -p.x * beach.out.z + p.z * beach.out.x) + 0.15;
  // 沿整條射線找第一次跨入陸地的地方；彎曲海岸可能在落點之前就橫過射線。
  let distance = range;
  for (let r = 0.5; r <= range + 0.5; r += 0.5) {
    const end = Math.min(r, range);
    if (allowed(point(end))) continue;
    let lo = Math.max(0, r - 0.5), hi = end;
    for (let i = 0; i < 24; i++) { const mid = (lo + hi) / 2; if (allowed(point(mid))) lo = mid; else hi = mid; }
    distance = lo;
    break;
  }
  const p = point(distance);
  const y = Math.max(SHELL_SEA_Y, beachY(beach, p) ?? SHELL_SEA_Y);
  // 射程被海岸夾短時，保持仰角、降低初速，仍是真正的拋物線並落在夾限點。
  const speed = Math.min(SHELL_SPEED, Math.sqrt(SHELL_GRAVITY * distance ** 2 / Math.max(0.001, 2 * Math.cos(angle) ** 2 * (distance * Math.tan(angle) + from.y - y))));
  const seconds = Math.max(0.1, distance / Math.max(0.01, speed * Math.cos(angle)));
  return { from: { ...from }, to: { ...p, y }, seconds, vy: (y - from.y + 0.5 * SHELL_GRAVITY * seconds ** 2) / seconds, distance, clamped: distance < range - 0.01 };
}
export function shellAt(arc: ShellArc, age: number): ShellPoint {
  const t = clamp(age, 0, arc.seconds), k = t / arc.seconds;
  return { x: arc.from.x + (arc.to.x - arc.from.x) * k, z: arc.from.z + (arc.to.z - arc.from.z) * k, y: arc.from.y + arc.vy * t - 0.5 * SHELL_GRAVITY * t * t };
}
export const shellInWater = (b: Beach, p: Point) => p.x * b.out.x + p.z * b.out.z >= shoreOf(b, p);
