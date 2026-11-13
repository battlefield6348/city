import * as THREE from 'three';

import { HALL } from './cityHall';

// 市政大樓的樣子（方塊拼，沒有合適的 CC0 模型）：新古典式——基座與大台階、八柱柱廊加三角山牆、兩翼、鼓座上的銅綠圓頂與頂塔、國旗；
// S130 起拆掉施工圍籬與告示牌（大樓開放，大門口按 E 開市政功能選單）。原點在廣場中心的地面（街區面），正面 +z。

const STONE = '#E6DFCF';
const TRIM = '#F5F1E6';
const ROOF = '#7D8B96';
const COPPER = '#6FA392';
const GOLD = '#D4AF37';
const GLASS = '#3E5A75';

export function makeCityHall(): THREE.Group {
  const root = new THREE.Group();
  const mats = new Map<string, THREE.MeshLambertMaterial>();
  const mat = (c: string) => {
    let m = mats.get(c);
    if (!m) mats.set(c, (m = new THREE.MeshLambertMaterial({ color: c })));
    return m;
  };
  const put = (geo: THREE.BufferGeometry, color: string, x: number, y: number, z: number, shadow = true) => {
    const m = new THREE.Mesh(geo, mat(color));
    m.position.set(x, y, z);
    m.castShadow = shadow;
    m.receiveShadow = true;
    root.add(m);
    return m;
  };
  const box = (w: number, h: number, d: number, color: string, x: number, y: number, z: number) => put(new THREE.BoxGeometry(w, h, d), color, x, y + h / 2, z);

  const H = HALL;
  const cz = -H.back; // 主樓中心 z
  const front = cz + H.mainD / 2; // 主樓正面
  const fullW = H.mainW + H.wingW * 2;
  const P = H.podiumH;

  // 基座與正面大台階（五階）
  box(fullW + 0.6, P, H.mainD + 0.6, TRIM, 0, 0, cz);
  box(H.mainW + 0.6, P, H.porticoD + 0.3, TRIM, 0, 0, front + (H.porticoD + 0.3) / 2);
  for (let i = 0; i < 5; i++) {
    const h = (P * (5 - i)) / 5;
    box(H.mainW - 1 - i * 0.2, h, 0.22, TRIM, 0, 0, front + H.porticoD + 0.3 + 0.11 + i * 0.22);
  }

  // 主樓與兩翼、簷口
  box(H.mainW, H.mainH, H.mainD, STONE, 0, P, cz);
  box(H.mainW + 0.2, 0.18, H.mainD + 0.2, TRIM, 0, P + H.mainH, cz);
  for (const s of [-1, 1]) {
    const wx = s * (H.mainW / 2 + H.wingW / 2);
    const wz = cz - (H.mainD - H.wingD) / 2;
    box(H.wingW, H.wingH, H.wingD, STONE, wx, P, wz);
    box(H.wingW + 0.15, 0.15, H.wingD + 0.15, TRIM, wx, P + H.wingH, wz);
    box(H.wingW - 0.3, 0.25, H.wingD - 0.3, ROOF, wx, P + H.wingH + 0.15, wz);
    // 兩翼正面兩排窗、壁柱
    const wf = wz + H.wingD / 2 + 0.02;
    for (let r = 0; r < 2; r++) {
      for (let c = 0; c < 3; c++) box(0.42, 0.7, 0.04, GLASS, wx + (c - 1) * 0.9, P + 0.35 + r * 1.05, wf);
    }
    for (const e of [-1, 1]) box(0.2, H.wingH, 0.1, TRIM, wx + e * (H.wingW / 2 - 0.1), P, wf);
  }

  // 柱廊：八根柱子（柱礎、柱身、柱頭）、額枋、三角山牆
  const colH = H.mainH - 0.45;
  const colZ = front + H.porticoD - 0.25;
  const span = H.mainW - 0.9;
  const shaft = new THREE.CylinderGeometry(0.17, 0.2, colH, 14);
  for (let i = 0; i < H.columns; i++) {
    const x = -span / 2 + (span * i) / (H.columns - 1);
    box(0.48, 0.12, 0.48, TRIM, x, P, colZ);
    put(i ? shaft.clone() : shaft, TRIM, x, P + 0.12 + colH / 2, colZ);
    box(0.46, 0.14, 0.46, TRIM, x, P + 0.12 + colH, colZ);
  }
  const beamY = P + 0.12 + colH + 0.14;
  box(H.mainW + 0.2, 0.42, H.porticoD + 0.3, TRIM, 0, beamY, front + (H.porticoD - 0.3) / 2 + 0.15);
  const ped = new THREE.Shape();
  ped.moveTo(-(H.mainW + 0.2) / 2, 0);
  ped.lineTo((H.mainW + 0.2) / 2, 0);
  ped.lineTo(0, 1.25);
  ped.closePath();
  const pedGeo = new THREE.ExtrudeGeometry(ped, { depth: H.porticoD + 0.3, bevelEnabled: false });
  put(pedGeo, TRIM, 0, beamY + 0.42, front - 0.15);
  // 山牆中央的金色徽章
  put(new THREE.CylinderGeometry(0.28, 0.28, 0.05, 20).rotateX(Math.PI / 2), GOLD, 0, beamY + 0.42 + 0.45, front + H.porticoD + 0.17, false);
  // 柱廊後面的大門與兩側高窗
  box(1.2, 1.9, 0.05, '#5A3B22', 0, P, front + 0.01);
  for (const x of [-2.4, -1.4, 1.4, 2.4]) {
    box(0.5, 1.1, 0.04, GLASS, x, P + 0.5, front + 0.02);
    box(0.5, 0.7, 0.04, GLASS, x, P + 2.0, front + 0.02);
  }
  // 主樓屋頂
  box(H.mainW - 0.4, 0.3, H.mainD - 0.4, ROOF, 0, P + H.mainH + 0.18, cz);

  // 鼓座（一圈小柱）、穹頂、頂塔、國旗
  const top = P + H.mainH + 0.48;
  put(new THREE.CylinderGeometry(H.domeR + 0.25, H.domeR + 0.35, 0.3, 32), TRIM, 0, top + 0.15, cz);
  put(new THREE.CylinderGeometry(H.domeR, H.domeR, H.drumH, 32), STONE, 0, top + 0.3 + H.drumH / 2, cz);
  const ring = new THREE.CylinderGeometry(0.07, 0.07, H.drumH, 8);
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    put(i ? ring.clone() : ring, TRIM, Math.sin(a) * (H.domeR + 0.08), top + 0.3 + H.drumH / 2, cz + Math.cos(a) * (H.domeR + 0.08), false);
  }
  const domeY = top + 0.3 + H.drumH;
  put(new THREE.CylinderGeometry(H.domeR + 0.12, H.domeR + 0.12, 0.12, 32), TRIM, 0, domeY + 0.06, cz);
  put(new THREE.SphereGeometry(H.domeR, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2), COPPER, 0, domeY + 0.12, cz);
  const lanY = domeY + 0.12 + H.domeR;
  put(new THREE.CylinderGeometry(0.35, 0.4, 0.6, 12), TRIM, 0, lanY + 0.2, cz);
  put(new THREE.ConeGeometry(0.42, 0.5, 12), COPPER, 0, lanY + 0.75, cz);
  put(new THREE.SphereGeometry(0.1, 10, 8), GOLD, 0, lanY + 1.05, cz, false);
  put(new THREE.CylinderGeometry(0.025, 0.025, 1.4, 6), '#C9CCD0', 0, lanY + 1.8, cz, false);
  box(0.6, 0.38, 0.02, '#C8102E', 0.31, lanY + 2.05, cz).castShadow = false;

  return root;
}
