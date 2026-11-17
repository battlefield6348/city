// 軍艦的砲塔室（S147 第 2 版，純函式）：瞄準鏡開火、彈藥架取彈、砲尾退彈殼與送彈（駕駛室使用者要拿掉：甲板的門按 F 直接開船）。
// 使用者（2026-11-16）：開船要在艦橋底下、開砲與裝填在一個砲塔空間（像《鐵巢重砲》），可以像老遊戲那樣把人傳到地圖上看不到的地方——
// 所以房間不在船身裡，放在地圖底下固定的位置（ROOM_Y）：不用跟著船動，每台電腦位置一樣，同一間房的人看得到彼此，地面上看不到。
// 房間座標：原點是房間地板中心，x 往東、z 往南（−z 是房間的「前面」）。
import type { Box, Point } from './walk';

export const ROOM_Y = -400; // 房間地板高度（地圖底下）
export const CARRY_SLOW = 0.5; // 抱著砲彈走多慢
// 房間照設計尺寸描述（下面 ROOMS 的數字），整間乘 ROOM_SCALE 才是世界大小：遊戲裡 1 單位約 3.75 公尺、人眼高 0.43（2026-11-16 使用者回報人看起來很矮，原本照公尺做、天花板 8 公尺高）
export const ROOM_SCALE = 0.5; // 0.4 時第三人稱鏡頭一拉就頂到牆（房間約 9 × 7.5 公尺、天花板約 4 公尺）
export const ROOM_DESIGN_H = 2.2; // 天花板高（設計尺寸）
export const ROOM_H = ROOM_DESIGN_H * ROOM_SCALE; // 世界：約 3.3 公尺
export type RoomKind = 'turret';
export type Fixture = 'exit' | 'sight' | 'rack' | 'breech' | 'helm';

export interface Room {
  kind: RoomKind;
  center: Point; // 房間在世界的位置（地圖底下）
  half: { x: number; z: number }; // 半寬、半深
  solids: { box: Box; h: number; color: string; fixture?: Fixture }[]; // 房間座標的擋路設備（畫的時候也用）
  spots: { fixture: Fixture; at: Point }[]; // 互動點（房間座標）：站在旁邊按 F／E
  spawn: Point; // 從甲板進來站哪（房間座標，靠出口）
}

export const HELM_HATCH_X = 1.0; // 南牆艙門中心（設計尺寸；門寬 HELM_HATCH_W）
export const HELM_HATCH_W = 0.8;

const box = (x0: number, x1: number, z0: number, z1: number): Box => ({ minX: x0, maxX: x1, minZ: z0, maxZ: z1 });

export const ROOMS: Record<RoomKind, Room> = {
  // 砲塔室：西牆彈藥架、東牆砲尾（砲管往東穿出牆）、北邊瞄準鏡座位、西南角梯子、南牆通艦橋的艙門（2026-11-17 使用者：不用回甲板就能去掌舵）
  turret: {
    kind: 'turret',
    center: { x: 0, z: 0 },
    half: { x: 2.5, z: 2 },
    solids: [
      { box: box(-2.5, -2.15, -1.2, 1.2), h: 1.6, color: '#5b5f52', fixture: 'rack' }, // 彈藥架
      { box: box(1.0, 2.5, -0.4, 0.4), h: 1.1, color: '#3d4247', fixture: 'breech' }, // 砲尾＋前面的裝填托架（畫的時候另外畫，見 CityScene buildRooms）
      { box: box(0.2, 0.8, -2, -1.6), h: 0.9, color: '#4f5a64', fixture: 'sight' } // 瞄準鏡座
    ],
    spots: [
      { fixture: 'rack', at: { x: -1.75, z: 0 } },
      { fixture: 'breech', at: { x: 0.65, z: 0 } },
      { fixture: 'sight', at: { x: 0.5, z: -1.2 } },
      { fixture: 'exit', at: { x: -2, z: 1.6 } },
      { fixture: 'helm', at: { x: HELM_HATCH_X, z: 1.55 } }
    ],
    spawn: { x: -1.6, z: 1.3 }
  }
};

export const SPOT_REACH = 0.6; // 離互動點多近算站在那裡（設計尺寸）

const S = ROOM_SCALE;
/** 世界 ↔ 房間設計座標。 */
export const toRoom = (r: Room, p: Point): Point => ({ x: (p.x - r.center.x) / S, z: (p.z - r.center.z) / S });
export const fromRoom = (r: Room, p: Point): Point => ({ x: r.center.x + p.x * S, z: r.center.z + p.z * S });

/** p（世界座標）在哪個房間裡（照房間範圍，不看高度）。 */
export function roomAt(p: Point): Room | null {
  for (const r of Object.values(ROOMS)) {
    const q = toRoom(r, p);
    if (Math.abs(q.x) <= r.half.x + 0.5 && Math.abs(q.z) <= r.half.z + 0.5) return r;
  }
  return null;
}

/** 站在哪個互動點旁（世界座標）；沒有 null。 */
export function spotAt(r: Room, p: Point): Fixture | null {
  const q = toRoom(r, p);
  let best: Fixture | null = null;
  let bestD = SPOT_REACH;
  for (const s of r.spots) {
    const d = Math.hypot(q.x - s.at.x, q.z - s.at.z);
    if (d < bestD) [best, bestD] = [s.fixture, d];
  }
  return best;
}

/** 走路用（世界座標）：房間範圍（扣掉人的半徑）與擋路設備（加人的半徑）。 */
export function roomWalk(r: Room, radius: number): { bounds: Box; boxes: Box[] } {
  const c = r.center;
  const bounds = box(c.x - r.half.x * S + radius, c.x + r.half.x * S - radius, c.z - r.half.z * S + radius, c.z + r.half.z * S - radius);
  const boxes = r.solids.map(({ box: b }) => box(c.x + b.minX * S - radius, c.x + b.maxX * S + radius, c.z + b.minZ * S - radius, c.z + b.maxZ * S + radius));
  return { bounds, boxes };
}
