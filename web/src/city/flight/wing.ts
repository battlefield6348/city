// 機翼（S205）：照左翼畫（-x 往左、-z 往前、y 往上），場景再 scale.x = -1 鏡射成右翼。
// 細節照使用者給的照片：後掠、上反角、往上翹的深藍小翼、尾端紅色的襟翼滑軌整流罩、前緣縫翼與後緣襟翼／副翼的接縫、發動機、翼尖航行燈。
import * as THREE from 'three';

const ROOT_LE = -5, ROOT_TE = 4, TIP_LE = 9, TIP_TE = 11.6, SPAN = 32; // 翼根、翼尖前後緣的 z；翼展（從機身中心）
const edge = (z0: number, z1: number, x: number) => z0 + ((-x - 2) / (SPAN - 2)) * (z1 - z0);
export const teZ = (x: number) => edge(ROOT_TE, TIP_TE, x); // 後緣在 x 處的 z（x 是負的）
const leZ = (x: number) => edge(ROOT_LE, TIP_LE, x);

/** 一條貼在翼面上的細線（接縫）：從 (x0, z0) 到 (x1, z1)。 */
function seam(x0: number, z0: number, x1: number, z1: number, y: number, mat: THREE.Material) {
  const len = Math.hypot(x1 - x0, z1 - z0);
  const m = new THREE.Mesh(new THREE.BoxGeometry(len, 0.012, 0.03), mat);
  m.position.set((x0 + x1) / 2, y, (z0 + z1) / 2);
  m.rotation.y = -Math.atan2(z1 - z0, x1 - x0);
  return m;
}

/** side 1 是右翼（預設）、-1 是左翼。 */
export function makeWing(side: 1 | -1 = 1) {
  const g = new THREE.Group();
  const skin = new THREE.MeshStandardMaterial({ color: '#e4e7eb', roughness: 0.4, metalness: 0.3 });
  const grey = new THREE.MeshStandardMaterial({ color: '#b9bec6', roughness: 0.5, metalness: 0.3 });
  const line = new THREE.MeshBasicMaterial({ color: '#7d848e' });
  const red = new THREE.MeshStandardMaterial({ color: '#c8102e', roughness: 0.5 });
  const navy = new THREE.MeshStandardMaterial({ color: '#1f3f73', roughness: 0.45, metalness: 0.25 });
  const dark = new THREE.MeshStandardMaterial({ color: '#1b1d22', roughness: 0.7 });

  // 翼面：翼根厚、翼尖薄（兩層：上半在中間、下半往後緣變薄的感覺用整體縮放做）
  const shape = new THREE.Shape([new THREE.Vector2(-2, -ROOT_LE), new THREE.Vector2(-SPAN, -TIP_LE), new THREE.Vector2(-SPAN - 0.4, -TIP_TE), new THREE.Vector2(-2, -ROOT_TE)]);
  const geo = new THREE.ExtrudeGeometry(shape, { depth: 0.34, bevelEnabled: true, bevelThickness: 0.06, bevelSize: 0.08, bevelSegments: 2 });
  geo.rotateX(-Math.PI / 2);
  const p = geo.attributes.position!;
  for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) * (1 - (0.65 * (-p.getX(i) - 2)) / (SPAN - 2))); // 往翼尖變薄
  geo.computeVertexNormals();
  g.add(new THREE.Mesh(geo, skin));
  const top = (x: number) => 0.38 * (1 - (0.65 * (-x - 2)) / (SPAN - 2)) + 0.01;

  // 前緣縫翼、後緣襟翼（內外兩段）與副翼的接縫，加上擾流板
  const xs = [-3, -14, -14.5, -23, -23.5, -30];
  g.add(seam(-3, leZ(-3) + 0.9, -30, leZ(-30) + 0.6, top(-16), line));
  for (let i = 0; i < xs.length; i += 2) {
    const a = xs[i]!, b = xs[i + 1]!;
    g.add(seam(a, teZ(a) - 1.6, b, teZ(b) - 1.1, top((a + b) / 2), line)); // 襟翼前緣
    g.add(seam(a, teZ(a) - 1.6, a, teZ(a), top(a), line));
    g.add(seam(b, teZ(b) - 1.1, b, teZ(b), top(b), line));
  }
  for (let x = -5; x > -21; x -= 2.6) {
    const s = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.02, 0.9), grey); // 擾流板（顏色略深）
    s.position.set(x - 1.2, top(x - 1.2) + 0.005, teZ(x - 1.2) - 2.3);
    s.rotation.y = -Math.atan2(teZ(x - 2.4) - teZ(x), -2.4);
    g.add(s);
  }

  // 小翼：深藍、往上外翹
  // 形狀 x 是弦長（轉完後 x 大＝往前）、y 往上；頂端偏後＝後掠
  const wl = new THREE.Shape([new THREE.Vector2(0, 0), new THREE.Vector2(2.6, 0), new THREE.Vector2(0.55, 3.0), new THREE.Vector2(0, 3.0)]);
  const blade = new THREE.Mesh(new THREE.ExtrudeGeometry(wl, { depth: 0.14, bevelEnabled: false }), navy);
  blade.rotation.y = Math.PI / 2;
  const winglet = new THREE.Group();
  winglet.add(blade);
  winglet.rotation.z = 0.62; // 往外斜翹約 35 度（使用者：太垂直）
  winglet.position.set(-SPAN - 0.1, 0.12, TIP_TE);
  g.add(winglet);

  // 襟翼滑軌整流罩：後緣下方往後伸，尾端紅色
  // 細長、貼在翼下，只在後緣後面露一小截（使用者：太粗、凸太長像避雷針）
  for (const x of [-8, -13, -18.5, -24]) {
    const z = teZ(x), r = x > -15 ? 0.16 : 0.12;
    const fair = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.75, r, 2.6, 10).rotateX(Math.PI / 2), grey);
    fair.scale.y = 0.7; // 扁一點，像整流罩不像管子
    fair.position.set(x, -0.08, z - 1.0);
    const tip = new THREE.Mesh(new THREE.ConeGeometry(r * 0.76, 0.45, 10).rotateX(Math.PI / 2), red);
    tip.scale.y = 0.7;
    tip.position.set(x, -0.08, z + 0.52);
    g.add(fair, tip);
  }

  // 發動機：深藍短艙、紅唇、風扇面、尾錐、吊架
  const nac = new THREE.Group();
  const body = new THREE.Mesh(new THREE.CylinderGeometry(1.45, 1.1, 6.2, 28, 1, true).rotateX(Math.PI / 2), navy);
  body.material.side = THREE.DoubleSide;
  const lip = new THREE.Mesh(new THREE.TorusGeometry(1.42, 0.16, 10, 28), red);
  lip.position.z = -3.1;
  const fan = new THREE.Mesh(new THREE.CircleGeometry(1.35, 28), dark);
  fan.position.z = -2.7;
  fan.rotation.y = Math.PI;
  const cone = new THREE.Mesh(new THREE.ConeGeometry(0.55, 1.6, 16).rotateX(-Math.PI / 2), grey);
  cone.position.z = 3.7;
  nac.add(body, lip, fan, cone);
  nac.position.set(-10, -1.95, leZ(-10) - 1.6);
  const pylon = new THREE.Mesh(new THREE.BoxGeometry(0.35, 1.3, 4.6), skin);
  pylon.position.set(-10, -0.6, leZ(-10) + 0.1);
  g.add(nac, pylon);

  // 翼尖航行燈（右翼綠燈）與閃光燈
  const nav = new THREE.Mesh(new THREE.SphereGeometry(0.12, 10, 8), new THREE.MeshBasicMaterial({ color: side > 0 ? '#39ff6a' : '#ff3b3b' }));
  nav.position.set(-SPAN - 0.2, 0.2, TIP_LE + 0.3);
  const strobe = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true }));
  strobe.position.set(-SPAN - 0.3, 0.2, TIP_TE);
  g.add(nav, strobe);

  g.scale.x = -side; // 右翼是鏡射（three 照行列式自動翻面）
  g.rotation.z = 0.09 * side; // 上反角：翼尖往上（右翼在 +x 是正的轉角）
  return { obj: g, tick: (t: number) => ((strobe.material as THREE.MeshBasicMaterial).opacity = t % 1.3 < 0.08 ? 1 : 0) };
}
