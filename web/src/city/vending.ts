// 販賣機（S37，使用者決定）：人行道靠建築擺 6～10 台，只有拳頭打才算，每拳 VEND_CHANCE 機率掉一樣 VEND_SNACKS，
// 掉了那台冷卻 VEND_COOLDOWN 秒（主機決定）。純函式，不碰 Three.js。
import type { CityLayout } from './layout';
import { DOOR_DIR, doorSide } from './model';
import { blockers, propBlockers, type Box, type Point } from './walk';

export const VEND_CHANCE = 0.3;
export const VEND_COOLDOWN = 20;
export const VEND_HALF = 0.17; // 縮放後機身半寬（約 1.3 公尺寬）
export const VEND_GAP = 6; // 彼此至少隔多遠
const FRONT = 0.3; // 離建築門那面多遠
const SIDE = 0.65; // 從門往旁邊挪多少（建築半寬的比例），不擋門

export interface VendSpot extends Point {
  rotY: number; // 機身正面朝外（門的方向）
}

/** 依單號挑建築，放在門那面、門旁邊；被東西擋住、離其他販賣機太近就跳過（不夠就少放）。每個分頁算出來一樣。 */
export function vendSpots(layout: CityLayout): VendSpot[] {
  const boxes = [...blockers(layout, VEND_HALF), ...propBlockers(layout, VEND_HALF)];
  const districts = new Map(layout.districts.map((d) => [d.key, d]));
  const list = layout.buildings.filter((b) => b.floors > 0).sort((a, b) => a.key.localeCompare(b.key, undefined, { numeric: true }));
  const want = Math.min(10, Math.max(6, Math.round(list.length / 12)));
  const stride = Math.max(1, Math.floor(list.length / want));
  const order = [...list.filter((_, k) => k % stride === 1 % stride), ...list.filter((_, k) => k % stride !== 1 % stride)];
  const spots: VendSpot[] = [];
  for (const b of order) {
    if (spots.length >= want) break;
    const d = districts.get(b.districtKey)!;
    const door = DOOR_DIR[doorSide(b, d)];
    const out = b.size / 2 + FRONT;
    const side = (b.size / 2) * SIDE;
    const p = { x: b.x + door.x * out - door.z * side, z: b.z + door.z * out + door.x * side };
    const inDistrict = p.x > d.x && p.x < d.x + d.width && p.z > d.z && p.z < d.z + d.depth;
    if (!inDistrict || boxes.some((o) => p.x > o.minX && p.x < o.maxX && p.z > o.minZ && p.z < o.maxZ)) continue;
    if (spots.some((s) => Math.hypot(s.x - p.x, s.z - p.z) < VEND_GAP)) continue;
    spots.push({ ...p, rotY: Math.atan2(door.x, door.z) });
  }
  return spots;
}

/** 販賣機擋人的方框。 */
export const vendBoxes = (spots: VendSpot[], radius: number): Box[] =>
  spots.map((s) => ({ minX: s.x - VEND_HALF - radius, maxX: s.x + VEND_HALF + radius, minZ: s.z - VEND_HALF - radius, maxZ: s.z + VEND_HALF + radius }));

/** 掉出來的位置：機身正面前方。 */
export const vendOut = (s: VendSpot): Point => ({ x: s.x + Math.sin(s.rotY) * (VEND_HALF + 0.25), z: s.z + Math.cos(s.rotY) * (VEND_HALF + 0.25) });
