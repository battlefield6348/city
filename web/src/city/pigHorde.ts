// 病毒豬感染的豬群（2026-12-01 使用者：劇毒綠豬噴毒感染 NPC，NPC 變成豬跟在後面）：純函式
import type { Point } from './walk';

export const HORDE_GAP = 0.55; // 跟前一隻（或玩家）保持的距離
export const HORDE_SPEED = 2.5; // 最快（玩家跑步約 1.5，追得上）
export const HORDE_SNAP = 12; // 落後超過這麼遠（玩家瞬移、搭車）直接跳到後面

export type Follower = { x: number; z: number; heading: number; moving: boolean };

/** 一隻豬往前一隻走一步：離 lead 超過 HORDE_GAP 才走，越遠越快；回傳同一個物件。 */
export function followStep(f: Follower, lead: Point, dt: number): Follower {
  const dx = lead.x - f.x, dz = lead.z - f.z;
  const d = Math.hypot(dx, dz);
  if (d > HORDE_SNAP) {
    f.x = lead.x - (dx / d) * HORDE_GAP;
    f.z = lead.z - (dz / d) * HORDE_GAP;
    f.moving = false;
    return f;
  }
  const step = Math.min(d - HORDE_GAP, HORDE_SPEED * dt, (d - HORDE_GAP) * 4 * dt);
  f.moving = step > 0.002;
  if (!f.moving) return f;
  f.x += (dx / d) * step;
  f.z += (dz / d) * step;
  const turn = Math.atan2(dx, dz) - f.heading;
  f.heading += Math.atan2(Math.sin(turn), Math.cos(turn)) * Math.min(1, dt * 10);
  return f;
}

/** 在噴毒的錐形裡（range 內、跟 heading 夾角 cos ≥ minCos）。 */
export function inCone(origin: Point, heading: number, p: Point, range: number, minCos: number) {
  const dx = p.x - origin.x, dz = p.z - origin.z;
  const d = Math.hypot(dx, dz);
  if (d > range) return false;
  return d < 0.3 || (dx * Math.sin(heading) + dz * Math.cos(heading)) / d >= minCos;
}
