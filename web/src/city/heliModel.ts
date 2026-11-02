// 直升機與停機坪的樣子（S35 用基本幾何拼成黑鷹 UH-60，使用者要求；S41 起有模型就用模型，拼的留著當模型還沒載好時的備案）。
// 直升機機頭朝 +z（跟車一樣，heading 直接用），模型的 +x 是機身左邊；原點在輪子底。單位同場景：1 單位 ≈ 3.75 公尺，
// 真的黑鷹機身約 15 公尺、旋翼 16 公尺，屋頂停不下，縮成全長約 2.4（9 公尺）、旋翼直徑 2.4。
import * as THREE from 'three';
import { fitMatrix, partsObject, splitTriangles, type ModelPart } from './kitModel';

const BODY = '#3b4233'; // 深橄欖綠
const DARK = '#24272a';
const GLASS = '#1d2c3a';

const mat = (color: string, extra: THREE.MeshLambertMaterialParameters = {}) => new THREE.MeshLambertMaterial({ color, ...extra });

function part(geo: THREE.BufferGeometry, color: string, x: number, y: number, z: number, extra?: THREE.MeshLambertMaterialParameters) {
  const m = new THREE.Mesh(geo, mat(color, extra));
  m.position.set(x, y, z);
  m.castShadow = true;
  return m;
}

// 沿 z 軸的圓柱（尾桿）：three 的圓柱沿 y，轉到 z；radiusTop 那端朝 −z（機尾）
const tube = (rTail: number, rNose: number, len: number) => new THREE.CylinderGeometry(rTail, rNose, len, 10).rotateX(-Math.PI / 2);
// 沿 x 軸的輪子
const wheel = (r: number, w: number) => new THREE.CylinderGeometry(r, r, w, 12).rotateZ(Math.PI / 2);
// 蛋形：單位球再各軸縮放
const egg = (sx: number, sy: number, sz: number) => new THREE.SphereGeometry(1, 18, 12).scale(sx, sy, sz);

export interface HeliModel {
  obj: THREE.Group;
  rotor: THREE.Object3D; // 主旋翼（繞 y 轉）
  tail: THREE.Object3D; // 尾旋翼（繞 x 轉）
}

/** S41 起用的直升機模型（Poly Pizza「Helicopter」by jeremy，CC-BY 3.0）：機身與切出來的主旋翼，已轉正縮好。 */
export interface HeliKit {
  body: ModelPart[];
  rotor: ModelPart[];
}

// 原始模型機頭朝 +x、旋翼軸在 (1.38, 0)、槳葉高 9.07～9.17（其他零件都不在這個高度）；沒有尾旋翼
const HUB_X = 1.38;
const BLADE_Y = [9.0, 9.2] as const;
const HELI_LENGTH = 2.3; // 跟原本拼的差不多（旋翼直徑約 2.7）

/** 把載入的模型轉成 HeliKit：機頭轉到 +z、原點在旋翼軸正下方的地面、全長 HELI_LENGTH。 */
export function heliKit(parts: ModelPart[]): HeliKit {
  const fit = fitMatrix(parts, -Math.PI / 2, HELI_LENGTH, { x: 0, z: HUB_X });
  const body: ModelPart[] = [];
  const rotor: ModelPart[] = [];
  const inBlade = (v: THREE.Vector3) => v.y >= BLADE_Y[0] && v.y <= BLADE_Y[1];
  for (const p of parts) {
    const [rest, blades] = splitTriangles(p.geo, (a, b, c) => inBlade(a) && inBlade(b) && inBlade(c));
    p.geo.dispose();
    body.push({ ...p, geo: rest.applyMatrix4(fit) });
    if (blades.getAttribute('position').count) rotor.push({ ...p, geo: blades.applyMatrix4(fit) });
    else blades.dispose();
  }
  return { body, rotor };
}

/** 有 kit 就用模型（尾旋翼是空的，沒東西轉），還沒載入或載入失敗用基本幾何拼的黑鷹。 */
export function makeHeli(kit?: HeliKit | null): HeliModel {
  if (kit) {
    const obj = partsObject(kit.body);
    const rotor = partsObject(kit.rotor);
    const tail = new THREE.Object3D();
    obj.add(rotor, tail);
    return { obj, rotor, tail };
  }
  const obj = new THREE.Group();
  obj.add(
    part(new THREE.BoxGeometry(0.52, 0.42, 1.05), BODY, 0, 0.36, 0.05), // 方正的機艙
    part(new THREE.BoxGeometry(0.46, 0.3, 0.32), BODY, 0, 0.3, 0.72), // 機鼻（比機艙矮一階）
    part(egg(0.23, 0.13, 0.17), BODY, 0, 0.3, 0.88), // 圓鼻頭
    part(new THREE.BoxGeometry(0.44, 0.16, 0.26), GLASS, 0, 0.5, 0.66), // 駕駛艙玻璃
    part(new THREE.BoxGeometry(0.36, 0.15, 0.62), BODY, 0, 0.64, 0.02), // 機頂引擎罩
    part(tube(0.04, 0.04, 0.16), DARK, 0.2, 0.64, -0.24), // 左右排氣管
    part(tube(0.04, 0.04, 0.16), DARK, -0.2, 0.64, -0.24),
    part(tube(0.05, 0.13, 1.0), BODY, 0, 0.47, -0.95), // 尾桿：機身那端粗、尾巴細
    part(new THREE.BoxGeometry(0.56, 0.02, 0.13), BODY, 0, 0.44, -1.36), // 水平尾翼（在尾翼下方）
    part(new THREE.CylinderGeometry(0.022, 0.022, 0.12, 8), DARK, 0, 0.77, 0.05) // 旋翼軸
  );
  // 側門與窗：機艙兩側各一扇深色滑門、一個小窗
  for (const side of [-1, 1]) {
    obj.add(part(new THREE.BoxGeometry(0.01, 0.26, 0.38), DARK, side * 0.262, 0.4, 0.1));
    obj.add(part(new THREE.BoxGeometry(0.01, 0.1, 0.12), GLASS, side * 0.262, 0.46, 0.42));
  }
  // 往後傾的尾翼（尾旋翼裝在右邊，模型的 −x）
  const fin = part(new THREE.BoxGeometry(0.04, 0.4, 0.2), BODY, 0, 0.62, -1.45);
  fin.rotation.x = -0.35;
  obj.add(fin);
  // 起落架：兩個主輪在機艙前段、一個尾輪
  for (const side of [-1, 1]) {
    obj.add(part(wheel(0.07, 0.05), DARK, side * 0.3, 0.07, 0.38));
    obj.add(part(new THREE.BoxGeometry(0.05, 0.03, 0.03), DARK, side * 0.27, 0.13, 0.38));
  }
  obj.add(part(wheel(0.04, 0.03), DARK, 0, 0.04, -1.22), part(new THREE.BoxGeometry(0.02, 0.38, 0.02), DARK, 0, 0.25, -1.22));
  const rotor = new THREE.Group();
  rotor.position.set(0, 0.84, 0.05);
  rotor.add(part(new THREE.CylinderGeometry(0.06, 0.06, 0.04, 10), DARK, 0, 0, 0)); // 旋翼頭
  for (let i = 0; i < 4; i++) {
    const blade = part(new THREE.BoxGeometry(1.2, 0.01, 0.07), DARK, 0, 0.01, 0);
    blade.geometry.translate(0.6, 0, 0); // 從中心往外一片，四片
    blade.rotation.y = (i * Math.PI) / 2;
    rotor.add(blade);
  }
  const tail = new THREE.Group();
  tail.position.set(-0.04, 0.78, -1.52);
  tail.add(part(new THREE.BoxGeometry(0.01, 0.34, 0.035), DARK, 0, 0, 0), part(new THREE.BoxGeometry(0.01, 0.035, 0.34), DARK, 0, 0, 0));
  obj.add(rotor, tail);
  return { obj, rotor, tail };
}

/** 停機坪：size 見方的深灰平台，黃圈與白色 H；原點在平台底面中央。 */
export function makeHelipad(size: number): THREE.Group {
  const g = new THREE.Group();
  const flat = (geo: THREE.BufferGeometry, color: string, y: number) => {
    const m = new THREE.Mesh(geo, mat(color));
    m.position.y = y;
    m.receiveShadow = true;
    return m;
  };
  g.add(flat(new THREE.BoxGeometry(size, 0.02, size), '#3b3f45', 0.01));
  g.add(flat(new THREE.RingGeometry(size * 0.33, size * 0.39, 40).rotateX(-Math.PI / 2), '#f2c230', 0.021));
  const h = size * 0.16;
  for (const [w, d, x] of [[h * 0.25, h * 1.6, -h * 0.55], [h * 0.25, h * 1.6, h * 0.55], [h * 1.1, h * 0.25, 0]] as const) {
    const bar = flat(new THREE.BoxGeometry(w, 0.004, d), '#f4f4f0', 0.022);
    bar.position.x = x;
    g.add(bar);
  }
  return g;
}
