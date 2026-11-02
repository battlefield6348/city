// 郊區機場（S40，使用者要求：郊區蓋機場、境外飛機起降、停一台可以開的飛機、跟著城市大小移動）：純函式，不碰 Three.js。
// 放在城市較長那邊的高架外面（使用者決定，之後 S38 的郊區公路繞開），那一邊的菱形交流道道路延伸成聯絡道接過來；
// 從聯絡道往外依序是下車處、航廈（中間留走道）、停機坪、滑行道、跑道，跑道跟那一邊平行。位置照高架（含匝道）的外框再往外，城市變大就跟著往外。
import type { Box, Point } from './walk';

export type AirportSide = 'n' | 's' | 'e' | 'w';
export interface Stand {
  x: number;
  z: number;
  heading: number; // 0 朝 +z（同車）
}
export interface Airport {
  side: AirportSide;
  // 局部座標：u 從城市往外、v 沿那一邊（往外看的右手邊）；跟高架的系統交流道一樣用旋轉，不是鏡射
  world: (u: number, v: number) => Point;
  heading: (du: number, dv: number) => number; // 局部方向換成世界的 heading
  runway: { a: Point; b: Point; width: number }; // 跑道中心線兩端（a 在 v 小的那頭）
  pads: Box[]; // 能走能開的地面（下車處、停機坪、滑行道、跑道、連絡道）
  blocks: { box: Box; height: number; kind: 'terminal' | 'tower' }[]; // 擋人擋車的建築
  stand: Stand; // 可以開的那台停在哪（機頭朝跑道）
  gates: Stand[]; // 客機的停機位（機頭朝航廈）
  entry: Point; // 聯絡道接進機場那一點（局部 u0 的地方）
  u0: number; // 機場內緣（局部 u）：跑道中心線在 u0 + RUNWAY_U、滑行道在 u0 + TAXI_U
}

export const RUNWAY_LENGTH = 90;
export const RUNWAY_WIDTH = 4;
export const RUNWAY_U = 30; // 跑道中心線離機場內緣（離滑行道 9.5 比客機翼展 8 寬：滑行中的跟正在降落的翅膀才不會碰到，測試抓到）
export const TAXI_U = 20.5; // 滑行道中心線離機場內緣
export const GATE_U = 12; // 停機位離機場內緣
const GAP = 6; // 高架（含匝道）外框到機場內緣
const TOWER_HEIGHT = 6;
const TERMINAL_HEIGHT = 2;

const FRAMES: Record<AirportSide, (u: number, v: number) => Point> = {
  e: (u, v) => ({ x: u, z: v }),
  w: (u, v) => ({ x: -u, z: -v }),
  s: (u, v) => ({ x: -v, z: u }),
  n: (u, v) => ({ x: v, z: -u })
};

/**
 * 機場：side 是放在哪一邊、edge 是那一邊高架（含匝道）往外最遠到哪（局部 u）、lat 是那一邊交流道道路的沿邊座標（世界的 x 或 z）。
 * 機場以交流道道路為中心沿邊展開，聯絡道就是一條直路。
 */
export function airportAt(side: AirportSide, edge: number, lat: number): Airport {
  const world = FRAMES[side];
  const o = world(0, 0);
  const vc = (() => {
    // 沿邊座標換成局部 v：world(0, 1) 往哪個軸、哪個方向
    const d = world(0, 1);
    return d.x !== o.x ? lat * Math.sign(d.x - o.x) : lat * Math.sign(d.z - o.z);
  })();
  const u0 = edge + GAP;
  const box = (u1: number, u2: number, v1: number, v2: number): Box => {
    const a = world(u1, vc + v1);
    const b = world(u2, vc + v2);
    return { minX: Math.min(a.x, b.x), maxX: Math.max(a.x, b.x), minZ: Math.min(a.z, b.z), maxZ: Math.max(a.z, b.z) };
  };
  const heading = (du: number, dv: number) => {
    const p = world(du, dv);
    return Math.atan2(p.x - o.x, p.z - o.z);
  };
  const half = RUNWAY_LENGTH / 2;
  const at = (u: number, v: number, du: number, dv: number): Stand => ({ ...world(u0 + u, vc + v), heading: heading(du, dv) });
  return {
    side,
    world: (u, v) => world(u, vc + v),
    heading,
    runway: { a: world(u0 + RUNWAY_U, vc - half), b: world(u0 + RUNWAY_U, vc + half), width: RUNWAY_WIDTH },
    pads: [
      box(u0, u0 + 3, -10, 10), // 下車處
      box(u0 + 3, u0 + 7, -1, 1), // 航廈中間的走道
      box(u0 + 7, u0 + 19, -24, 24), // 停機坪
      box(u0 + 19, u0 + 22, -half, half), // 滑行道
      box(u0 + 21, u0 + RUNWAY_U - 1.5, -half, -half + 3), // 滑行道接跑道（兩頭與中間）
      box(u0 + 21, u0 + RUNWAY_U - 1.5, half - 3, half),
      box(u0 + 21, u0 + RUNWAY_U - 1.5, -1.5, 1.5),
      box(u0 + RUNWAY_U - RUNWAY_WIDTH / 2, u0 + RUNWAY_U + RUNWAY_WIDTH / 2, -half, half) // 跑道
    ],
    blocks: [
      { box: box(u0 + 3, u0 + 7, -10, -1), height: TERMINAL_HEIGHT, kind: 'terminal' },
      { box: box(u0 + 3, u0 + 7, 1, 10), height: TERMINAL_HEIGHT, kind: 'terminal' },
      { box: box(u0 + 0.5, u0 + 2.5, 12, 14), height: TOWER_HEIGHT, kind: 'tower' }
    ],
    stand: at(13, 0, 1, 0),
    gates: [at(GATE_U, -15, -1, 0), at(GATE_U, 15, -1, 0)],
    entry: world(u0 + 1, vc),
    u0
  };
}
