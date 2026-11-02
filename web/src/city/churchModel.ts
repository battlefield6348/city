// 教堂（S38-3）：方塊拼的禮拜堂，走得進去：正門開著、中間紅地毯走道、兩側長椅、祭壇與十字架、落地燭台、
// 兩側彩色玻璃窗、門上玫瑰窗、門內右邊的獻燭台（點一根多一朵火）、前面的鐘樓尖塔。尺寸與擋人的方框在 church.ts。
// 正面朝 +z，原點在地面中央。同顏色的方塊合成一個 mesh（長椅、燭杯幾十塊，不合的話 draw call 太多）
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

import { ALTAR, ALTAR_CANDLES, CHURCH_D, CHURCH_INTERIOR, CHURCH_W, DOOR_H, DOOR_W, MAX_CANDLES, PEW_DEPTH, PEW_IN, PEW_OUT, PEW_PITCH, PEW_ROWS, PEW_Z0, VOTIVE, WALL, WALL_H } from './church';

export interface ChurchModel {
  root: THREE.Group;
  votive: THREE.Mesh[]; // 獻燭台上的火（MAX_CANDLES 格，點了才出現）
  flames: THREE.Mesh[]; // 所有的火（含祭壇與火種，一直亮著），每格跳動
}

const halfW = CHURCH_W / 2;
const halfD = CHURCH_D / 2;
const FLAME = '#ffb347';

// 同顏色的幾何先收起來，最後各合成一個 mesh
class Pieces {
  private byColor = new Map<string, THREE.BufferGeometry[]>();
  box(w: number, h: number, d: number, color: string, x: number, y: number, z: number) {
    this.add(new THREE.BoxGeometry(w, h, d).translate(x, y, z), color);
  }
  post(r: number, h: number, color: string, x: number, y: number, z: number) {
    this.add(new THREE.CylinderGeometry(r, r, h, 8).translate(x, y + h / 2, z), color);
  }
  add(geo: THREE.BufferGeometry, color: string) {
    const list = this.byColor.get(color) ?? [];
    list.push(geo);
    this.byColor.set(color, list);
  }
  build(g: THREE.Group) {
    for (const [color, geos] of this.byColor) {
      const m = new THREE.Mesh(mergeGeometries(geos), new THREE.MeshLambertMaterial({ color }));
      for (const geo of geos) geo.dispose();
      m.castShadow = true;
      m.receiveShadow = true;
      g.add(m);
    }
  }
}

// 彩色玻璃的貼圖：整個頁面共用一張、不釋放（dropModel 只釋放材質，不收貼圖；每次重建都畫一張會一直漏）
let glassTex: THREE.CanvasTexture | null = null;
let roseTex: THREE.CanvasTexture | null = null;
const GLASS = ['#b8322a', '#2b5ea8', '#e0b23a', '#2f8a58', '#7a3d98', '#e2772a', '#3d9ac4'];

function canvasTexture(w: number, h: number, draw: (c: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  draw(canvas.getContext('2d')!);
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// 尖拱窗：下面方的、上面半圓，格子一格一色，鉛條是深色線
function glassTexture() {
  glassTex ??= canvasTexture(64, 160, (c) => {
    c.beginPath();
    c.moveTo(0, 160);
    c.lineTo(0, 32);
    c.arc(32, 32, 32, Math.PI, 0);
    c.lineTo(64, 160);
    c.closePath();
    c.clip();
    for (let y = 0; y < 10; y++) {
      for (let x = 0; x < 4; x++) {
        c.fillStyle = GLASS[(x * 3 + y * 5 + ((x + y) % 2)) % GLASS.length]!;
        c.fillRect(x * 16, y * 16, 16, 16);
      }
    }
    c.strokeStyle = '#1c1a1a';
    c.lineWidth = 2;
    for (let k = 0; k <= 4; k++) c.strokeRect(k * 16, -1, 0, 162);
    for (let k = 0; k <= 10; k++) c.strokeRect(-1, k * 16, 66, 0);
    c.lineWidth = 5;
    c.stroke();
  });
  return glassTex;
}

// 玫瑰窗：同心圓分成一瓣一瓣
function roseTexture() {
  roseTex ??= canvasTexture(128, 128, (c) => {
    c.beginPath();
    c.arc(64, 64, 63, 0, Math.PI * 2);
    c.clip();
    const rings = [63, 44, 24, 10];
    rings.forEach((r, k) => {
      const n = k === 3 ? 1 : 12;
      for (let i = 0; i < n; i++) {
        c.beginPath();
        c.moveTo(64, 64);
        c.arc(64, 64, r, (i / n) * Math.PI * 2, ((i + 1) / n) * Math.PI * 2);
        c.closePath();
        c.fillStyle = GLASS[(i + k * 2) % GLASS.length]!;
        c.fill();
        c.strokeStyle = '#1c1a1a';
        c.lineWidth = 2;
        c.stroke();
      }
    });
  });
  return roseTex;
}

// 一片玻璃（發光、不受燈光影響，室內暗也看得到），normal 是朝外那面的方向
function pane(g: THREE.Group, tex: THREE.Texture, w: number, h: number, x: number, y: number, z: number, rotY: number) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex, transparent: true, alphaTest: 0.5 }));
  m.position.set(x, y, z);
  m.rotation.y = rotY;
  g.add(m);
}

function flame(g: THREE.Group, x: number, y: number, z: number, size = 1) {
  const m = new THREE.Mesh(new THREE.ConeGeometry(0.018 * size, 0.06 * size, 6).translate(0, 0.03 * size, 0), new THREE.MeshBasicMaterial({ color: FLAME }));
  m.position.set(x, y, z);
  g.add(m);
  return m;
}

/** 教堂：candles 是獻燭台的格數（MAX_CANDLES），一開始都沒點。 */
export function makeChurch(candles = MAX_CANDLES): ChurchModel {
  const g = new THREE.Group();
  const p = new Pieces();
  const flames: THREE.Mesh[] = [];
  // 地板、走道紅地毯、祭壇前的台（都很薄：腳下高度照平台算，墊高的話人會陷進去）
  p.box(CHURCH_W, 0.02, CHURCH_D, '#d8d0c0', 0, 0.01, 0);
  p.box(DOOR_W - 0.2, 0.006, CHURCH_D - WALL - 1.3, '#8e1f24', 0, 0.023, 0.6);
  p.box(CHURCH_W - 2 * WALL, 0.012, 1.4, '#b9ad94', 0, 0.026, -halfD + WALL + 0.7);
  p.box(DOOR_W + 0.4, 0.03, 0.5, '#bdb3a2', 0, 0.015, halfD + 0.25); // 門口台階
  // 牆：照擋人的方框畫，門上補一段楣
  for (const b of CHURCH_INTERIOR.walls) p.box(b.maxX - b.minX, WALL_H, b.maxZ - b.minZ, '#ebe4d4', (b.minX + b.maxX) / 2, WALL_H / 2, (b.minZ + b.maxZ) / 2);
  p.box(DOOR_W, WALL_H - DOOR_H, WALL, '#ebe4d4', 0, (WALL_H + DOOR_H) / 2, halfD - WALL / 2);
  p.box(DOOR_W + 0.2, 0.08, WALL + 0.06, '#8c7a5c', 0, DOOR_H + 0.04, halfD - WALL / 2); // 門框
  for (const s of [-1, 1]) {
    p.box(0.08, DOOR_H, WALL + 0.06, '#8c7a5c', s * (DOOR_W / 2 + 0.04), DOOR_H / 2, halfD - WALL / 2);
    // 門板往裡開，貼在門框兩邊
    p.box(0.04, DOOR_H - 0.05, DOOR_W / 2 - 0.05, '#5b3a22', s * (DOOR_W / 2 - 0.02), (DOOR_H - 0.05) / 2, halfD - WALL - (DOOR_W / 2 - 0.05) / 2);
  }
  p.box(CHURCH_W + 0.1, 0.1, CHURCH_D + 0.1, '#bdb3a2', 0, WALL_H - 0.05, 0); // 簷口
  // 長椅：椅面、椅背、兩端扶手板
  const len = PEW_OUT - PEW_IN;
  for (let i = 0; i < PEW_ROWS; i++) {
    const z = PEW_Z0 + i * PEW_PITCH;
    for (const s of [-1, 1]) {
      const cx = s * (PEW_IN + len / 2);
      p.box(len, 0.03, PEW_DEPTH, '#7a4a2a', cx, 0.12, z);
      p.box(len, 0.14, 0.03, '#6a3d22', cx, 0.21, z + PEW_DEPTH / 2);
      for (const e of [PEW_IN, PEW_OUT]) p.box(0.03, 0.26, PEW_DEPTH + 0.04, '#5b3a22', s * e, 0.13, z + 0.01);
      p.box(len, 0.02, 0.05, '#5b3a22', cx, 0.03, z - PEW_DEPTH / 2 - 0.08); // 跪凳
    }
  }
  // 祭壇：石桌、白布、紅色桌旗，後牆十字架
  p.box(ALTAR.w, ALTAR.h, ALTAR.d, '#e8e2d6', 0, ALTAR.h / 2, ALTAR.z);
  p.box(ALTAR.w + 0.06, 0.012, ALTAR.d + 0.06, '#fbfaf5', 0, ALTAR.h + 0.006, ALTAR.z);
  p.box(0.22, 0.014, ALTAR.d + 0.08, '#a2252a', 0, ALTAR.h + 0.01, ALTAR.z);
  const back = -halfD + WALL + 0.03;
  p.box(0.09, 1.3, 0.05, '#b48a3c', 0, 1.6, back);
  p.box(0.62, 0.09, 0.05, '#b48a3c', 0, 1.88, back);
  for (const x of [-0.5, 0.5]) {
    // 祭壇上的小燭台
    p.post(0.012, 0.08, '#c9a14a', x, ALTAR.h, ALTAR.z);
    p.post(0.014, 0.06, '#f5f0e0', x, ALTAR.h + 0.08, ALTAR.z);
    flames.push(flame(g, x, ALTAR.h + 0.14, ALTAR.z));
  }
  for (const x of ALTAR_CANDLES) {
    // 祭壇前的落地燭台
    const z = ALTAR.z + 0.45;
    p.post(0.06, 0.02, '#8a6a2f', x, 0, z);
    p.post(0.014, 0.34, '#c9a14a', x, 0.02, z);
    p.post(0.035, 0.015, '#c9a14a', x, 0.36, z);
    p.post(0.02, 0.1, '#f5f0e0', x, 0.375, z);
    flames.push(flame(g, x, 0.475, z, 1.3));
  }
  // 獻燭台：沿 z 三層階梯（靠走道那層最矮），每層一排紅色燭杯，一端立一支一直亮著的火種
  const tiers = 3;
  const perTier = Math.ceil(candles / tiers);
  const tierD = VOTIVE.d / tiers;
  for (let t = 0; t < tiers; t++) p.box(tierD, 0.2 + t * 0.05, VOTIVE.len, '#4a2f1c', VOTIVE.x - VOTIVE.d / 2 + tierD * (t + 0.5), (0.2 + t * 0.05) / 2, VOTIVE.z);
  const votive: THREE.Mesh[] = [];
  for (let i = 0; i < candles; i++) {
    const t = Math.floor(i / perTier);
    const k = i % perTier;
    const x = VOTIVE.x - VOTIVE.d / 2 + tierD * (t + 0.5);
    const z = VOTIVE.z - VOTIVE.len / 2 + ((k + 0.5) / perTier) * VOTIVE.len;
    const top = 0.2 + t * 0.05;
    p.post(0.022, 0.035, '#9c1f24', x, top, z);
    const f = flame(g, x, top + 0.035, z);
    f.visible = false;
    votive.push(f);
    flames.push(f);
  }
  const src = { x: VOTIVE.x, z: VOTIVE.z - VOTIVE.len / 2 - 0.08 };
  p.post(0.018, 0.4, '#c9a14a', src.x, 0, src.z);
  p.post(0.022, 0.07, '#f5f0e0', src.x, 0.4, src.z);
  flames.push(flame(g, src.x, 0.47, src.z, 1.4));
  // 鐘樓：門上方屋脊前端，尖塔頂上十字架
  const tz = halfD - 0.7;
  const spire = WALL_H + 2.6;
  p.box(1.0, 2.4, 1.0, '#e3dccb', 0, spire - 1.2, tz);
  for (const s of [-1, 1]) p.box(0.04, 0.5, 0.3, '#3a3026', s * 0.5, spire - 0.45, tz); // 鐘樓的窗
  p.box(1.1, 0.08, 1.1, '#bdb3a2', 0, spire + 0.04, tz);
  p.add(new THREE.ConeGeometry(0.7, 1.6, 4).rotateY(Math.PI / 4).translate(0, spire + 0.08 + 0.8, tz), '#4f5562');
  p.box(0.05, 0.42, 0.05, '#c9a14a', 0, spire + 1.68 + 0.21, tz);
  p.box(0.24, 0.05, 0.05, '#c9a14a', 0, spire + 1.68 + 0.28, tz);
  p.build(g);
  // 屋頂：兩面坡、屋脊沿 z；底面就是室內的天花板。不投影子（整片影子蓋住室內會太暗）
  const rw = halfW + 0.25;
  const shape = new THREE.Shape([new THREE.Vector2(-rw, 0), new THREE.Vector2(rw, 0), new THREE.Vector2(0, 1.9)]);
  const roof = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: CHURCH_D + 0.4, bevelEnabled: false }).translate(0, 0, -halfD - 0.2), new THREE.MeshLambertMaterial({ color: '#5a5f6b' }));
  roof.position.y = WALL_H;
  roof.receiveShadow = true;
  g.add(roof);
  // 彩色玻璃：兩側各四扇，裡外各貼一片；門上玫瑰窗
  const glass = glassTexture();
  for (const z of [-3.0, -1.2, 0.6, 2.4]) {
    for (const s of [-1, 1]) {
      pane(g, glass, 0.55, 1.35, s * (halfW - WALL - 0.004), 1.45, z, -s * (Math.PI / 2));
      pane(g, glass, 0.55, 1.35, s * (halfW + 0.004), 1.45, z, s * (Math.PI / 2));
    }
  }
  const rose = roseTexture();
  const roseY = (DOOR_H + WALL_H) / 2 + 0.02;
  pane(g, rose, 0.7, 0.7, 0, roseY, halfD - WALL - 0.004, Math.PI);
  pane(g, rose, 0.7, 0.7, 0, roseY, halfD + 0.004, 0);
  return { root: g, votive, flames };
}

/** 獻燭台前 lit 格有火。 */
export function lightCandles(m: ChurchModel, lit: number) {
  m.votive.forEach((f, i) => (f.visible = i < lit));
}

/** 每格讓火跳動（t 秒）。 */
export function flickerCandles(m: ChurchModel, t: number) {
  m.flames.forEach((f, i) => {
    if (f.visible) f.scale.set(1, 0.85 + Math.sin(t * 19 + i * 1.7) * 0.12 + Math.sin(t * 31 + i) * 0.07, 1);
  });
}
