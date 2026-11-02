// 郊區聖地用方塊拼的建築（S38，沒有合適的 CC0 模型）：媽祖廟（台式）、山寺（韓式）；神社、金字塔在 shrineModel.ts、pyramidModel.ts（共用這裡的 box、post、gable）。
// 正面朝 +z，原點在地面中央；大小照 suburbs.ts 的 SITE_SIZE（1 ≈ 3.75 公尺）。
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

// 合併同色幾何：有的有索引（方塊）、有的沒有（擠出、形狀），混在一起 mergeGeometries 會回 null，
// 整個場景建不起來（S38 外觀改版時截圖抓到一片空白）——先全部轉成沒有索引的再合
function mergeSafe(geos: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const flat = geos.map((g) => (g.index ? g.toNonIndexed() : g));
  const merged = mergeGeometries(flat);
  if (!merged) throw new Error('聖地模型合併幾何失敗');
  return merged;
}

import { MAZU_ALTAR, MAZU_HALL, MAZU_INTERIOR } from './mazu';
import { SANSA_ALTAR, SANSA_HALL, SANSA_INTERIOR } from './sansa';

export function box(g: THREE.Group, w: number, h: number, d: number, color: string, x: number, y: number, z: number) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshLambertMaterial({ color }));
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  g.add(m);
  return m;
}

export function post(g: THREE.Group, r: number, h: number, color: string, x: number, y: number, z: number) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 10), new THREE.MeshLambertMaterial({ color }));
  m.position.set(x, y + h / 2, z);
  m.castShadow = true;
  g.add(m);
  return m;
}

// 兩面坡屋頂：屋脊沿 x，寬 w（x）、深 d（z）、高 h，底在 y
export function gable(g: THREE.Group, w: number, h: number, d: number, color: string, y: number, z = 0) {
  const shape = new THREE.Shape([new THREE.Vector2(-d / 2, 0), new THREE.Vector2(d / 2, 0), new THREE.Vector2(0, h)]);
  const geo = new THREE.ExtrudeGeometry(shape, { depth: w, bevelEnabled: false }).translate(0, 0, -w / 2).rotateY(Math.PI / 2);
  const m = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ color }));
  m.position.set(0, y, z);
  m.castShadow = true;
  g.add(m);
  return m;
}

// 四面坡（廡殿）屋頂：四角錐台，底寬 w、深 d、頂端縮成一條屋脊
function hip(g: THREE.Group, w: number, h: number, d: number, color: string, y: number, z = 0) {
  const geo = new THREE.CylinderGeometry(0.5, Math.SQRT1_2, 1, 4, 1).rotateY(Math.PI / 4).translate(0, 0.5, 0);
  const pos = geo.attributes.position!;
  for (let i = 0; i < pos.count; i++) {
    const top = pos.getY(i) > 0.5;
    // 頂端在 x 方向留一條屋脊（寬的一半），z 方向收成一條線
    pos.setXYZ(i, pos.getX(i) * (top ? w * 0.5 : w), pos.getY(i) * h, pos.getZ(i) * (top ? 0.02 : d));
  }
  geo.computeVertexNormals();
  const m = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ color }));
  m.position.set(0, y, z);
  m.castShadow = true;
  g.add(m);
  return m;
}

export interface MazuModel {
  root: THREE.Group;
  censer: THREE.Vector3; // 天公爐口（插香的地方，root 的座標）
  fire: THREE.Mesh; // 金爐裡的火（平常藏起來）
  lamps: THREE.Mesh[]; // 光明燈架上的燈（MAX_LAMPS 格，點了才亮）
}

const LAMP_OFF = '#6b5a3a';
const LAMP_ON = '#ffd25a';

/** 媽祖廟：石基、朱紅廊柱、紅瓦屋頂、燕尾屋脊（兩端翹起）、正中寶珠，三川殿門神、龍柱、石獅、成排燈籠與天公爐；右前方金爐、左前方光明燈架。 */
export function makeMazu(lampCount: number): MazuModel {
  const g = new THREE.Group();
  box(g, 9, 0.3, 6, '#b9ab96', 0, -0.15, 0); // 石基頂面齊平台，行走高度沿用地面
  box(g, 1.6, 0.15, 0.8, '#b9ab96', 0, -0.075, 3.3); // 入口石板
  for (const b of MAZU_INTERIOR.walls) box(g, b.maxX - b.minX, MAZU_HALL.h, b.maxZ - b.minZ, '#efe2c8', (b.minX + b.maxX) / 2, MAZU_HALL.floor + MAZU_HALL.h / 2, (b.minZ + b.maxZ) / 2);
  box(g, MAZU_HALL.doorW, MAZU_HALL.h - MAZU_HALL.doorH, MAZU_HALL.wall, '#b3261e', 0, MAZU_HALL.floor + (MAZU_HALL.h + MAZU_HALL.doorH) / 2, MAZU_HALL.front - MAZU_HALL.wall / 2);
  for (const x of [-3.4, -2.2, 2.2, 3.4]) post(g, 0.1, 1.9, '#b8241c', x, 0.3, 1.4);
  box(g, MAZU_ALTAR.w, MAZU_ALTAR.h, MAZU_ALTAR.d, '#9a3020', 0, MAZU_HALL.floor + MAZU_ALTAR.h / 2, MAZU_ALTAR.z);
  // 神像坐在神桌後側，身披紅袍、頭戴金冠，朝向入口。
  box(g, 0.5, 0.55, 0.3, '#b8241c', 0, MAZU_ALTAR.h + 0.275, MAZU_ALTAR.z - 0.1);
  post(g, 0.16, 0.24, '#d9a730', 0, MAZU_ALTAR.h + 0.55, MAZU_ALTAR.z - 0.1);
  box(g, 0.4, 0.14, 0.32, '#d9a730', 0, MAZU_ALTAR.h + 0.86, MAZU_ALTAR.z - 0.1);
  const red = '#b8241c', gold = '#d9a730', jade = '#2f8a79';
  // 三開間：側門神板貼原牆，中門淨寬維持原設定。
  for (const side of [-1, 1]) {
    const x = side * 2.5;
    box(g, 1.6, 1.7, 0.06, '#6b241e', x, 0.9, 1.54);
    for (const dx of [-0.84, 0.84]) box(g, 0.09, 1.9, 0.12, gold, x + dx, 0.95, 1.6);
    box(g, 1.8, 0.12, 0.15, gold, x, 1.86, 1.6);
    for (const dx of [-0.38, 0.38]) {
      box(g, 0.46, 0.75, 0.05, dx < 0 ? red : jade, x + dx, 0.85, 1.6);
      box(g, 0.24, 0.25, 0.06, '#e0ba83', x + dx, 1.38, 1.63);
      box(g, 0.36, 0.12, 0.07, gold, x + dx, 1.56, 1.64);
      box(g, 0.42, 0.09, 0.06, gold, x + dx, 1.0, 1.65);
      box(g, 0.045, 1.1, 0.07, gold, x + dx + 0.23, 0.95, 1.65);
    }
  }
  for (const x of [-0.7, 0.7]) box(g, 0.12, 1.72, 0.26, red, x, 0.86, 1.43);
  box(g, 1.8, 0.36, 0.12, gold, 0, 1.97, 1.63);
  box(g, 1.56, 0.22, 0.04, jade, 0, 1.97, 1.71);
  for (const x of [-0.45, 0, 0.45]) box(g, 0.16, 0.12, 0.04, gold, x, 1.97, 1.75);
  // 盤龍柱：彩色小方塊繞柱上升。
  for (const x of [-1.2, 1.2]) {
    box(g, 0.42, 0.16, 0.42, '#b9ab96', x, 0.08, 2.02);
    post(g, 0.12, 1.84, red, x, 0.16, 2.02);
    box(g, 0.42, 0.12, 0.4, gold, x, 2.04, 2.02);
    for (let i = 0; i < 30; i++) {
      const t = i / 29, a = t * Math.PI * 5;
      box(g, 0.12, 0.1, 0.12, i % 3 === 0 ? jade : gold, x + Math.cos(a) * 0.16, 0.28 + t * 1.58, 2.02 + Math.sin(a) * 0.16);
    }
    box(g, 0.24, 0.16, 0.2, jade, x, 1.88, 2.23);
    box(g, 0.07, 0.05, 0.04, gold, x, 1.92, 2.35);
  }
  // 雙層重簷紅瓦、瓦壟與曲線燕尾。
  for (const tier of [{ w: 9.4, d: 6.2, y: 2.24, h: 0.85 }, { w: 8.3, d: 4.6, y: 2.95, h: 0.95 }]) {
    box(g, tier.w, 0.12, tier.d, '#7a2a1d', 0, tier.y, -0.45);
    box(g, tier.w - 0.12, 0.09, tier.d - 0.08, gold, 0, tier.y - 0.08, -0.45);
    gable(g, tier.w - 0.12, tier.h, tier.d - 0.1, '#c8462c', tier.y + 0.06, -0.45);
    for (let x = -tier.w / 2 + 0.16; x < tier.w / 2; x += 0.24) {
      for (const side of [-1, 1]) {
        const tile = box(g, 0.065, 0.065, Math.hypot(tier.d / 2, tier.h), '#e26743', x, tier.y + tier.h / 2 + 0.09, -0.45 + side * tier.d / 4);
        tile.rotation.x = side * Math.atan2(tier.h, tier.d / 2);
      }
    }
    box(g, tier.w - 1, 0.16, 0.22, jade, 0, tier.y + tier.h + 0.1, -0.45);
    for (const side of [-1, 1]) for (let i = 0; i < 9; i++) {
      const t = i / 8;
      const tail = box(g, 0.23, 0.13, 0.22, jade, side * (tier.w / 2 - 0.7 + t * 1.05), tier.y + tier.h + 0.1 + t * t * 0.85, -0.45);
      tail.rotation.z = side * Math.atan(t * 1.6);
      box(g, 0.1, 0.08, 0.24, gold, tail.position.x, tail.position.y + 0.1, -0.45);
    }
  }
  // 剪黏雙龍搶珠：蜿蜒方塊龍身與朝內龍首。
  const mosaic = [gold, jade, '#e26743', '#4c91ac'];
  for (const side of [-1, 1]) {
    for (let i = 0; i < 25; i++) {
      const t = i / 24, x = side * (0.55 + t * 2.65), y = 4.18 + Math.sin(t * Math.PI * 2) * 0.32;
      box(g, 0.2, 0.2, 0.22, mosaic[i % mosaic.length]!, x, y, -0.45);
      if (i % 3 === 0) box(g, 0.1, 0.15, 0.1, gold, x, y + 0.16, -0.45);
    }
    box(g, 0.35, 0.24, 0.3, jade, side * 0.63, 4.3, -0.45);
    box(g, 0.25, 0.1, 0.32, gold, side * 0.42, 4.25, -0.43);
    box(g, 0.07, 0.06, 0.05, '#efe2c8', side * 0.55, 4.37, -0.27);
    const horn = box(g, 0.08, 0.28, 0.08, gold, side * 0.8, 4.5, -0.45);
    horn.rotation.z = side * 0.4;
  }
  const pearl = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 8), new THREE.MeshLambertMaterial({ color: '#ffcf4a', emissive: '#7a5200' }));
  pearl.position.set(0, 4.45, -0.45);
  g.add(pearl);
  for (const x of [-3.3, -2.2, -1.1, 0, 1.1, 2.2, 3.3]) {
    post(g, 0.018, 0.16, gold, x, 2.0, 2.4);
    const l = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), new THREE.MeshLambertMaterial({ color: '#e8332a', emissive: '#5a0d08' }));
    l.scale.y = 1.25;
    l.position.set(x, 1.94, 2.4);
    g.add(l);
    for (const y of [1.74, 2.14]) box(g, 0.15, 0.04, 0.15, gold, x, y, 2.4);
    box(g, 0.035, 0.12, 0.035, gold, x, 1.66, 2.4);
  }
  // 石獅在外側，避開拜墊與中央行走動線。
  for (const side of [-1, 1]) {
    const x = side * 2.6, z = 2.95;
    box(g, 0.68, 0.18, 0.72, '#a39988', x, 0.09, z);
    box(g, 0.4, 0.42, 0.42, '#b9ab96', x, 0.39, z);
    box(g, 0.53, 0.38, 0.42, '#a39988', x, 0.75, z + 0.07);
    box(g, 0.34, 0.18, 0.22, '#b9ab96', x, 0.67, z + 0.32);
    for (const dx of [-0.17, 0.17]) {
      box(g, 0.16, 0.15, 0.32, '#b9ab96', x + dx, 0.23, z + 0.22);
      box(g, 0.08, 0.08, 0.04, '#3e453e', x + dx, 0.8, z + 0.29);
      box(g, 0.14, 0.14, 0.16, '#b9ab96', x + dx, 0.98, z);
    }
  }
  // 石板頂面齊 y=0。
  box(g, 9, 0.04, 3, '#a39988', 0, -0.025, 4.5);
  for (let row = 0; row < 6; row++) for (let col = 0; col < 12; col++) {
    box(g, 0.73, 0.04, 0.48, (row + col) % 3 === 0 ? '#c8bda9' : '#b9ab96', -4.125 + col * 0.75, -0.02, 3.25 + row * 0.5);
  }
  // 天公爐：三足銅爐
  for (let k = 0; k < 3; k++) {
    const a = (k / 3) * Math.PI * 2;
    post(g, 0.025, 0.12, '#6e5224', Math.sin(a) * 0.14, 0, 4.4 + Math.cos(a) * 0.14);
  }
  // 約 1.2 公尺高、比人矮（使用者回報原本快 3 公尺、看不到插的香）
  post(g, 0.2, 0.17, '#8a6a2f', 0, 0.12, 4.4);
  post(g, 0.22, 0.03, '#6e5224', 0, 0.29, 4.4);
  // 金爐：磚砌小塔、正面開口、上面小屋頂與煙囪
  box(g, 1.0, 1.3, 1.0, '#9c3b25', 3.6, 0.65, 4.6);
  box(g, 0.5, 0.45, 0.04, '#2a1a12', 3.6, 0.55, 5.11);
  box(g, 1.2, 0.12, 1.2, '#7a2a1d', 3.6, 1.36, 4.6);
  post(g, 0.14, 0.6, '#7a2a1d', 3.6, 1.42, 4.6);
  const fire = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.42, 8), new THREE.MeshBasicMaterial({ color: '#ff8a1f' }));
  fire.position.set(3.6, 0.55, 5.0);
  fire.visible = false;
  g.add(fire);
  // 光明燈架：木架上一格一格的小燈
  const cols = 6;
  const rows = Math.ceil(lampCount / cols);
  box(g, 1.9, 0.25 + rows * 0.3, 0.3, '#5a3a22', -3.6, (0.25 + rows * 0.3) / 2, 4.4);
  const lamps: THREE.Mesh[] = [];
  for (let i = 0; i < lampCount; i++) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.22, 0.06), new THREE.MeshLambertMaterial({ color: LAMP_OFF }));
    m.position.set(-3.6 + ((i % cols) - (cols - 1) / 2) * 0.29, 0.28 + Math.floor(i / cols) * 0.3, 4.58);
    g.add(m);
    lamps.push(m);
  }
  // 靜態幾何依色合併；火與各盞光明燈維持獨立。
  const batches = new Map<string, THREE.BufferGeometry[]>();
  for (const child of [...g.children]) {
    if (!(child instanceof THREE.Mesh) || child === fire || lamps.includes(child)) continue;
    const mat = child.material as THREE.MeshLambertMaterial;
    const key = `${mat.color.getHexString()}:${mat.emissive.getHexString()}`;
    child.updateMatrix();
    const list = batches.get(key) ?? [];
    list.push(child.geometry.clone().applyMatrix4(child.matrix));
    batches.set(key, list);
    g.remove(child);
    child.geometry.dispose();
    mat.dispose();
  }
  for (const [key, geos] of batches) {
    const [color, emissive] = key.split(':');
    const mesh = new THREE.Mesh(mergeSafe(geos), new THREE.MeshLambertMaterial({ color: `#${color}`, emissive: `#${emissive}` }));
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    g.add(mesh);
    for (const geo of geos) geo.dispose();
  }
  return { root: g, censer: new THREE.Vector3(0, 0.32, 4.4), fire, lamps };
}

/** 光明燈：前 lit 盞亮（自發光），其他暗。 */
export function lightLamps(lamps: THREE.Mesh[], lit: number) {
  lamps.forEach((m, i) => {
    const mat = m.material as THREE.MeshLambertMaterial;
    mat.color.set(i < lit ? LAMP_ON : LAMP_OFF);
    mat.emissive.set(i < lit ? '#8a5a00' : '#000000');
  });
}

/** 山寺：齊平台的石台與入口石板、白牆、紅褐木柱、簷下青綠彩繪（丹青）、灰瓦廡殿頂、四角起翹。 */
export function makeSansa(): THREE.Group {
  const g = new THREE.Group();
  box(g, 8, 0.6, 6, '#a7a297', 0, -0.3, 0); // 石台頂面齊 HILL 平台
  for (let k = 0; k < 3; k++) box(g, 2.0, 0.2, 0.35, '#a7a297', 0, -0.1, 3.35 - k * 0.3);
  for (const b of SANSA_INTERIOR.walls) box(g, b.maxX - b.minX, SANSA_HALL.h, b.maxZ - b.minZ, '#efe7d3', (b.minX + b.maxX) / 2, SANSA_HALL.floor + SANSA_HALL.h / 2, (b.minZ + b.maxZ) / 2);
  box(g, SANSA_HALL.doorW, SANSA_HALL.h - SANSA_HALL.doorH, SANSA_HALL.wall, '#8a3a24', 0, SANSA_HALL.floor + (SANSA_HALL.h + SANSA_HALL.doorH) / 2, SANSA_HALL.front - SANSA_HALL.wall / 2);
  for (const x of [-2.8, -1.4, 1.4, 2.8]) post(g, 0.1, 1.7, '#7a2f22', x, 0.6, 1.5);
  box(g, SANSA_ALTAR.w, SANSA_ALTAR.h, SANSA_ALTAR.d, '#7a2f22', 0, SANSA_HALL.floor + SANSA_ALTAR.h / 2, SANSA_ALTAR.z);
  box(g, 0.65, 0.18, 0.4, '#d9ad49', 0, SANSA_ALTAR.h + 0.09, SANSA_ALTAR.z);
  post(g, 0.22, 0.45, '#d9ad49', 0, SANSA_ALTAR.h + 0.18, SANSA_ALTAR.z);
  post(g, 0.14, 0.22, '#d9ad49', 0, SANSA_ALTAR.h + 0.63, SANSA_ALTAR.z);
  box(g, 6.8, 0.28, 4.6, '#2e7d6b', 0, 2.42, -0.4); // 丹青
  box(g, 6.8, 0.08, 4.6, '#c8433a', 0, 2.26, -0.4);
  box(g, 7.6, 0.12, 5.4, '#565b61', 0, 2.62, -0.4); // 屋簷
  hip(g, 7.2, 1.0, 5.0, '#5d636a', 2.66, -0.4);
  box(g, 3.9, 0.16, 0.22, '#3f4449', 0, 3.7, -0.4); // 屋脊
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const c = box(g, 0.9, 0.1, 0.25, '#565b61', sx * 3.7, 2.78, -0.4 + sz * 2.55); // 起翹的屋角
      c.rotation.set(0, sx * sz * 0.6, sx * 0.4);
    }
  }
  return g;
}
