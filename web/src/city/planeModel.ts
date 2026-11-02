// 飛機的樣子（S40 用基本幾何拼；S41 起有模型就用模型，拼的留著當模型還沒載好時的備案）。機頭朝 +z（同車，heading 直接用），原點在輪子底。
// 客機約 8 長、翼展 8（30 公尺，比真的小、但比車大很多）；可以開的小飛機約 2.4 長、翼展 3（Cessna 那種上單翼螺旋槳機）。
import * as THREE from 'three';
import { fitMatrix, partsObject, type ModelPart } from './kitModel';

// S41 起用的模型（Poly Pizza，CC-BY 3.0）：客機「very cute airplane」by Akash Rudra、小飛機「Jet」by Poly by Google。
// 載入後轉正（機頭 +z、原點在輪子底的外框中心）縮好；還沒載入或載入失敗照舊用下面基本幾何拼的。
function fitted(parts: ModelPart[], yaw: number, length: number): ModelPart[] {
  const fit = fitMatrix(parts, yaw, length);
  return parts.map((p) => ({ ...p, geo: p.geo.applyMatrix4(fit) }));
}
/** 客機：原始模型機身歪了約 17.4 度（主軸量出來的），轉回來、全長 8。 */
export const airlinerKit = (parts: ModelPart[]) => fitted(parts, 0.304, 8);
/** 小飛機：原始模型已經機頭朝 +z，縮到全長 2.4。 */
export const smallPlaneKit = (parts: ModelPart[]) => fitted(parts, 0, 2.4);
// 客機原本的紅色塗裝（尾翼、腰線）換成航空公司的顏色；原本有亮紅、暗紅兩階，照紅色的亮度比例保留明暗
const isLivery = (c: THREE.Color) => c.r > 0.4 && c.g < 0.1 && c.b < 0.1;
const LIVERY_BRIGHT = 0.8; // 塗裝裡最亮那階紅的 r

const mat = (color: string) => new THREE.MeshLambertMaterial({ color });
function part(geo: THREE.BufferGeometry, color: string, x: number, y: number, z: number) {
  const m = new THREE.Mesh(geo, mat(color));
  m.position.set(x, y, z);
  m.castShadow = true;
  return m;
}
// 沿 z 軸的圓柱：rBack 那端朝 −z
const tube = (rBack: number, rFront: number, len: number) => new THREE.CylinderGeometry(rBack, rFront, len, 14).rotateX(-Math.PI / 2);
const box = (x: number, y: number, z: number) => new THREE.BoxGeometry(x, y, z);

/** 客機：白色機身、color 是尾翼與腰線（航空公司的顏色）。 */
export function makeAirliner(color: string, kit?: ModelPart[] | null): THREE.Group {
  if (kit) return partsObject(kit, (c) => (isLivery(c) ? new THREE.Color(color).multiplyScalar(Math.min(1, c.r / LIVERY_BRIGHT)) : null));
  const g = new THREE.Group();
  const white = '#f1f2f4';
  const y = 1.1;
  g.add(part(tube(0.55, 0.55, 6), white, 0, y, 0.3)); // 機身
  g.add(part(new THREE.SphereGeometry(0.55, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2).rotateX(Math.PI / 2).scale(1, 1, 1.6), white, 0, y, 3.3)); // 機頭
  g.add(part(tube(0.12, 0.55, 2.2), white, 0, y + 0.15, -3.8)); // 機尾收窄
  g.add(part(box(0.06, 0.3, 6), color, 0.56, y, 0.3), part(box(0.06, 0.3, 6), color, -0.56, y, 0.3)); // 腰線
  g.add(part(box(0.06, 0.25, 0.9), '#25313d', 0, y + 0.3, 3.6)); // 駕駛艙窗
  // 主翼（往後掠：兩半各轉一點）
  for (const s of [-1, 1]) {
    const wing = part(box(3.8, 0.12, 1.4), '#d8dbe0', s * 2.2, y - 0.2, 0.2);
    wing.rotation.y = s * 0.25;
    g.add(wing);
    g.add(part(tube(0.28, 0.28, 1.3), '#c8ccd2', s * 1.9, y - 0.55, 0.9)); // 引擎
    g.add(part(box(1.4, 0.08, 0.7), white, s * 0.85, y + 0.85, -4.3)); // 水平尾翼
  }
  g.add(part(box(0.12, 1.7, 1.3), color, 0, y + 1.2, -4.2)); // 垂直尾翼
  // 起落架
  for (const [x, z] of [[0, 2.8], [0.9, -0.3], [-0.9, -0.3]] as const) g.add(part(box(0.15, 0.55, 0.3), '#2a2d31', x, 0.28, z));
  return g;
}

export interface SmallPlane {
  obj: THREE.Group;
  prop: THREE.Object3D; // 螺旋槳（繞 z 轉）
  gear?: THREE.Object3D; // 收得起來的起落架（模型才有；拼的是固定輪）
}

// 噴射機的起落架（S41）：前輪、翼根下兩個主輪；高 GEAR_H（約 45 公分）
const GEAR_H = 0.12;
const GEAR_WHEEL = 0.045;
const GEAR_SPOTS = [[0, 0.9], [0.2, 0.25], [-0.2, 0.25]] as const;
const GEAR_SECONDS = 0.6; // 收放要多久
export const GEAR_UP_AT = 0.3; // 離地超過這個高度收起

/** 每格收放起落架：離地超過 GEAR_UP_AT 往上縮進機腹，低於就放下來。 */
export function stepGear(gear: THREE.Object3D | undefined, alt: number, dt: number) {
  if (!gear) return;
  const k = THREE.MathUtils.clamp(gear.scale.y + (alt > GEAR_UP_AT ? -dt : dt) / GEAR_SECONDS, 0, 1);
  gear.scale.y = Math.max(k, 1e-3); // 縮成 0 的矩陣不能反算（射線、影子）
  gear.visible = k > 0;
}

/** 可以開的小飛機：上單翼、機頭一個螺旋槳、三個固定輪。 */
export function makeSmallPlane(kit?: ModelPart[] | null): SmallPlane {
  // 噴射機沒有螺旋槳，prop 是空的
  // 模型是收起起落架的飛行姿態（機腹貼地），機身抬高 GEAR_H、底下加三組起落架
  if (kit) {
    const body = partsObject(kit);
    body.position.y = GEAR_H;
    const gear = new THREE.Group();
    gear.position.y = GEAR_H;
    for (const [x, z] of GEAR_SPOTS) {
      gear.add(part(box(0.025, GEAR_H, 0.025), '#555', x, -GEAR_H / 2, z));
      gear.add(part(new THREE.CylinderGeometry(GEAR_WHEEL, GEAR_WHEEL, 0.035, 10).rotateZ(Math.PI / 2), '#222', x, GEAR_WHEEL - GEAR_H, z));
    }
    const prop = new THREE.Object3D();
    const obj = new THREE.Group();
    obj.add(body, gear, prop);
    return { obj, prop, gear };
  }
  const g = new THREE.Group();
  const body = '#f4f1e8';
  const trim = '#c0392b';
  const y = 0.38;
  g.add(part(tube(0.1, 0.2, 2), body, 0, y, 0)); // 機身
  g.add(part(tube(0.04, 0.1, 0.6), body, 0, y + 0.04, -1.25)); // 機尾
  g.add(part(box(0.32, 0.18, 0.5), '#2f4f6a', 0, y + 0.2, 0.35)); // 座艙窗
  g.add(part(box(3, 0.06, 0.45), body, 0, y + 0.3, 0.25)); // 上單翼
  g.add(part(box(3.02, 0.065, 0.12), trim, 0, y + 0.3, 0.05)); // 翼上的色條
  g.add(part(box(1, 0.04, 0.3), body, 0, y + 0.05, -1.45)); // 水平尾翼
  g.add(part(box(0.04, 0.4, 0.35), trim, 0, y + 0.25, -1.45)); // 垂直尾翼
  g.add(part(new THREE.ConeGeometry(0.1, 0.2, 10).rotateX(Math.PI / 2), '#888', 0, y, 1.1)); // 機頭罩
  const prop = part(box(0.7, 0.06, 0.02), '#333', 0, y, 1.22);
  g.add(prop);
  for (const [x, z] of [[0, 0.75], [0.35, 0], [-0.35, 0]] as const) {
    g.add(part(box(0.03, y - 0.1, 0.03), '#555', x, (y - 0.1) / 2 + 0.06, z));
    g.add(part(new THREE.CylinderGeometry(0.07, 0.07, 0.05, 10).rotateZ(Math.PI / 2), '#222', x, 0.07, z));
  }
  return { obj: g, prop };
}
