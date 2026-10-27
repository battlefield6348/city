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
  const seg = b.size / n;
  const inset = half - PARTS.window.halfX * KIT; // 牆外側貼齊占地邊緣

  for (let f = 0; f < b.builtFloors; f++) {
    for (const side of ['e', 'n', 'w', 's'] as const) {
      for (let i = 0; i < n; i++) {
        const along = -half + (i + 0.5) * seg;
        const isDoor = f === 0 && side === door && i === Math.floor(n / 2);
        const [x, z] =
          side === 'e' ? [inset, along] : side === 'w' ? [-inset, along] : side === 'n' ? [along, -inset] : [along, inset];
        const part = isDoor ? 'door' : 'window';
        pieces.push({ part, x, y: f * FLOOR_HEIGHT, z, rotY: ROT[side], sx: KIT, sy: KIT, sz: seg / 2 / PARTS[part].halfZ });
      }
    }
  }

  const top = b.builtFloors * FLOOR_HEIGHT;
  if (b.builtFloors > 0 && b.builtFloors === b.floors) {
    const s = half / PARTS.roof.halfX;
    pieces.push({ part: 'roof', x: 0, y: top, z: 0, rotY: 0, sx: s, sy: KIT, sz: s });
  } else if (b.builtFloors > 0) {
    // 還沒蓋完：蓋好的最上層封一片樓板，從藍圖樓層看下去不會是空心的
    const s = half / PARTS.slab.halfX;
    pieces.push({ part: 'slab', x: 0, y: top, z: 0, rotY: 0, sx: s, sy: KIT, sz: s });
  }
  return pieces;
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
