// 直升機與停機坪的樣子（S35）：用基本幾何拼（蛋形機身、玻璃座艙罩、漸細的尾桿），沒有模型檔。
// 直升機機頭朝 +z（跟車一樣，heading 直接用），原點在起落架底；單位同場景：1 單位 ≈ 3.75 公尺，
// 全長約 1.6（6 公尺）、旋翼直徑 1.9，停得進最高那棟約 2～2.5 的屋頂。
import * as THREE from 'three';

const BODY = '#c8322b';
const TRIM = '#e9e6df';
const GLASS = '#22384f';
const DARK = '#2f3237';

const mat = (color: string, extra: THREE.MeshLambertMaterialParameters = {}) => new THREE.MeshLambertMaterial({ color, ...extra });

function part(geo: THREE.BufferGeometry, color: string, x: number, y: number, z: number, extra?: THREE.MeshLambertMaterialParameters) {
  const m = new THREE.Mesh(geo, mat(color, extra));
  m.position.set(x, y, z);
  m.castShadow = true;
  return m;
}

// 沿 z 軸的圓柱（尾桿、滑橇）：three 的圓柱沿 y，轉到 z；radiusTop 那端朝 −z（機尾）
const tube = (rTail: number, rNose: number, len: number) => new THREE.CylinderGeometry(rTail, rNose, len, 10).rotateX(-Math.PI / 2);
// 蛋形：單位球再各軸縮放
const egg = (sx: number, sy: number, sz: number) => new THREE.SphereGeometry(1, 18, 12).scale(sx, sy, sz);

export interface HeliModel {
  obj: THREE.Group;
  rotor: THREE.Object3D; // 主旋翼（繞 y 轉）
  tail: THREE.Object3D; // 尾旋翼（繞 x 轉）
}

export function makeHeli(): HeliModel {
  const obj = new THREE.Group();
  // 起落架：兩條滑橇（前端翹起）、四根往內斜的支架
  for (const side of [-1, 1]) {
    const x = side * 0.25;
    obj.add(part(tube(0.016, 0.016, 0.95), DARK, x, 0.02, -0.02));
    const tip = part(tube(0.016, 0.016, 0.12), DARK, x, 0.045, 0.49);
    tip.rotation.x = -0.5;
    obj.add(tip);
    for (const z of [-0.2, 0.22]) {
      const strut = part(new THREE.BoxGeometry(0.02, 0.2, 0.02), DARK, side * 0.21, 0.12, z);
      strut.rotation.z = side * 0.45;
      obj.add(strut);
    }
  }
  obj.add(
    part(egg(0.3, 0.26, 0.5), BODY, 0, 0.38, 0.02), // 機身
    part(egg(0.29, 0.06, 0.38), TRIM, 0, 0.27, 0.0), // 機腹白色飾條
    part(egg(0.25, 0.2, 0.28), GLASS, 0, 0.44, 0.24, { transparent: true, opacity: 0.85 }), // 座艙罩
    part(new THREE.BoxGeometry(0.26, 0.13, 0.42), BODY, 0, 0.6, -0.12), // 引擎罩
    part(tube(0.03, 0.075, 1.0), BODY, 0, 0.47, -0.82), // 尾桿：機身那端粗、尾巴細
    part(new THREE.BoxGeometry(0.34, 0.015, 0.09), BODY, 0, 0.47, -1.05), // 水平尾翼
    part(new THREE.BoxGeometry(0.02, 0.24, 0.15), BODY, 0, 0.57, -1.29), // 垂直尾翼
    part(new THREE.CylinderGeometry(0.022, 0.022, 0.1, 8), DARK, 0, 0.71, -0.05) // 旋翼軸
  );
  const rotor = new THREE.Group();
  rotor.position.set(0, 0.77, -0.05);
  rotor.add(part(new THREE.CylinderGeometry(0.05, 0.05, 0.035, 10), DARK, 0, 0, 0)); // 旋翼頭
  for (const a of [0, Math.PI / 2]) {
    const blade = part(new THREE.BoxGeometry(1.9, 0.01, 0.06), DARK, 0, 0.01, 0);
    blade.rotation.y = a;
    rotor.add(blade);
  }
  const tail = new THREE.Group();
  tail.position.set(0.035, 0.6, -1.29);
  tail.add(part(new THREE.BoxGeometry(0.01, 0.3, 0.03), DARK, 0, 0, 0), part(new THREE.BoxGeometry(0.01, 0.03, 0.3), DARK, 0, 0, 0));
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
