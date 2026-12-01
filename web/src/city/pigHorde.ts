// 病毒豬感染的豬群（2026-12-01 使用者：劇毒綠豬噴毒感染 NPC，NPC 變成豬，以玩家為中心群聚跟著走）：純函式
import type { Point } from './walk';

export const HORDE_INNER = 0.9; // 最內圈離玩家多遠
export const HORDE_SPREAD = 0.45; // 往外每多一圈的間距（向日葵排法，越多隻圈越大）
export const HORDE_SPACE = 0.45; // 豬跟豬至少隔這麼遠（太近互相推開）
export const HORDE_SPEED = 2.5; // 最快（玩家跑步約 1.5，追得上）
export const HORDE_SNAP = 12; // 落後超過這麼遠（玩家瞬移、搭車）直接跳到自己的位置
const SETTLE = 0.25; // 離自己的位置這麼近就停（不然一直抖）
const GOLDEN = Math.PI * (3 - Math.sqrt(5));

export type Follower = { x: number; z: number; heading: number; moving: boolean };

/** 第 i 隻在玩家旁邊的位置：向日葵排法往外一圈一圈散開，各自慢慢晃（t 秒）。 */
export function hordeSlot(center: Point, i: number, t: number): Point {
  const r = HORDE_INNER + HORDE_SPREAD * Math.sqrt(i) + 0.15 * Math.sin(t * 0.7 + i * 1.3);
  const a = i * GOLDEN + 0.25 * Math.sin(t * 0.4 + i);
  return { x: center.x + Math.sin(a) * r, z: center.z + Math.cos(a) * r };
}

/** 整群走一步：每隻往自己在玩家旁邊的位置走（越遠越快），太靠近別隻就互相推開。 */
export function swarmStep(fs: Follower[], center: Point, t: number, dt: number) {
  fs.forEach((f, i) => {
    const slot = hordeSlot(center, i, t);
    let dx = slot.x - f.x, dz = slot.z - f.z;
    const d = Math.hypot(dx, dz);
    if (d > HORDE_SNAP) return Object.assign(f, slot, { moving: false });
    let sx = 0, sz = 0; // 推開
    for (const o of fs) {
      if (o === f) continue;
      const ox = f.x - o.x, oz = f.z - o.z, od = Math.hypot(ox, oz);
      if (od > 0 && od < HORDE_SPACE) [sx, sz] = [sx + (ox / od) * (HORDE_SPACE - od), sz + (oz / od) * (HORDE_SPACE - od)];
    }
    const go = d > SETTLE ? Math.min(HORDE_SPEED, d * 3) : 0;
    const vx = d > 0 ? (dx / d) * go : 0, vz = d > 0 ? (dz / d) * go : 0;
    f.x += (vx + sx * 4) * dt;
    f.z += (vz + sz * 4) * dt;
    f.moving = go > 0.05;
    // 走的時候面向前進方向，停著時面向玩家
    [dx, dz] = f.moving ? [vx, vz] : [center.x - f.x, center.z - f.z];
    const turn = Math.atan2(dx, dz) - f.heading;
    f.heading += Math.atan2(Math.sin(turn), Math.cos(turn)) * Math.min(1, dt * 8);
  });
}

/** 在噴毒的錐形裡（range 內、跟 heading 夾角 cos ≥ minCos）。 */
export function inCone(origin: Point, heading: number, p: Point, range: number, minCos: number) {
  const dx = p.x - origin.x, dz = p.z - origin.z;
  const d = Math.hypot(dx, dz);
  if (d > range) return false;
  return d < 0.3 || (dx * Math.sin(heading) + dz * Math.cos(heading)) / d >= minCos;
}
