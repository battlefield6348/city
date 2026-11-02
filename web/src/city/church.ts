// 教堂（S38-3）：走得進去的禮拜堂（尺寸、牆與家具的方框、長椅座位）與儀式（獻燭）。
// 教堂不碰工單（設計文件：教堂的工單小互動都不做）。純函式，不碰 Three.js。
// 座標都是建築自己的：正面（門）朝 +z、原點在地面中央，1 ≈ 3.75 公尺；場景照 suburbs.ts 的 siteToWorld 換到世界
import type { Box, Point } from './walk';

export const CHURCH_W = 6; // 寬（約 22 公尺）
export const CHURCH_D = 10; // 深（約 37 公尺）
export const WALL = 0.2; // 牆厚
export const WALL_H = 2.6; // 牆高（約 10 公尺）
export const DOOR_W = 1.2; // 正門寬（人的直徑 0.3，留得夠兩個人錯身）
export const DOOR_H = 1.7;

// 長椅：中間走道兩側各一排、每排 PEW_ROWS 列，面向祭壇（−z）；牆邊留側廊
export const PEW_ROWS = 6;
export const PEW_Z0 = -1.6; // 最前面那列椅面的中心
export const PEW_PITCH = 0.45; // 列距（約 1.7 公尺）
export const PEW_IN = 0.55; // 長椅靠走道那端（走道寬 1.1，約 4 公尺）
export const PEW_OUT = 2.35; // 靠牆那端（側廊 0.45，走得過）
export const PEW_DEPTH = 0.14; // 椅面深
const SEATS_PER_PEW = 3;

export const ALTAR = { z: -3.9, w: 1.6, d: 0.5, h: 0.27 }; // 祭壇（桌面高約 1 公尺）
export const VOTIVE = { x: 2.6, z: 3.4, len: 1.0, d: 0.3 }; // 獻燭台：右邊牆前、門內，沿 z 擺、燭火朝走道（−x）
export const ALTAR_CANDLES = [-1.0, 1.0]; // 祭壇前兩支落地燭台的 x（z 在祭壇前 0.4）

const box = (minX: number, maxX: number, minZ: number, maxZ: number): Box => ({ minX, maxX, minZ, maxZ });
const halfW = CHURCH_W / 2;
const halfD = CHURCH_D / 2;
const pewZ = (i: number) => PEW_Z0 + i * PEW_PITCH;

/** 牆（正門留開口）與擋人的家具（兩側整片長椅、祭壇、獻燭台）的方框，還沒加人的半徑。 */
export const CHURCH_INTERIOR: { walls: Box[]; props: Box[] } = {
  walls: [
    box(-halfW, -halfW + WALL, -halfD, halfD),
    box(halfW - WALL, halfW, -halfD, halfD),
    box(-halfW, halfW, -halfD, -halfD + WALL),
    box(-halfW, -DOOR_W / 2, halfD - WALL, halfD),
    box(DOOR_W / 2, halfW, halfD - WALL, halfD)
  ],
  props: [
    // 長椅一側整片當一塊：列距只夠坐、不夠走，坐下是瞬移到座位（起點在方框裡的走得出來）
    ...[-1, 1].map((s) => {
      const [a, b] = [s * PEW_IN, s * PEW_OUT].sort((p, q) => p - q) as [number, number];
      return box(a, b, pewZ(0) - PEW_DEPTH / 2, pewZ(PEW_ROWS - 1) + PEW_DEPTH / 2 + 0.04);
    }),
    box(-ALTAR.w / 2, ALTAR.w / 2, ALTAR.z - ALTAR.d / 2, ALTAR.z + ALTAR.d / 2),
    box(VOTIVE.x - VOTIVE.d / 2, VOTIVE.x + VOTIVE.d / 2, VOTIVE.z - VOTIVE.len / 2, VOTIVE.z + VOTIVE.len / 2)
  ]
};

/** 每個座位（椅面中間，面向祭壇）。 */
export const PEW_SEATS: Point[] = Array.from({ length: PEW_ROWS }, (_, i) =>
  [-1, 1].flatMap((s) => Array.from({ length: SEATS_PER_PEW }, (_, k) => ({ x: s * (PEW_IN + ((k + 0.5) / SEATS_PER_PEW) * (PEW_OUT - PEW_IN)), z: pewZ(i) })))
).flat();

/** 離 from 最近、旁邊 0.2 內沒有別人的座位；都坐滿了回 null。 */
export function nearestSeat(seats: Point[], from: Point, others: Point[]): Point | null {
  const free = seats.filter((s) => others.every((o) => Math.hypot(o.x - s.x, o.z - s.z) > 0.2));
  return free.reduce<Point | null>((a, s) => (!a || Math.hypot(s.x - from.x, s.z - from.z) < Math.hypot(a.x - from.x, a.z - from.z) ? s : a), null);
}

// 獻燭（同光明燈只在線上同步）：主機收、跟車流一起廣播，大家都離開城市就熄了
export const MAX_CANDLES = 24; // 獻燭台的格數
export const CANDLE_LIFE = 1800; // 點了燒多久（秒，電腦時間）
export const CANDLE_LABEL = 40; // 祈禱內容最長幾個字
export const CANDLES_PER_USER = 3; // 每人最多幾根，再點就換掉自己最舊的

export interface Candle {
  user: number; // 誰點的（帳號編號，主機從連線查）
  label: string; // 祈禱內容：「借○○的火」或空字串
  until: number;
}

/** 主機收下一根蠟燭：拿掉燒完的，自己的超過 CANDLES_PER_USER 換掉最舊的，燭台滿了不收。 */
export function addCandle(list: Candle[], user: number, label: string, now: number): Candle[] {
  let live = list.filter((c) => c.until > now);
  const own = live.filter((c) => c.user === user);
  if (own.length >= CANDLES_PER_USER) live = live.filter((c) => c !== own[0]);
  if (live.length >= MAX_CANDLES) return live;
  return [...live, { user, label: label.slice(0, CANDLE_LABEL), until: now + CANDLE_LIFE }];
}

/** 主機廣播的蠟燭 `cd: [[帳號, 內容, until]]`（不可信）；沒帶 cd 回 null。 */
export function parseCandles(data: unknown): Candle[] | null {
  const cd = (data as { cd?: unknown } | null)?.cd;
  if (!Array.isArray(cd)) return null;
  const out: Candle[] = [];
  for (const row of cd.slice(0, MAX_CANDLES)) {
    if (!Array.isArray(row)) continue;
    const [user, label, until] = row as unknown[];
    if (!Number.isInteger(user) || typeof label !== 'string' || typeof until !== 'number' || !Number.isFinite(until)) continue;
    out.push({ user: user as number, label: label.slice(0, CANDLE_LABEL), until });
  }
  return out;
}

export const packCandles = (list: Candle[]): [number, string, number][] => list.map((c) => [c.user, c.label, Math.round(c.until)]);

