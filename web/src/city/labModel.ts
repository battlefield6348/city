// 市郊高級實驗室的樣子（S193，方塊拼）：白色主樓、整面玻璃帷幕、屋頂退縮樓層與天文台圓頂、碟形天線、
// 入口玻璃雨棚與「IINI LAB」招牌、前廣場。原點在主建築中心地面、正門朝 +z（`lab.ts` 的 `rotY` 讓 +z 朝外環）。
import * as THREE from 'three';
import { LAB_HALL } from './lab';

const WHITE = 0xf2f4f7, GREY = 0x9aa3ad, DARK = 0x2c3440, GLASS = 0x6fb6d8, ACCENT = 0x3fd6e0, PAVE = 0xc9ccd1;

/** night：每格給目前夜色（0 白天～1 深夜），玻璃與燈條照它發光。 */
export function makeLab(): { root: THREE.Group; night: (n: number) => void } {
  const root = new THREE.Group();
  const { w, d, h } = LAB_HALL;
  const mats = new Map<number, THREE.MeshLambertMaterial>();
  const mat = (c: number) => { let m = mats.get(c); if (!m) mats.set(c, (m = new THREE.MeshLambertMaterial({ color: c }))); return m; };
  const glass = new THREE.MeshLambertMaterial({ color: GLASS, transparent: true, opacity: 0.85 });
  const glow = new THREE.MeshBasicMaterial({ color: ACCENT });
  const box = (sx: number, sy: number, sz: number, x: number, y: number, z: number, m: THREE.Material) => {
    const o = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), m);
    o.position.set(x, y + sy / 2, z);
    o.castShadow = o.receiveShadow = true;
    root.add(o);
    return o;
  };

  // 前廣場（主樓前到這塊地前緣）與主樓底座
  const front = d / 2;
  box(22, 0.02, 11.5, 0, 0, front + 5.75, mat(PAVE)).castShadow = false;
  box(1.4, 0.021, 11.5, 0, 0, front + 5.75, mat(GREY)).castShadow = false; // 中間一條深色步道
  box(w + 0.6, 0.12, d + 0.6, 0, 0, 0, mat(GREY));

  // 主樓：兩層白色框架，一樓整面玻璃、二樓橫向帶窗
  const floor = h / 2;
  box(w, h, d, 0, 0.12, 0, mat(WHITE));
  box(w - 1.2, floor - 0.35, 0.06, 0, 0.3, front + 0.01, glass); // 一樓正面玻璃
  box(w - 1.2, 0.5, 0.06, 0, floor + 0.5, front + 0.01, glass); // 二樓帶窗
  for (const side of [-1, 1]) {
    box(0.06, floor - 0.35, d - 1.2, side * (w / 2 + 0.01), 0.3, 0, glass);
    box(0.06, 0.5, d - 1.2, side * (w / 2 + 0.01), floor + 0.5, 0, glass);
  }
  for (let x = -w / 2 + 0.6; x <= w / 2 - 0.6 + 1e-6; x += (w - 1.2) / 8) box(0.12, h - 0.2, 0.14, x, 0.2, front + 0.04, mat(WHITE)); // 直向白色鰭片
  box(w + 0.2, 0.08, 0.1, 0, h + 0.04, front + 0.05, glow); // 屋簷一道青色燈條

  // 屋頂：退縮樓層、天文台圓頂、碟形天線、太陽能板
  const top = h + 0.12;
  box(w * 0.45, 0.9, d * 0.6, -w * 0.18, top, -d * 0.1, mat(WHITE));
  box(w * 0.45 - 0.4, 0.35, 0.05, -w * 0.18, top + 0.3, d * 0.2 + 0.01, glass);
  const dome = new THREE.Mesh(new THREE.SphereGeometry(1.3, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), mat(0xe6e9ee));
  dome.position.set(w * 0.25, top + 0.45, -d * 0.1);
  dome.castShadow = true;
  root.add(dome);
  box(2.8, 0.45, 2.8, w * 0.25, top, -d * 0.1, mat(GREY));
  box(0.25, 1.1, 0.06, w * 0.25, top + 0.75, -d * 0.1 + 1.1, mat(DARK)).rotation.x = -0.35; // 圓頂開口
  const mast = box(0.08, 1.6, 0.08, w * 0.42, top, d * 0.32, mat(GREY));
  const dish = new THREE.Mesh(new THREE.SphereGeometry(0.6, 16, 8, 0, Math.PI * 2, 0, Math.PI / 3.2), mat(WHITE));
  dish.material.side = THREE.DoubleSide;
  dish.position.set(mast.position.x, top + 1.6, mast.position.z);
  dish.rotation.x = -Math.PI / 2.6;
  root.add(dish);
  for (let i = 0; i < 3; i++) box(1.6, 0.06, 1, -w * 0.38 + i * 0.05, top + 0.2, d * 0.28 - i * 1.15, mat(0x24415e)).rotation.x = -0.25; // 太陽能板

  // 入口：玻璃雨棚、兩根柱子、自動門、招牌
  box(4.2, 0.08, 1.6, 0, floor + 0.05, front + 0.8, glass);
  for (const x of [-1.9, 1.9]) box(0.1, floor + 0.05, 0.1, x, 0, front + 1.5, mat(DARK));
  box(1.6, floor - 0.4, 0.07, 0, 0.12, front + 0.03, mat(DARK));
  const sign = signBoard();
  if (sign) { sign.position.set(0, h - 0.35, front + 0.08); root.add(sign); }

  // 廣場兩側的花台與矮燈柱
  for (const side of [-1, 1]) {
    box(1.2, 0.3, 4, side * 4.5, 0, front + 6, mat(0xb8bcc2));
    box(1, 0.2, 3.8, side * 4.5, 0.3, front + 6, mat(0x5e9a4a)).castShadow = false;
    for (const z of [front + 3, front + 9]) { box(0.08, 0.9, 0.08, side * 2.2, 0, z, mat(DARK)); box(0.2, 0.08, 0.2, side * 2.2, 0.9, z, glow); }
  }

  const night = (n: number) => {
    glass.emissive.setHex(0xa8e4ff).multiplyScalar(n * 0.55); // 夜裡室內燈透出來
    glow.color.setHex(ACCENT).multiplyScalar(0.6 + 0.4 * n);
  };
  night(0);
  return { root, night };
}

// 招牌：深色底、白字 IINI LAB，加一排小字；沒有 2D canvas（測試環境）就不掛
function signBoard(): THREE.Mesh | null {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const g = canvas.getContext('2d');
  if (!g) return null;
  g.fillStyle = '#1f2730';
  g.fillRect(0, 0, 512, 128);
  g.fillStyle = '#3fd6e0';
  g.fillRect(0, 118, 512, 10);
  g.fillStyle = '#ffffff';
  g.font = 'bold 64px sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText('IINI LAB', 256, 52);
  g.font = '22px sans-serif';
  g.fillStyle = '#b8c4cf';
  g.fillText('實驗室 · 按 E 進入課程', 256, 98);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.MeshBasicMaterial({ map: tex });
  mat.addEventListener('dispose', () => tex.dispose()); // dropSuburbs 只放材質，貼圖跟著放
  return new THREE.Mesh(new THREE.PlaneGeometry(4, 1), mat);
}
