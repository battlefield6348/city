// PS5 開賣搶購賽的樣子（S180）：幾百個 NPC 用兩組 InstancedMesh（身體、頭），擺錘（巨型衛生紙捆）、旋轉掃桿、
// 道具、飛出去的衛生紙與購物車、油漬、PS5 展示台、起跑線封鎖帶與開賣布條。整組放在一個跟賣場同方向的群組裡，
// 子物件直接用賣場局部座標（x = u、z = s），所以照 ps5Rush.ts 的數字擺就好。
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Costco } from './costco';
import { makeLootBox } from './costcoModel';
import { GOAL, ITEM_KINDS, ITEM_SPOTS, LANE_HW, PENDULUM_LEN, PENDULUM_R, PENDULUM_TOP, PENDULUMS, pendulumAt, START_S, SWEEPER, sweeperAngle, type ItemKind, type RushPhase, type RushState } from './ps5Rush';

const SHIRTS = ['#e11d48', '#2563eb', '#16a34a', '#f59e0b', '#7c3aed', '#0891b2', '#f97316', '#475569', '#db2777', '#65a30d'];
const SKIN = '#f1c6a0';
const MAX_SHOTS = 40;
const MAX_OILS = 40;

const lambert = (color: string) => new THREE.MeshLambertMaterial({ color });
function box(w: number, h: number, d: number, x: number, y: number, z: number) {
  const g = new THREE.BoxGeometry(w, h, d);
  g.translate(x, y, z);
  return g;
}

/** 道具的小模型（地上浮著的、飛出去的共用）。 */
function itemMesh(kind: ItemKind, size = 1): THREE.Object3D {
  const g = new THREE.Group();
  if (kind === 'tp') {
    const roll = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.12, 12), lambert('#f8fafc'));
    roll.rotation.z = Math.PI / 2;
    const core = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.125, 8), lambert('#a3866a'));
    core.rotation.z = Math.PI / 2;
    g.add(roll, core);
  } else if (kind === 'oil') {
    g.add(new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.16, 10), lambert('#facc15')));
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.04, 8), lambert('#15803d'));
    cap.position.y = 0.1;
    g.add(cap);
  } else if (kind === 'cart') {
    const m = lambert('#9ca3af');
    g.add(new THREE.Mesh(box(0.2, 0.1, 0.26, 0, 0.12, 0), m), new THREE.Mesh(box(0.02, 0.12, 0.02, 0, 0.12, -0.14), lambert('#dc2626')));
    for (const [x, z] of [[-0.08, -0.1], [0.08, -0.1], [-0.08, 0.1], [0.08, 0.1]] as const) g.add(new THREE.Mesh(box(0.03, 0.05, 0.03, x, 0.025, z), lambert('#111827')));
  } else {
    const bun = new THREE.Mesh(new THREE.CapsuleGeometry(0.035, 0.14, 4, 8), lambert('#e5b26b'));
    bun.rotation.z = Math.PI / 2;
    const sausage = new THREE.Mesh(new THREE.CapsuleGeometry(0.022, 0.17, 4, 8), lambert('#b91c1c'));
    sausage.rotation.z = Math.PI / 2;
    sausage.position.y = 0.03;
    g.add(bun, sausage);
  }
  g.scale.setScalar(size);
  return g;
}

function banner(text: string, w: number, h: number): THREE.Mesh {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = Math.round((1024 * h) / w);
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#c8102e';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = '#ffffff';
    ctx.font = `bold ${Math.round(canvas.height * 0.55)}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, canvas.width / 2, canvas.height / 2);
  }
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map, side: THREE.DoubleSide }));
  mesh.userData.disposeMap = map;
  return mesh;
}

export class RushView {
  readonly root = new THREE.Group();
  private bodies: THREE.InstancedMesh;
  private heads: THREE.InstancedMesh;
  private shown: { u: number; s: number; h: number }[] = [];
  private pendulums: THREE.Group[] = [];
  private sweeper = new THREE.Group();
  private spots: Record<ItemKind, THREE.Object3D>[] = [];
  private shots: { tp: THREE.Object3D; cart: THREE.Object3D }[] = [];
  private oils: THREE.Mesh[] = [];
  private tape = new THREE.Group();
  private prize = new THREE.Group();
  private glow: THREE.Mesh;
  private ps5Box: THREE.Object3D;
  private m = new THREE.Matrix4();
  private q = new THREE.Quaternion();
  private e = new THREE.Euler(0, 0, 0, 'YXZ');
  private v = new THREE.Vector3();
  private one = new THREE.Vector3(1, 1, 1);

  constructor(c: Costco, count: number) {
    this.root.position.set(c.door.x, 0, c.door.z);
    this.root.rotation.y = Math.atan2(c.out.x, c.out.z);
    this.root.visible = false;
    // 人：身體（衣服色每個不同）＋頭
    const body = mergeGeometries([new THREE.CylinderGeometry(0.075, 0.07, 0.22, 8).translate(0, 0.25, 0), box(0.12, 0.14, 0.07, 0, 0.07, 0)])!;
    this.bodies = new THREE.InstancedMesh(body, lambert('#ffffff'), count);
    this.heads = new THREE.InstancedMesh(new THREE.SphereGeometry(0.065, 10, 8).translate(0, 0.42, 0), lambert(SKIN), count);
    const col = new THREE.Color();
    for (let i = 0; i < count; i++) this.bodies.setColorAt(i, col.set(SHIRTS[i % SHIRTS.length]!));
    for (const m of [this.bodies, this.heads]) {
      m.frustumCulled = false;
      m.castShadow = false;
      this.root.add(m);
    }
    // 擺錘：天花板一根橫樑、繩子、巨型衛生紙捆
    const beam = new THREE.Mesh(box(LANE_HW * 2, 0.08, 0.08, 0, PENDULUM_TOP + 0.04, 0), lambert('#334155'));
    for (const s of new Set(PENDULUMS.map((p) => p.s))) {
      const b = beam.clone();
      b.position.z = s;
      this.root.add(b);
    }
    for (const p of PENDULUMS) {
      const g = new THREE.Group();
      g.position.set(p.u, PENDULUM_TOP, p.s);
      const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, PENDULUM_LEN, 6).translate(0, -PENDULUM_LEN / 2, 0), lambert('#78716c'));
      const roll = new THREE.Mesh(new THREE.CylinderGeometry(PENDULUM_R, PENDULUM_R, 0.75, 16), lambert('#f8fafc'));
      roll.rotation.x = Math.PI / 2;
      roll.position.y = -PENDULUM_LEN;
      const band = new THREE.Mesh(new THREE.CylinderGeometry(PENDULUM_R + 0.01, PENDULUM_R + 0.01, 0.22, 16), lambert('#1d4ed8'));
      band.rotation.x = Math.PI / 2;
      band.position.y = -PENDULUM_LEN;
      g.add(rope, roll, band);
      this.pendulums.push(g);
      this.root.add(g);
    }
    // 旋轉掃桿：中間柱子、紅黃相間的長桿
    this.sweeper.position.set(SWEEPER.u, 0, SWEEPER.s);
    this.sweeper.add(new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.16, 0.4, 12).translate(0, 0.2, 0), lambert('#1f2937')));
    const seg = SWEEPER.len / 8;
    for (let i = 0; i < 8; i++) this.sweeper.add(new THREE.Mesh(box(0.08, 0.08, seg, 0, SWEEPER.y, seg * (i + 0.5)), lambert(i % 2 ? '#facc15' : '#dc2626')));
    this.root.add(this.sweeper);
    // 道具點：每個點每種一個，照現在是哪種切換
    for (const sp of ITEM_SPOTS) {
      const set = {} as Record<ItemKind, THREE.Object3D>;
      for (const k of ITEM_KINDS) {
        const o = itemMesh(k, 1.4);
        o.position.set(sp.u, 0.25, sp.s);
        o.visible = false;
        set[k] = o;
        this.root.add(o);
      }
      const ring = new THREE.Mesh(new THREE.RingGeometry(0.18, 0.24, 20), new THREE.MeshBasicMaterial({ color: '#fde047', side: THREE.DoubleSide }));
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(sp.u, 0.02, sp.s);
      this.root.add(ring);
      this.spots.push(set);
    }
    // PS5 展示台與光柱
    const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.6, 0.3, 24).translate(0, 0.15, 0), lambert('#111827'));
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.56, 0.03, 6, 24), lambert('#facc15'));
    rim.rotation.x = Math.PI / 2;
    rim.position.y = 0.3;
    const ps5 = makeLootBox('ps5');
    ps5.scale.setScalar(1.6);
    ps5.position.y = 0.3;
    this.ps5Box = ps5;
    this.glow = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.7, 3, 20, 1, true).translate(0, 1.5, 0), new THREE.MeshBasicMaterial({ color: '#93c5fd', transparent: true, opacity: 0.18, depthWrite: false, side: THREE.DoubleSide }));
    this.prize.position.set(GOAL.u, 0, GOAL.s + 0.4);
    this.prize.add(stand, rim, ps5, this.glow);
    this.root.add(this.prize);
    // 起跑線：封鎖帶與開賣布條（集合時才有）
    const n = 14;
    for (let i = 0; i < n; i++) this.tape.add(new THREE.Mesh(box((LANE_HW * 2) / n, 0.05, 0.02, -LANE_HW + ((i + 0.5) * LANE_HW * 2) / n, 0.22, START_S), lambert(i % 2 ? '#ffffff' : '#dc2626')));
    for (const u of [-LANE_HW, LANE_HW]) this.tape.add(new THREE.Mesh(box(0.05, 0.26, 0.05, u, 0.13, START_S), lambert('#111827')));
    const sign = banner('PS5 限量 1 台 · 開賣衝刺', 6, 0.7);
    sign.position.set(0, 2.3, START_S);
    sign.rotation.y = Math.PI; // 面向起跑區裡的人
    this.root.add(sign);
    this.root.add(this.tape);
  }

  /** 每格：照狀態擺。lift 讓非主機的人位置平滑跟上。 */
  update(st: RushState, phase: RushPhase, t: number, dt: number, wall: number) {
    this.root.visible = phase !== 'idle';
    if (!this.root.visible) return;
    this.tape.visible = phase === 'call';
    this.glow.visible = st.winner === null;
    this.ps5Box.visible = st.winner === null; // 搶走了展示台上就空了
    const pt = Math.max(t, 0);
    pendulumAt(pt).forEach((p, i) => (this.pendulums[i]!.rotation.z = p.a));
    this.sweeper.rotation.y = sweeperAngle(pt);
    // 人
    const k = Math.min(1, dt * 12);
    st.npcs.forEach((n, i) => {
      let s = this.shown[i];
      if (!s || Math.hypot(s.u - n.u, s.s - n.s) > 2) s = this.shown[i] = { u: n.u, s: n.s, h: n.h };
      else {
        s.u += (n.u - s.u) * k;
        s.s += (n.s - s.s) * k;
        s.h += Math.atan2(Math.sin(n.h - s.h), Math.cos(n.h - s.h)) * k;
      }
      const running = phase === 'run' && n.st !== 1;
      const bob = running ? Math.abs(Math.sin(wall * 11 + i)) * 0.035 : 0;
      const pitch = n.st === 1 ? Math.PI / 2 - 0.1 : n.st === 2 ? 0.45 : running ? 0.22 : 0;
      this.e.set(pitch, s.h, 0);
      this.q.setFromEuler(this.e);
      this.v.set(s.u, (n.st === 1 ? 0.06 : 0) + bob, s.s);
      this.m.compose(this.v, this.q, this.one);
      this.bodies.setMatrixAt(i, this.m);
      this.heads.setMatrixAt(i, this.m);
    });
    this.bodies.count = this.heads.count = st.npcs.length;
    this.bodies.instanceMatrix.needsUpdate = true;
    this.heads.instanceMatrix.needsUpdate = true;
    // 道具點
    this.spots.forEach((set, i) => {
      for (const kk of ITEM_KINDS) {
        const o = set[kk];
        o.visible = st.spots[i] === kk && phase !== 'done';
        if (o.visible) {
          o.rotation.y = wall * 2;
          o.position.y = 0.25 + Math.sin(wall * 3 + i) * 0.04;
        }
      }
    });
    // 飛出去的
    while (this.shots.length < Math.min(st.shots.length, MAX_SHOTS)) {
      const pair = { tp: itemMesh('tp', 2.2), cart: itemMesh('cart', 2.4) };
      this.root.add(pair.tp, pair.cart);
      this.shots.push(pair);
    }
    this.shots.forEach((pair, i) => {
      const sh = st.shots[i];
      pair.tp.visible = !!sh && sh.kind === 0;
      pair.cart.visible = !!sh && sh.kind === 1;
      if (!sh) return;
      const o = sh.kind === 0 ? pair.tp : pair.cart;
      o.position.set(sh.u, sh.kind === 0 ? 0.18 : 0, sh.s);
      o.rotation.y = Math.atan2(sh.vu, sh.vs);
      if (sh.kind === 0) o.rotation.x = wall * 14;
    });
    while (this.oils.length < Math.min(st.oils.length, MAX_OILS)) {
      const o = new THREE.Mesh(new THREE.CircleGeometry(0.85, 20), new THREE.MeshLambertMaterial({ color: '#eab308', transparent: true, opacity: 0.65, depthWrite: false }));
      o.rotation.x = -Math.PI / 2;
      this.root.add(o);
      this.oils.push(o);
    }
    this.oils.forEach((o, i) => {
      const p = st.oils[i];
      o.visible = !!p;
      if (p) o.position.set(p.u, 0.015 + i * 0.0005, p.s);
    });
  }

  dispose() {
    this.root.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh) return;
      m.geometry.dispose();
      for (const mat of [m.material].flat()) mat.dispose();
      (m.userData.disposeMap as THREE.Texture | undefined)?.dispose();
      if (m instanceof THREE.InstancedMesh) m.dispose();
    });
    this.root.removeFromParent();
  }
}
