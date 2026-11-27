// 機艙內部（S205）：寬體客機經濟艙 3-3-3，自己坐右側靠窗。座標是機身本地（公尺）：-z 往前、+x 往右、y 往上。
// 側牆真的挖出窗洞（看得到外面），窗框、遮光板、行李櫃、天花板燈條、地毯走道、前座椅背的航班資訊螢幕，
// 以及坐著的乘客（城市角色的 Kenney Mini Characters，播 sit 動作）。材質都不吃霧（雲裡時機艙不會被洗白）。
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { AVATARS, avatarModelUrl } from '../avatars';
import { gltfLoader } from '../gltfLoader';

export const FLOOR = 1.5;
const WALL_X = 2.95, CEIL = 3.95, Z_BACK = 24;
export const Z_FRONT = -24; // 前隔板
export const WIN = { y: 2.58, w: 0.36, h: 0.5 }; // 一排座椅一扇窗（使用者要求），窗之間留一段艙壁
export const ROW = 0.86;
export const MY_SEAT = { x: 2.45, z: 5.9 }; // 翼根後緣稍後：往下看得到地面，臉貼窗往右前方看得到翼下引擎（翼根正上方時整個窗只看到機翼）
export const EYE = { x: 2.42, y: FLOOR + 1.2, z: 6.02 }; // 坐好的眼睛（頭靠近自己椅背）；看窗外時往窗邊靠一點
const COLS = [-2.45, -1.95, -1.45, -0.5, 0, 0.5, 1.45, 1.95, 2.45];
// 每一排座椅的 z（從前到後；預設座位那排在格線上）
export const ROWS: number[] = [];
for (let z = MY_SEAT.z - Math.floor((MY_SEAT.z - Z_FRONT - 1) / ROW) * ROW; z < Z_BACK - 1; z += ROW) ROWS.push(z);

/** 靠窗座位（S205 使用者要求：左右兩邊每一排的靠窗位都能換）：A 左窗、K 右窗，side 是窗在哪邊，yaw 是坐下時預設看的方向（機翼前方的位子往後約 25 度、對著引擎與機翼；其他往前約 15 度）。 */
export interface SeatSpot { id: string; row: number; x: number; z: number; side: 1 | -1; yaw: number; overWing: boolean }
export const SEATS: SeatSpot[] = ROWS.flatMap((z, i) => ([[-1, 'A'], [1, 'K']] as const).map(([side, letter]) => ({
  id: `${i + 1}${letter}`, row: i + 1, x: side * MY_SEAT.x, z, side, yaw: -side * (Math.PI / 2 + (z < -5.5 ? 0.45 : -0.26)), overWing: z > -6 && z < 6.5
})));
export const DEFAULT_SEAT = SEATS.find((s) => s.side === 1 && Math.abs(s.z - MY_SEAT.z) < 0.01)!;
/** 坐在這個位子時眼睛在哪（頭靠近自己椅背、靠窗那側一點）。 */
export const eyeAt = (s: SeatSpot) => ({ x: s.x - s.side * 0.03, y: EYE.y, z: s.z + 0.12 });

const mat = (color: string, glow = 0.35) => new THREE.MeshLambertMaterial({ color, emissive: color, emissiveIntensity: glow, fog: false });

function roundRect(path: THREE.Path, cx: number, cy: number, w: number, h: number, r: number) {
  const x0 = cx - w / 2, y0 = cy - h / 2;
  path.moveTo(x0 + r, y0);
  path.lineTo(x0 + w - r, y0);
  path.absarc(x0 + w - r, y0 + r, r, -Math.PI / 2, 0, false);
  path.lineTo(x0 + w, y0 + h - r);
  path.absarc(x0 + w - r, y0 + h - r, r, 0, Math.PI / 2, false);
  path.lineTo(x0 + r, y0 + h);
  path.absarc(x0 + r, y0 + h - r, r, Math.PI / 2, Math.PI, false);
  path.lineTo(x0, y0 + r);
  path.absarc(x0 + r, y0 + r, r, Math.PI, Math.PI * 1.5, false);
  return path;
}

const winZs = () => ROWS.map((z) => z + 0.12); // 一排一扇，正對坐著的眼睛

// 形狀平面 (sx, sy) → 側牆：右邊 x = WALL_X − 厚度方向、z = sx；左邊 z = −sx（都是正交旋轉，不鏡射）
const RIGHT = new THREE.Matrix4().set(0, 0, -1, WALL_X, 0, 1, 0, 0, 1, 0, 0, 0, 0, 0, 0, 1);
const LEFT = new THREE.Matrix4().set(0, 0, 1, -WALL_X, 0, 1, 0, 0, -1, 0, 0, 0, 0, 0, 0, 1);

function sideWalls(wall: THREE.Material, frameMat: THREE.Material, shadeMat: THREE.Material) {
  const g = new THREE.Group();
  const zs = winZs();
  for (const [m, sign] of [[RIGHT, 1], [LEFT, -1]] as const) {
    const s = new THREE.Shape();
    s.moveTo(Z_FRONT * sign, FLOOR - 0.3).lineTo(Z_BACK * sign, FLOOR - 0.3).lineTo(Z_BACK * sign, CEIL + 0.05).lineTo(Z_FRONT * sign, CEIL + 0.05).lineTo(Z_FRONT * sign, FLOOR - 0.3);
    for (const z of zs) s.holes.push(roundRect(new THREE.Path(), z * sign, WIN.y, WIN.w, WIN.h, 0.12));
    const geo = new THREE.ShapeGeometry(s, 6).applyMatrix4(m);
    g.add(new THREE.Mesh(geo, wall));
    // 窗框（往艙內凸出的一圈）與拉下一點的遮光板
    const ring = new THREE.Shape();
    roundRect(ring, 0, 0, WIN.w + 0.1, WIN.h + 0.1, 0.16);
    ring.holes.push(roundRect(new THREE.Path(), 0, 0, WIN.w, WIN.h, 0.12));
    const frame = new THREE.InstancedMesh(new THREE.ExtrudeGeometry(ring, { depth: 0.12, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.02, bevelSegments: 2 }), frameMat, zs.length);
    const shade = new THREE.InstancedMesh(new THREE.PlaneGeometry(WIN.w + 0.02, WIN.h * 0.2), shadeMat, zs.length);
    const t = new THREE.Matrix4();
    zs.forEach((z, i) => {
      frame.setMatrixAt(i, m.clone().multiply(t.makeTranslation(z * sign, WIN.y, 0)));
      shade.setMatrixAt(i, m.clone().multiply(t.makeTranslation(z * sign, WIN.y + WIN.h * 0.4, 0.07)));
    });
    g.add(frame, shade);
  }
  return g;
}

function seats() {
  const g = new THREE.Group();
  const fabric = mat('#2b3f6b', 0.3), cover = mat('#e9e6df', 0.4), arm = mat('#5a5f69', 0.3), tray = mat('#8c9099', 0.35), glass = mat('#15181d', 0.2);
  const rows = ROWS;
  const n = rows.length * COLS.length;
  const parts = [
    { geo: new THREE.BoxGeometry(0.46, 0.13, 0.48), mat: fabric, at: (x: number, z: number) => new THREE.Matrix4().makeTranslation(x, FLOOR + 0.42, z) },
    { geo: new THREE.BoxGeometry(0.46, 0.78, 0.1), mat: fabric, at: (x: number, z: number) => new THREE.Matrix4().makeTranslation(x, FLOOR + 0.86, z + 0.26).multiply(new THREE.Matrix4().makeRotationX(0.12)) },
    { geo: new THREE.BoxGeometry(0.4, 0.22, 0.12), mat: cover, at: (x: number, z: number) => new THREE.Matrix4().makeTranslation(x, FLOOR + 1.2, z + 0.31).multiply(new THREE.Matrix4().makeRotationX(0.12)) },
    { geo: new THREE.BoxGeometry(0.36, 0.2, 0.015), mat: tray, at: (x: number, z: number) => new THREE.Matrix4().makeTranslation(x, FLOOR + 0.72, z + 0.315).multiply(new THREE.Matrix4().makeRotationX(0.12)) }, // 收起的餐桌
    { geo: new THREE.BoxGeometry(0.25, 0.16, 0.012), mat: glass, at: (x: number, z: number) => new THREE.Matrix4().makeTranslation(x, FLOOR + 1.0, z + 0.32).multiply(new THREE.Matrix4().makeRotationX(0.12)) }, // 椅背螢幕（關著）
    { geo: new THREE.BoxGeometry(0.05, 0.06, 0.46), mat: arm, at: (x: number, z: number) => new THREE.Matrix4().makeTranslation(x + 0.25, FLOOR + 0.64, z) }
  ];
  for (const part of parts) {
    const im = new THREE.InstancedMesh(part.geo, part.mat, n);
    let i = 0;
    for (const z of rows) for (const x of COLS) im.setMatrixAt(i++, part.at(x, z));
    g.add(im);
  }
  return { obj: g, rows };
}

export function makeCabin() {
  const g = new THREE.Group();
  const wall = mat('#e8e5df', 0.45);
  wall.side = THREE.DoubleSide;
  g.add(sideWalls(wall, mat('#d9d5cd', 0.4), mat('#cfcac0', 0.4)));
  // 地板（走道深色地毯）、天花板、前後隔板
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(WALL_X * 2, Z_BACK - Z_FRONT).rotateX(-Math.PI / 2), mat('#4a5263', 0.35));
  floor.position.set(0, FLOOR, 0);
  const carpet = mat('#2f3d5c', 0.35);
  for (const x of [-0.97, 0.97]) {
    const a = new THREE.Mesh(new THREE.PlaneGeometry(0.5, Z_BACK - Z_FRONT).rotateX(-Math.PI / 2), carpet);
    a.position.set(x, FLOOR + 0.005, 0);
    g.add(a);
  }
  const ceil = new THREE.Mesh(new THREE.PlaneGeometry(WALL_X * 2, Z_BACK - Z_FRONT).rotateX(Math.PI / 2), mat('#f1efea', 0.55));
  ceil.position.y = CEIL;
  g.add(floor, ceil);
  for (const z of [Z_FRONT, Z_BACK]) {
    const b = new THREE.Mesh(new THREE.PlaneGeometry(WALL_X * 2, CEIL - FLOOR + 0.4), mat('#d8d3c9', 0.4));
    b.position.set(0, (CEIL + FLOOR) / 2, z);
    b.material.side = THREE.DoubleSide;
    g.add(b);
  }
  // 行李櫃（兩側＋中間），下緣一條閱讀燈與服務面板
  const bin = mat('#f4f2ee', 0.5), panel = mat('#c9ccd2', 0.4), glow = new THREE.MeshBasicMaterial({ color: '#fff6e0', fog: false });
  for (const [x, w, y0] of [[2.4, 1.1, 3.35], [-2.4, 1.1, 3.35], [0, 1.5, 3.5]] as const) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(w, CEIL - y0, Z_BACK - Z_FRONT - 0.4), bin);
    b.position.set(x, (y0 + CEIL) / 2, 0);
    const p = new THREE.Mesh(new THREE.BoxGeometry(w * 0.6, 0.04, Z_BACK - Z_FRONT - 0.4), panel);
    p.position.set(x, y0 - 0.02, 0);
    g.add(b, p);
  }
  for (const x of [-1.3, 1.3]) {
    const strip = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.03, Z_BACK - Z_FRONT - 0.4), glow); // 天花板燈條
    strip.position.set(x, CEIL - 0.03, 0);
    g.add(strip);
  }
  // 行李櫃門縫（每排一道）
  const gap = new THREE.InstancedMesh(new THREE.BoxGeometry(0.005, 0.46, 0.012), mat('#c5c1b9', 0.3), 200);
  let k = 0;
  for (let z = Z_FRONT + 1; z < Z_BACK - 1 && k < 198; z += 1.72) for (const x of [1.84, -1.84]) gap.setMatrixAt(k++, new THREE.Matrix4().makeTranslation(x, 3.6, z));
  gap.count = k;
  g.add(gap);
  const s = seats();
  g.add(s.obj);
  return { obj: g };
}

/** 一款角色擺成坐姿：播一格 sit、兩手往內收到最窄（這套 Q 版角色坐著時兩手外張，寬度跟身高差不多，
 *  直接放進 0.46 寬的座位會穿過扶手和隔壁的人，使用者截圖兩次），量出寬、髖關節高、背與膝蓋的前後位置。 */
function posedTemplate(src: { scene: THREE.Object3D; animations: THREE.AnimationClip[] }) {
  const body = cloneSkinned(src.scene);
  const clip = THREE.AnimationClip.findByName(src.animations, 'sit');
  if (clip) {
    const mixer = new THREE.AnimationMixer(body);
    mixer.clipAction(clip).play();
    mixer.update(0.5);
  }
  const box = () => { body.updateMatrixWorld(true); return new THREE.Box3().setFromObject(body, true); };
  const l = body.getObjectByName('arm-left'), r = body.getObjectByName('arm-right');
  if (l && r) {
    const z0 = l.rotation.z, z1 = r.rotation.z;
    let best = 0, width = Infinity;
    for (let a = -1.4; a <= 1.4; a += 0.2) {
      l.rotation.z = z0 + a;
      r.rotation.z = z1 - a;
      const b = box(), w = b.max.x - b.min.x;
      if (w < width) { width = w; best = a; }
    }
    l.rotation.z = z0 + best;
    r.rotation.z = z1 - best;
  }
  const b = box();
  const hip = body.getObjectByName('leg-left')?.getWorldPosition(new THREE.Vector3()).y ?? 0;
  return { parts: bake(body), width: b.max.x - b.min.x, hip, back: b.min.z, front: b.max.z };
}

/** 把擺好的坐姿「烤」成一般網格（頂點照骨架變形算好、法線照同樣變形推），之後不用每格算骨架，同款乘客可以共用一個 InstancedMesh。 */
function bake(body: THREE.Object3D) {
  body.updateMatrixWorld(true);
  const parts: { geo: THREE.BufferGeometry; mat: THREE.Material }[] = [];
  const v = new THREE.Vector3(), tip = new THREE.Vector3(), n = new THREE.Vector3();
  body.traverse((o) => {
    const m = o as THREE.SkinnedMesh;
    if (!m.isMesh) return;
    const geo = m.geometry.clone();
    const pos = geo.attributes.position!, nor = geo.attributes.normal;
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i);
      tip.copy(v).addScaledVector(nor ? n.fromBufferAttribute(nor, i) : n.set(0, 1, 0), 0.01);
      if (m.isSkinnedMesh) {
        m.applyBoneTransform(i, v);
        m.applyBoneTransform(i, tip);
      }
      v.applyMatrix4(m.matrixWorld);
      tip.applyMatrix4(m.matrixWorld);
      pos.setXYZ(i, v.x, v.y, v.z);
      if (nor) {
        n.subVectors(tip, v).normalize();
        nor.setXYZ(i, n.x, n.y, n.z);
      }
    }
    geo.deleteAttribute('skinIndex');
    geo.deleteAttribute('skinWeight');
    geo.computeBoundingSphere();
    const mat = (m.material as THREE.Material).clone();
    (mat as THREE.MeshStandardMaterial).fog = false;
    parts.push({ geo, mat });
  });
  // 同一個材質的部件（Mini Characters 的身體、頭）併成一個網格，一款乘客只畫一次
  const byMat = new Map<string, { geo: THREE.BufferGeometry[]; mat: THREE.Material }>();
  for (const p of parts) {
    const k = (p.mat as THREE.MeshStandardMaterial).map?.uuid ?? p.mat.uuid;
    const e = byMat.get(k);
    if (e) {
      e.geo.push(p.geo);
      p.mat.dispose();
    } else byMat.set(k, { geo: [p.geo], mat: p.mat });
  }
  return [...byMat.values()].map((e) => {
    const geo = e.geo.length > 1 ? mergeGeometries(e.geo) ?? e.geo[0]! : e.geo[0]!;
    if (geo !== e.geo[0]) e.geo.forEach((g) => g.dispose());
    return { geo, mat: e.mat };
  });
}

const SEAT_TOP = FLOOR + 0.485; // 椅墊面
const ZERO = new THREE.Matrix4().makeScale(0, 0, 0); // 讓位的乘客縮成 0
const BACK_FRONT = 0.21; // 椅背前緣離座位中心
/** 乘客：隨機坐一部分座位（前座一定有人），烤好的靜態坐姿、同款共用一個 InstancedMesh（原本一人一個骨架網格，約 50 人每格都在算骨架）。
 *  回傳 `sitAt(x, z)`：自己換到哪個位子，那位乘客先讓位（縮成 0 藏起來），換走時再坐回去。 */
export async function seatPassengers(cabin: THREE.Group, mine: { x: number; z: number }) {
  const loader = gltfLoader();
  const kinds = AVATARS.filter((_, i) => i % 2 === 0);
  const gltfs = await Promise.all(kinds.map((a) => loader.loadAsync(avatarModelUrl(a)).catch(() => null)));
  const tpls = gltfs.filter((g) => !!g).map((g) => {
    const t = posedTemplate(g!);
    const s = Math.min(0.42 / t.width, (BACK_FRONT + ROW - 0.36) / (t.front - t.back)); // 塞得進座位寬、膝蓋不伸進前排椅背
    return { ...t, s };
  });
  const key = (x: number, z: number) => `${x.toFixed(2)}:${z.toFixed(2)}`;
  // 照前後分 SECTIONS 段、每段每款一組：整組包住整艙的話看窗外時背後的乘客也一直畫（三角形多兩成），分段後畫面外的整段被剔除
  const SECTIONS = 4, sec = (z: number) => Math.min(SECTIONS - 1, Math.floor(((z - ROWS[0]!) / (ROWS[ROWS.length - 1]! - ROWS[0]! + 1e-6)) * SECTIONS));
  const seated = new Map<string, { tpl: number; sec: number; i: number; m: THREE.Matrix4 }>();
  const meshes = new Map<string, THREE.InstancedMesh[]>(); // `${款}:${段}` → 那組的各個部件
  let hidden: string | null = null;
  const place = (k: string, show: boolean) => {
    const at = seated.get(k);
    if (!at) return;
    for (const im of meshes.get(`${at.tpl}:${at.sec}`) ?? []) {
      im.setMatrixAt(at.i, show ? at.m : ZERO);
      im.instanceMatrix.needsUpdate = true;
    }
  };
  const sitAt = (x: number, z: number) => {
    if (hidden) place(hidden, true);
    hidden = key(x, z);
    place(hidden, false);
  };
  if (!tpls.length) return sitAt;
  let seed = 11;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const turn = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI); // 模型正面 +z，座位朝 -z
  const counts = new Map<string, number>();
  for (const z of ROWS) for (const x of COLS) {
    const front = Math.abs(z - (MY_SEAT.z - ROW)) < 0.1 && x === MY_SEAT.x; // 預設座位的前座一定有人
    if (!front && rnd() > 0.55) continue;
    const ti = Math.floor(rnd() * tpls.length), t = tpls[ti]!;
    // 屁股坐在椅墊上、背貼椅背（轉 π 後模型的背 back 在 +z 那邊）
    const m = new THREE.Matrix4().compose(new THREE.Vector3(x, SEAT_TOP - t.hip * t.s, z + BACK_FRONT + t.back * t.s), turn, new THREE.Vector3(t.s, t.s, t.s));
    const g = `${ti}:${sec(z)}`, i = counts.get(g) ?? 0;
    counts.set(g, i + 1);
    seated.set(key(x, z), { tpl: ti, sec: sec(z), i, m });
  }
  for (const [g, n] of counts) {
    const [ti, si] = g.split(':').map(Number) as [number, number];
    const list: THREE.InstancedMesh[] = [];
    for (const part of tpls[ti]!.parts) {
      const im = new THREE.InstancedMesh(part.geo, part.mat, n); // 幾何、材質各段共用
      for (const at of seated.values()) if (at.tpl === ti && at.sec === si) im.setMatrixAt(at.i, at.m);
      im.computeBoundingSphere();
      list.push(im);
      cabin.add(im);
    }
    meshes.set(g, list);
  }
  sitAt(mine.x, mine.z);
  return sitAt;
}
