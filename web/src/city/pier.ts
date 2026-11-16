// 碼頭（S139，純函式；規格 docs/designs/2026-11-16-sea-extension.md §4.3）：位置照 seaLayout 的 pier（岸上那頭 root → 海上那頭 tip），
// 這裡算棧板範圍與高度（走得上去）、船停在哪、加油機的位置（燃料是之後的 §4.4，先留位置）。
// 碼頭一定順著 beach.out（軸對齊），所以棧板是一個軸對齊的長方形。
import { SEA_DROP } from './beach';
import type { SeaLayout } from './seaLayout';
import { PIER_W } from './seaLayout';
import type { BoatKind } from './boat';
import { BOATS } from './boat';
import type { Box, Point } from './walk';

export const SEA_Y = 0.06 - SEA_DROP; // 海面高（同 beachModel 的 WATER_Y；那邊載 three，純函式不 import）
export const PIER_DECK_Y = SEA_Y + 0.45; // 棧板面高（海面上約 1.7 公尺）
export const PIER_RAMP = 2.4; // 岸上那頭的斜坡多長（從沙灘爬到棧板高）
export const DOCK_GAP = 0.15; // 停著的船離棧板邊多遠
export const BOAT_REACH = 0.9; // 人離船身這麼近（而且站在碼頭上）按 F 上船；船身離棧板這麼近才能 F 下船

export interface Dock {
  slot: number; // 多人共用的獨立船號
  kind: BoatKind;
  x: number;
  z: number;
  heading: number; // 船頭朝海（同碼頭方向）
}

export interface Pier {
  root: Point; // 岸上那頭（棧板起點）
  tip: Point; // 海上那頭
  dir: Point; // 往海（= beach.out）
  side: Point; // 沿岸（dir 往左轉 90°）
  heading: number; // 0 朝 +z，同 drive.ts
  len: number;
  halfW: number;
  rootY: number; // 岸上那頭的沙灘高（斜坡從這裡爬到 PIER_DECK_Y）
  docks: Dock[]; // 郵輪停一側、快艇停另一側（都靠海上那頭）
  fuel: Point; // 加油機的位置（§4.4 才用，先留在棧板上靠海那頭、快艇那側）
}

/** 世界座標換碼頭座標：a 沿碼頭（root 0 → tip len）、b 沿岸（往 side 為正）。 */
export function pierLocal(p: Pier, q: Point): { a: number; b: number } {
  const dx = q.x - p.root.x;
  const dz = q.z - p.root.z;
  return { a: dx * p.dir.x + dz * p.dir.z, b: dx * p.side.x + dz * p.side.z };
}

/** 碼頭座標換世界座標。 */
export function pierWorld(p: Pier, a: number, b: number): Point {
  return { x: p.root.x + p.dir.x * a + p.side.x * b, z: p.root.z + p.dir.z * a + p.side.z * b };
}

/**
 * 照 seaLayout 擺碼頭；rootY 是岸上那頭的沙灘高（beachY）。
 * 郵輪停在背對軍港那側（toBase 的反方向），快艇停在軍港那側；兩艘的船尾都過了淺水區、船頭朝海。
 */
export function makePier(lay: SeaLayout, rootY: number): Pier {
  const { root, tip, heading } = lay.pier;
  const len = Math.hypot(tip.x - root.x, tip.z - root.z);
  const dir = { x: (tip.x - root.x) / len, z: (tip.z - root.z) / len };
  const side = { x: -dir.z, z: dir.x };
  const halfW = PIER_W / 2;
  // side 跟 lat（沿岸、u 增加）同方向；軍港在 toBase 那邊
  const sideToBase = side.x * lay.lat.x + side.z * lay.lat.z > 0 ? lay.toBase : -lay.toBase;
  const pier: Pier = { root, tip, dir, side, heading, len, halfW, rootY, docks: [], fuel: { x: 0, z: 0 } };
  const dock = (slot: number, kind: BoatKind, sign: number, a: number): Dock => {
    const w = BOATS[kind].body.w;
    const p = pierWorld(pier, a, sign * (halfW + DOCK_GAP + w));
    return { slot, kind, ...p, heading };
  };
  // 郵輪船尾在 len − 9（海岸線外 5 以上，過了淺水區），船頭伸出碼頭外一點
  const cruiser = BOATS.cruiser.body.len;
  pier.docks = [
    dock(0, 'cruiser', -sideToBase, len - 9 + cruiser),
    dock(1, 'speedboat', sideToBase, len - 2),
    dock(2, 'cruiser', -sideToBase, len - 9 + cruiser - 12.5),
    dock(3, 'speedboat', sideToBase, len - 9),
    dock(4, 'speedboat', sideToBase, len - 16)
  ];
  pier.fuel = pierWorld(pier, len - 0.8, sideToBase * (halfW - 0.4));
  return pier;
}

/** 站在棧板上（往內縮 m）。 */
export function onPier(p: Pier, q: Point, m = 0): boolean {
  const { a, b } = pierLocal(p, q);
  return a >= m && a <= p.len - m && Math.abs(b) <= p.halfW - m;
}

/** 棧板面的高度（岸上那頭 PIER_RAMP 內是斜坡）；不在棧板上回 null。 */
export function pierY(p: Pier, q: Point): number | null {
  if (!onPier(p, q)) return null;
  const { a } = pierLocal(p, q);
  return a >= PIER_RAMP ? PIER_DECK_Y : p.rootY + (PIER_DECK_Y - p.rootY) * Math.max(0, a / PIER_RAMP);
}

/** 人在棧板上走：還在棧板上、或走下去的地方是走得到的（沙灘、淺水，ashore 回原點）就照走；不然（往深海那邊走出棧板邊）夾回棧板上（沿邊滑）。 */
export function keepOnPier(p: Pier, to: Point, m: number, ashore: (q: Point) => Point): Point {
  if (onPier(p, to)) return to;
  const back = ashore(to);
  if (back.x === to.x && back.z === to.z) return to;
  const { a, b } = pierLocal(p, to);
  const w = Math.max(0, p.halfW - m);
  return pierWorld(p, Math.min(Math.max(a, 0), p.len - m), Math.min(Math.max(b, -w), w));
}

/** 擋船的方框：整座碼頭（軸對齊）往外加 pad。 */
export function pierBoxes(p: Pier, pad = 0): Box[] {
  const a = p.root;
  const b = pierWorld(p, p.len, 0);
  const wx = Math.abs(p.side.x) * p.halfW + pad;
  const wz = Math.abs(p.side.z) * p.halfW + pad;
  return [{ minX: Math.min(a.x, b.x) - wx, maxX: Math.max(a.x, b.x) + wx, minZ: Math.min(a.z, b.z) - wz, maxZ: Math.max(a.z, b.z) + wz }];
}

/** 船身（旋轉長方形）離棧板邊多遠（重疊是 0）：下船要 BOAT_REACH 內。 */
export function boatToPier(p: Pier, boat: Point & { heading: number; len: number; w: number }): number {
  // 船身四個角與中心，取離棧板長方形最近的那個
  const f = { x: Math.sin(boat.heading), z: Math.cos(boat.heading) };
  const l = { x: f.z, z: -f.x };
  let best = Infinity;
  for (const [i, j] of [[0, 0], [1, 1], [1, -1], [-1, 1], [-1, -1], [1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
    const q = { x: boat.x + f.x * boat.len * i + l.x * boat.w * j, z: boat.z + f.z * boat.len * i + l.z * boat.w * j };
    const { a, b } = pierLocal(p, q);
    const da = Math.max(0, -a, a - p.len);
    const db = Math.max(0, Math.abs(b) - p.halfW);
    best = Math.min(best, Math.hypot(da, db));
  }
  return best;
}

/** 下船站在哪：棧板上離船最近的那一點（往內縮 m）。 */
export function landingOnPier(p: Pier, from: Point, m: number): Point {
  const { a, b } = pierLocal(p, from);
  const w = Math.max(0, p.halfW - m);
  return pierWorld(p, Math.min(Math.max(a, PIER_RAMP), p.len - m), Math.min(Math.max(b, -w), w));
}
