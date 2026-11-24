// OFFICE 資訊業紓壓遊樂場（S162，純函式；設計見 docs/designs/2026-11-19-office-venue.md）：
// S185 起是市政大樓後方獨立一棟夜店，門上掛 OFFICE 招牌，按 E 傳送到地圖底下的房間；舞台背面牆有超大銀幕（手機點歌）。
// 房間照軍艦砲塔室的做法（warshipRooms.ts：ROOM_Y、設計尺寸 × ROOM_SCALE），放在離砲塔室很遠的位置。
// 房間座標：原點是地板中心，x 往東、z 往南；門在南牆，中央舞台在中間偏北。
import { CLUB } from './cityHall';
import type { CityLayout } from './layout';
import { DOOR_DIR, type Side } from './model';
import { ROOM_SCALE, ROOM_Y } from './warshipRooms';
import type { Box, Point } from './walk';

export const OFFICE_DOOR_REACH = 0.45; // 站在門前多近按 E 進去
export const OFFICE_DOOR_OUT = 0.3; // 出來時站在門外多遠
export const OFFICE_H = 5; // 天花板高（設計尺寸；世界 2.5）：S185 從 3.2 拉高，背面牆掛得下超大銀幕
/** 超大銀幕（S185）：北牆（舞台背面）正中，16:9；y 是中心高（設計尺寸，房間座標）。 */
export const CLUB_SCREEN = { w: 7.2, h: 4.05, y: 2.75, z: -6 + 0.1 }; // z 在邊框（北牆往外 0.08）前面，挖洞才不會被邊框擋住
/** 銀幕開關：北牆、銀幕右邊（站的位置）。 */
export const CLUB_SWITCH = { x: 4.8, z: -5.5 };
const SWITCH_REACH = 0.6;
export const OFFICE_SEAT_REACH = 0.45; // 離沙發座位多近按 E 坐下（設計尺寸）

const box = (x0: number, x1: number, z0: number, z1: number): Box => ({ minX: x0, maxX: x1, minZ: z0, maxZ: z1 });

/** 家具與裝潢的種類（officeModel.ts 照這個放模型）。 */
export type Furnish = 'sofa' | 'armchair' | 'stool' | 'table' | 'plant' | 'lamp' | 'fridge' | 'rug';

export interface OfficeRoom {
  center: Point; // 房間在世界的位置（地圖底下）
  half: { x: number; z: number }; // 半寬、半深（設計尺寸）
  stage: { at: Point; r: number }; // 中央圓形舞台（S162 先只是台子，擋人）
  door: Point; // 南牆門的位置（出口互動點）
  spawn: Point; // 進來站哪
  solids: { box: Box; h: number }[]; // 擋人的東西（設計尺寸，房間座標）
  furniture: { kind: Furnish; at: Point; heading: number }[]; // 家具（heading 是正面朝哪，0 朝 +z）
  seats: { x: number; z: number; heading: number }[]; // 沙發、單人椅能坐的位置（面向舞台）
  chairs: { x: number; z: number; heading: number }[]; // 辦公椅的停放處（S163：西牆一排，椅面朝房間）
}

// 設計尺寸 1 ≈ 1.9 公尺（世界 0.5 單位；角色高 0.94）。房間約 30 × 22 公尺、天花板約 6 公尺。
// 舞台在中間偏北；門在南牆正中；西南是休息區（地毯、沙發面向舞台），東南是飲料吧（冰箱、小圓桌與高腳椅）
const STAGE = { at: { x: 0, z: -1 }, r: 1.6 };
const face = (from: Point, to: Point) => Math.atan2(to.x - from.x, to.z - from.z);
const sofas: Point[] = [{ x: -5, z: 2.6 }, { x: -3, z: 3.9 }];
const armchairs: Point[] = [{ x: -6.4, z: 0.4 }, { x: 4.6, z: -4 }, { x: -4.6, z: -4 }];
const BAR_TABLE = { x: 5.4, z: 3.4 };
/** 吧檯（S185，2026-11-24 使用者：吧檯裡有 Bartender 可以點酒）：東牆前一條長檯，Bartender 站檯後面朝西；站在檯前 BAR_REACH 內按 E 點酒。 */
export const BAR = { x0: 6.2, x1: 6.8, z0: -1.8, z1: 1.8, h: 0.55, tender: { x: 7.4, z: 0, heading: -Math.PI / 2 } };
const BAR_REACH = 0.7;
const stools: Point[] = [0, 1, 2].map((i) => ({ x: BAR_TABLE.x + Math.sin(i * 2.1 + 0.6) * 0.45, z: BAR_TABLE.z + Math.cos(i * 2.1 + 0.6) * 0.45 }));
export const FURNISH_SIZE: Record<Furnish, { len?: number; height?: number }> = {
  sofa: { len: 1.12 }, // 約 2.1 公尺長
  armchair: { len: 0.5 },
  stool: { height: 0.4 },
  table: { len: 0.45 },
  plant: { height: 0.64 },
  lamp: { height: 0.9 },
  fridge: { height: 1.0 },
  rug: { len: 1.6 }
};

export const OFFICE: OfficeRoom = {
  center: { x: 300, z: 0 }, // 砲塔室在 (0, 0)：離 300 遠，兩間互相看不到（霧也蓋掉）
  half: { x: 8, z: 6 },
  stage: STAGE,
  door: { x: 0, z: 5.8 },
  spawn: { x: 0, z: 5.1 },
  solids: [
    { box: box(STAGE.at.x - STAGE.r * 0.85, STAGE.at.x + STAGE.r * 0.85, STAGE.at.z - STAGE.r * 0.85, STAGE.at.z + STAGE.r * 0.85), h: 0.3 }, // 舞台（圓的用內接方框，邊緣走得到台邊）
    ...sofas.map((p) => ({ box: box(p.x - 0.5, p.x + 0.5, p.z - 0.5, p.z + 0.5), h: 0.45 })),
    ...armchairs.map((p) => ({ box: box(p.x - 0.25, p.x + 0.25, p.z - 0.25, p.z + 0.25), h: 0.45 })),
    { box: box(BAR_TABLE.x - 0.22, BAR_TABLE.x + 0.22, BAR_TABLE.z - 0.22, BAR_TABLE.z + 0.22), h: 0.4 },
    { box: box(7.1, 7.9, 4.9, 5.9), h: 1 }, // 飲料冰箱
    { box: box(BAR.x0, 8, BAR.z0, BAR.z1), h: BAR.h } // 吧檯連檯後（Bartender 那條走道不給客人進去）
  ],
  furniture: [
    { kind: 'rug', at: { x: -4.1, z: 2.6 }, heading: 0 },
    ...sofas.map((p) => ({ kind: 'sofa' as const, at: p, heading: face(p, STAGE.at) })),
    ...armchairs.map((p) => ({ kind: 'armchair' as const, at: p, heading: face(p, STAGE.at) })),
    { kind: 'table', at: BAR_TABLE, heading: 0 },
    ...stools.map((p) => ({ kind: 'stool' as const, at: p, heading: face(p, BAR_TABLE) })),
    { kind: 'fridge', at: { x: 7.5, z: 5.4 }, heading: Math.PI },
    ...[{ x: -7.5, z: 5.5 }, { x: 7.5, z: -5.5 }, { x: -7.5, z: -5.5 }, { x: -1.4, z: 5.5 }, { x: 1.4, z: 5.5 }].map((at) => ({ kind: 'plant' as const, at, heading: 0 })),
    ...[{ x: -7.3, z: 2.8 }, { x: -1.8, z: 4.6 }].map((at) => ({ kind: 'lamp' as const, at, heading: 0 }))
  ],
  seats: [
    ...sofas.flatMap((p) => {
      const h = face(p, STAGE.at);
      const side = { x: Math.cos(h), z: -Math.sin(h) }; // 沙發長邊方向（正面的左右）
      return [-0.35, 0, 0.35].map((k) => ({ x: p.x + side.x * k, z: p.z + side.z * k, heading: h }));
    }),
    ...armchairs.map((p) => ({ ...p, heading: face(p, STAGE.at) })),
    ...stools.map((p) => ({ ...p, heading: face(p, BAR_TABLE) }))
  ],
  chairs: [-3.6, -2.7, -1.8, -0.9, 0, 0.9].map((z) => ({ x: -7.3, z, heading: Math.PI / 2 }))
};

const S = ROOM_SCALE;
export const toOffice = (p: Point): Point => ({ x: (p.x - OFFICE.center.x) / S, z: (p.z - OFFICE.center.z) / S });
export const fromOffice = (p: Point): Point => ({ x: OFFICE.center.x + p.x * S, z: OFFICE.center.z + p.z * S });

/** p（世界座標）在不在 OFFICE 房間範圍裡（不看高度）。 */
export function inOffice(p: Point): boolean {
  const q = toOffice(p);
  return Math.abs(q.x) <= OFFICE.half.x + 0.5 && Math.abs(q.z) <= OFFICE.half.z + 0.5;
}

/** 走路用（世界座標）：房間範圍（扣人的半徑）與擋路的東西（加人的半徑）。 */
export function officeWalk(radius: number): { bounds: Box; boxes: Box[] } {
  const c = OFFICE.center;
  const h = OFFICE.half;
  const bounds = box(c.x - h.x * S + radius, c.x + h.x * S - radius, c.z - h.z * S + radius, c.z + h.z * S - radius);
  const boxes = OFFICE.solids.map(({ box: b }) => box(c.x + b.minX * S - radius, c.x + b.maxX * S + radius, c.z + b.minZ * S - radius, c.z + b.maxZ * S + radius));
  return { bounds, boxes };
}

/** 站在吧檯前（世界座標）：檯子西邊 BAR_REACH 內、檯子南北範圍裡。 */
export const atBar = (p: Point) => {
  const q = toOffice(p);
  return q.x < BAR.x0 && q.x > BAR.x0 - BAR_REACH && q.z > BAR.z0 && q.z < BAR.z1;
};

/** 站在出口（門）旁。 */
export const atOfficeExit = (p: Point) => {
  const q = toOffice(p);
  return Math.hypot(q.x - OFFICE.door.x, q.z - OFFICE.door.z) < 1.2;
};

/** 走到哪個座位旁、上面沒人（others 是別人的位置，世界座標）；回傳世界座標的座位。 */
export function nearOfficeSeat(p: Point, others: Point[] = []): { x: number; z: number; heading: number } | null {
  const q = toOffice(p);
  let best: { x: number; z: number; heading: number } | null = null;
  let bd = OFFICE_SEAT_REACH;
  for (const s of OFFICE.seats) {
    const d = Math.hypot(q.x - s.x, q.z - s.z);
    if (d > bd) continue;
    const w = fromOffice(s);
    if (others.some((o) => Math.hypot(o.x - w.x, o.z - w.z) < 0.1)) continue;
    bd = d;
    best = { ...w, heading: s.heading };
  }
  return best;
}

export const OFFICE_FLOOR_Y = ROOM_Y;

/** 站在銀幕開關前（世界座標）。 */
export const atClubSwitch = (p: Point) => {
  const q = toOffice(p);
  return Math.hypot(q.x - CLUB_SWITCH.x, q.z - CLUB_SWITCH.z) < SWITCH_REACH;
};

/** 夜店的門：在哪、往外的方向、建築高（招牌掛在門上方，不超過它）。 */
export interface OfficeSite {
  side: Side;
  at: Point; // 門口（牆面上）
  out: Point; // 往外的方向（單位向量）
  height: number;
}

/**
 * 夜店的門（S185，2026-11-24 使用者：OFFICE 搬到市政大樓後方、獨立一棟；原本挑一棟 5～9 層商業大樓開側門）：
 * 市政廣場北側那棟（cityHall.ts 的 CLUB）北牆正中。沒有市政廣場回 null。
 */
export function officeSite(layout: CityLayout): OfficeSite | null {
  const civic = layout.districts.find((d) => d.civic);
  if (!civic) return null;
  const c = { x: civic.x + civic.width / 2, z: civic.z + civic.depth / 2 };
  return { side: 'n', at: { x: c.x, z: c.z + CLUB.z - CLUB.d / 2 }, out: DOOR_DIR.n, height: CLUB.h };
}

/** 站在門前（門外 OFFICE_DOOR_REACH 內、在牆外那一側）。 */
export function atOfficeDoor(site: OfficeSite | null, p: Point): boolean {
  if (!site) return false;
  const dx = p.x - site.at.x;
  const dz = p.z - site.at.z;
  const front = dx * site.out.x + dz * site.out.z; // 離牆往外多遠
  const along = Math.abs(dx * site.out.z - dz * site.out.x);
  return front > -0.05 && front < OFFICE_DOOR_REACH && along < 0.3;
}

/** 從 OFFICE 出來站哪：門外 OFFICE_DOOR_OUT、面向外。 */
export function officeDoorOutside(site: OfficeSite): Point & { heading: number } {
  return { x: site.at.x + site.out.x * OFFICE_DOOR_OUT, z: site.at.z + site.out.z * OFFICE_DOOR_OUT, heading: Math.atan2(site.out.x, site.out.z) };
}
