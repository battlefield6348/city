// 金字塔（S38-5，幾何拼；原本的 Pixor 模型是實心的走不進去）：四面斜面（正面底部開一個入口）、金色塔頂、
// 入口門框（有翼日輪）、通道、中間的墓室（石棺、兩側與後牆的象形文字石碑、火把）、入口兩側方尖碑。
// 正面朝 +z，原點是 siteCenter 的地面；配置照 pyramid.ts 的 PYRAMID（擋人的牆也照它）。
import * as THREE from 'three';

import { box } from './sacredModel';
import { PYRAMID } from './pyramid';

const SAND = '#d9bb7c';
const STONE = '#c9a96a';
const INNER = '#b8975e';
const LID_SECONDS = 1.2; // 石棺蓋推開要多久
const LID_OPEN = 20; // 推開後幾秒自己蓋回去

export interface PyramidModel {
  root: THREE.Group;
  openLid(): void; // 推開石棺蓋（墓室分頁）
  update(): void;
  dispose(): void; // 石碑的貼圖（dropModel 只收幾何與材質）
}

// 一面斜面：在面上的 2D 座標（u 沿底邊、v 沿斜面往上）畫多邊形，再放到 3D；正面在底邊中間挖一個門口
function face(notch: { u: number; v: number } | null, mat: THREE.Material, rotY: number) {
  const { half: H, h } = PYRAMID;
  const L = Math.hypot(H, h);
  const pts = notch
    ? [[-H, 0], [-notch.u, 0], [-notch.u, notch.v], [notch.u, notch.v], [notch.u, 0], [H, 0], [0, L]]
    : [[-H, 0], [H, 0], [0, L]];
  const geo = new THREE.ShapeGeometry(new THREE.Shape(pts.map(([u, v]) => new THREE.Vector2(u, v))));
  // u → x、v → 斜面往上（往塔頂）、法線朝外上方
  const ev = new THREE.Vector3(0, h, -H).divideScalar(L);
  const n = new THREE.Vector3(0, H, h).divideScalar(L);
  geo.applyMatrix4(new THREE.Matrix4().makeBasis(new THREE.Vector3(1, 0, 0), ev, n).setPosition(0, 0, H));
  geo.rotateY(rotY);
  geo.computeVertexNormals();
  const m = new THREE.Mesh(geo, mat);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

// 象形文字（自己畫的簡化符號：太陽、水波、安卡、眼睛、鳥、羽毛、山、蛇）一格一個，直排
function glyphTexture(seed: number, cols: number, rows: number): THREE.CanvasTexture {
  const cell = 32;
  const c = document.createElement('canvas');
  c.width = cols * cell;
  c.height = rows * cell;
  const x = c.getContext('2d')!;
  x.fillStyle = '#d8c08c';
  x.fillRect(0, 0, c.width, c.height);
  let r = seed;
  const rand = () => ((r = (r * 1103515245 + 12345) % 2147483648) / 2147483648);
  x.lineWidth = 2.5;
  x.lineCap = 'round';
  for (let i = 0; i < cols; i++) {
    if (i) {
      x.strokeStyle = '#8a6a3a';
      x.beginPath();
      x.moveTo(i * cell, 4);
      x.lineTo(i * cell, c.height - 4);
      x.stroke();
    }
    for (let j = 0; j < rows; j++) {
      const cx = i * cell + cell / 2;
      const cy = j * cell + cell / 2;
      x.strokeStyle = rand() < 0.25 ? '#2f5f8a' : '#7a2a1d';
      x.fillStyle = x.strokeStyle;
      x.beginPath();
      switch (Math.floor(rand() * 8)) {
        case 0: // 太陽
          x.arc(cx, cy, 9, 0, Math.PI * 2);
          x.stroke();
          x.beginPath();
          x.arc(cx, cy, 2.5, 0, Math.PI * 2);
          x.fill();
          break;
        case 1: // 水波
          for (let k = -1; k <= 1; k++) {
            x.moveTo(cx - 11, cy + k * 6);
            for (let t = 0; t <= 4; t++) x.lineTo(cx - 11 + t * 5.5, cy + k * 6 + (t % 2 ? -3 : 3));
          }
          x.stroke();
          break;
        case 2: // 安卡
          x.ellipse(cx, cy - 7, 5, 6, 0, 0, Math.PI * 2);
          x.moveTo(cx, cy - 1);
          x.lineTo(cx, cy + 12);
          x.moveTo(cx - 8, cy + 2);
          x.lineTo(cx + 8, cy + 2);
          x.stroke();
          break;
        case 3: // 眼睛
          x.ellipse(cx, cy, 11, 5, 0, 0, Math.PI * 2);
          x.moveTo(cx - 3, cy + 5);
          x.lineTo(cx - 6, cy + 12);
          x.stroke();
          x.beginPath();
          x.arc(cx, cy, 2.5, 0, Math.PI * 2);
          x.fill();
          break;
        case 4: // 鳥
          x.arc(cx - 2, cy - 6, 4, 0, Math.PI * 2);
          x.moveTo(cx - 2, cy - 2);
          x.quadraticCurveTo(cx + 12, cy + 2, cx + 8, cy + 10);
          x.lineTo(cx - 6, cy + 8);
          x.moveTo(cx - 6, cy - 6);
          x.lineTo(cx - 11, cy - 4);
          x.stroke();
          break;
        case 5: // 羽毛
          x.moveTo(cx, cy + 12);
          x.lineTo(cx, cy - 12);
          x.moveTo(cx, cy - 10);
          x.quadraticCurveTo(cx + 9, cy - 4, cx + 1, cy + 8);
          x.stroke();
          break;
        case 6: // 山
          x.moveTo(cx - 12, cy + 8);
          x.lineTo(cx - 5, cy - 6);
          x.lineTo(cx, cy + 2);
          x.lineTo(cx + 5, cy - 6);
          x.lineTo(cx + 12, cy + 8);
          x.closePath();
          x.stroke();
          break;
        default: // 蛇
          x.moveTo(cx - 11, cy + 6);
          x.bezierCurveTo(cx - 4, cy - 8, cx + 4, cy + 12, cx + 11, cy - 4);
          x.stroke();
      }
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** 墓室在中間，從正面門框沿通道走進去。 */
export function makePyramid(): PyramidModel {
  const g = new THREE.Group();
  const P = PYRAMID;
  const c = P.chamber;
  const lintelTop = 1.15;
  // 斜面：正面在門框後面挖到門楣頂的高度
  const sand = new THREE.MeshLambertMaterial({ color: SAND });
  const slant = Math.hypot(P.half, P.h) / P.h;
  for (let k = 0; k < 4; k++) g.add(face(k ? null : { u: P.portal, v: lintelTop * slant }, sand, (k * Math.PI) / 2));
  // 金色塔頂（蓋住最上面那段）
  const capH = 0.7;
  const capHalf = (P.half * capH) / P.h + 0.02;
  const cap = new THREE.Mesh(new THREE.ConeGeometry(capHalf * Math.SQRT2, capH + 0.02, 4).rotateY(Math.PI / 4), new THREE.MeshLambertMaterial({ color: '#e8c24a', emissive: '#4a3600' }));
  cap.position.y = P.h - capH / 2;
  g.add(cap);

  // 入口門框：兩根柱子、門楣（有翼日輪），從斜面裡伸出來到 mouth
  const frontAt = (y: number) => P.half - (y * P.half) / P.h; // 正面斜面在 y 高度的 z
  const back = frontAt(lintelTop);
  const pd = P.mouth - back;
  for (const s of [-1, 1]) box(g, P.portal - P.hall, P.hallH, pd, STONE, s * (P.hall + P.portal) / 2, P.hallH / 2, back + pd / 2);
  box(g, 2 * P.portal, lintelTop - P.hallH, pd, STONE, 0, (lintelTop + P.hallH) / 2, back + pd / 2);
  const sun = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.02, 16).rotateX(Math.PI / 2), new THREE.MeshLambertMaterial({ color: '#c0392b', emissive: '#3a0a05' }));
  sun.position.set(0, (lintelTop + P.hallH) / 2, P.mouth + 0.011);
  g.add(sun);
  for (const s of [-1, 1]) box(g, 0.5, 0.06, 0.02, '#e8c24a', s * 0.36, (lintelTop + P.hallH) / 2, P.mouth + 0.01);

  // 通道：兩側牆、天花板、地板（從墓室前牆到門口）
  const inner = new THREE.MeshLambertMaterial({ color: INNER });
  const wallBox = (w: number, h: number, d: number, x: number, y: number, z: number, mat: THREE.Material = inner) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    m.receiveShadow = true;
    g.add(m);
    return m;
  };
  const hz0 = c.front + P.wall;
  const hallLen = back - hz0;
  for (const s of [-1, 1]) wallBox(0.15, P.hallH, hallLen, s * (P.hall + 0.075), P.hallH / 2, hz0 + hallLen / 2);
  wallBox(2 * P.hall + 0.3, 0.1, hallLen, 0, P.hallH + 0.05, hz0 + hallLen / 2);
  box(g, 2 * P.hall, 0.03, P.mouth - c.front, '#9a7d4c', 0, 0.015, (P.mouth + c.front) / 2);

  // 墓室：四面牆（前牆中間是通道口）、天花板（星空藍）、地板、牆上彩帶
  const cw = 2 * c.x + 2 * P.wall;
  const cd = c.front - c.back + 2 * P.wall;
  const cz = (c.front + c.back) / 2;
  wallBox(cw, c.h, P.wall, 0, c.h / 2, c.back - P.wall / 2);
  for (const s of [-1, 1]) {
    wallBox(P.wall, c.h, cd, s * (c.x + P.wall / 2), c.h / 2, cz);
    const seg = c.x + P.wall - P.hall;
    wallBox(seg, c.h, P.wall, s * (P.hall + seg / 2), c.h / 2, c.front + P.wall / 2);
  }
  wallBox(2 * P.hall, c.h - P.hallH, P.wall, 0, (c.h + P.hallH) / 2, c.front + P.wall / 2);
  wallBox(cw, 0.1, cd, 0, c.h + 0.05, cz, new THREE.MeshLambertMaterial({ color: '#23365e' }));
  box(g, 2 * c.x, 0.03, c.front - c.back, '#9a7d4c', 0, 0.015, cz);
  const band = new THREE.MeshLambertMaterial({ color: '#2f6f8a' });
  wallBox(2 * c.x, 0.08, 0.01, 0, c.h - 0.15, c.back + 0.006, band);
  for (const s of [-1, 1]) wallBox(0.01, 0.08, c.front - c.back, s * (c.x - 0.006), c.h - 0.15, cz, band);

  // 石棺：金色棺身（空心，推開蓋子看得到木乃伊）、蓋子
  const t = P.tomb;
  const tl = t.z1 - t.z0;
  const tc = (t.z0 + t.z1) / 2;
  const gold = '#c8a24a';
  const wall = 0.03;
  box(g, 2 * t.x, 0.03, tl, gold, 0, 0.015, tc);
  for (const s of [-1, 1]) {
    box(g, wall, t.h, tl, gold, s * (t.x - wall / 2), t.h / 2, tc);
    box(g, 2 * t.x, t.h, wall, gold, 0, t.h / 2, tc + s * (tl / 2 - wall / 2));
  }
  const lid = new THREE.Group();
  lid.position.set(0, t.h, tc);
  g.add(lid);
  const lidTop = new THREE.Mesh(new THREE.BoxGeometry(2 * t.x + 0.03, 0.04, tl + 0.03), new THREE.MeshLambertMaterial({ color: '#e0b955' }));
  lidTop.position.y = 0.02;
  lid.add(lidTop);
  const mask = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.015, 0.18), new THREE.MeshLambertMaterial({ color: '#2f5f8a' }));
  mask.position.set(0, 0.048, -tl / 2 + 0.13);
  lid.add(mask);
  const mummy = new THREE.Mesh(new THREE.CapsuleGeometry(0.07, tl - 0.2, 4, 8).rotateX(Math.PI / 2), new THREE.MeshLambertMaterial({ color: '#e8dcc0' }));
  mummy.position.set(0, 0.1, tc);
  g.add(mummy);

  // 石碑：兩側牆前各一塊、後牆一塊大的；朝墓室那面貼一張象形文字（另一個平面：dropModel 不收材質陣列）
  const textures: THREE.Texture[] = [];
  const stele = (w: number, d: number, x: number, z: number, turn: number, seed: number, cols: number) => {
    const h = 1.1;
    box(g, w, h, d, STONE, x, h / 2 + 0.03, z);
    const tex = glyphTexture(seed, cols, 6);
    textures.push(tex);
    const plane = new THREE.Mesh(new THREE.PlaneGeometry(Math.max(w, d) - 0.08, h - 0.1), new THREE.MeshLambertMaterial({ map: tex }));
    plane.rotation.y = turn;
    plane.position.set(x + Math.sin(turn) * (w / 2 + 0.005), h / 2 + 0.03, z + Math.cos(turn) * (d / 2 + 0.005));
    g.add(plane);
  };
  const st = P.stele;
  stele(0.12, 2 * st.half, -st.x, st.z, Math.PI / 2, 7, 3);
  stele(0.12, 2 * st.half, st.x, st.z, -Math.PI / 2, 19, 3);
  stele(1.6, 0.08, 0, c.back + 0.04, 0, 41, 8);

  // 火把：墓室四角與通道中間，火焰跳動
  const flames: THREE.Mesh[] = [];
  const torch = (x: number, z: number, y: number) => {
    box(g, 0.05, 0.2, 0.05, '#5a3a22', x, y, z);
    const f = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.14, 8), new THREE.MeshBasicMaterial({ color: '#ffa53a' }));
    f.position.set(x, y + 0.17, z);
    g.add(f);
    flames.push(f);
  };
  for (const sx of [-1, 1]) {
    for (const z of [c.back + 0.3, c.front - 0.3]) torch(sx * (c.x - 0.06), z, 0.9);
    torch(sx * (P.hall - 0.04), hz0 + hallLen / 2, 0.55);
  }

  // 方尖碑：入口兩側，四角柱往上收、金色尖頂
  const o = P.obelisk;
  for (const s of [-1, 1]) {
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(o.r * 0.6, o.r, 2.2, 4).rotateY(Math.PI / 4), new THREE.MeshLambertMaterial({ color: '#d0b07a' }));
    shaft.position.set(s * o.x, 1.1, o.z);
    shaft.castShadow = true;
    g.add(shaft);
    const tip = new THREE.Mesh(new THREE.ConeGeometry(o.r * 0.6 * Math.SQRT2 * 0.72, 0.3, 4).rotateY(Math.PI / 4), new THREE.MeshLambertMaterial({ color: '#e8c24a' }));
    tip.position.set(s * o.x, 2.35, o.z);
    g.add(tip);
  }

  let lidAt = -Infinity;
  return {
    root: g,
    openLid: () => {
      const now = performance.now() / 1000;
      // 已經開著就延長，不從頭再推一次
      if (now - lidAt > LID_SECONDS && now - lidAt < LID_OPEN) lidAt = now - LID_SECONDS;
      else if (now - lidAt >= LID_OPEN + LID_SECONDS) lidAt = now;
    },
    update() {
      const now = performance.now() / 1000;
      const dt = now - lidAt;
      // 0～1 推開、開著 LID_OPEN 秒、再 1 蓋回去
      const k = dt < 0 ? 0 : dt < LID_SECONDS ? dt / LID_SECONDS : dt < LID_OPEN ? 1 : dt < LID_OPEN + LID_SECONDS ? 1 - (dt - LID_OPEN) / LID_SECONDS : 0;
      const e = k * k * (3 - 2 * k);
      lid.position.x = e * (2 * t.x + 0.05);
      lid.rotation.y = e * 0.3;
      flames.forEach((f, i) => f.scale.set(1, 0.8 + Math.sin(now * (17 + i)) * 0.15 + Math.sin(now * 29 + i) * 0.1, 1));
    },
    dispose: () => textures.forEach((x) => x.dispose())
  };
}
