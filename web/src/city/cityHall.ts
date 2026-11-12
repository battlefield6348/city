import { PADDING, type District } from './layout';
import type { Box } from './walk';

// 市政大樓（市中心的市政廣場，純函式）：尺寸以廣場中心為原點、正面朝 +z（南）。
// 目前整圈施工圍籬圍起來、進不去；之後會議室接進來時再開圍籬的門（shortcut: 現在整個圍籬範圍當一塊擋人擋車的方框，開放時要換成牆）。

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

/** 施工圍籬範圍：貼著廣場留白帶內緣（PADDING）——留白帶上種了行道樹，圍籬不能壓到。 */
export function cityHallFence(d: District): Box {
  return { minX: d.x + PADDING, maxX: d.x + d.width - PADDING, minZ: d.z + PADDING, maxZ: d.z + d.depth - PADDING };
}

/** 擋人擋車的方框（加 radius）：施工期間整個圍籬範圍。 */
export function cityHallBlockers(districts: District[], radius: number): Box[] {
  return districts
    .filter((d) => d.civic)
    .map((d) => {
      const f = cityHallFence(d);
      return { minX: f.minX - radius, maxX: f.maxX + radius, minZ: f.minZ - radius, maxZ: f.maxZ + radius };
    });
}
