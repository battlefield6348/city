// 景觀咖啡廳的樣子（S133，方塊拼，照使用者給的照片）：面海與兩側整面挑高落地玻璃、白色窗框（中間一道橫樑分上下兩層）、
// 白色後牆（門口留開）與屋頂、圓球吊燈、往窗邊一階一階下去的木頭座位區、深色坐墊與小桌、中間兩階的植栽；
// 前半段懸空，底下柱子撐到山坡。原點在後牆中間的門口地板，+z 往海（group 轉 heading）；x 是往海看的右手邊（cafe.ts 的 −s）。
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { CAFE, cafeLocal, planterSpan, type Cafe } from './cafe';

const box = (w: number, h: number, d: number, x: number, y: number, z: number) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);

// 固定種子的亂數（吊燈的位置、大小每次重建都一樣）
function seeded(seed: number) {
  let x = seed >>> 0 || 1;
  return () => ((x = (Math.imul(x, 1664525) + 1013904223) >>> 0) / 2 ** 32);
}

export function drawCafe(g: THREE.Group, c: Cafe, ground: (x: number, z: number) => number, night: boolean) {
  const root = new THREE.Group();
  root.position.set(c.origin.x, c.base, c.origin.z);
  root.rotation.y = c.heading;
  g.add(root);
  const mats = new Map<string, THREE.Material>();
  const lambert = (color: string, extra: THREE.MeshLambertMaterialParameters = {}) => {
    const key = color + JSON.stringify(extra);
    let m = mats.get(key);
    if (!m) mats.set(key, (m = new THREE.MeshLambertMaterial({ color, ...extra })));
    return m;
  };
  const add = (geo: THREE.BufferGeometry, mat: THREE.Material, shadow = true) => {
    const m = new THREE.Mesh(geo, mat);
    m.castShadow = shadow;
    m.receiveShadow = true;
    root.add(m);
    return m;
  };
  const { D, W, H, entry, tiers, tierD, drop } = CAFE;
  const half = W / 2;
  const wood = lambert('#a8754a');
  const woodLight = lambert('#c9ae8c');
  const white = lambert('#f2f2ef');
  const concrete = lambert('#b9b6ae');
  const FLOOR_T = 0.6; // 地板結構多厚
  // 地板：門口平台、一階一階、最前面靠窗的走道
  add(box(W, FLOOR_T, entry, 0, -FLOOR_T / 2, entry / 2), woodLight);
  for (let k = 0; k <= tiers; k++) {
    const z0 = entry + k * tierD;
    const z1 = k === tiers ? D : z0 + tierD;
    const top = -(k + 1) * drop;
    add(box(W, FLOOR_T, z1 - z0, 0, top - FLOOR_T / 2, (z0 + z1) / 2), k === tiers ? woodLight : wood);
  }
  // 底下：整片水泥底板，再往下到山坡的柱子（前半段懸空的地方才看得到）
  add(box(W + 0.2, 0.15, D + 0.2, 0, -FLOOR_T - 0.075 - (tiers + 1) * drop, D / 2), concrete);
  const under = -FLOOR_T - 0.15 - (tiers + 1) * drop;
  for (const z of [D * 0.35, D * 0.68, D - 0.15]) for (const x of [-half + 0.15, 0, half - 0.15]) {
    const w = { x: c.origin.x + c.f.x * z - c.s.x * x, z: c.origin.z + c.f.z * z - c.s.z * x };
    const len = under - (ground(w.x, w.z) - c.base);
    if (len > 0.05) add(box(0.22, len + 0.3, 0.22, x, under - len / 2 + 0.15, z), concrete);
  }
  // 門外台階：從山頂地面一階一階上到門口（高度照 cafe.ts 的斜坡算）
  const rise = c.base - c.rampY;
  const steps = Math.max(2, Math.round(rise / 0.06));
  for (let i = 0; i < steps; i++) {
    const top = -rise + (rise * (i + 1)) / steps;
    const z0 = -CAFE.ramp + (CAFE.ramp * i) / steps;
    add(box(CAFE.door + 0.3, top + rise + 0.2, CAFE.ramp - (z0 + CAFE.ramp), 0, (top - rise - 0.2) / 2, (z0 + 0) / 2), i % 2 ? woodLight : concrete);
  }
  // 後牆（門口留開）、門框上方、屋頂
  const dh = 1.1; // 門高
  add(box(half - CAFE.door / 2, H, CAFE.wall, -(half + CAFE.door / 2) / 2, H / 2, -CAFE.wall / 2), white);
  add(box(half - CAFE.door / 2, H, CAFE.wall, (half + CAFE.door / 2) / 2, H / 2, -CAFE.wall / 2), white);
  add(box(CAFE.door, H - dh, CAFE.wall, 0, dh + (H - dh) / 2, -CAFE.wall / 2), white);
  add(box(W + 0.4, 0.14, D + 0.5, 0, H + 0.07, D / 2 + 0.1), white);
  // 玻璃牆：兩側與面海，白色窗框（直的每 0.9、中間一道粗橫樑、上下框），玻璃一整片淡藍半透明
  const frame = lambert('#f7f7f5');
  const glass = new THREE.MeshLambertMaterial({ color: '#cfe6ee', transparent: true, opacity: 0.16, depthWrite: false, side: THREE.DoubleSide });
  const bottom = -(tiers + 1) * drop;
  const span = H - bottom;
  const glassWall = (len: number, at: (u: number) => [number, number], along: 'x' | 'z') => {
    const geo = new THREE.PlaneGeometry(len, span);
    if (along === 'z') geo.rotateY(Math.PI / 2);
    const [cx, cz] = at(len / 2);
    geo.translate(cx, bottom + span / 2, cz);
    const m = add(geo, glass, false);
    m.renderOrder = 2;
    for (let u = 0; u <= len + 1e-6; u += len / Math.round(len / 0.9)) {
      const [x, z] = at(u);
      add(box(0.06, span, 0.06, x, bottom + span / 2, z), frame);
    }
    for (const [y, t] of [[bottom + 0.03, 0.06], [1.35, 0.16], [H - 0.04, 0.08]] as const) {
      const [x0, z0] = at(0);
      const [x1, z1] = at(len);
      add(box(Math.abs(x1 - x0) + 0.06, t, Math.abs(z1 - z0) + 0.06, (x0 + x1) / 2, y, (z0 + z1) / 2), frame);
    }
  };
  glassWall(W, (u) => [-half + u, D], 'x');
  glassWall(D, (u) => [-half, u], 'z');
  glassWall(D, (u) => [half, u], 'z');
  // 中間兩階的植栽：木框加白石頭、幾叢細長的草
  const p = planterSpan();
  add(box(p.s * 2, 0.16, p.f1 - p.f0 - 0.2, 0, -2 * drop + 0.08, (p.f0 + p.f1) / 2), wood);
  add(box(p.s * 2 - 0.06, 0.02, p.f1 - p.f0 - 0.26, 0, -2 * drop + 0.165, (p.f0 + p.f1) / 2), lambert('#e3e1da'));
  const rand = seeded(7);
  const tuftGeo = new THREE.ConeGeometry(0.05, 0.42, 5).translate(0, 0.21, 0);
  const tufts = new THREE.InstancedMesh(tuftGeo, lambert(night ? '#3c4a2a' : '#7e8f4a'), 9);
  const o = new THREE.Object3D();
  for (let i = 0; i < 9; i++) {
    o.position.set((rand() - 0.5) * p.s * 1.6, -2 * drop + 0.17, p.f0 + 0.2 + rand() * (p.f1 - p.f0 - 0.4));
    o.rotation.set((rand() - 0.5) * 0.4, rand() * 6, (rand() - 0.5) * 0.4);
    o.scale.setScalar(0.7 + rand() * 0.6);
    o.updateMatrix();
    tufts.setMatrixAt(i, o.matrix);
  }
  root.add(tufts);
  // 坐墊（深灰扁圓）與小桌：照 cafe.seats（世界座標）換到咖啡廳座標
  const seatLocal = c.seats.map((st) => ({ ...cafeLocal(c, st), y: st.y - c.base }));
  const cushions = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.1, 0.1, 0.025, 12).translate(0, 0.0125, 0), lambert('#3b3e42'), seatLocal.length);
  seatLocal.forEach((q, i) => {
    o.position.set(-q.s, q.y, q.f);
    o.rotation.set(0, 0, 0);
    o.scale.setScalar(1);
    o.updateMatrix();
    cushions.setMatrixAt(i, o.matrix);
  });
  cushions.receiveShadow = true;
  root.add(cushions);
  const tables = seatLocal.filter((_, i) => i % 2 === 0);
  const tableMesh = new THREE.InstancedMesh(mergeGeometries([box(0.2, 0.05, 0.2, 0, 0.12, 0), box(0.03, 0.1, 0.03, 0, 0.05, 0)])!, lambert('#2e3033'), tables.length); // 矮桌：桌面加一根腳
  tables.forEach((q, i) => {
    o.position.set(-q.s - 0.3, q.y, q.f - 0.05);
    o.updateMatrix();
    tableMesh.setMatrixAt(i, o.matrix);
  });
  tableMesh.castShadow = true;
  root.add(tableMesh);
  // 圓球吊燈：大小、高度不一，白天微亮、晚上亮
  const lamps = 16;
  const globe = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 16, 12), new THREE.MeshLambertMaterial({ color: '#fbf3e6', emissive: '#ffe9c8', emissiveIntensity: night ? 1 : 0.45 }), lamps);
  const cord = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.006, 0.006, 1, 4).translate(0, 0.5, 0), lambert('#d8d8d8'), lamps);
  for (let i = 0; i < lamps; i++) {
    const r = 0.12 + rand() * 0.22;
    const x = (rand() - 0.5) * (W - 1);
    const z = 0.8 + rand() * (D - 1.4);
    const y = 1.0 + rand() * (H - 1.5);
    o.position.set(x, y, z);
    o.rotation.set(0, 0, 0);
    o.scale.setScalar(r);
    o.updateMatrix();
    globe.setMatrixAt(i, o.matrix);
    o.position.set(x, y + r, z);
    o.scale.set(1, H - y - r, 1);
    o.updateMatrix();
    cord.setMatrixAt(i, o.matrix);
  }
  root.add(globe, cord);
}

/** 步道（S133）：沿 pts 每 0.4 取一點、寬 PATH_W 的石板帶子，貼著 height 的地面；一側每 2.4 一盞矮燈柱。 */
const PATH_W = 0.8;
export function drawCafePath(g: THREE.Group, pts: { x: number; z: number }[], height: (x: number, z: number) => number, night: boolean) {
  const samples: { x: number; z: number; nx: number; nz: number }[] = [];
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1]!;
    const b = pts[i]!;
    const len = Math.hypot(b.x - a.x, b.z - a.z);
    if (len < 1e-6) continue;
    const nx = -(b.z - a.z) / len;
    const nz = (b.x - a.x) / len;
    const n = Math.max(1, Math.ceil(len / 0.4));
    for (let k = i === 1 ? 0 : 1; k <= n; k++) samples.push({ x: a.x + ((b.x - a.x) * k) / n, z: a.z + ((b.z - a.z) * k) / n, nx, nz });
  }
  const pos: number[] = [];
  const idx: number[] = [];
  samples.forEach((p, i) => {
    for (const side of [-1, 1]) {
      const x = p.x + p.nx * side * PATH_W / 2;
      const z = p.z + p.nz * side * PATH_W / 2;
      pos.push(x, height(x, z) + 0.03, z);
    }
    if (i) idx.push(2 * i - 2, 2 * i - 1, 2 * i, 2 * i - 1, 2 * i + 1, 2 * i);
  });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  const path = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ color: night ? '#6e695f' : '#d3c9b6', side: THREE.DoubleSide }));
  path.receiveShadow = true;
  g.add(path);
  // 矮燈柱：步道右側每 2.4 一盞（晚上亮）
  const posts = samples.filter((_, i) => i % 6 === 3);
  const post = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.02, 0.025, 0.22, 6).translate(0, 0.11, 0), new THREE.MeshLambertMaterial({ color: '#4a4c50' }), posts.length);
  const bulb = new THREE.InstancedMesh(new THREE.SphereGeometry(0.035, 8, 6).translate(0, 0.24, 0), new THREE.MeshLambertMaterial({ color: '#fff2d6', emissive: '#ffd99a', emissiveIntensity: night ? 1.2 : 0.2 }), posts.length);
  const o = new THREE.Object3D();
  posts.forEach((p, i) => {
    const x = p.x + p.nx * (PATH_W / 2 + 0.12);
    const z = p.z + p.nz * (PATH_W / 2 + 0.12);
    o.position.set(x, height(x, z), z);
    o.updateMatrix();
    post.setMatrixAt(i, o.matrix);
    bulb.setMatrixAt(i, o.matrix);
  });
  g.add(post, bulb);
}
