// S229 巨木森林的樣子：樹幹（上細下粗的圓柱、底下一圈板根）與三團樹冠，各一組 InstancedMesh。
// 樹冠、板根標 userData.decor：子彈不擋（solidMeshes 不收），鉤索照樣釘得上（hookTarget 照整個 city 群組打）。
import * as THREE from 'three';
import type { GiantTree } from './giantForest';

export function makeGiantForest(trees: GiantTree[], colors: { bark: string; leaf: string; leafDark: string }): THREE.Group {
  const g = new THREE.Group();
  g.name = 'giant-forest';
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const v = new THREE.Vector3();
  const sc = new THREE.Vector3();
  const trunk = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.72, 1, 1, 9).translate(0, 0.5, 0), new THREE.MeshLambertMaterial({ color: colors.bark }), trees.length);
  const roots = new THREE.InstancedMesh(new THREE.ConeGeometry(1, 1, 9, 1, true).translate(0, 0.5, 0), new THREE.MeshLambertMaterial({ color: colors.bark, side: THREE.DoubleSide }), trees.length);
  const crownGeo = new THREE.IcosahedronGeometry(1, 1);
  const crown = new THREE.InstancedMesh(crownGeo, new THREE.MeshLambertMaterial({ color: '#ffffff', flatShading: true }), trees.length * 3);
  const leaf = new THREE.Color(colors.leaf);
  const dark = new THREE.Color(colors.leafDark);
  trees.forEach((t, i) => {
    trunk.setMatrixAt(i, m.compose(v.set(t.x, 0, t.z), q.identity(), sc.set(t.r, t.h, t.r)));
    roots.setMatrixAt(i, m.compose(v.set(t.x, 0, t.z), q.identity(), sc.set(t.r * 2.1, t.r * 2.4, t.r * 2.1)));
    // 三團樹冠：一團在頂、兩團往旁邊斜出去，大小與角度照樹的位置錯開
    const k = Math.sin(t.x * 12.9898 + t.z * 78.233) * 43758.5453;
    const a = (k - Math.floor(k)) * Math.PI * 2;
    const blobs: [number, number, number, number][] = [
      [0, t.h - t.crown * 0.55, 0, t.crown],
      [Math.cos(a) * t.crown * 0.75, t.crownY + t.crown * 0.55, Math.sin(a) * t.crown * 0.75, t.crown * 0.78],
      [Math.cos(a + 2.4) * t.crown * 0.7, (t.crownY + t.h) / 2, Math.sin(a + 2.4) * t.crown * 0.7, t.crown * 0.7]
    ];
    blobs.forEach(([dx, y, dz, s], j) => {
      crown.setMatrixAt(i * 3 + j, m.compose(v.set(t.x + dx, y, t.z + dz), q.setFromEuler(new THREE.Euler(0, a + j, 0)), sc.set(s, s * 0.7, s)));
      crown.setColorAt(i * 3 + j, j === 0 ? leaf : dark);
    });
  });
  roots.userData.decor = true;
  crown.userData.decor = true;
  for (const mesh of [trunk, roots, crown]) {
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.computeBoundingSphere();
    g.add(mesh);
  }
  return g;
}
