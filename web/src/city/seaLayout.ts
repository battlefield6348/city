// 海邊延伸的位置分配（純函式；規格 docs/designs/2026-11-16-sea-extension.md）：
// 碼頭（含加油機）與軍港都放在沙灘靠軍事基地那一端（2026-11-16 使用者決定），由這裡統一算，各段照它擺、不要各自挑位置。
// 座標同 beach.ts：u 沿岸（beachLat）、d 往海（beach.out）。
import { beachLat, beachWorld, shoreAt, type Beach } from './beach';
import type { Suburbs } from './suburbs';
import type { Point } from './walk';

export const PORT_GAP = 6; // 外環那段沿岸的盡頭（救生員塔在它往內 12）到軍港圍籬
export const PORT_LEN = 50; // 軍港沿岸多長（圍籬兩端）
export const PORT_MIN = 30; // 盡頭外面放不下這麼長就往內挪
export const PIER_BACK = 3; // 碼頭在沿岸盡頭往內多少（救生員塔在 12，中間留通道）
export const PIER_LEN = 34; // 碼頭從海岸線往海伸多長
export const PIER_W = 2.4; // 碼頭寬

export interface SeaLayout {
  beach: Beach;
  lat: Point; // 沿岸方向（單位向量）
  toBase: 1 | -1; // 基地在沿岸的哪個方向（u 增加 = 1）
  ring: [number, number]; // 外環那段沿岸的範圍 [u0, u1]（躺椅、救生員塔排在裡面）
  port: { u0: number; u1: number }; // 軍港沿岸範圍（u0 < u1）；往海從海岸線伸出去，深度由軍港那段決定
  pier: { u: number; root: Point; tip: Point; heading: number }; // 碼頭：沿岸位置、岸上那頭、海上那頭（世界座標）、朝海的方向（0 朝 +z，同 drive.ts）
}

/** 沒有沙灘（沒有海）回 null。 */
export function seaLayout(s: Suburbs): SeaLayout | null {
  const b = s.beach;
  if (!b) return null;
  const lat = beachLat(b);
  const u = (p: Point) => p.x * lat.x + p.z * lat.z;
  const ring = s.roads[0]!.pts.map(u);
  const r0 = Math.min(...ring);
  const r1 = Math.max(...ring);
  // 基地在哪一端；沒有基地（小城市）就照機場那一邊——海是機場順時針那邊，基地與機場在同一邊
  const ref = s.base ? { x: (s.base.box.minX + s.base.box.maxX) / 2, z: (s.base.box.minZ + s.base.box.maxZ) / 2 } : null;
  const toBase: 1 | -1 = ref ? (u(ref) >= (r0 + r1) / 2 ? 1 : -1) : 1;
  const end = toBase > 0 ? r1 : r0;
  // 盡頭外面到郊區範圍邊還有多少（沿岸方向）
  const corners = [
    { x: s.bounds.minX, z: s.bounds.minZ },
    { x: s.bounds.maxX, z: s.bounds.maxZ }
  ].map(u);
  const edge = toBase > 0 ? Math.max(...corners) : Math.min(...corners);
  const room = Math.abs(edge - end) - PORT_GAP - 2;
  const len = Math.max(PORT_MIN, Math.min(PORT_LEN, room));
  // 放得下就整個在盡頭外面；放不下往內挪（會蓋到那端的救生員塔，軍港那段要把它拿掉）
  const start = room >= PORT_MIN ? end + toBase * PORT_GAP : end + toBase * (room + PORT_GAP - len);
  const port = toBase > 0 ? { u0: start, u1: start + len } : { u0: start - len, u1: start };
  const pu = end - toBase * PIER_BACK;
  const shore = shoreAt(b, pu);
  return {
    beach: b,
    lat,
    toBase,
    ring: [r0, r1],
    port,
    pier: { u: pu, root: beachWorld(b, pu, shore - 2), tip: beachWorld(b, pu, shore + PIER_LEN), heading: Math.atan2(b.out.x, b.out.z) }
  };
}
