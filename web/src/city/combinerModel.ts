// 三人合體機器人的樣子（S207）：三台載具、出擊平台、地面開口、怪獸出現標記，全部方塊與基本幾何拼（原創外型：白、深藍、金、核心水藍）。
import * as THREE from 'three';
import { DEPTH, RAMP_L, RAMP_W, type Frame, type Pad, type Role } from './combiner';
import type { LimbAngles } from './combinerPilot';
import { eyesGlow, partBlend, PARTS, PIVOT, POSE, poseBlend, SHOCK_AT, type Form, type Limb, type PartSpec, type Shape, type Vec3 } from './combinerParts';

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
  update: (frames: Record<Role, Frame>, robot: { x: number; z: number; heading: number }, tc: number, limbs?: (side: 1 | -1, kind: 'arm' | 'leg') => LimbAngles) => void;
}

/** 楔形：盒子上面靠前（+z）那條邊推到後面，前面變成往後斜上的斜面。 */
function wedgeGeometry() {
  const g = new THREE.BoxGeometry(1, 1, 1);
  const pos = g.getAttribute('position') as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) if (pos.getY(i) > 0 && pos.getZ(i) > 0) pos.setZ(i, -0.5);
  g.computeVertexNormals();
  return g;
}
/** 後掠翼：x 翼展（翼根 −0.5）、y 弦長（前緣 +0.5）、z 厚度；翼尖弦長剩 TIP、整段縮到後緣那邊，翼尖也變薄。 */
function sweptGeometry() {
  const TIP = 0.35;
  const g = new THREE.BoxGeometry(1, 1, 1, 1, 1, 1);
  const pos = g.getAttribute('position') as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    if (pos.getX(i) < 0) continue;
    pos.setY(i, -0.5 + (pos.getY(i) + 0.5) * TIP);
    pos.setZ(i, pos.getZ(i) * 0.5);
  }
  g.computeVertexNormals();
  return g;
}
/** 履帶：側面是兩頭圓的長條（長 z、高 y 是 5:1 時兩頭是半圓），沿 x 擠出寬度。 */
function trackGeometry() {
  const rz = 0.1, s = new THREE.Shape();
  s.moveTo(-0.5 + rz, -0.5);
  s.lineTo(0.5 - rz, -0.5);
  s.absellipse(0.5 - rz, 0, rz, 0.5, -Math.PI / 2, Math.PI / 2, false, 0);
  s.lineTo(-0.5 + rz, 0.5);
  s.absellipse(-0.5 + rz, 0, rz, 0.5, Math.PI / 2, (Math.PI * 3) / 2, false, 0);
  const g = new THREE.ExtrudeGeometry(s, { depth: 1, bevelEnabled: false, curveSegments: 10 });
  g.rotateY(Math.PI / 2); // 形狀的 x（長）→ −z、擠出方向 → x
  g.translate(-0.5, 0, 0);
  return g;
}
/** 往 +y 收窄的方塊：+y 那頭的 x、z 剩 TAPER。 */
function taperGeometry() {
  const g = new THREE.BoxGeometry(1, 1, 1);
  const pos = g.getAttribute('position') as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) if (pos.getY(i) > 0) { pos.setX(i, pos.getX(i) * 0.35); pos.setZ(i, pos.getZ(i) * 0.45); }
  g.computeVertexNormals();
  return g;
}
/** 斜裝甲車身：頂面往內收（side 是只收 +x 那側、其他三面都收）、前後上緣倒角、底部前後也收一點（車頭車尾往下斜）。 */
function bevelGeometry(oneSide: boolean) {
  const g = new THREE.BoxGeometry(1, 1, 1);
  const pos = g.getAttribute('position') as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    if (y > 0) {
      if (!oneSide) pos.setX(i, x * 0.74);
      else if (x > 0) pos.setX(i, 0.22);
      pos.setZ(i, z * 0.8);
    } else pos.setZ(i, z * 0.9);
  }
  g.computeVertexNormals();
  return g;
}
const GEO: Record<Shape, () => THREE.BufferGeometry> = {
  bevel: () => bevelGeometry(false),
  bevelSide: () => bevelGeometry(true),
  taper: taperGeometry,
  frustum: () => new THREE.CylinderGeometry(0.75, 1, 1, 18),
  dome: () => new THREE.SphereGeometry(1, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2),
  box: () => new THREE.BoxGeometry(1, 1, 1),
  cone: () => new THREE.ConeGeometry(1, 1, 12),
  cyl: () => new THREE.CylinderGeometry(1, 1, 1, 16),
  wedge: wedgeGeometry,
  swept: sweptGeometry,
  track: trackGeometry,
  flame: () => new THREE.ConeGeometry(1, 1, 12, 1, true)
};

export function makeCombinerRig(): CombinerRig {
  const obj = new THREE.Group();
  // 同色同質感共用一份材質；機器人裝甲有一點金屬光澤（MeshStandard），載具照城市的 Lambert
  const mats = new Map<string, THREE.Material>();
  const matOf = (part: PartSpec) => {
    const key = `${part.color}:${part.glow ?? ''}:${part.metal ? 'm' : ''}:${part.shape === 'flame' ? 'f' : ''}`;
    if (!mats.has(key) && part.shape === 'flame') mats.set(key, new THREE.MeshBasicMaterial({ color: part.color, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }));
    if (!mats.has(key)) {
      const glow = part.glow ? { emissive: part.color, emissiveIntensity: part.glow === 'eyes' ? 0 : 0.9 } : {};
      mats.set(key, part.metal ? new THREE.MeshStandardMaterial({ color: part.color, metalness: 0.12, roughness: 0.42, ...glow }) : new THREE.MeshLambertMaterial({ color: part.color, ...glow }));
    }
    return mats.get(key)!;
  };
  const meshes = PARTS.map((part) => {
    const m = new THREE.Mesh(GEO[part.shape](), matOf(part));
    m.castShadow = part.shape !== 'flame';
    m.matrixAutoUpdate = false;
    m.renderOrder = HOLE_ORDER + 2; // 在出擊口的坑裡也畫得到（坑先畫、無視深度蓋過地面）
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
  // 招牌姿勢（POSE）：手腳的零件繞關節轉。上臂繞肩膀；前臂先繞手肘（手肘自己的座標）再跟著上臂繞肩膀；腿繞髖關節。左邊鏡射（z 角度反過來）
  const rx = new THREE.Quaternion(), rz = new THREE.Quaternion(), qs = new THREE.Quaternion(), qe = new THREE.Quaternion(), X = new THREE.Vector3(1, 0, 0), ZA = new THREE.Vector3(0, 0, 1);
  const pivot = (v: Vec3, side: number) => new THREE.Vector3(v[0] * side, v[1], v[2]);
  const turn = (out: THREE.Quaternion, ax: number, az: number) => out.copy(rx.setFromAxisAngle(X, ax)).multiply(rz.setFromAxisAngle(ZA, az));
  const tmp = new THREE.Vector3();
  /** 機器人座標的位置 p、角度 q 套上姿勢（k 0 立正、1 擺好）。 */
  // 駕駛中（第 3 段）照機器人狀態給的角度（limbs），合體動畫照 POSE × k
  let limbs: ((side: 1 | -1, kind: 'arm' | 'leg') => LimbAngles) | undefined;
  const pose = (limb: Limb, k: number, p: THREE.Vector3, q: THREE.Quaternion) => {
    const sd = limb.side;
    const a = limbs ? limbs(sd, limb.kind) : { shoulderX: POSE.shoulderX * k, shoulderZ: POSE.shoulderZ * k, elbowX: POSE.elbowX * k, elbowZ: POSE.elbowZ * k, hipX: 0, hipZ: POSE.hipZ * k };
    if (limb.kind === 'leg') {
      const hip = pivot(PIVOT.hip, sd);
      turn(qs, a.hipX, a.hipZ * sd);
      p.sub(hip).applyQuaternion(qs).add(hip);
      q.premultiply(qs);
      return;
    }
    const sh = pivot(PIVOT.shoulder, sd);
    turn(qs, a.shoulderX, a.shoulderZ * sd);
    if (limb.seg === 'lower') {
      const el = pivot(PIVOT.elbow, sd);
      turn(qe, a.elbowX, a.elbowZ * sd);
      p.sub(el).applyQuaternion(qe).add(el);
      q.premultiply(qe);
    }
    p.sub(sh).applyQuaternion(qs).add(sh);
    q.premultiply(qs);
  };
  const lp = new THREE.Vector3(), lr = new THREE.Quaternion();
  /** 機器人形態的世界位置：零件在機器人座標先擺姿勢，再放到機器人站的地方。 */
  const placeRobot = (frame: { x: number; z: number; heading: number }, part: PartSpec, k: number, pos: THREE.Vector3, q: THREE.Quaternion, sc: THREE.Vector3) => {
    const form = part.r;
    lp.set(form.p[0], form.p[1], form.p[2]);
    lr.setFromEuler(e.set(form.r?.[0] ?? 0, form.r?.[1] ?? 0, form.r?.[2] ?? 0, 'XYZ'));
    if (part.limb && (k > 0 || limbs)) pose(part.limb, k, lp, lr);
    fq.setFromEuler(e.set(0, frame.heading, 0, 'YXZ'));
    pos.copy(lp).applyQuaternion(fq).add(tmp.set(frame.x, 0, frame.z));
    q.copy(fq).multiply(lr);
    sc.set(form.s[0], form.s[1], form.s[2]);
  };
  const pa = new THREE.Vector3();
  return {
    obj,
    update(frames, robot, tc, lim) {
      limbs = lim;
      const rf = { x: robot.x, y: 0, z: robot.z, heading: robot.heading, pitch: 0, scale: 1 };
      const now = performance.now();
      const pk = poseBlend(tc);
      let flick = 0;
      for (const { part, m } of meshes) {
        const k = partBlend(part, tc);
        place(frames[part.role], part.v, pa, qv, sv);
        placeRobot(rf, part, pk, pr, qr, sr);
        m.position.lerpVectors(pa, pr, k);
        // 變形中往外拋一點弧線（零件是「飛」過去扣上的，不是直線滑過去）
        m.position.y += Math.sin(Math.PI * k) * 1.2;
        m.quaternion.slerpQuaternions(qv, qr, k);
        m.scale.lerpVectors(sv, sr, k);
        // 尾焰一直閃：長度、粗細各自用兩個不同頻率的波疊出不規則的跳動
        if (part.shape === 'flame') { const f = now * 0.001 + flick++ * 1.7; m.scale.y *= 0.8 + 0.2 * Math.sin(f * 31) + 0.12 * Math.sin(f * 53); m.scale.x *= 0.9 + 0.1 * Math.sin(f * 41); m.scale.z = m.scale.x; }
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

// 地面挖洞（畫面上的）：地面是整片的，沒辦法真的挖。洞口先寫 stencil，坑裡面（盒子的背面，看得到坑底與坑壁）只畫在洞口範圍內、
// 而且無視深度蓋過地面，再把坑裡的東西（斜坡、載具）照一般深度畫上去。順序靠 renderOrder：地面 → 洞口 → 坑 → 坑裡的東西。
// renderer 要開 stencil（CityScene 建 WebGLRenderer 時）。
export const HOLE_ORDER = 900;
function makeHole(w: number, l: number, depth: number): { group: THREE.Group; meshes: THREE.Mesh[] } {
  const group = new THREE.Group();
  const mask = new THREE.Mesh(new THREE.PlaneGeometry(w, l), new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, stencilWrite: true, stencilRef: 1, stencilFunc: THREE.AlwaysStencilFunc, stencilZPass: THREE.ReplaceStencilOp }));
  mask.rotation.x = -Math.PI / 2;
  mask.position.y = 0.03;
  mask.renderOrder = HOLE_ORDER;
  const pit = new THREE.Mesh(new THREE.BoxGeometry(w, depth, l), new THREE.MeshLambertMaterial({ color: '#2b3038', side: THREE.BackSide, depthFunc: THREE.AlwaysDepth, stencilWrite: true, stencilRef: 1, stencilFunc: THREE.EqualStencilFunc, stencilFail: THREE.KeepStencilOp, stencilZPass: THREE.KeepStencilOp }));
  pit.position.y = -depth / 2 + 0.03;
  pit.renderOrder = HOLE_ORDER + 1;
  group.add(mask, pit);
  return { group, meshes: [mask, pit] };
}

/** 地面開口（只是畫面，人車照原本地面走），open 0～1：
 *  頭胸（機場）是一段跑道以前緣為軸、後端沉到地下成斜坡；手（基地門前）兩片往左右滑開露出升降台的坑；腳（八卦山腳）地面龜裂翹起露出坑。 */
export function makeHatch(pad: Pad): { obj: THREE.Group; set: (open: number) => void } {
  const g = new THREE.Group();
  g.position.set(pad.from.x, 0, pad.from.z);
  g.rotation.y = pad.heading;
  if (pad.face) {
    // 破山口：貼在山坡上的黑洞（tilt 讓 +z 往下順著坡）、一圈往外翻的碎岩，開越大洞越大、岩塊推越開
    g.position.y = pad.face.y;
    const slope = new THREE.Group();
    slope.rotation.x = pad.face.tilt;
    const hole = new THREE.Mesh(new THREE.CircleGeometry(1.7, 24), new THREE.MeshBasicMaterial({ color: '#15110d', polygonOffset: true, polygonOffsetFactor: -4 }));
    hole.rotation.x = -Math.PI / 2;
    hole.position.y = 0.12;
    const rock = mat('#6b5a48');
    const rocks = Array.from({ length: 10 }, (_, i) => {
      const r = box(0.7 + (i % 3) * 0.25, 0.5, 0.6, rock);
      r.rotation.set(i * 0.7, i * 1.3, i * 0.4);
      return r;
    });
    slope.add(hole, ...rocks);
    g.add(slope);
    const set = (open: number) => {
      slope.visible = open > 0.01;
      hole.scale.setScalar(Math.max(0.01, open));
      rocks.forEach((r, i) => {
        const a = (i / rocks.length) * Math.PI * 2, d = 1.4 + 0.9 * open;
        r.position.set(Math.cos(a) * d, 0.15 + 0.35 * open, Math.sin(a) * d);
      });
    };
    set(0);
    return { obj: g, set };
  }
  if (pad.role === 'head') {
    // 整條跑道以 B 端為軸、A 端（原點）沉下去：坑涵蓋整條跑道
    const L = pad.runway?.len ?? RAMP_L, W = pad.runway?.w ?? RAMP_W;
    const hole = makeHole(W, L, DEPTH + 0.5);
    hole.group.position.z = L / 2;
    const hinge = new THREE.Group();
    hinge.position.set(0, 0.04, L);
    const slab = box(W, 0.12, L, mat('#4a5059'), 0, -0.06, -L / 2);
    const stripe = box(0.14, 0.02, L * 0.95, mat('#e0b43a'), 0, 0.01, -L / 2); // 跑道中線
    for (const o of [slab, stripe]) o.renderOrder = HOLE_ORDER + 2;
    hinge.add(slab, stripe);
    g.add(hole.group, hinge);
    const tilt = Math.asin(Math.min(1, DEPTH / L));
    const set = (open: number) => {
      hole.group.visible = open > 0.01;
      hinge.rotation.x = -tilt * open; // 負的：A 端（−z）往下
    };
    set(0);
    return { obj: g, set };
  }
  const w = 3, l = 5;
  const hole = makeHole(w, l, DEPTH + 0.3);
  const floor = mat('#5d6470');
  const a = box(w / 2, 0.12, l, floor), b = box(w / 2, 0.12, l, floor);
  for (const o of [a, b]) o.renderOrder = HOLE_ORDER + 2;
  g.add(hole.group, a, b);
  const set = (open: number) => {
    const on = open > 0.01;
    hole.group.visible = a.visible = b.visible = on;
    if (!on) return;
    if (pad.role === 'arms') {
      a.position.set(-w / 4 - (w / 2 + 0.1) * open, 0.06, 0);
      b.position.set(w / 4 + (w / 2 + 0.1) * open, 0.06, 0);
    } else {
      a.position.set(-w / 4 - 0.9 * open, 0.06 + 0.25 * open, 0);
      b.position.set(w / 4 + 0.9 * open, 0.06 + 0.25 * open, 0);
      a.rotation.z = 0.4 * open;
      b.rotation.z = -0.4 * open;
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

/**
 * 合體後的共用駕駛艙（S207 第 3 段，2026-11-30 使用者：像金剛戰士那樣大家坐在同一個駕駛艙、看同一個視窗）：
 * 鏡頭在機器人頭部往瞄準方向看，這組東西每格擺在鏡頭前面（鏡頭座標，−z 朝前）：視窗框、前方儀表台，
 * 前排三個座位（左手、中頭胸、右腳）坐著各自玩家的角色（從背後看，seat 放進來），自己的座位底下亮一條。
 * 照一般深度測試畫（角色模型不做深度測試會自己穿插）；場景把它放在自己的 Scene、城市畫完清掉深度再畫，外面的機體不會穿進來。
 */
/** 座位上的角色縮多少（角色 0.47 高，坐著約 0.3；座位在鏡頭前 0.62，要看起來比椅背高一個頭）。 */
const PILOT_SCALE = 0.36;

export function makeCombinerCockpit() {
  const root = new THREE.Group();
  let order = 2000;
  const m = (color: string, glow = false) => (glow ? new THREE.MeshBasicMaterial({ color, fog: false }) : new THREE.MeshLambertMaterial({ color, fog: false }));
  const add = (geo: THREE.BufferGeometry, mat: THREE.Material) => {
    const mesh = new THREE.Mesh(geo, mat);
    mesh.renderOrder = order++;
    mesh.frustumCulled = false;
    root.add(mesh);
    return mesh;
  };
  const frame = m('#141c34'), trim = m('#e0b43a'), panel = m('#1d2f6b');
  const top = add(new THREE.BoxGeometry(1, 1, 0.02), frame), topTrim = add(new THREE.BoxGeometry(1, 1, 0.02), trim);
  const left = add(new THREE.BoxGeometry(1, 1, 0.02), frame), right = add(new THREE.BoxGeometry(1, 1, 0.02), frame);
  const console_ = add(new THREE.BoxGeometry(1, 1, 0.02), panel), consoleTrim = add(new THREE.BoxGeometry(1, 1, 0.02), trim);
  const ROLE_X: Record<Role, number> = { arms: -1, head: 0, legs: 1 };
  const SEAT: Record<Role, string> = { arms: '#1d2f6b', head: '#eef1f5', legs: '#e0b43a' }; // 椅背上緣的顏色條＝那個部位的顏色
  const seats = Object.fromEntries((['arms', 'head', 'legs'] as Role[]).map((role) => {
    const back = add(new THREE.BoxGeometry(1, 1, 1), m('#2a2f38'));
    const band = add(new THREE.BoxGeometry(1, 1, 1), m(SEAT[role]));
    const mine = add(new THREE.BoxGeometry(1, 1, 1), m('#46d8ff', true));
    const pilot = new THREE.Group(); // 坐在這個座位的角色（場景放進來）
    root.add(pilot);
    return [role, { back, band, mine, pilot }];
  })) as Record<Role, { back: THREE.Mesh; band: THREE.Mesh; mine: THREE.Mesh; pilot: THREE.Group }>;
  const put = (o: THREE.Object3D, x: number, y: number, z: number, w: number, h: number, d = 0.02) => { o.position.set(x, y, z); o.scale.set(w, h, d); };
  return {
    root,
    /** 每格：跟著鏡頭擺、照鏡頭的視角排版（視窗框貼著畫面邊）；seats 是哪些座位有人、自己坐哪些（單人三個都是）。 */
    /** 把角色放上座位（角色原本 AVATAR_HEIGHT 高、正面 +z；縮到座位的大小、轉成面向前方）；null 拿掉。 */
    seat(role: Role, avatar: THREE.Object3D | null) {
      const g = seats[role].pilot;
      g.clear();
      if (avatar) g.add(avatar);
    },
    update(camera: THREE.PerspectiveCamera, mine: Role[]) {
      root.position.copy(camera.position);
      root.quaternion.copy(camera.quaternion);
      const d = 1;
      const hh = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * d, hw = hh * camera.aspect;
      put(top, 0, hh - 0.03, -d, hw * 2 + 0.1, 0.06);
      put(topTrim, 0, hh - 0.06, -d + 0.001, hw * 2 + 0.1, 0.008);
      put(left, -hw + 0.02, 0, -d, 0.05, hh * 2);
      put(right, hw - 0.02, 0, -d, 0.05, hh * 2);
      put(console_, 0, -hh + 0.07, -d, hw * 2 + 0.1, 0.14);
      put(consoleTrim, 0, -hh + 0.14, -d + 0.001, hw * 2 + 0.1, 0.008);
      // 座位在比視窗近的地方（0.62），左右排開；從背後看到椅背上緣與頭盔
      const sd = 0.62, sh = hh * sd, sw = hw * sd;
      for (const role of ['arms', 'head', 'legs'] as Role[]) {
        const s = seats[role];
        const x = ROLE_X[role] * sw * 0.45;
        const y = -sh + 0.035;
        put(s.back, x, y, -sd, 0.1, 0.075, 0.02);
        put(s.band, x, y + 0.04, -sd, 0.1, 0.008, 0.022);
        // 角色坐在椅背前面：腳底在椅背下緣、面向前方（背對鏡頭），縮成大約椅背的兩倍高
        s.pilot.position.set(x, y - 0.06, -sd - 0.035);
        s.pilot.rotation.set(0, Math.PI, 0);
        s.pilot.scale.setScalar(PILOT_SCALE);
        s.mine.visible = mine.includes(role);
        put(s.mine, x, y - 0.042, -sd, 0.11, 0.006, 0.01);
      }
    }
  };
}
