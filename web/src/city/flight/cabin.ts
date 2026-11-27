// 機艙內部（S205）：寬體客機經濟艙 3-3-3，自己坐右側靠窗。座標是機身本地（公尺）：-z 往前、+x 往右、y 往上。
// 側牆真的挖出窗洞（看得到外面），窗框、遮光板、行李櫃、天花板燈條、地毯走道、前座椅背的航班資訊螢幕，
// 以及坐著的乘客（城市角色的 Kenney Mini Characters，播 sit 動作）。材質都不吃霧（雲裡時機艙不會被洗白）。
import * as THREE from 'three';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { AVATARS, avatarModelUrl } from '../avatars';
import { gltfLoader } from '../gltfLoader';

export const FLOOR = 1.5;
const WALL_X = 2.95, CEIL = 3.95, Z_FRONT = -24, Z_BACK = 24;
export const WIN = { y: 2.58, w: 0.38, h: 0.52, pitch: 1.0 };
const ROW = 0.86;
export const MY_SEAT = { x: 2.45, z: 8.5 };
export const EYE = { x: 2.42, y: FLOOR + 1.2, z: 8.62 }; // 坐好的眼睛（頭靠近自己椅背）；看窗外時往窗邊靠一點
const COLS = [-2.45, -1.95, -1.45, -0.5, 0, 0.5, 1.45, 1.95, 2.45];
const WIN_Z0 = EYE.z; // 自己這扇窗正對眼睛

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

const winZs = () => {
  const zs: number[] = [];
  for (let z = WIN_Z0 - Math.floor((WIN_Z0 - Z_FRONT - 0.5) / WIN.pitch) * WIN.pitch; z < Z_BACK - 0.5; z += WIN.pitch) zs.push(z);
  return zs;
};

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
    roundRect(ring, 0, 0, WIN.w + 0.16, WIN.h + 0.16, 0.18);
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
  const rows: number[] = [];
  for (let z = MY_SEAT.z - Math.floor((MY_SEAT.z - Z_FRONT - 1) / ROW) * ROW; z < Z_BACK - 1; z += ROW) rows.push(z);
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

/** 前座椅背的航班資訊螢幕：draw 由場景照時間更新。 */
export function seatScreen() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 320;
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(0.27, 0.17), new THREE.MeshBasicMaterial({ map: tex, fog: false }));
  m.position.set(MY_SEAT.x, FLOOR + 1.0, MY_SEAT.z - ROW + 0.345);
  m.rotation.x = 0.12; // 跟椅背一樣往後仰
  const draw = (info: { phase: string; alt: number; kmh: number; progress: number; left: number }) => {
    const g = c.getContext('2d')!;
    const bg = g.createLinearGradient(0, 0, 0, 320);
    bg.addColorStop(0, '#0d1b33');
    bg.addColorStop(1, '#16335c');
    g.fillStyle = bg;
    g.fillRect(0, 0, 512, 320);
    // 航線圖：機場 → 富士山 → 機場（往返）
    g.strokeStyle = 'rgba(255,255,255,0.35)';
    g.lineWidth = 4;
    g.setLineDash([10, 8]);
    g.beginPath();
    g.moveTo(60, 230);
    g.quadraticCurveTo(256, 40, 452, 230);
    g.stroke();
    g.setLineDash([]);
    g.fillStyle = '#e8eefc';
    g.font = 'bold 22px sans-serif';
    g.fillText('IINI', 40, 268);
    g.fillText('IINI', 430, 268);
    g.fillStyle = '#ffffff';
    g.beginPath(); // 富士山小圖示
    g.moveTo(226, 150); g.lineTo(256, 112); g.lineTo(286, 150); g.closePath();
    g.fill();
    g.fillText('富士山', 222, 176);
    const u = Math.min(1, Math.max(0, info.progress));
    const px = (1 - u) ** 2 * 60 + 2 * (1 - u) * u * 256 + u * u * 452, py = (1 - u) ** 2 * 230 + 2 * (1 - u) * u * 40 + u * u * 230;
    g.fillStyle = '#ffcc33';
    g.beginPath();
    g.arc(px, py, 9, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#9fb4d9';
    g.font = '18px sans-serif';
    g.fillText(`高度 ${Math.round(info.alt).toLocaleString()} m`, 24, 34);
    g.fillText(`地速 ${Math.round(info.kmh)} km/h`, 200, 34);
    g.fillText(`剩餘 ${Math.floor(info.left / 60)}:${String(Math.floor(info.left % 60)).padStart(2, '0')}`, 392, 34);
    g.fillStyle = '#ffffff';
    g.font = 'bold 20px sans-serif';
    g.fillText(info.phase, 24, 304);
    tex.needsUpdate = true;
  };
  return { obj: m, draw };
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
  return { obj: g, rows: s.rows };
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
  body.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    m.material = (m.material as THREE.Material).clone();
    (m.material as THREE.MeshStandardMaterial).fog = false;
  });
  return { body, width: b.max.x - b.min.x, hip, back: b.min.z, front: b.max.z };
}

const SEAT_TOP = FLOOR + 0.485; // 椅墊面
const BACK_FRONT = 0.21; // 椅背前緣離座位中心
/** 乘客：隨機坐一部分座位（自己的位子空著、前座一定有人），擺好的靜態坐姿，不跑動畫。 */
export async function seatPassengers(cabin: THREE.Group, rows: number[]) {
  const loader = gltfLoader();
  const kinds = AVATARS.filter((_, i) => i % 2 === 0);
  const gltfs = await Promise.all(kinds.map((a) => loader.loadAsync(avatarModelUrl(a)).catch(() => null)));
  const tpls = gltfs.filter((g) => !!g).map((g) => {
    const t = posedTemplate(g!);
    const s = Math.min(0.42 / t.width, (BACK_FRONT + ROW - 0.36) / (t.front - t.back)); // 塞得進座位寬、膝蓋不伸進前排椅背
    return { ...t, s };
  });
  if (!tpls.length) return () => {};
  let seed = 11;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (const z of rows) for (const x of COLS) {
    const mine = Math.abs(z - MY_SEAT.z) < 0.1 && Math.abs(x - MY_SEAT.x) < 0.6;
    const front = Math.abs(z - (MY_SEAT.z - ROW)) < 0.1 && x === MY_SEAT.x; // 前座一定有人
    if (mine || (!front && rnd() > 0.55)) continue;
    const t = tpls[Math.floor(rnd() * tpls.length)]!;
    const body = cloneSkinned(t.body);
    body.scale.setScalar(t.s);
    body.rotation.y = Math.PI; // 模型正面 +z，座位朝 -z
    // 屁股坐在椅墊上、背貼椅背（轉 π 後模型的背 back 在 +z 那邊）
    body.position.set(x, SEAT_TOP - t.hip * t.s, z + BACK_FRONT + t.back * t.s);
    cabin.add(body);
  }
  return () => {};
}
