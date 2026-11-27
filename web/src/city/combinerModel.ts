// 三人合體機器人的樣子（S207）：三台載具、出擊平台、地面開口、怪獸出現標記，全部方塊與基本幾何拼（原創外型：白、深藍、金、核心水藍）。
import * as THREE from 'three';
import type { Pad, Role } from './combiner';

const WHITE = '#eef1f5', NAVY = '#1d2f6b', GOLD = '#e0b43a', CORE = '#46d8ff', DARK = '#2a2f38';
const mat = (c: string, glow = false) => new THREE.MeshLambertMaterial({ color: c, ...(glow ? { emissive: c, emissiveIntensity: 0.8 } : {}) });
function box(w: number, h: number, d: number, m: THREE.Material, x = 0, y = 0, z = 0, name = '') {
  const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  o.position.set(x, y, z);
  o.castShadow = true;
  o.name = name;
  return o;
}

/** 一台載具，車頭朝 +z、原點在底部中央（同城市的車）。第 2 段合體時零件會拆開重排，所以每塊都命名。 */
export function makeCombinerVehicle(role: Role): THREE.Group {
  const g = new THREE.Group();
  const w = mat(WHITE), n = mat(NAVY), gd = mat(GOLD), d = mat(DARK), c = mat(CORE, true);
  if (role === 'head') {
    // 噴射機：白色機身、深藍三角翼、金色機頭、水藍座艙
    g.add(box(0.9, 0.7, 4.2, w, 0, 0.6, 0, 'body'));
    g.add(box(0.6, 0.5, 0.9, gd, 0, 0.65, 2.5, 'nose'));
    g.add(box(0.5, 0.35, 0.9, c, 0, 1.05, 1.3, 'canopy'));
    g.add(box(4.2, 0.12, 1.6, n, 0, 0.55, -0.4, 'wing'));
    g.add(box(0.12, 1.1, 0.9, n, 0, 1.3, -1.7, 'fin'));
    g.add(box(0.5, 0.5, 0.4, mat('#ff8a3a', true), 0, 0.6, -2.2, 'flame'));
  } else if (role === 'arms') {
    // 重型裝甲車：深藍車身、白色裝甲、金色肩甲、六個輪子、紅色警示燈
    g.add(box(2.2, 1.0, 4.4, n, 0, 0.8, 0, 'body'));
    g.add(box(2.0, 0.6, 2.2, w, 0, 1.6, -0.6, 'armor'));
    g.add(box(0.7, 0.5, 0.9, gd, -0.8, 2.0, -0.6, 'shoulderL'));
    g.add(box(0.7, 0.5, 0.9, gd, 0.8, 2.0, -0.6, 'shoulderR'));
    for (const z of [-1.5, 0, 1.5]) for (const x of [-1.15, 1.15]) g.add(box(0.3, 0.7, 0.7, d, x, 0.35, z, 'wheel'));
    g.add(box(0.4, 0.2, 0.2, mat('#ff3030', true), 0, 2.0, 1.2, 'beacon'));
  } else {
    // 鑽頭戰車：白色車身、深藍履帶、金色鑽頭
    g.add(box(2.0, 0.9, 3.8, w, 0, 0.9, 0, 'body'));
    g.add(box(0.5, 0.8, 4.0, n, -1.15, 0.4, 0, 'trackL'));
    g.add(box(0.5, 0.8, 4.0, n, 1.15, 0.4, 0, 'trackR'));
    const drill = new THREE.Mesh(new THREE.ConeGeometry(0.8, 1.8, 8), gd);
    drill.rotation.x = Math.PI / 2;
    drill.position.set(0, 0.9, 2.8);
    drill.name = 'drill';
    g.add(drill);
  }
  return g;
}

/** 出擊平台：地上發光圓環（部位名稱由場景用 CSS2D 掛上去）。 */
export function makeCombinerPad(): THREE.Group {
  const g = new THREE.Group();
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.7, 0.9, 32), new THREE.MeshBasicMaterial({ color: CORE, transparent: true, opacity: 0.85, side: THREE.DoubleSide }));
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.03;
  g.add(ring);
  return g;
}

/** 地面開口（只是畫面，人車照原本地面走）：兩片地板照 open（0～1）動——頭胸是跑道一側下沉成斜坡、手左右滑開、腳龜裂翹起。 */
export function makeHatch(pad: Pad): { obj: THREE.Group; set: (open: number) => void } {
  const g = new THREE.Group();
  g.position.set(pad.from.x, 0, pad.from.z);
  g.rotation.y = pad.heading;
  const floor = mat('#5d6470');
  const pit = box(3, 0.05, 6, mat('#0b0d12'), 0, 0.01, 0); // 打開後露出的黑洞
  const a = box(1.5, 0.12, 6, floor), b = box(1.5, 0.12, 6, floor);
  g.add(pit, a, b);
  const set = (open: number) => {
    const on = open > 0.01;
    pit.visible = a.visible = b.visible = on;
    if (!on) return;
    if (pad.role === 'head') {
      // 一側往下沉、往前傾成斜坡（噴射機沿坡滑上來）
      a.position.set(-0.75, 0.06, 0);
      a.rotation.set(0, 0, 0);
      b.position.set(0.75, 0.06 - 1.1 * open, 0);
      b.rotation.set(-0.18 * open, 0, 0.12 * open);
    } else if (pad.role === 'arms') {
      a.position.set(-0.75 - 1.6 * open, 0.06, 0);
      b.position.set(0.75 + 1.6 * open, 0.06, 0);
    } else {
      a.position.set(-0.75 - 0.6 * open, 0.06 + 0.2 * open, 0);
      b.position.set(0.75 + 0.6 * open, 0.06 + 0.2 * open, 0);
      a.rotation.z = 0.35 * open;
      b.rotation.z = -0.35 * open;
    }
  };
  set(0);
  return { obj: g, set };
}

/** 怪獸出現地點：地上一圈脈動的紅圈（第 4 段換成怪獸）。 */
export function makeMonsterMark(): { obj: THREE.Group; update: (t: number) => void } {
  const g = new THREE.Group();
  const m = new THREE.MeshBasicMaterial({ color: '#ff3b3b', transparent: true, opacity: 0.7, side: THREE.DoubleSide });
  const ring = new THREE.Mesh(new THREE.RingGeometry(3, 3.6, 48), m);
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.05;
  g.add(ring);
  return {
    obj: g,
    update: (t) => {
      const s = 1 + 0.15 * Math.sin(t * 4);
      ring.scale.set(s, s, s);
      m.opacity = 0.5 + 0.3 * Math.sin(t * 4);
    }
  };
}
