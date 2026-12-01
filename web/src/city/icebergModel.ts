// 冰山與斷成兩截的郵輪（2026-12-01，見 titanic.ts）。
// 冰山沒有合適的 CC0 模型：用幾顆壓扁、頂點亂數推過的多面體疊成（flatShading 看起來像冰塊切面），水下一圈淡青色的冰裙。
// 郵輪沿用 Watercraft Kit 的 ship-ocean-liner：照斷點用 splitTriangles 切成船頭、船尾兩截，各自以自己的中心為原點。
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { BOATS } from './boat';
import { DRAFT, type BoatKit } from './boatModel';
import { partsObject, splitTriangles } from './kitModel';
import { SEA_Y } from './pier';
import { ICEBERG_R, pieces, type PiecePose, type SinkPose } from './titanic';

// 固定種子，大家看到的冰山長一樣
function rng(seed: number) {
  let s = seed;
  return () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
}

/** 冰山：原點在水線中心，水面上約 7 高、水線半徑約 ICEBERG_R。 */
export function makeIceberg(): THREE.Group {
  const rand = rng(20261201);
  const chunk = (r: number, sx: number, sy: number, sz: number, x: number, y: number, z: number) => {
    const g = new THREE.IcosahedronGeometry(r, 1);
    const p = g.getAttribute('position');
    for (let i = 0; i < p.count; i++) {
      const k = 0.75 + rand() * 0.5;
      p.setXYZ(i, p.getX(i) * k * sx + x, p.getY(i) * k * sy + y, p.getZ(i) * k * sz + z);
    }
    return g.toNonIndexed();
  };
  const body = mergeGeometries([
    chunk(ICEBERG_R, 1, 0.9, 0.85, 0, 0.6, 0), // 水線那一大塊
    chunk(ICEBERG_R * 0.7, 0.8, 1.6, 0.7, -0.6, 3, 0.4), // 主峰
    chunk(ICEBERG_R * 0.45, 0.8, 1.7, 0.8, 0.9, 4.6, -0.3), // 尖頂
    chunk(ICEBERG_R * 0.55, 1, 1, 1, 1.6, 1.6, 1.2) // 旁邊一塊
  ]);
  body.computeVertexNormals();
  const g = new THREE.Group();
  const ice = new THREE.Mesh(body, new THREE.MeshLambertMaterial({ color: '#eef7fc', emissive: '#203a48', flatShading: true }));
  ice.castShadow = true;
  g.add(ice);
  const skirt = new THREE.Mesh(
    new THREE.CylinderGeometry(ICEBERG_R * 1.25, ICEBERG_R * 1.6, 0.6, 14),
    new THREE.MeshBasicMaterial({ color: '#7fd3d8', transparent: true, opacity: 0.45, depthWrite: false })
  );
  skirt.position.y = -0.35;
  g.add(skirt);
  g.userData.noWeather = true; // 不積雪（本來就是冰）
  return g;
}

/** 沉船中的郵輪：root 照船的位置與朝向、tilt 左傾；bow、stern 兩截各自照 titanicPose 擺。 */
export interface SinkingShip {
  root: THREE.Group;
  roll: THREE.Group;
  bow: THREE.Group;
  stern: THREE.Group;
  lights: THREE.Points[];
}

// 一截：切出來的幾何移到以 c 為原點；舷窗燈是兩排暖黃的點（燈熄時藏起來）
function piece(parts: BoatKit['cruiser'], keep: (z: number) => boolean, c: number, lightsMat: THREE.PointsMaterial, z0: number, z1: number) {
  const mine = parts.map((p) => {
    const [rest, cut] = splitTriangles(p.geo, (a, b, d) => keep((a.z + b.z + d.z) / 3));
    rest.dispose();
    cut.translate(0, 0, -c);
    return { ...p, geo: cut };
  });
  const g = partsObject(mine);
  for (const p of mine) p.geo.dispose(); // partsObject 自己 clone 了
  const box = new THREE.Box3().setFromObject(g);
  const w = Math.max(Math.abs(box.min.x), box.max.x) + 0.01;
  const pts: number[] = [];
  for (const y of [0.38, 0.55]) for (let z = z0 + 0.25; z < z1 - 0.25; z += 0.28) for (const x of [-w, w]) pts.push(x, y * box.max.y * 0.5, z - c);
  const lights = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pts, 3)), lightsMat);
  g.add(lights);
  return { g, lights };
}

export function makeSinkingShip(kit: BoatKit): SinkingShip {
  const half = BOATS.cruiser.body.len;
  const { cut, bowC, sternC } = pieces(half);
  const mat = new THREE.PointsMaterial({ color: '#ffd38a', size: 0.12, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
  const bow = piece(kit.cruiser, (z) => z >= cut, bowC, mat, cut, half);
  const stern = piece(kit.cruiser, (z) => z < cut, sternC, mat, -half, cut);
  const roll = new THREE.Group();
  roll.add(bow.g, stern.g);
  const root = new THREE.Group();
  root.add(roll);
  root.userData.mover = true;
  return { root, roll, bow: bow.g, stern: stern.g, lights: [bow.lights, stern.lights] };
}

/** 照沉船姿態擺：y 往下為正，從正常吃水的位置往下沉。 */
export function placeSinkingShip(v: SinkingShip, s: { x: number; z: number; heading: number }, pose: SinkPose, lightsVisible: boolean) {
  v.root.position.set(s.x, 0, s.z);
  v.root.rotation.y = s.heading;
  v.roll.rotation.z = -pose.roll; // 同 placeBoatView：往左傾為正
  const put = (g: THREE.Group, p: PiecePose) => {
    g.visible = !p.gone;
    g.position.set(0, SEA_Y - DRAFT.cruiser - p.y, p.along);
    g.rotation.x = p.tilt; // 正的是船頭往下
  };
  put(v.bow, pose.bow);
  put(v.stern, pose.stern);
  for (const l of v.lights) l.visible = lightsVisible && pose.lightsOn;
}
