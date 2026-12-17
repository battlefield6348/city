// S231 巨人城的城牆（純函式）：沿市中心外緣一圈牆、四邊正中間各一座城門（落在出城的路上），
// 牆外到外環是巨木森林（FOREST_DEPTH）；城門內側一座驛馬車站（按 E 換城）。
import { KAIJU_HEIGHT } from './kaiju';
import type { Box, Point } from './walk';

export const WALL_GAP = 6; // 城市外緣（含外圈道路）到牆中心線，內側留一條給驛馬車站
export const WALL_T = 1.6; // 牆厚
export const WALL_H = KAIJU_HEIGHT * 0.7; // 比巨人矮一截，牆頭露出巨人的肩膀與頭
export const GATE_W = 4; // 城門寬（出城的路 2.2 加兩側）
export const GATE_H = 4.5; // 門洞高，上面是門楣
export const FOREST_DEPTH = 34; // 牆外到外環的森林深度
export const ENCLOSE_PAD = 3; // 要圈進牆裡的東西（住家含泳池、豬圈）離牆中心線至少多遠
export const COACH_R = 2; // 驛馬車站多近算到了
export const TOWER = 2.6; // 城門兩旁的塔（邊長）
export const TOWER_H = WALL_H + 2.2;
export const SCHOOL_HALF = 1.4; // 訓練所房子半邊長（S247）

export type WallSide = 'n' | 'e' | 's' | 'w';
export type PieceKind = 'wall' | 'lintel' | 'tower';
export interface WallPiece { kind: PieceKind; box: Box; bottom: number; top: number }
export interface Gate { side: WallSide; at: Point; out: Point; box: Box }
export interface TitanWall {
  line: Box; // 牆中心線
  pieces: WallPiece[]; // 牆段與門楣（門楣 bottom = GATE_H）
  gates: Gate[];
  coach: { at: Point; hut: Box; side: WallSide }; // at：站在這裡按 E；hut：站房（擋人擋車）
  school: { at: Point; hall: Box }; // 新人村訓練所（S247）：北門內側；at 站在這裡按 E 上課，hall 房子（擋人擋車）
}

const OUT: Record<WallSide, Point> = { n: { x: 0, z: -1 }, e: { x: 1, z: 0 }, s: { x: 0, z: 1 }, w: { x: -1, z: 0 } };

/** enclose：貼在城外、要一起圈進牆裡的東西（住家），那一邊的牆往外推；城門照樣在城市外緣正中間（出城的路在那裡）。 */
export function titanWallFor(city: Box, enclose: Box[] = []): TitanWall {
  const line = { minX: city.minX - WALL_GAP, maxX: city.maxX + WALL_GAP, minZ: city.minZ - WALL_GAP, maxZ: city.maxZ + WALL_GAP };
  for (const b of enclose) {
    line.minX = Math.min(line.minX, b.minX - ENCLOSE_PAD);
    line.maxX = Math.max(line.maxX, b.maxX + ENCLOSE_PAD);
    line.minZ = Math.min(line.minZ, b.minZ - ENCLOSE_PAD);
    line.maxZ = Math.max(line.maxZ, b.maxZ + ENCLOSE_PAD);
  }
  const h = WALL_T / 2;
  const cx = (city.minX + city.maxX) / 2; // 出城的路在城市外緣正中間（suburbsFor 沒有高架時）
  const cz = (city.minZ + city.maxZ) / 2;
  const pieces: WallPiece[] = [];
  const gates: Gate[] = [];
  const g = GATE_W / 2;
  // 南北兩邊含轉角，東西兩邊夾在中間，四角接得起來
  for (const side of ['n', 's'] as const) {
    const z = side === 'n' ? line.minZ : line.maxZ;
    const [z0, z1] = [z - h, z + h];
    pieces.push({ kind: 'wall', box: { minX: line.minX - h, maxX: cx - g, minZ: z0, maxZ: z1 }, bottom: 0, top: WALL_H });
    pieces.push({ kind: 'wall', box: { minX: cx + g, maxX: line.maxX + h, minZ: z0, maxZ: z1 }, bottom: 0, top: WALL_H });
    const box = { minX: cx - g, maxX: cx + g, minZ: z0, maxZ: z1 };
    pieces.push({ kind: 'lintel', box, bottom: GATE_H, top: WALL_H });
    for (const x of [cx - g - TOWER, cx + g]) pieces.push({ kind: 'tower', box: { minX: x, maxX: x + TOWER, minZ: z - TOWER / 2, maxZ: z + TOWER / 2 }, bottom: 0, top: TOWER_H });
    gates.push({ side, at: { x: cx, z }, out: OUT[side], box });
  }
  for (const side of ['w', 'e'] as const) {
    const x = side === 'w' ? line.minX : line.maxX;
    const [x0, x1] = [x - h, x + h];
    pieces.push({ kind: 'wall', box: { minX: x0, maxX: x1, minZ: line.minZ + h, maxZ: cz - g }, bottom: 0, top: WALL_H });
    pieces.push({ kind: 'wall', box: { minX: x0, maxX: x1, minZ: cz + g, maxZ: line.maxZ - h }, bottom: 0, top: WALL_H });
    const box = { minX: x0, maxX: x1, minZ: cz - g, maxZ: cz + g };
    pieces.push({ kind: 'lintel', box, bottom: GATE_H, top: WALL_H });
    for (const z of [cz - g - TOWER, cz + g]) pieces.push({ kind: 'tower', box: { minX: x - TOWER / 2, maxX: x + TOWER / 2, minZ: z, maxZ: z + TOWER }, bottom: 0, top: TOWER_H });
    gates.push({ side, at: { x, z: cz }, out: OUT[side], box });
  }
  // 驛馬車站：南門內側、路的東邊（塔的北邊），站房再往東，人站在站房西側面向它
  const s = gates.find((q) => q.side === 's')!;
  const at = { x: s.at.x + g + 2.2, z: s.at.z - TOWER / 2 - 1.6 };
  const hut = { minX: at.x + 0.7, maxX: at.x + 2.7, minZ: at.z - 1, maxZ: at.z + 1 };
  const coach = { at, hut, side: 's' as const };
  // 訓練所（S247）：北門內側、路的東邊，跟驛馬車站對稱；房子再往東，門朝西
  const n = gates.find((q) => q.side === 'n')!;
  const sat = { x: n.at.x + g + 2.2, z: n.at.z + TOWER / 2 + 1.6 };
  const hall = { minX: sat.x + 0.7, maxX: sat.x + 0.7 + 2 * SCHOOL_HALF, minZ: sat.z - SCHOOL_HALF, maxZ: sat.z + SCHOOL_HALF };
  return { line, pieces, gates, coach, school: { at: sat, hall } };
}

/** 擋人擋車的地面方框（牆、塔；門楣不算；站房另外給），各邊加 radius */
export function wallBoxes(w: TitanWall, radius: number): Box[] {
  const grow = (b: Box) => ({ minX: b.minX - radius, maxX: b.maxX + radius, minZ: b.minZ - radius, maxZ: b.maxZ + radius });
  return w.pieces.filter((p) => p.bottom === 0).map((p) => grow(p.box));
}

export function nearSchool(w: TitanWall, p: Point): boolean {
  return Math.hypot(p.x - w.school.at.x, p.z - w.school.at.z) < COACH_R;
}

export function nearCoach(w: TitanWall, p: Point): boolean {
  return Math.hypot(p.x - w.coach.at.x, p.z - w.coach.at.z) < COACH_R;
}
