/**
 * 地下車庫展廳（S222，2026-12-01 使用者：車庫太小，要像豪宅車庫展廳那樣；選地下車庫、轉盤展示台、牆面裝飾）。
 * 展廳跟 OFFICE、軍艦房間一樣放在地圖底下（ROOM_Y），水平位置另外挑一塊不跟它們重疊的地方；
 * 住家車庫西半邊那塊升降平台按 E 下去（開車、走路都行），平台沉進地裡後換到展廳北牆那座平台降下來，反過來一樣。
 * 座標：展廳本地以中心為原點、+z 往南（同世界），單位就是世界單位（不像 OFFICE 用設計尺寸再縮）。
 */
import type { Box, Point } from './walk';
import type { Home } from './costco';
import { ROOM_Y } from './warshipRooms';

export const HALL_Y = ROOM_Y;
// OFFICE 在 (300, 0)、砲塔室在 (0, 0)：離它們 300 以上，彼此看不到（霧也蓋掉）
export const HALL = { center: { x: 600, z: 0 }, half: { x: 7, z: 4.5 }, h: 1.25 };

/** 北牆正中間的升降平台（本地座標的方框）；車上來、下去都在這裡，車頭朝南（+z）開進展廳。 */
export const HALL_LIFT = { minX: -0.55, maxX: 0.55, minZ: -4.45, maxZ: -2.75 };
/** 轉盤展示台（本地座標）：上面擺自己的「我的車」跟著轉（只是畫的、只有自己看得到），走到旁邊按 E 改裝。top 是盤面高。 */
export const HALL_TURNTABLE = { x: 0, z: 2.2, r: 1.05, top: 0.045, speed: 0.35 };

/** 展廳車位：北牆兩側各三格、南牆兩側各兩格；車頭朝展廳中間（展示那面朝走道）。turntable 那格不停車流的車，畫自己的我的車（2026-12-01 使用者）。 */
export const HALL_SLOTS: { x: number; z: number; heading: number; car: string; turntable?: true }[] = [
  { x: -5.1, z: -3.6, heading: 0, car: 'muscle-modern' },
  { x: -3.5, z: -3.6, heading: 0, car: 'muscle-classic' },
  { x: -1.9, z: -3.6, heading: 0, car: 'supercar' },
  { x: 1.9, z: -3.6, heading: 0, car: 'jdm-gt' },
  { x: 3.5, z: -3.6, heading: 0, car: 'jdm-rotary' },
  { x: 5.1, z: -3.6, heading: 0, car: 'luxury-sedan' },
  { x: HALL_TURNTABLE.x, z: HALL_TURNTABLE.z, heading: Math.PI * 0.8, car: '', turntable: true },
  { x: -5.1, z: 3.65, heading: Math.PI, car: 'ae86' },
  { x: -3.5, z: 3.65, heading: Math.PI, car: 'classic-super' },
  { x: 3.5, z: 3.65, heading: Math.PI, car: 'hatchback-sports' },
  { x: 5.1, z: 3.65, heading: Math.PI, car: 'nsr250r' }
];

export const toHall = (p: Point): Point => ({ x: p.x - HALL.center.x, z: p.z - HALL.center.z });
export const fromHall = (p: Point): Point => ({ x: p.x + HALL.center.x, z: p.z + HALL.center.z });

const inLocal = (q: Point, b: Box, m = 0) => q.x >= b.minX - m && q.x <= b.maxX + m && q.z >= b.minZ - m && q.z <= b.maxZ + m;

/** p（世界座標）在不在展廳範圍裡（不看高度；多留一點給牆）。 */
export function inHall(p: Point): boolean {
  const q = toHall(p);
  return Math.abs(q.x) <= HALL.half.x + 0.5 && Math.abs(q.z) <= HALL.half.z + 0.5;
}

/** 展廳能走能開的範圍（世界座標，扣掉 radius）。 */
export function hallBounds(radius: number): Box {
  const c = HALL.center;
  const h = HALL.half;
  return { minX: c.x - h.x + radius, maxX: c.x + h.x - radius, minZ: c.z - h.z + radius, maxZ: c.z + h.z - radius };
}

/** 站在（車停在）展廳的升降平台上。 */
export const onHallLift = (p: Point, m = 0) => inLocal(toHall(p), HALL_LIFT, m);

/** 車停在轉盤上（車身中心離轉盤中心夠近）。 */
export function onTurntable(p: Point): boolean {
  const q = toHall(p);
  return Math.hypot(q.x - HALL_TURNTABLE.x, q.z - HALL_TURNTABLE.z) < HALL_TURNTABLE.r * 0.55;
}

/** 地面車庫的升降平台（S201 原本的改裝區那塊）。 */
export const onGarageLift = (home: Home | null, p: Point, m = 0) => !!home && inLocal(p, home.garageBay, m);

/** 兩頭平台的中心與車頭方向：地面那頭車頭朝北對著車庫門（開出去），展廳那頭朝南開進展廳。 */
export function garageLiftPose(home: Home) {
  const b = home.garageBay;
  return { x: (b.minX + b.maxX) / 2, z: (b.minZ + b.maxZ) / 2, heading: -Math.PI / 2 }; // 車頭朝西對著車庫門（2026-12-01 門改朝西）
}
export function hallLiftPose() {
  const p = fromHall({ x: (HALL_LIFT.minX + HALL_LIFT.maxX) / 2, z: (HALL_LIFT.minZ + HALL_LIFT.maxZ) / 2 });
  return { ...p, heading: 0 };
}

// 升降：先在出發那頭沉下去（或升上去）LIFT_GO 秒，換到另一頭再 LIFT_COME 秒到位；平台與車、人一起動
export const LIFT_GO = 1.6;
export const LIFT_COME = 1.4;
export const LIFT_DEPTH = 0.9; // 地面車庫的平台沉多深（再深就看不到了，換場景）
const ease = (k: number) => k * k * (3 - 2 * k);

export type LiftDir = 'down' | 'up';
/**
 * 第 t 秒時平台離它那一頭地板多高（負的是往下）、在哪一頭（ground 地面車庫、hall 展廳）。
 * 往下：地面那頭 0 → −LIFT_DEPTH，換到展廳那頭從 +HALL.h（天花板的井口）降到 0。往上反過來。null 是到了。
 */
export function liftAt(dir: LiftDir, t: number): { side: 'ground' | 'hall'; dy: number } | null {
  if (t >= LIFT_GO + LIFT_COME) return null;
  if (dir === 'down') {
    if (t < LIFT_GO) return { side: 'ground', dy: -LIFT_DEPTH * ease(t / LIFT_GO) };
    return { side: 'hall', dy: HALL.h * (1 - ease((t - LIFT_GO) / LIFT_COME)) };
  }
  if (t < LIFT_GO) return { side: 'hall', dy: HALL.h * ease(t / LIFT_GO) };
  return { side: 'ground', dy: -LIFT_DEPTH * (1 - ease((t - LIFT_GO) / LIFT_COME)) };
}
