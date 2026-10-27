import type { Building, District } from './layout';

// 房子零件配置：純函式，不碰 Three.js。每棟建築由 Kenney Building Kit 的零件拼成，
// 只有蓋好的樓層有牆（還沒蓋好的仍是場景畫的藍圖樓層）；樓層數、占地照 layout 的語意。

export const FLOOR_HEIGHT = 0.8; // 一層約 3 公尺（1 單位 ≈ 3.75 公尺）

export type HousePart = 'window' | 'door' | 'roof' | 'slab';
export type Side = 'n' | 'e' | 's' | 'w';

// 零件的模型檔與原始尺寸（下載的 glb 量出來的半寬、高；牆沿模型 z 軸延伸、厚度在 x 軸）
export const PARTS: Record<HousePart, { file: string; halfX: number; halfZ: number; height: number }> = {
  // 用寬版（長 4）：同樣的牆面三角形少一半，四百多棟全畫時差很多
  window: { file: 'wall-window-wide-square.glb', halfX: 0.1, halfZ: 2, height: 2.4 },
  door: { file: 'wall-doorway-wide-square.glb', halfX: 0.1, halfZ: 2, height: 2.4 },
  roof: { file: 'roof-flat-square.glb', halfX: 1.197, halfZ: 1.197, height: 0.4 },
  slab: { file: 'floor.glb', halfX: 1, halfZ: 1, height: 0.1 }
};

// 模型一層樓高 2.4，等比縮成 FLOOR_HEIGHT
const KIT = FLOOR_HEIGHT / PARTS.window.height;
// 屋頂（含女兒牆）縮放後的高度：屋頂上的起重機、旗子要站在它上面
export const ROOF_HEIGHT = PARTS.roof.height * KIT;

// 模型 +x 是牆的外側；rotY 讓它朝向那一面（+x 轉 θ 後是 (cos θ, -sin θ)）
const ROT: Record<Side, number> = { e: 0, n: Math.PI / 2, w: Math.PI, s: -Math.PI / 2 };

// x、z 相對建築中心；y 是零件底部、相對街區地面；sx/sy/sz 是對原始模型的縮放
export interface HousePiece {
  part: HousePart;
  x: number;
  y: number;
  z: number;
  rotY: number;
  sx: number;
  sy: number;
  sz: number;
}

export function housePieces(b: Building, door: Side): HousePiece[] {
  const pieces: HousePiece[] = [];
  const half = b.size / 2;
  // 一面牆分幾片：照模型原本的牆寬算，占地小的至少一片
  const n = Math.max(1, Math.round(b.size / (2 * PARTS.window.halfZ * KIT)));
  const thick = 2 * PARTS.window.halfX * KIT;
  const inset = half - thick / 2; // 牆外側貼齊占地邊緣

  for (let f = 0; f < b.builtFloors; f++) {
    for (const side of ['e', 'n', 'w', 's'] as const) {
      // 東西向的牆蓋滿整邊；南北向的兩端各讓一個牆厚，轉角不會兩面牆疊在同一平面上閃爍
      const span = side === 'e' || side === 'w' ? b.size : b.size - 2 * thick;
      const seg = span / n;
      for (let i = 0; i < n; i++) {
        const along = -span / 2 + (i + 0.5) * seg;
        const isDoor = f === 0 && side === door && i === Math.floor(n / 2);
        const [x, z] = wallPosition(side, inset, along);
        const part = isDoor ? 'door' : 'window';
        pieces.push({ part, x, y: f * FLOOR_HEIGHT, z, rotY: ROT[side], sx: KIT, sy: KIT, sz: seg / 2 / PARTS[part].halfZ });
      }
    }
  }

  if (b.builtFloors > 0) {
    // 全部蓋好加屋頂；還沒蓋完就在蓋好的最上層封一片樓板，從藍圖樓層看下去不會是空心的
    const part = b.builtFloors === b.floors ? 'roof' : 'slab';
    const s = half / PARTS[part].halfX;
    pieces.push({ part, x: 0, y: b.builtFloors * FLOOR_HEIGHT, z: 0, rotY: 0, sx: s, sy: KIT, sz: s });
  }
  return pieces;
}

// 牆片中心：inset 是牆離建築中心的距離，along 是沿著牆的位置
function wallPosition(side: Side, inset: number, along: number): [number, number] {
  switch (side) {
    case 'e':
      return [inset, along];
    case 'w':
      return [-inset, along];
    case 'n':
      return [along, -inset];
    case 's':
      return [along, inset];
  }
}

// 門開在離街區外緣最近的那一面（街區外圈是人行道與道路）；一樣近時依 s、e、n、w 的順序
export function doorSide(b: Building, d: District): Side {
  const dist: [Side, number][] = [
    ['s', d.z + d.depth - b.z],
    ['e', d.x + d.width - b.x],
    ['n', b.z - d.z],
    ['w', b.x - d.x]
  ];
  return dist.reduce((best, cur) => (cur[1] < best[1] ? cur : best))[0];
}
