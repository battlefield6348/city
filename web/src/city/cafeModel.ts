// 景觀咖啡廳的樣子（S133，方塊拼）：外觀照使用者給的「融入山坡的房子」——順著坡退下去的兩段平屋頂（屋頂種草、邊上一排綠籬）、
// 埋進坡裡的部分是石砌擋土牆、露出來的是玻璃、後牆暖木色；面海整面挑高落地玻璃，外面石砌平台加玻璃欄杆、平台下石牆接回山坡。
// 內裝照第一張照片：45 度一階一階往窗邊下去的木頭階梯座位（中間一條石頭小台階走道）、深色坐墊與矮桌、圓球吊燈。
// 原點在後牆中間的門口地板，+z 往海（group 轉 heading）；x 是往海看的右手邊（cafe.ts 的 −s）。地形在整棟範圍裡挖空（leisureModel）。
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { CAFE, CAFE_D, CAFE_LOW, cafeLocal, tierStart, type Cafe } from './cafe';

const box = (w: number, h: number, d: number, x: number, y: number, z: number) => new THREE.BoxGeometry(Math.max(w, 1e-3), Math.max(h, 1e-3), Math.max(d, 1e-3)).translate(x, y, z);

// 固定種子的亂數（吊燈的位置、大小每次重建都一樣）
function seeded(seed: number) {
  let x = seed >>> 0 || 1;
  return () => ((x = (Math.imul(x, 1664525) + 1013904223) >>> 0) / 2 ** 32);
}

export const CAFE_ROOF_STEP = CAFE.entry + 1.2; // 屋頂在這裡往下退一段
export const CAFE_ROOF_LOW = 1.3; // 前段屋頂比門口高多少

export function drawCafe(g: THREE.Group, c: Cafe, ground: (x: number, z: number) => number, night: boolean) {
  const root = new THREE.Group();
  root.position.set(c.origin.x, c.base, c.origin.z);
  root.rotation.y = c.heading;
  g.add(root);
  const mats = new Map<string, THREE.Material>();
  const lambert = (color: string) => {
    let m = mats.get(color);
    if (!m) mats.set(color, (m = new THREE.MeshLambertMaterial({ color })));
    return m;
  };
  const dim = (day: string, nite: string) => lambert(night ? nite : day);
  const add = (geo: THREE.BufferGeometry, mat: THREE.Material, shadow = true) => {
    const m = new THREE.Mesh(geo, mat);
    m.castShadow = shadow;
    m.receiveShadow = true;
    root.add(m);
    return m;
  };
  // 咖啡廳座標 (x, z) 那裡的地形比門口低多少（正的是低）
  const below = (x: number, z: number) => c.base - ground(c.origin.x + c.f.x * z - c.s.x * x, c.origin.z + c.f.z * z - c.s.z * x);
  const { W, entry, tiers, tierD, drop, aisle, H, terrace } = CAFE;
  const D = CAFE_D;
  const half = W / 2;
  const LOW = -CAFE_LOW;
  const BOTTOM = LOW - 0.35; // 結構底
  const wood = dim('#a8754a', '#4f3826');
  const woodLight = dim('#c9ae8c', '#5c5040');
  const stone = dim('#cdbfa6', '#5d574b');
  const stoneDark = dim('#a99c84', '#4b463d');
  const facade = dim('#8a6446', '#3e2e22');
  const green = dim('#6f9147', '#2f4022');
  const hedge = dim('#4f7a35', '#24361a');
  const frame = dim('#5e5246', '#2b2620');
  // 地板：門口平台、兩側 45 度的木頭階梯（中間留走道）、最下面那階到窗邊
  add(box(W, -BOTTOM, entry, 0, BOTTOM / 2, entry / 2), woodLight);
  const sideW = half - aisle;
  for (let k = 0; k < tiers; k++) {
    const z0 = tierStart(k);
    const z1 = k === tiers - 1 ? D : z0 + tierD;
    const top = -(k + 1) * drop;
    for (const sx of [-1, 1]) add(box(sideW, top - BOTTOM, z1 - z0, sx * (aisle + sideW / 2), (top + BOTTOM) / 2, (z0 + z1) / 2), k === tiers - 1 ? woodLight : wood);
  }
  // 走道：石頭小台階（每階 0.1）照斜坡一路下到最下面那階
  const n = Math.round(CAFE_LOW / 0.1);
  for (let i = 0; i < n; i++) {
    const z0 = entry + (i * tiers * tierD) / n;
    const z1 = i === n - 1 ? D : entry + ((i + 1) * tiers * tierD) / n;
    const top = -(i + 0.5) * (CAFE_LOW / n);
    add(box(aisle * 2, top - BOTTOM, z1 - z0, 0, (top + BOTTOM) / 2, (z0 + z1) / 2), i % 2 ? stone : stoneDark);
  }
  // 窗外石砌平台、前緣玻璃欄杆與一排綠籬，平台下石牆一路接到山坡
  add(box(W, 0.12, terrace, 0, LOW - 0.06, D + terrace / 2), stone);
  const glass = new THREE.MeshLambertMaterial({ color: '#cfe6ee', transparent: true, opacity: 0.16, depthWrite: false, side: THREE.DoubleSide });
  const pane = (w: number, h: number, x: number, y: number, z: number, alongZ: boolean) => {
    const geo = new THREE.PlaneGeometry(w, h);
    if (alongZ) geo.rotateY(Math.PI / 2);
    const m = add(geo.translate(x, y, z), glass, false);
    m.renderOrder = 2;
  };
  pane(W, 0.32, 0, LOW + 0.16, D + terrace, false);
  add(box(W, 0.03, 0.04, 0, LOW + 0.33, D + terrace), frame);
  add(box(W - 0.2, 0.14, 0.18, 0, LOW + 0.07, D + terrace - 0.2), hedge);
  let deep = 0;
  for (let x = -half; x <= half + 1e-6; x += 1) deep = Math.max(deep, below(x, D + terrace) - CAFE_LOW);
  if (deep > 0) add(box(W + 0.4, deep + 0.4, 0.3, 0, LOW - (deep + 0.4) / 2, D + terrace + 0.15), stone);
  // 兩側：門口高度以下是石砌擋土牆（埋進坡裡那段），上面是玻璃；牆頂外側一排綠籬
  const sideLen = D + terrace;
  for (const sx of [-1, 1]) {
    add(box(0.3, -BOTTOM, sideLen + 0.3, sx * (half + 0.15), BOTTOM / 2, sideLen / 2), stone);
    add(box(0.22, 0.14, sideLen, sx * (half + 0.42), 0.07 - 0.02, sideLen / 2), hedge);
  }
  // 屋頂：後段高、前段往下退一段（中間一條高窗），都是草屋頂加木頭封邊、邊上一排綠籬
  const roof = (z0: number, z1: number, y: number) => {
    add(box(W + 0.6, 0.16, z1 - z0, 0, y + 0.08, (z0 + z1) / 2), facade);
    add(box(W + 0.5, 0.05, z1 - z0 - 0.1, 0, y + 0.185, (z0 + z1) / 2), green);
    add(box(W + 0.4, 0.12, 0.2, 0, y + 0.26, z1 - 0.15), hedge);
  };
  roof(-0.3, CAFE_ROOF_STEP, H);
  roof(CAFE_ROOF_STEP, D + 0.3, CAFE_ROOF_LOW);
  pane(W, H - CAFE_ROOF_LOW, 0, (H + CAFE_ROOF_LOW) / 2, CAFE_ROOF_STEP, false);
  // 後牆：暖木色外牆，門口留開、上面一段
  const dh = 1.1;
  add(box(half - CAFE.door / 2, H, 0.12, -(half + CAFE.door / 2) / 2, H / 2, -0.06), facade);
  add(box(half - CAFE.door / 2, H, 0.12, (half + CAFE.door / 2) / 2, H / 2, -0.06), facade);
  add(box(CAFE.door, H - dh, 0.12, 0, dh + (H - dh) / 2, -0.06), facade);
  // 玻璃牆與窗框：面海那面從最下面那階到前段屋頂（挑高）、兩側從門口高度到屋頂
  const mullions = (len: number, at: (u: number) => [number, number], y0: number, y1: (u: number) => number) => {
    const steps = Math.round(len / 0.9);
    for (let i = 0; i <= steps; i++) {
      const u = (len * i) / steps;
      const [x, z] = at(u);
      add(box(0.05, y1(u) - y0, 0.05, x, (y0 + y1(u)) / 2, z), frame);
    }
  };
  pane(W, CAFE_ROOF_LOW - LOW, 0, (CAFE_ROOF_LOW + LOW) / 2, D, false);
  mullions(W, (u) => [-half + u, D], LOW, () => CAFE_ROOF_LOW);
  add(box(W, 0.1, 0.06, 0, LOW + 1.6, D), frame); // 中間一道粗橫樑
  for (const sx of [-1, 1]) {
    pane(CAFE_ROOF_STEP, H, sx * half, H / 2, CAFE_ROOF_STEP / 2, true);
    pane(D - CAFE_ROOF_STEP, CAFE_ROOF_LOW, sx * half, CAFE_ROOF_LOW / 2, (D + CAFE_ROOF_STEP) / 2, true);
    mullions(D, (u) => [sx * half, u], 0, (u) => (u < CAFE_ROOF_STEP ? H : CAFE_ROOF_LOW));
  }
  // 坐墊（深灰扁圓）與矮桌：照 cafe.seats（世界座標）換到咖啡廳座標
  const o = new THREE.Object3D();
  const seatLocal = c.seats.map((st) => ({ ...cafeLocal(c, st), y: st.y - c.base }));
  const cushions = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.1, 0.1, 0.025, 12).translate(0, 0.0125, 0), lambert('#3b3e42'), seatLocal.length);
  const tables = new THREE.InstancedMesh(mergeGeometries([box(0.18, 0.04, 0.16, 0, 0.1, 0), box(0.03, 0.08, 0.03, 0, 0.04, 0)])!, lambert('#2e3033'), seatLocal.length);
  seatLocal.forEach((q, i) => {
    o.position.set(-q.s, q.y, q.f);
    o.updateMatrix();
    cushions.setMatrixAt(i, o.matrix);
    o.position.set(-q.s, q.y, q.f + 0.2);
    o.updateMatrix();
    tables.setMatrixAt(i, o.matrix);
  });
  cushions.receiveShadow = true;
  tables.castShadow = true;
  root.add(cushions, tables);
  // 圓球吊燈：大小、高度不一，從屋頂垂下來，白天微亮、晚上亮
  const rand = seeded(7);
  const lamps = 18;
  const globe = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 16, 12), new THREE.MeshLambertMaterial({ color: '#fbf3e6', emissive: '#ffe9c8', emissiveIntensity: night ? 1 : 0.45 }), lamps);
  const cord = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.006, 0.006, 1, 4).translate(0, 0.5, 0), lambert('#d8d8d8'), lamps);
  for (let i = 0; i < lamps; i++) {
    const r = 0.1 + rand() * 0.18;
    const x = (rand() - 0.5) * (W - 1);
    const z = entry + 0.3 + rand() * (D - entry - 0.6);
    const ceil = z < CAFE_ROOF_STEP ? H : CAFE_ROOF_LOW;
    const floor = -Math.min(CAFE_LOW, Math.max(0, Math.ceil((z - entry) / tierD)) * drop);
    const y = floor + 0.9 + rand() * Math.max(0.1, ceil - floor - 1.3);
    o.position.set(x, y, z);
    o.scale.setScalar(r);
    o.updateMatrix();
    globe.setMatrixAt(i, o.matrix);
    o.position.set(x, y + r, z);
    o.scale.set(1, Math.max(0.01, ceil - y - r), 1);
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
