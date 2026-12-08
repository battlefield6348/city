// 巨人城的中世紀房子（S230）：用 Kenney Fantasy Town Kit 的零件拼（套件沒有整棟的，2026-12-08 使用者選拼法）。
// 純函式，不碰 Three.js：照層數與單號列出零件，場景照這份清單合併成一份幾何。
// 座標單位是「模組」：零件一格 1 × 1、一層牆高 1；一棟占地 2 × 2 格（x、z 都是 −1～1），正面（門）朝 −z（同 Kenney 建築模型）。
// 零件的方向：牆在自己那格的 +x 邊（ry 0 朝 +x 外）；`roof`／`roof-high` 是往 +x 升高的單坡。
import { keySeed } from './futureCity';

/** 超過幾層改石塔（使用者選：房子太高很怪，6 層以內照房子拼） */
export const TOWER_FROM = 7;

/** 用到的零件（`web/public/models/fantasy-town-kit/<名稱>.glb`），場景照這份載入 */
export const MEDIEVAL_PARTS = [
  'wall',
  'wall-door',
  'wall-window-stone',
  'wall-window-small',
  'wall-wood',
  'wall-wood-window-shutters',
  'wall-wood-window-small',
  'wall-wood-detail-cross',
  'roof',
  'roof-high',
  'roof-high-point',
  'chimney',
  'banner-red',
  'lantern'
] as const;
export type MedievalPart = (typeof MEDIEVAL_PARTS)[number];

/** 牆的外面離中心多遠（牆在格子邊上往內 0.1 厚）、旗幟零件的旗面離它原點多遠（`banner-red` 的 x 0.38～0.43） */
export const WALL_OUT = 1;
export const BANNER_OUT = 0.43;

export interface PartAt {
  name: MedievalPart;
  x: number;
  y: number;
  z: number;
  ry: number;
  sx?: number;
  sy?: number;
  sz?: number;
}

export interface MedievalPlan {
  kind: 'house' | 'tower';
  parts: PartAt[];
  /** 負責人顏色的旗幟（`banner-red` 的形狀，場景另外照負責人上色） */
  banner: { x: number; y: number; z: number; ry: number };
}

// 牆朝外的方向 → ry（rotateY：+x 轉到那個方向）
const FACE = { px: 0, nx: Math.PI, pz: -Math.PI / 2, nz: Math.PI / 2 } as const;
type Face = keyof typeof FACE;
const CELLS = [-0.5, 0.5];

interface Look {
  door: number; // 門在正面哪一格（0 左、1 右）
  green: boolean; // 綠瓦低屋頂（Kenney 的低屋頂是綠的、高屋頂是紅的）；不然紅瓦高屋頂
  cross: boolean; // 上層側牆用斜撐木構，不然小窗
}

function lookOf(key: string): Look {
  const s = keySeed(key);
  return { door: s & 1, green: (s >>> 1) % 3 === 0, cross: ((s >>> 3) & 1) === 1 };
}

/** 同一組外觀的房子共用一份幾何：場景照它分組 */
export function medievalShape(floors: number, key: string) {
  const l = lookOf(key);
  return floors >= TOWER_FROM ? `tower|${floors}|${l.door}` : `house|${floors}|${l.door}|${+l.green}|${+l.cross}`;
}

// 一層的四面牆：每格的外側邊各一片，pick 照那片的方向與是不是正面挑零件
function ring(y: number, pick: (face: Face, cell: number) => MedievalPart): PartAt[] {
  const out: PartAt[] = [];
  CELLS.forEach((x, i) => {
    for (const z of CELLS) {
      const faces: Face[] = [x > 0 ? 'px' : 'nx', z > 0 ? 'pz' : 'nz'];
      for (const f of faces) out.push({ name: pick(f, i), x, y, z, ry: FACE[f] });
    }
  });
  return out;
}

export function medievalPlan(floors: number, key: string): MedievalPlan {
  const n = Math.max(1, Math.floor(floors));
  const l = lookOf(key);
  const parts: PartAt[] = [];
  if (n >= TOWER_FROM) {
    // 石塔：每層石牆、正反面小窗、側面隔層開窗；一樓正面一格是門；頂上放大的尖錐屋頂
    for (let y = 0; y < n; y++) {
      parts.push(...ring(y, (f, cell) => {
        if (y === 0 && f === 'nz') return cell === l.door ? 'wall-door' : 'wall';
        if (f === 'nz' || f === 'pz') return 'wall-window-small';
        return y % 2 ? 'wall-window-small' : 'wall';
      }));
    }
    parts.push({ name: 'roof-high-point', x: 0, y: n, z: 0, ry: 0, sx: 2.1, sy: 2.6, sz: 2.1 });
    return { kind: 'tower', parts, banner: { x: 0, y: n - 1, z: -0.62, ry: FACE.nz } };
  }
  // 房子：一樓石牆（正面一格門、一格石框窗），二樓以上木構，正面百葉窗
  for (let y = 0; y < n; y++) {
    parts.push(...ring(y, (f, cell) => {
      if (y === 0) {
        if (f === 'nz') return cell === l.door ? 'wall-door' : 'wall-window-stone';
        return f === 'pz' ? 'wall' : 'wall-window-small';
      }
      if (f === 'nz') return 'wall-wood-window-shutters';
      if (f === 'pz') return 'wall-wood';
      return l.cross ? 'wall-wood-detail-cross' : 'wall-wood-window-small';
    }));
  }
  // 雙坡屋頂：屋脊沿 x（跟正面平行），前後兩排往中間升高
  const roof: MedievalPart = l.green ? 'roof' : 'roof-high';
  for (const x of CELLS) {
    parts.push({ name: roof, x, y: n, z: -0.5, ry: FACE.pz });
    parts.push({ name: roof, x, y: n, z: 0.5, ry: FACE.nz });
  }
  parts.push({ name: 'chimney', x: CELLS[1 - l.door]!, y: n + 0.1, z: 0.5, ry: 0 });
  // 旗幟掛在沒門那格的正面：兩層以上掛二樓，平房掛一樓
  return { kind: 'house', parts, banner: { x: CELLS[1 - l.door]!, y: n >= 2 ? 1 : 0, z: -0.62, ry: FACE.nz } };
}

/**
 * 巨人城的市政廳（S230-2）：蓋在原本市政大樓的占地裡（`cityHall.ts` 的 `cityHallBodies` 前兩塊，擋人擋車照舊），
 * 座標是廣場局部的世界單位、正面朝 +z（同 HALL），零件的 sx／sy／sz 是實際縮放（不是模組）。
 * 主樓 8 × 3 格兩層（一樓石牆、二樓木構）、拉長的紅瓦高屋頂；正門前的台階那塊改成 2 × 2 格四層的鐘樓（門在正面、尖錐屋頂、兩面旗）
 */
export const HALL_FLOOR = 1.2;
export function medievalHall(): { body: PartAt[]; tower: PartAt[] } {
  const body: PartAt[] = [];
  // 主樓：x −6.8～6.8、z −4.15～0.65（同 cityHallBodies 第一塊）
  const nx = 8, nz = 3, x0 = -6.8, z0 = -4.15, cw = 13.6 / nx, cd = 4.8 / nz;
  const wallAt = (out: PartAt[], cx: number, cz: number, y: number, f: Face, name: MedievalPart, w: number, d: number, h: number) =>
    out.push({ name, x: cx, y, z: cz, ry: FACE[f], ...(f === 'px' || f === 'nx' ? { sx: w, sz: d } : { sx: d, sz: w }), sy: h });
  for (let y = 0; y < 2; y++) {
    for (let i = 0; i < nx; i++) {
      for (let k = 0; k < nz; k++) {
        const cx = x0 + (i + 0.5) * cw, cz = z0 + (k + 0.5) * cd;
        const faces: Face[] = [];
        if (i === 0) faces.push('nx');
        if (i === nx - 1) faces.push('px');
        if (k === 0) faces.push('nz');
        if (k === nz - 1) faces.push('pz');
        for (const f of faces) {
          const front = f === 'nz' || f === 'pz';
          let name: MedievalPart;
          if (y === 0) name = front ? 'wall-window-stone' : 'wall';
          else name = front ? 'wall-wood-window-shutters' : 'wall-wood-detail-cross';
          wallAt(body, cx, cz, y * HALL_FLOOR, f, name, cw, cd, HALL_FLOOR);
        }
      }
    }
  }
  // 屋頂：每一欄前後各一片拉長的高屋頂（一片蓋半個進深），往中間升高
  const half = (nz * cd) / 2, zc = z0 + half;
  for (let i = 0; i < nx; i++) {
    const cx = x0 + (i + 0.5) * cw;
    body.push({ name: 'roof-high', x: cx, y: 2 * HALL_FLOOR, z: zc - half / 2, ry: FACE.pz, sx: half, sy: half * 0.85, sz: cw });
    body.push({ name: 'roof-high', x: cx, y: 2 * HALL_FLOOR, z: zc + half / 2, ry: FACE.nz, sx: half, sy: half * 0.85, sz: cw });
  }
  for (const x of [-4.25, 4.25]) body.push({ name: 'chimney', x, y: 2 * HALL_FLOOR + 0.3, z: zc - half / 2, ry: 0, sx: cw, sy: 1.6, sz: cd });
  // 鐘樓：台階那塊（z 0.65～3.45）正中間 2 × 2 格
  const tower: PartAt[] = [];
  const tw = 1.6, td = 1.3, floors = 4, tz0 = 0.65;
  for (let y = 0; y < floors; y++) {
    for (const i of [0, 1]) {
      for (const k of [0, 1]) {
        const cx = (i - 0.5) * tw, cz = tz0 + (k + 0.5) * td;
        const faces: Face[] = [i ? 'px' : 'nx', k ? 'pz' : 'nz'];
        for (const f of faces) {
          if (f === 'nz' && y < 2) continue; // 背面貼著主樓
          let name: MedievalPart;
          if (y === 0 && f === 'pz') name = i === 0 ? 'wall-door' : 'wall-window-stone';
          else name = y % 2 ? 'wall-window-small' : 'wall';
          wallAt(tower, cx, cz, y * HALL_FLOOR, f, name, tw, td, HALL_FLOOR);
        }
      }
    }
  }
  tower.push({ name: 'roof-high-point', x: 0, y: floors * HALL_FLOOR, z: tz0 + td, ry: 0, sx: 2 * tw * 1.05, sy: 3.2, sz: 2 * td * 1.05 });
  // 旗幟：鐘樓正面三樓兩格各一面（旗面在牆外）
  for (const i of [0, 1]) tower.push({ name: 'banner-red', x: (i - 0.5) * tw, y: 2 * HALL_FLOOR, z: tz0 + 2 * td - 0.36 * td, ry: FACE.pz, sx: td, sy: HALL_FLOOR, sz: tw * 0.9 });
  return { body, tower };
}
