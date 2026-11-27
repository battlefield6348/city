// 三人合體機器人的樣子（S207）：三台載具、出擊平台、地面開口、怪獸出現標記，全部方塊與基本幾何拼（原創外型：白、深藍、金、核心水藍）。
import * as THREE from 'three';
import type { Frame, Pad, Role } from './combiner';
import { eyesGlow, partBlend, PARTS, SHOCK_AT, type Form, type PartSpec, type Shape } from './combinerParts';

const CORE = '#46d8ff';
const mat = (c: string, glow = false) => new THREE.MeshLambertMaterial({ color: c, ...(glow ? { emissive: c, emissiveIntensity: 0.8 } : {}) });
function box(w: number, h: number, d: number, m: THREE.Material, x = 0, y = 0, z = 0, name = '') {
  const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  o.position.set(x, y, z);
  o.castShadow = true;
  o.name = name;
  return o;
}

/** 三台載具＋合體後的機器人，同一組零件（`combinerParts.ts` 的 PARTS）：每格照三台的位置（`vehicleFrame`）、機器人的位置與合體進度擺。 */
export interface CombinerRig {
  obj: THREE.Group;
  /** frames：三台載具整台的位置；robot：機器人站哪、朝哪；tc：合體開始後幾秒（還沒開始是負的）。 */
  update: (frames: Record<Role, Frame>, robot: { x: number; z: number; heading: number }, tc: number) => void;
}

/** 楔形：盒子上面靠前（+z）那條邊推到後面，前面變成往後斜上的斜面。 */
function wedgeGeometry() {
  const g = new THREE.BoxGeometry(1, 1, 1);
  const pos = g.getAttribute('position') as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) if (pos.getY(i) > 0 && pos.getZ(i) > 0) pos.setZ(i, -0.5);
  g.computeVertexNormals();
  return g;
}
const GEO: Record<Shape, () => THREE.BufferGeometry> = {
  box: () => new THREE.BoxGeometry(1, 1, 1),
  cone: () => new THREE.ConeGeometry(1, 1, 12),
  cyl: () => new THREE.CylinderGeometry(1, 1, 1, 16),
  wedge: wedgeGeometry
};

export function makeCombinerRig(): CombinerRig {
  const obj = new THREE.Group();
  // 同色同質感共用一份材質；機器人裝甲有一點金屬光澤（MeshStandard），載具照城市的 Lambert
  const mats = new Map<string, THREE.Material>();
  const matOf = (part: PartSpec) => {
    const key = `${part.color}:${part.glow ?? ''}:${part.metal ? 'm' : ''}`;
    if (!mats.has(key)) {
      const glow = part.glow ? { emissive: part.color, emissiveIntensity: part.glow === 'eyes' ? 0 : 0.9 } : {};
      mats.set(key, part.metal ? new THREE.MeshStandardMaterial({ color: part.color, metalness: 0.12, roughness: 0.42, ...glow }) : new THREE.MeshLambertMaterial({ color: part.color, ...glow }));
    }
    return mats.get(key)!;
  };
  const meshes = PARTS.map((part) => {
    const m = new THREE.Mesh(GEO[part.shape](), matOf(part));
    m.castShadow = true;
    m.matrixAutoUpdate = false;
    obj.add(m);
    return { part, m };
  });
  const eyes = [...mats.entries()].find(([k]) => k.includes(':eyes'))?.[1] as THREE.MeshLambertMaterial | THREE.MeshStandardMaterial | undefined;
  // 落地衝擊波：地上一圈往外擴的光環
  const shockMat = new THREE.MeshBasicMaterial({ color: CORE, transparent: true, side: THREE.DoubleSide, depthWrite: false });
  const shock = new THREE.Mesh(new THREE.RingGeometry(0.9, 1, 64), shockMat);
  shock.rotation.x = -Math.PI / 2;
  obj.add(shock);

  const fq = new THREE.Quaternion(), lq = new THREE.Quaternion(), e = new THREE.Euler();
  const pv = new THREE.Vector3(), pr = new THREE.Vector3(), sv = new THREE.Vector3(), sr = new THREE.Vector3(), qv = new THREE.Quaternion(), qr = new THREE.Quaternion();
  // 某個形態的世界位置、角度、大小：整台（frame）× 零件（form），大小 0 也算得出位置（不能用矩陣分解）
  const place = (frame: { x: number; y: number; z: number; heading: number; pitch: number; scale: number }, form: Form, pos: THREE.Vector3, q: THREE.Quaternion, sc: THREE.Vector3) => {
    fq.setFromEuler(e.set(-frame.pitch, frame.heading, 0, 'YXZ'));
    pos.set(form.p[0], form.p[1], form.p[2]).multiplyScalar(frame.scale).applyQuaternion(fq).add(pv.set(frame.x, frame.y, frame.z));
    lq.setFromEuler(e.set(form.r?.[0] ?? 0, form.r?.[1] ?? 0, form.r?.[2] ?? 0, 'XYZ'));
    q.copy(fq).multiply(lq);
    sc.set(form.s[0], form.s[1], form.s[2]).multiplyScalar(frame.scale);
  };
  const pa = new THREE.Vector3();
  return {
    obj,
    update(frames, robot, tc) {
      const rf = { x: robot.x, y: 0, z: robot.z, heading: robot.heading, pitch: 0, scale: 1 };
      for (const { part, m } of meshes) {
        const k = partBlend(part, tc);
        place(frames[part.role], part.v, pa, qv, sv);
        place(rf, part.r, pr, qr, sr);
        m.position.lerpVectors(pa, pr, k);
        // 變形中往外拋一點弧線（零件是「飛」過去扣上的，不是直線滑過去）
        m.position.y += Math.sin(Math.PI * k) * 1.2;
        m.quaternion.slerpQuaternions(qv, qr, k);
        m.scale.lerpVectors(sv, sr, k);
        m.visible = Math.max(m.scale.x, m.scale.y, m.scale.z) > 1e-3;
        m.updateMatrix();
      }
      if (eyes) eyes.emissiveIntensity = 1.6 * eyesGlow(tc);
      const st = tc - SHOCK_AT;
      shock.visible = st > 0 && st < 1.4;
      if (shock.visible) {
        const r = 1 + st * 18;
        shock.scale.set(r, r, r);
        shock.position.set(robot.x, 0.1, robot.z);
        shockMat.opacity = 0.9 * (1 - st / 1.4);
      }
    }
  };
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
