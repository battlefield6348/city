// 渦扇發動機（S205，照使用者給的寬體客機發動機照片）：銀色粗圓進氣唇口、深色進氣道裡的風扇葉片與整流錐、
// 白色風扇整流罩（前段鼓起往後收、兩道蓋板接縫、一道扣環線）、後面露出較細的金屬核心機艙、核心噴口與往後尖的尾錐。
// 不畫廠商標誌（商標）。原點在發動機軸線的最前端，往 +z 是往後；全長約 7.4、外徑約 2.9 公尺。
import * as THREE from 'three';

const v = (r: number, y: number) => new THREE.Vector2(r, y);
/** Lathe 的軸是 y，轉成 +z 往後。 */
const lathe = (pts: THREE.Vector2[], seg = 40) => new THREE.LatheGeometry(pts, seg).rotateX(Math.PI / 2);

export function makeEngine() {
  const g = new THREE.Group();
  const cowl = new THREE.MeshStandardMaterial({ color: '#eceef1', roughness: 0.38, metalness: 0.15, side: THREE.DoubleSide });
  const lip = new THREE.MeshStandardMaterial({ color: '#d6dade', roughness: 0.3, metalness: 0.35, side: THREE.DoubleSide }); // 金屬感不能調太高：沒有環境反射時會黑掉
  const inner = new THREE.MeshStandardMaterial({ color: '#2a2d33', roughness: 0.6, metalness: 0.3, side: THREE.DoubleSide });
  const core = new THREE.MeshStandardMaterial({ color: '#9aa0a8', roughness: 0.4, metalness: 0.45, side: THREE.DoubleSide });
  const dark = new THREE.MeshStandardMaterial({ color: '#3a3d43', roughness: 0.5, metalness: 0.6, side: THREE.DoubleSide });
  const seam = new THREE.MeshBasicMaterial({ color: '#9aa0a8' });

  // 進氣唇口：從進氣道內側繞過圓唇到外側
  g.add(new THREE.Mesh(lathe([v(1.2, 0.5), v(1.21, 0.18), v(1.25, 0.05), v(1.32, 0), v(1.4, 0.04), v(1.45, 0.16), v(1.47, 0.32)]), lip));
  // 風扇整流罩：前段鼓起、往後收到風扇噴口
  g.add(new THREE.Mesh(lathe([v(1.47, 0.32), v(1.5, 0.9), v(1.5, 1.8), v(1.46, 2.8), v(1.38, 3.7), v(1.27, 4.35)]), cowl));
  // 進氣道內壁與風扇
  g.add(new THREE.Mesh(lathe([v(1.2, 0.5), v(1.17, 1.1), v(1.15, 1.25)]), inner));
  const fanZ = 1.2;
  const disc = new THREE.Mesh(new THREE.CircleGeometry(1.15, 40), inner);
  disc.position.z = fanZ + 0.06;
  g.add(disc);
  const blade = new THREE.BoxGeometry(0.12, 0.82, 0.03);
  blade.translate(0, 0.62, 0);
  const blades = new THREE.InstancedMesh(blade, new THREE.MeshStandardMaterial({ color: '#5b6068', roughness: 0.35, metalness: 0.8 }), 24);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
  for (let i = 0; i < 24; i++) {
    e.set(0, 0.5, (i / 24) * Math.PI * 2, 'ZYX'); // 每片扭一個角度
    blades.setMatrixAt(i, m.compose(new THREE.Vector3(0, 0, fanZ), q.setFromEuler(e), new THREE.Vector3(1, 1, 1)));
  }
  g.add(blades);
  const spinner = new THREE.Mesh(lathe([v(0, 0.55), v(0.18, 0.7), v(0.3, 0.95), v(0.34, 1.2)], 24), lip);
  g.add(spinner);
  // 整流罩接縫（兩圈）與側面扣環線
  for (const z of [1.05, 2.75]) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(z < 2 ? 1.505 : 1.465, 0.012, 4, 48), seam);
    ring.position.z = z;
    g.add(ring);
  }
  const latch = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.02, 1.6), seam);
  latch.position.set(-1.0, -1.08, 1.9);
  latch.rotation.z = Math.PI / 4;
  g.add(latch);
  // 風扇噴口（後面看進去是暗的）與金屬核心機艙
  g.add(new THREE.Mesh(lathe([v(1.27, 4.35), v(1.05, 4.3), v(0.98, 4.1)]), inner));
  g.add(new THREE.Mesh(lathe([v(0.98, 3.9), v(0.97, 4.6), v(0.86, 5.6), v(0.66, 6.4)]), core));
  g.add(new THREE.Mesh(lathe([v(0.66, 6.4), v(0.6, 6.42), v(0.52, 6.3)]), dark));
  // 尾錐
  g.add(new THREE.Mesh(lathe([v(0.52, 6.1), v(0.48, 6.5), v(0.3, 7.0), v(0, 7.4)], 24), dark));
  return g;
}

/** 吊架：從發動機頂往後上掛到機翼下面，再往後延伸成整流罩。原點同發動機（最前端軸線），r 是發動機外徑。 */
export function makePylon(wingBottom: number, material: THREE.Material) {
  const s = new THREE.Shape([
    new THREE.Vector2(1.0, 1.42),
    new THREE.Vector2(2.4, wingBottom),
    new THREE.Vector2(7.6, wingBottom),
    new THREE.Vector2(8.4, 0.75),
    new THREE.Vector2(6.0, 0.95),
    new THREE.Vector2(4.2, 1.42)
  ]);
  const geo = new THREE.ExtrudeGeometry(s, { depth: 0.42, bevelEnabled: true, bevelSize: 0.08, bevelThickness: 0.08, bevelSegments: 2 });
  geo.translate(0, 0, -0.21);
  geo.rotateY(-Math.PI / 2); // 形狀的 x 變成往後（+z）、擠出方向變成左右
  return new THREE.Mesh(geo, material);
}
