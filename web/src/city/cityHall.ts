import type { District } from './layout';
import type { Box } from './walk';

// 市政大樓（市中心的市政廣場，純函式）：尺寸以廣場中心為原點、正面朝 +z（南）。
// S130 起拆掉施工圍籬：大樓本體（主樓、兩翼、柱廊與大台階）擋人擋車，台階前是大門口，走到那裡按 E 開市政功能選單。
export const HALL = {
  // 中央主樓
  mainW: 7,
  mainD: 4.5,
  mainH: 3.4,
  // 兩翼
  wingW: 3,
  wingD: 3.6,
  wingH: 2.5,
  // 基座（整棟墊高）
  podiumH: 0.35,
  // 正面柱廊往前伸多少、幾根柱子
  porticoD: 1.4,
  columns: 8,
  // 圓頂：鼓座與穹頂半徑
  domeR: 1.7,
  drumH: 1.1,
  // 整棟往後擺（前面留廣場）
  back: 1.6
};

const H = HALL;
const FRONT = -H.back + H.mainD / 2; // 主樓正面（大門）的 z
const STEPS_END = FRONT + H.porticoD + 0.3 + 5 * 0.22; // 大台階最前緣（同 cityHallModel 的五階）
const DOOR_REACH = 2; // 台階前多遠內算站在大門口

// 夜店（S184，2026-11-24 使用者：OFFICE 搬到市政大樓後方、自己一棟）：廣場北側留白裡一棟矮樓，門朝北（背對大樓）
export const CLUB = { w: 5, d: 1.8, h: 1.5, z: -5.7 };
const CLUB_BODY: Box = { minX: -CLUB.w / 2, maxX: CLUB.w / 2, minZ: CLUB.z - CLUB.d / 2, maxZ: CLUB.z + CLUB.d / 2 };

/** 大樓本體占地（廣場局部座標，不加半徑）：主樓加兩翼與基座、柱廊加大台階，加上後方的夜店。 */
export function cityHallBodies(): Box[] {
  const fullW = H.mainW + H.wingW * 2 + 0.6;
  const porticoW = H.mainW + 0.6;
  return [
    { minX: -fullW / 2, maxX: fullW / 2, minZ: -H.back - H.mainD / 2 - 0.3, maxZ: FRONT },
    { minX: -porticoW / 2, maxX: porticoW / 2, minZ: FRONT, maxZ: STEPS_END },
    CLUB_BODY
  ];
}

const center = (d: District) => ({ x: d.x + d.width / 2, z: d.z + d.depth / 2 });

/** 擋人擋車的方框（加 radius）：大樓本體，廣場其他地方走得過去。 */
export function cityHallBlockers(districts: District[], radius: number): Box[] {
  return districts
    .filter((d) => d.civic)
    .flatMap((d) => {
      const c = center(d);
      return cityHallBodies().map((b) => ({ minX: c.x + b.minX - radius, maxX: c.x + b.maxX + radius, minZ: c.z + b.minZ - radius, maxZ: c.z + b.maxZ + radius }));
    });
}

/** 站在大門口（大台階正前方、台階寬度內、DOOR_REACH 內）回那塊廣場，不然 null。 */
export function cityHallDoorAt(districts: District[], p: { x: number; z: number }): District | null {
  return (
    districts.find((d) => {
      if (!d.civic) return false;
      const c = center(d);
      const lx = p.x - c.x;
      const lz = p.z - c.z;
      // 從台階前緣算起：人被台階擋住時停在前緣外一個半徑，一路走到底也要算在門口（原本從 +0.2 算，貼著台階反而不算）
      return Math.abs(lx) <= (H.mainW + 0.6) / 2 && lz >= STEPS_END && lz <= STEPS_END + DOOR_REACH;
    }) ?? null
  );
}

/** 這點在不在市政廣場上（2D 點廣場地面開選單用）。 */
export function onCivicPlaza(districts: District[], p: { x: number; z: number }): boolean {
  return districts.some((d) => d.civic && p.x >= d.x && p.x <= d.x + d.width && p.z >= d.z && p.z <= d.z + d.depth);
}
