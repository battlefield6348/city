// PS5 開賣搶購賽的樣子（S180）：幾百個 NPC 用城裡居民同一套 Kenney 角色，跑步、待機、倒地預先烘成靜態姿勢、
// 每個（角色 × 姿勢）一組 InstancedMesh（300 個骨架動畫太吃效能；角色還沒載好時先用方塊人），擺錘（巨型衛生紙捆）、旋轉掃桿、
// 道具、飛出去的衛生紙與購物車、油漬、PS5 展示台、起跑線封鎖帶與開賣布條。整組放在一個跟賣場同方向的群組裡，
// 子物件直接用賣場局部座標（x = u、z = s），所以照 ps5Rush.ts 的數字擺就好。
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';
import type { Costco } from './costco';
import { makeLootBox } from './costcoModel';
import { BELL, GOAL, ITEM_KINDS, wallBoxes, ITEM_SPOTS, LANE_HW, MAX_OILS, MAX_SHOTS, PENDULUM_LEN, PENDULUM_R, PENDULUM_TOP, PENDULUMS, pendulumAt, START_S, SWEEPER, sweeperAngle, type ItemKind, type RushPhase, type RushState } from './ps5Rush';

const SHIRTS = ['#e11d48', '#2563eb', '#16a34a', '#f59e0b', '#7c3aed', '#0891b2', '#f97316', '#475569', '#db2777', '#65a30d'];
const CROWD_AVATARS = 8; // 用幾種角色（每種 RUN_FRAMES + 2 組 InstancedMesh，draw call 跟著乘）
const RUN_FRAMES = 6; // 跑步動作烘幾格
const IDLE = RUN_FRAMES; // 姿勢索引：0～5 跑步、6 待機、7 倒地、8 出拳
const DOWN = RUN_FRAMES + 1;
const PUNCH = RUN_FRAMES + 2;

/** 角色模板（同城裡居民的 resKit）。 */
export interface CrowdKit {
  scene: THREE.Object3D;
  clips: THREE.AnimationClip[];
  scale: number;
}

/** 把骨架角色在某個動作的某一刻烘成一塊靜態幾何（蒙皮照骨頭算好、掛在骨頭上的頭手照世界矩陣），腳底在原點、正面 +z。 */
function bakePoses(kit: CrowdKit, poses: { clip: string; at: number }[]): { geos: THREE.BufferGeometry[]; map: THREE.Texture | null; runDur: number } {
  const root = cloneSkinned(kit.scene);
  root.position.set(0, 0, 0);
  root.rotation.set(0, 0, 0);
  root.scale.setScalar(kit.scale);
  const mixer = new THREE.AnimationMixer(root);
  let map: THREE.Texture | null = null;
  const run = THREE.AnimationClip.findByName(kit.clips, 'sprint');
  const v = new THREE.Vector3();
  const geos = poses.map(({ clip, at }) => {
    mixer.stopAllAction();
    const c = THREE.AnimationClip.findByName(kit.clips, clip);
    if (c) {
      mixer.clipAction(c).reset().play();
      mixer.setTime(Math.min(at * c.duration, c.duration - 1e-3)); // at 是動作的幾成
    }
    root.updateMatrixWorld(true);
    const parts: THREE.BufferGeometry[] = [];
    root.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (!mesh.isMesh) return;
      const mat = [mesh.material].flat()[0] as THREE.MeshStandardMaterial | undefined;
      map ??= mat?.map ?? null;
      // 蒙皮要照原本的頂點編號算（skinIndex 對得上），算完再攤平成非索引（各部位才合得起來）
      const src = mesh.geometry;
      const pos = src.getAttribute('position');
      const arr = new Float32Array(pos.count * 3);
      for (let i = 0; i < pos.count; i++) {
        v.fromBufferAttribute(pos, i);
        if ((mesh as THREE.SkinnedMesh).isSkinnedMesh) (mesh as THREE.SkinnedMesh).applyBoneTransform(i, v);
        v.applyMatrix4(mesh.matrixWorld).toArray(arr, i * 3);
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(arr, 3));
      const uv = src.getAttribute('uv');
      g.setAttribute('uv', uv ? uv.clone() : new THREE.BufferAttribute(new Float32Array(pos.count * 2), 2));
      if (src.index) g.setIndex(src.index.clone());
      const flat = g.index ? g.toNonIndexed() : g;
      if (flat !== g) g.dispose();
      flat.computeVertexNormals();
      parts.push(flat);
    });
    const merged = mergeGeometries(parts) ?? new THREE.BufferGeometry();
    parts.forEach((p) => p.dispose());
    return merged;
  });
  mixer.stopAllAction();
  return { geos, map, runDur: run?.duration ?? 0.6 };
}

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
  } else if (kind === 'call') {
    // 店長廣播：紅白擴音器
    const horn = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.035, 0.18, 12, 1, true), new THREE.MeshLambertMaterial({ color: '#dc2626', side: THREE.DoubleSide }));
    horn.rotation.x = Math.PI / 2;
    horn.position.y = 0.12;
    g.add(horn, new THREE.Mesh(box(0.03, 0.09, 0.03, 0, 0.05, -0.05), lambert('#f8fafc')));
  } else if (kind === 'warp') {
    // 退貨單：一張白紙加紅色印章
    g.add(new THREE.Mesh(box(0.15, 0.2, 0.01, 0, 0.1, 0), lambert('#f8fafc')), new THREE.Mesh(box(0.07, 0.07, 0.012, 0.02, 0.07, 0), lambert('#dc2626')));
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
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map }));
  mesh.userData.disposeMap = map;
  return mesh;
}

export class RushView {
  readonly root = new THREE.Group();
  private crowd: THREE.InstancedMesh[][] = []; // [角色][姿勢]；方塊人只有一組
  private runDur = 0.6;
  readonly baked: boolean;
  private race = new THREE.Group();
  private bellCap = new THREE.Mesh(new THREE.SphereGeometry(0.13, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), lambert('#dc2626'));
  private bellRing = new THREE.Mesh(new THREE.RingGeometry(0.45, 0.6, 32), new THREE.MeshBasicMaterial({ color: '#facc15', transparent: true, side: THREE.DoubleSide }));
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
  private holdMark = new THREE.Group();
  private holdBox = makeLootBox('ps5');
  private m = new THREE.Matrix4();
  private q = new THREE.Quaternion();
  private e = new THREE.Euler(0, 0, 0, 'YXZ');
  private v = new THREE.Vector3();
  private one = new THREE.Vector3(1, 1, 1);

  constructor(c: Costco, count: number, kits: CrowdKit[] | null) {
    this.root.position.set(c.door.x, 0, c.door.z);
    this.root.rotation.y = Math.atan2(c.out.x, c.out.z);
    this.baked = !!kits?.length;
    if (kits?.length) {
      const n = Math.min(CROWD_AVATARS, kits.length);
      const per = Math.ceil(count / n);
      const poses = [...Array.from({ length: RUN_FRAMES }, (_, f) => ({ clip: 'sprint', at: f / RUN_FRAMES })), { clip: 'idle', at: 0 }, { clip: 'die', at: 1 }, { clip: 'attack-melee-right', at: 0.45 }];
      for (let a = 0; a < n; a++) {
        const b = bakePoses(kits[Math.floor((a * kits.length) / n)]!, poses);
        this.runDur = b.runDur;
        const mat = new THREE.MeshLambertMaterial({ map: b.map }); // 色票是角色模板的，不在這裡釋放
        this.crowd.push(b.geos.map((g) => new THREE.InstancedMesh(g, mat, per)));
      }
    } else {
      // 角色還沒載好：方塊人（衣服色每個不同）
      const body = mergeGeometries([new THREE.CylinderGeometry(0.075, 0.07, 0.22, 8).translate(0, 0.25, 0), box(0.12, 0.14, 0.07, 0, 0.07, 0), new THREE.SphereGeometry(0.065, 10, 8).translate(0, 0.42, 0)])!;
      const m = new THREE.InstancedMesh(body, lambert('#ffffff'), count);
      const col = new THREE.Color();
      for (let i = 0; i < count; i++) m.setColorAt(i, col.set(SHIRTS[i % SHIRTS.length]!));
      this.crowd.push([m]);
    }
    for (const m of this.crowd.flat()) {
      m.frustumCulled = false;
      m.castShadow = false;
      m.count = 0;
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
    this.sweeper.add(new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.16, 0.5, 12).translate(0, 0.25, 0), lambert('#1f2937')));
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
    this.holdBox.scale.setScalar(1.3);
    const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.25, 2.5, 16, 1, true).translate(0, 1.25, 0), new THREE.MeshBasicMaterial({ color: '#fde047', transparent: true, opacity: 0.22, depthWrite: false, side: THREE.DoubleSide }));
    this.holdMark.add(this.holdBox, pillar);
    this.holdMark.visible = false;
    this.root.add(this.holdMark);
    // 紙箱牆：一格一個紙箱疊兩層（InstancedMesh，深淺不一）
    const cell = 0.5;
    const spots: [number, number, number][] = [];
    for (const b of wallBoxes()) {
      const n = Math.max(1, Math.round((b.maxX - b.minX) / cell));
      const w = (b.maxX - b.minX) / n;
      for (let k = 0; k < n; k++) for (let lv = 0; lv < 2; lv++) spots.push([b.minX + (k + 0.5) * w, lv, (b.minZ + b.maxZ) / 2]);
    }
    const boxes = new THREE.InstancedMesh(new THREE.BoxGeometry(cell * 0.96, 0.34, 0.48), lambert('#ffffff'), spots.length);
    const tint = new THREE.Color();
    spots.forEach(([u, lv, s0], k) => {
      this.m.makeRotationY(((k * 37) % 7) * 0.02 - 0.06);
      this.m.setPosition(u, 0.17 + lv * 0.34, s0);
      boxes.setMatrixAt(k, this.m);
      boxes.setColorAt(k, tint.set(k % 3 ? '#c8a272' : '#b88a55'));
    });
    boxes.castShadow = false;
    this.root.add(boxes);
    // 起跑線：封鎖帶與開賣布條（集合時才有）
    const n = 14;
    for (let i = 0; i < n; i++) this.tape.add(new THREE.Mesh(box((LANE_HW * 2) / n, 0.05, 0.02, -LANE_HW + ((i + 0.5) * LANE_HW * 2) / n, 0.22, START_S), lambert(i % 2 ? '#ffffff' : '#dc2626')));
    for (const u of [-LANE_HW, LANE_HW]) this.tape.add(new THREE.Mesh(box(0.05, 0.26, 0.05, u, 0.13, START_S), lambert('#111827')));
    const sign = banner('PS5 限量 1 台 · 開賣衝刺', 6, 0.7);
    sign.position.set(0, 2.3, START_S);
    sign.rotation.y = Math.PI; // 面向起跑區裡的人
    const back = new THREE.Mesh(sign.geometry, sign.material); // 背面另一面（雙面材質從背後看字是反的）
    back.position.copy(sign.position);
    this.root.add(sign, back);
    this.root.add(this.tape);
    // 比賽的東西都收進 race（沒在比時藏起來），開賣鈴一直在
    this.race.add(...this.root.children);
    this.root.add(this.race);
    // 開賣鈴（2026-11-23 使用者：找不到）：腰高的台子＋大紅鈕、上面一塊大看板，地上一圈會閃的光圈
    const bell = new THREE.Group();
    bell.position.set(BELL.u, 0, BELL.s);
    bell.add(new THREE.Mesh(box(0.3, 0.4, 0.3, 0, 0.2, 0), lambert('#1f2937')));
    this.bellCap.position.y = 0.4;
    bell.add(this.bellCap);
    bell.add(new THREE.Mesh(box(0.04, 1.3, 0.04, 0.18, 0.65, 0), lambert('#374151')));
    for (const ry of [Math.PI, 0]) {
      const sign = banner('🔔 按 E 開賣 PS5', 1.2, 0.36);
      sign.position.set(0.18, 1.4, ry ? -0.03 : 0.03);
      sign.rotation.y = ry; // 兩面：剛進門、起跑區裡都看得到
      bell.add(sign);
    }
    this.bellRing.rotation.x = -Math.PI / 2;
    this.bellRing.position.y = 0.02;
    bell.add(this.bellRing);
    this.root.add(bell);
  }

  /** 每格：照狀態擺；NPC 畫出來的位置平滑跟上（非主機每 0.1 秒才收到一包）。 */
  update(st: RushState, phase: RushPhase, t: number, dt: number, wall: number, holder: { u: number; s: number } | null = null) {
    this.race.visible = phase !== 'idle';
    const blink = phase === 'idle' && Math.sin(wall * 4) > 0; // 沒在比時閃，提示按得了
    (this.bellCap.material as THREE.MeshLambertMaterial).emissive.set(blink ? '#7f1d1d' : '#000000');
    (this.bellRing.material as THREE.MeshBasicMaterial).opacity = phase === 'idle' ? (blink ? 0.9 : 0.35) : 0.15;
    if (!this.race.visible) return;
    this.tape.visible = phase === 'call';
    this.glow.visible = st.winner === null;
    this.ps5Box.visible = st.winner === null && st.holder === null; // 搶走了展示台上就空了
    // 生存模式：PS5 浮在拿著的人頭上、腳下一圈光柱，大家都看得到要打誰
    this.holdMark.visible = !!holder && phase === 'run';
    if (holder) {
      this.holdMark.position.set(holder.u, 0, holder.s);
      this.holdBox.position.y = 0.72 + Math.sin(wall * 3) * 0.04;
      this.holdBox.rotation.y = wall * 1.5;
    }
    const pt = Math.max(t, 0);
    pendulumAt(pt).forEach((p, i) => (this.pendulums[i]!.rotation.z = p.a));
    for (const g of this.pendulums) g.visible = st.holder === null; // 第二階段擺錘拿掉（stagePendulums）
    this.sweeper.rotation.y = sweeperAngle(pt);
    // 人
    const k = Math.min(1, dt * 12);
    for (const m of this.crowd.flat()) m.count = 0;
    st.npcs.forEach((n, i) => {
      let s = this.shown[i];
      if (!s || Math.hypot(s.u - n.u, s.s - n.s) > 2) s = this.shown[i] = { u: n.u, s: n.s, h: n.h };
      else {
        s.u += (n.u - s.u) * k;
        s.s += (n.s - s.s) * k;
        s.h += Math.atan2(Math.sin(n.h - s.h), Math.cos(n.h - s.h)) * k;
      }
      const running = phase === 'run' && n.st !== 1;
      const set = this.crowd[i % this.crowd.length]!;
      let mesh: THREE.InstancedMesh;
      let pitch = n.st === 2 && !this.baked ? 0.35 : 0; // 方塊人出拳往前撲
      let y = 0;
      if (this.baked) {
        // 每個人跑步的步伐錯開
        mesh = set[n.st === 1 ? DOWN : n.st === 2 ? PUNCH : running ? Math.floor((wall / this.runDur + i * 0.37) * RUN_FRAMES) % RUN_FRAMES : IDLE]!;
      } else {
        mesh = set[0]!;
        pitch = n.st === 1 ? Math.PI / 2 - 0.1 : running ? 0.22 : pitch;
        y = n.st === 1 ? 0.06 : running ? y + Math.abs(Math.sin(wall * 11 + i)) * 0.035 : y;
      }
      this.e.set(pitch, s.h, 0);
      this.q.setFromEuler(this.e);
      this.v.set(s.u, y, s.s);
      this.m.compose(this.v, this.q, this.one);
      mesh.setMatrixAt(mesh.count++, this.m);
    });
    for (const m of this.crowd.flat()) m.instanceMatrix.needsUpdate = true;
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
