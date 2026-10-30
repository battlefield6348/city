// 直升機與停機坪的樣子（S35）：用方塊拼，沒有模型檔。直升機機頭朝 +z（跟車一樣，heading 直接用），原點在起落架底。
// 單位同場景：1 單位 ≈ 3.75 公尺；全長約 1.7（6 公尺多）、旋翼直徑 1.8，停得進最高那棟約 2～2.5 的屋頂。
import * as THREE from 'three';

const BODY = '#c8322b';
const GLASS = '#2a4a66';
const DARK = '#2f3237';

function box(w: number, h: number, d: number, color: string, x: number, y: number, z: number) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshLambertMaterial({ color }));
  m.position.set(x, y, z);
  m.castShadow = true;
  return m;
}

export interface HeliModel {
  obj: THREE.Group;
  rotor: THREE.Object3D; // 主旋翼（繞 y 轉）
  tail: THREE.Object3D; // 尾旋翼（繞 x 轉）
}

export function makeHeli(): HeliModel {
  const obj = new THREE.Group();
  // 起落架：兩條滑橇與四根支架
  for (const x of [-0.24, 0.24]) {
    obj.add(box(0.04, 0.04, 1.0, DARK, x, 0.02, 0));
    for (const z of [-0.25, 0.25]) obj.add(box(0.03, 0.1, 0.03, DARK, x, 0.09, z));
  }
  obj.add(
    box(0.5, 0.42, 0.9, BODY, 0, 0.35, 0), // 機艙
    box(0.46, 0.22, 0.32, GLASS, 0, 0.43, 0.34), // 擋風玻璃
    box(0.12, 0.12, 0.85, BODY, 0, 0.45, -0.85), // 尾桿
    box(0.04, 0.26, 0.18, BODY, 0, 0.58, -1.22), // 垂直尾翼
    box(0.06, 0.12, 0.06, DARK, 0, 0.62, 0) // 旋翼軸
  );
  const rotor = new THREE.Group();
  rotor.position.y = 0.69;
  rotor.add(box(1.8, 0.02, 0.08, DARK, 0, 0, 0), box(0.08, 0.02, 1.8, DARK, 0, 0, 0));
  const tail = new THREE.Group();
  tail.position.set(0.04, 0.58, -1.22);
  tail.add(box(0.02, 0.32, 0.04, DARK, 0, 0, 0));
  obj.add(rotor, tail);
  return { obj, rotor, tail };
}

/** 停機坪：size 見方的深灰平台，黃圈與白色 H；原點在平台底面中央。 */
export function makeHelipad(size: number): THREE.Group {
  const g = new THREE.Group();
  const flat = (geo: THREE.BufferGeometry, color: string, y: number) => {
    const m = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ color }));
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
