// 參拜動作畫在角色身上（S38，Three.js）：在角色動畫（idle）更新之後，照 rites.ts 的姿勢覆寫骨頭角度；
// 手上的香、擲出去的筊都掛在角色底下（角色本地座標），角色釋放時一起釋放。自己和別人共用。
// 聖地前的拜墊也在這裡畫（sacredModel 的建築本地座標）。
import * as THREE from 'three';

import { jiaoCups, RITE_SPOTS, riteOver, ritePose, type Rite } from './rites';
import type { SiteKind } from './suburbs';

interface Bones {
  root: THREE.Object3D;
  torso: THREE.Object3D;
  head: THREE.Object3D;
  armL: THREE.Object3D;
  armR: THREE.Object3D;
  legL: THREE.Object3D;
  legR: THREE.Object3D;
}

// 角色身上記的東西：骨頭、手上的香、兩片筊；on 是上一格有沒有覆寫過（停了要把 idle 沒在動的腿、身體高度放回去）
interface RiteRig {
  bones: Bones | null;
  incense: THREE.Group | null;
  cups: THREE.Group[] | null;
  on: boolean;
}

const LEG = 0.176; // 腿長（模型單位，胯在 y 0.176）
const KNEEL_DROP = 0.8; // 跪坐時身體下沉幾成腿長
const KNEEL_LEGS = 1.45; // 跪坐時腿往後折幾弧度
const HAND = new THREE.Vector3(0, -0.1, 0.01); // 手掌在手臂骨頭本地的位置

const euler = new THREE.Euler();
const quat = new THREE.Quaternion();
const vec = new THREE.Vector3();

function rigOf(root: THREE.Object3D): RiteRig {
  const d = root.userData as { rite?: RiteRig };
  if (!d.rite) {
    const get = (n: string) => root.getObjectByName(n);
    const [r, torso, head, armL, armR, legL, legR] = ['root', 'torso', 'head', 'arm-left', 'arm-right', 'leg-left', 'leg-right'].map(get);
    const bones = r && torso && head && armL && armR && legL && legR ? { root: r, torso, head, armL, armR, legL, legR } : null;
    d.rite = { bones, incense: null, cups: null, on: false };
  }
  return d.rite;
}

// 骨頭往目標角度靠 w；fromRest 是 idle 沒在動的骨頭（腿），從綁定姿勢（無旋轉）算，不然會累積
function turn(bone: THREE.Object3D, x: number, z: number, w: number, fromRest = false) {
  quat.setFromEuler(euler.set(x, 0, z));
  if (fromRest) bone.quaternion.identity();
  bone.quaternion.slerp(quat, w);
}

// 三支香：細棍加橘色香頭，原點在握的地方、往上
function makeIncense(): THREE.Group {
  const g = new THREE.Group();
  const stick = new THREE.MeshLambertMaterial({ color: '#b5462b' });
  const tip = new THREE.MeshBasicMaterial({ color: '#ff6a2a' });
  for (const k of [-1, 0, 1]) {
    const s = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.16, 4), stick);
    s.position.set(k * 0.008, 0.06, 0);
    s.rotation.z = k * 0.1;
    const t = new THREE.Mesh(new THREE.SphereGeometry(0.007, 4, 3), tip);
    t.position.set(k * 0.016, 0.14, 0);
    g.add(s, t);
  }
  return g;
}

// 一片筊：拉長的半顆蛋，凸面朝本地 +y（紅色），平面在 y = 0（木頭色）
function makeCup(): THREE.Group {
  const g = new THREE.Group();
  const dome = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshLambertMaterial({ color: '#b8261a' }));
  const face = new THREE.Mesh(new THREE.CircleGeometry(1, 12).rotateX(Math.PI / 2), new THREE.MeshLambertMaterial({ color: '#d9a27a', side: THREE.DoubleSide }));
  for (const m of [dome, face]) {
    m.scale.set(0.03, 0.012, 0.016);
    m.castShadow = true;
    g.add(m);
  }
  return g;
}

function dropProp(obj: THREE.Object3D | null) {
  if (!obj) return;
  obj.removeFromParent();
  obj.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    o.geometry.dispose();
    (o.material as THREE.Material).dispose();
  });
}

// 手掌的位置（角色本地座標，未縮放）：兩隻手中間
function handsAt(root: THREE.Object3D, b: Bones, out: THREE.Vector3) {
  root.updateMatrixWorld(true);
  const l = b.armL.localToWorld(vec.copy(HAND));
  const lx = l.x;
  const ly = l.y;
  const lz = l.z;
  const r = b.armR.localToWorld(out.copy(HAND));
  r.set((r.x + lx) / 2, (r.y + ly) / 2, (r.z + lz) / 2);
  return root.worldToLocal(r);
}

/**
 * 角色動畫更新之後呼叫：照 rite 在 now（電腦時間，秒）的姿勢覆寫骨頭、擺手上的香與筊。
 * rite 是 null 或播完了就放回原本的動畫（上一格有覆寫過的話把腿、身體高度放回綁定姿勢）。
 */
export function poseRite(root: THREE.Object3D, rite: Rite | null, now: number) {
  const rr = rigOf(root);
  const b = rr.bones;
  if (!b) return;
  if (!rite || riteOver(rite, now)) {
    if (rr.on) {
      b.legL.quaternion.identity();
      b.legR.quaternion.identity();
      b.root.position.y = 0;
      rr.on = false;
    }
    dropProp(rr.incense);
    rr.incense = null;
    for (const c of rr.cups ?? []) dropProp(c);
    rr.cups = null;
    return;
  }
  const t = now - rite.at;
  const p = ritePose(rite, t);
  const w = p.weight;
  rr.on = true;
  turn(b.torso, p.torso, 0, w);
  turn(b.head, p.head, 0, w);
  // 模型正面是 +z：手臂繞 x 轉負的是往前抬；左手在 +x，往中間合是繞 z 轉負的
  turn(b.armL, p.armX, -p.armIn, w);
  turn(b.armR, p.armX, p.armIn, w);
  turn(b.legL, KNEEL_LEGS * p.kneel, 0, 1, true);
  turn(b.legR, KNEEL_LEGS * p.kneel, 0, 1, true);
  b.root.position.y = -LEG * KNEEL_DROP * p.kneel;

  // 手上的香：放在兩手中間，香頭朝上、微微往前
  if (p.incense && !rr.incense) root.add((rr.incense = makeIncense()));
  if (!p.incense && rr.incense) {
    dropProp(rr.incense);
    rr.incense = null;
  }
  if (rr.incense) {
    handsAt(root, b, rr.incense.position);
    rr.incense.rotation.set(0.35 - p.torso * 0.3, 0, 0);
  }

  // 擲筊：兩片先在手上，離手後照 jiaoCups 飛、落地翻滾；落定時轉到該朝上的那一面
  if (rite.kind !== 'jiao') return;
  if (!rr.cups) {
    rr.cups = [makeCup(), makeCup()];
    root.add(...rr.cups);
  }
  const s = root.scale.x || 1;
  const poses = jiaoCups(rite.seed, t);
  poses.forEach((c, i) => {
    const cup = rr.cups![i]!;
    if (c.held) {
      handsAt(root, b, cup.position);
      cup.position.x += (i ? -1 : 1) * 0.012;
      cup.rotation.set(-Math.PI / 2, 0, 0);
      return;
    }
    // jiaoCups 是場景單位，角色本地要除掉角色的縮放
    cup.position.set(c.x / s, c.y / s, c.z / s);
    const air = new THREE.Quaternion().setFromEuler(euler.set(...c.tumble, 'XYZ'));
    const rest = new THREE.Quaternion().setFromEuler(euler.set(c.flat ? Math.PI : 0, c.yaw, 0, 'YXZ'));
    cup.quaternion.copy(air).slerp(rest, c.settle);
  });
}

// 拜墊：扁扁的紅墊子（媽祖廟）或灰綠的坐墊（山寺），放在 RITE_SPOTS 的定點上（建築本地座標）
export function addRiteMats(site: THREE.Group, kind: SiteKind) {
  const color = kind === 'mazu' ? '#a8322a' : '#7c8179';
  for (const s of RITE_SPOTS[kind] ?? []) {
    if (s.id === 'censer') continue; // 天公爐前站著拜，不放墊子
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.035, 0.28), new THREE.MeshLambertMaterial({ color }));
    m.position.set(s.x, 0.018, s.z);
    m.receiveShadow = true;
    site.add(m);
  }
}
