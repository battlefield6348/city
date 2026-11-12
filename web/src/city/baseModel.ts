import * as THREE from 'three';

import { TOWER_H, WALL_H, type Base, type BaseBuilding } from './base';
import { makeHelipad } from './heliModel';
import type { Box } from './walk';

// 軍事基地的樣子（S128，方塊拼，沒有合適的 CC0 模型）：水泥地、混凝土圍牆頂上兩道鐵絲網、大門紅白柵欄與警告牌、
// 四座瞭望塔（探照燈）、機庫（半圓拱頂）、營房、指揮部（旗桿）、衛兵亭、直升機停機坪。世界座標（基地的框都跟軸平行）。
// 停著的坦克、飛彈車、直升機、戰鬥機與衛兵由場景照 base.stands／guards 畫（跟出動的軍隊同一套）。

const CONCRETE = '#a7a59c';
const APRON = '#6d7177';
const WALL = '#8d8b80';
const WIRE = '#2b2b2b';
const OLIVE = '#56603a';
const OLIVE_DARK = '#3f4729';
const ROOF = '#4b5340';

/** 畫基地；回傳怪獸拆得倒的那幾棟（瞭望塔、建築，各自一個群組；key 照順序，每個分頁一樣，倒塌同步用）。 */
export function drawBase(g: THREE.Group, b: Base, night: boolean): { key: string; obj: THREE.Group; box: Box; top: number }[] {
  const parts: { key: string; obj: THREE.Group; box: Box; top: number }[] = [];
  let into: THREE.Group = g; // 瞭望塔、建築畫進自己的群組（倒塌時整組壓扁）
  const mats = new Map<string, THREE.MeshLambertMaterial>();
  const mat = (c: string, glow = false) => {
    const key = c + (glow ? '!' : '');
    let m = mats.get(key);
    if (!m) mats.set(key, (m = new THREE.MeshLambertMaterial({ color: c, ...(glow ? { emissive: c, emissiveIntensity: night ? 1 : 0.3 } : {}) })));
    return m;
  };
  const add = (geo: THREE.BufferGeometry, color: string, x: number, y: number, z: number, shadow = true, glow = false) => {
    const m = new THREE.Mesh(geo, mat(color, glow));
    m.position.set(x, y, z);
    m.castShadow = shadow;
    m.receiveShadow = true;
    into.add(m);
    return m;
  };
  const own = (box: Box, top: number) => {
    into = new THREE.Group();
    g.add(into);
    parts.push({ key: `base:${parts.length}`, obj: into, box, top });
  };
  // 方框 q 從 y0 往上 h
  const slab = (q: Box, y0: number, h: number, color: string, shadow = true) =>
    add(new THREE.BoxGeometry(q.maxX - q.minX, h, q.maxZ - q.minZ), color, (q.minX + q.maxX) / 2, y0 + h / 2, (q.minZ + q.maxZ) / 2, shadow);

  // 地面：整塊水泥（草地 −0.02 之上、郊區公路 0.02 之下），圍牆裡多一層深色柏油停機坪
  slab(b.box, -0.01, 0.015, night ? '#55544f' : CONCRETE, false);
  slab(b.inner, -0.005, 0.015, night ? '#3b3d40' : APRON, false);

  // 圍牆：混凝土，頂上兩道鐵絲網（細長方塊）與每 3 一根的鐵柱
  for (const w of b.walls) {
    slab(w, 0, WALL_H, WALL);
    const long = w.maxX - w.minX > w.maxZ - w.minZ;
    for (const dy of [0.12, 0.24]) {
      const wire = { minX: long ? w.minX : (w.minX + w.maxX) / 2 - 0.01, maxX: long ? w.maxX : (w.minX + w.maxX) / 2 + 0.01, minZ: long ? (w.minZ + w.maxZ) / 2 - 0.01 : w.minZ, maxZ: long ? (w.minZ + w.maxZ) / 2 + 0.01 : w.maxZ };
      slab(wire, WALL_H + dy, 0.02, WIRE, false);
    }
    const len = long ? w.maxX - w.minX : w.maxZ - w.minZ;
    for (let k = 0; k <= len; k += 3) {
      const x = long ? w.minX + k : (w.minX + w.maxX) / 2;
      const z = long ? (w.minZ + w.maxZ) / 2 : w.minZ + k;
      add(new THREE.BoxGeometry(0.03, 0.3, 0.03), WIRE, x, WALL_H + 0.15, z, false);
    }
  }

  // 大門：紅白柵欄（橫桿照開口方向）、兩根門柱、警告牌
  const bar = b.barrier;
  const alongX = bar.maxX - bar.minX > bar.maxZ - bar.minZ;
  const span = alongX ? bar.maxX - bar.minX : bar.maxZ - bar.minZ;
  const cx = (bar.minX + bar.maxX) / 2;
  const cz = (bar.minZ + bar.maxZ) / 2;
  for (let i = 0; i < 6; i++) {
    const f = (i + 0.5) / 6 - 0.5;
    add(new THREE.BoxGeometry(alongX ? span / 6 : 0.06, 0.06, alongX ? 0.06 : span / 6), i % 2 ? '#f4f4f0' : '#c8302c', cx + (alongX ? f * span : 0), 0.28, cz + (alongX ? 0 : f * span), false);
  }
  for (const k of [-1, 1]) add(new THREE.BoxGeometry(0.14, 0.4, 0.14), '#d9d6cc', cx + (alongX ? (k * span) / 2 : 0), 0.2, cz + (alongX ? 0 : (k * span) / 2));
  const sign = warningSign();
  if (sign) {
    const at = { x: b.door.x - b.out.x * 0.17 + (alongX ? -span / 2 - 1.6 : 0), z: b.door.z - b.out.z * 0.17 + (alongX ? 0 : -span / 2 - 1.6) };
    sign.position.set(at.x, WALL_H * 0.55, at.z);
    sign.rotation.y = Math.atan2(-b.out.x, -b.out.z); // 面向外環
    g.add(sign);
  }

  // 瞭望塔：四根腳、平台、欄杆、尖頂、探照燈
  for (const t of b.towers) {
    own(t, TOWER_H + 1);
    const x = (t.minX + t.maxX) / 2;
    const z = (t.minZ + t.maxZ) / 2;
    const r = (t.maxX - t.minX) / 2;
    for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const) add(new THREE.BoxGeometry(0.08, TOWER_H, 0.08), OLIVE_DARK, x + sx * r * 0.8, TOWER_H / 2, z + sz * r * 0.8);
    add(new THREE.BoxGeometry(r * 2.4, 0.08, r * 2.4), OLIVE, x, TOWER_H - 0.04, z);
    for (const [w, d, ox, oz] of [[r * 2.4, 0.04, 0, -r * 1.2], [r * 2.4, 0.04, 0, r * 1.2], [0.04, r * 2.4, -r * 1.2, 0], [0.04, r * 2.4, r * 1.2, 0]] as const) add(new THREE.BoxGeometry(w, 0.3, d), OLIVE, x + ox, TOWER_H + 0.15, z + oz, false);
    for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const) add(new THREE.BoxGeometry(0.05, 0.6, 0.05), OLIVE_DARK, x + sx * r * 1.15, TOWER_H + 0.3, z + sz * r * 1.15, false);
    add(new THREE.ConeGeometry(r * 1.9, 0.45, 4).rotateY(Math.PI / 4), ROOF, x, TOWER_H + 0.82, z);
    add(new THREE.BoxGeometry(0.16, 0.12, 0.16), '#ffe9a8', x, TOWER_H + 0.42, z, false, true);
  }

  for (const q of b.buildings) {
    own(q.box, q.h + 0.1);
    building(q, add, slab);
  }
  into = g;
  for (const p of b.pads) {
    const pad = makeHelipad(4);
    pad.position.set(p.x, 0.006, p.z);
    g.add(pad);
  }
  return parts;
}

type Add = (geo: THREE.BufferGeometry, color: string, x: number, y: number, z: number, shadow?: boolean, glow?: boolean) => THREE.Mesh;
type Slab = (q: Box, y0: number, h: number, color: string, shadow?: boolean) => THREE.Mesh;

function building(q: BaseBuilding, add: Add, slab: Slab) {
  const { box: b, h } = q;
  const x = (b.minX + b.maxX) / 2;
  const z = (b.minZ + b.maxZ) / 2;
  const w = b.maxX - b.minX;
  const d = b.maxZ - b.minZ;
  // 正面朝大門：照朝向決定拱頂沿哪個軸
  const frontX = Math.abs(Math.sin(q.heading)) > 0.5; // 正面朝 ±x
  const face = frontX ? d : w; // 正面寬
  // 正面牆面正中間（往外 0.01），與貼在正面上的薄片（門、窗）
  const fx = frontX ? x + Math.sign(Math.sin(q.heading)) * (w / 2 + 0.01) : x;
  const fz = frontX ? z : z + Math.sign(Math.cos(q.heading)) * (d / 2 + 0.01);
  const pane = (len: number, ph: number, color: string, px: number, py: number, pz: number) =>
    add(new THREE.BoxGeometry(frontX ? 0.02 : len, ph, frontX ? len : 0.02), color, px, py, pz, false);
  if (q.kind === 'hangar') {
    // 機庫：矮牆加半圓拱頂（圓柱軸沿正面方向，從正面看是拱形）
    slab(b, 0, h * 0.35, '#7c8470');
    const r = face / 2;
    // 半圓柱（θ 0～π 是 x ≥ 0 那半）：繞 z 轉 90° 變成半圓朝上、軸沿 x，正面朝 ±z 時再繞 y 轉 90°；高壓到 h × 0.65
    const geo = new THREE.CylinderGeometry(r, r, frontX ? w : d, 24, 1, false, 0, Math.PI).rotateZ(Math.PI / 2);
    if (!frontX) geo.rotateY(Math.PI / 2);
    add(geo.scale(1, (h * 0.65) / r, 1), '#8f988a', x, h * 0.35, z);
    pane(face * 0.7, h * 0.7, '#30343a', fx, h * 0.35, fz); // 正面的大門（深色）
    return;
  }
  if (q.kind === 'booth') {
    slab(b, 0, h, '#e6e2d6');
    slab({ minX: b.minX - 0.08, maxX: b.maxX + 0.08, minZ: b.minZ - 0.08, maxZ: b.maxZ + 0.08 }, h, 0.08, '#c8302c');
    pane(face * 0.7, h * 0.35, '#3e5a75', fx, h * 0.6, fz);
    return;
  }
  // 營房、指揮部：軍綠方塊加深色平屋頂，一排窗
  slab(b, 0, h, q.kind === 'hq' ? '#b9b39b' : '#7d8565');
  slab({ minX: b.minX - 0.1, maxX: b.maxX + 0.1, minZ: b.minZ - 0.1, maxZ: b.maxZ + 0.1 }, h, 0.1, ROOF);
  const n = Math.floor(face / 1.4);
  for (let i = 0; i < n; i++) {
    const f = (i + 0.5) / n - 0.5;
    pane(0.5, 0.25, '#3e5a75', frontX ? fx : x + f * w, h * 0.6, frontX ? z + f * d : fz);
  }
  if (q.kind === 'hq') {
    // 旗桿與軍旗（正面中間往前）
    const px = x + Math.sin(q.heading) * (frontX ? w : d) * 0.8;
    const pz = z + Math.cos(q.heading) * (frontX ? w : d) * 0.8;
    add(new THREE.CylinderGeometry(0.03, 0.03, 3, 8), '#d9d6cc', px, 1.5, pz);
    const flag = add(new THREE.BoxGeometry(0.7, 0.45, 0.02), OLIVE, px + 0.36, 2.7, pz, false);
    flag.rotation.y = q.heading;
  }
}

// 大門的警告牌（canvas 字）；沒有 2D canvas（測試環境）就不掛
function warningSign(): THREE.Mesh | null {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const g = canvas.getContext('2d');
  if (!g) return null;
  g.fillStyle = '#f2c200';
  g.fillRect(0, 0, 512, 256);
  g.fillStyle = '#c8302c';
  g.fillRect(16, 16, 480, 224);
  g.fillStyle = '#ffffff';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.font = 'bold 70px sans-serif';
  g.fillText('軍事管制區', 256, 92);
  g.font = 'bold 40px sans-serif';
  g.fillText('禁止進入 違者開槍', 256, 178);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.MeshBasicMaterial({ map: tex });
  mat.addEventListener('dispose', () => tex.dispose()); // dropSuburbs 的 dropModel 只放材質，貼圖跟著放
  return new THREE.Mesh(new THREE.PlaneGeometry(1.6, 0.8), mat);
}
