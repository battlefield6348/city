// 參拜動作畫在角色身上（S38，Three.js）：在角色動畫（idle）更新之後，照 rites.ts 的姿勢覆寫骨頭角度；
// 手上的香、擲出去的筊都掛在角色底下（角色本地座標），角色釋放時一起釋放。自己和別人共用。
// 聖地前的拜墊也在這裡畫（sacredModel 的建築本地座標）。
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

import { jiaoCups, sweepStroke, PAPER_FLY, PAPER_LAST, PAPER_RELEASE, PAPER_SHEETS, PAPER_STAGGER, RITE_SPOTS, riteOver, ritePose, type Rite } from './rites';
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
  shades?: THREE.Object3D | null; // 躺著時戴的墨鏡（2026-11-20 使用者：躺躺椅自動戴墨鏡，多人同步——別人照 rt 的 lie 自己畫）
  incense: THREE.Group | null;
  fish: THREE.Group | null; // 木魚與槌子（敲木魚）
  beads: THREE.Group | null; // 一串念珠（撥念珠）
  paper: THREE.Group | null; // 一疊金紙（燒金紙）
  broom: THREE.Group | null; // 掃帚（打掃消通緝，S50-7）
  cups: THREE.Group[] | null;
  homeDrink: THREE.Group | null;
  homeDrinkKind: 'cola' | 'beer' | null;
  on: boolean;
}

const LEG = 0.176; // 腿長（模型單位，胯在 y 0.176）
// 跪坐：模型沒有膝蓋，整隻腿往後斜、腳碰地，身體下沉到腳剛好著地（1 − cos KNEEL_LEGS ≈ 0.46）再留一點給拜墊；
// 原本 0.8 與 1.45（腿往後打平）大腿以下都埋進拜墊（使用者截圖）
const KNEEL_DROP = 0.32; // 跪坐時身體下沉幾成腿長
const KNEEL_LEGS = 1.0; // 跪坐時腿往後斜幾弧度
const SIT_LEGS = 1.3; // 坐著時腿往前伸幾弧度（模型沒有膝蓋，整隻腿往前抬；腳尖微微往下碰到地）
const HAND = new THREE.Vector3(0, -0.1, 0.01); // 手掌在手臂骨頭本地的位置

const euler = new THREE.Euler();
const quat = new THREE.Quaternion();
const vec = new THREE.Vector3();

// 墨鏡模型（J-Toastie「Sunglasses」CC-BY 3.0，public/models/home/sunglasses.glb）：載一次，戴的時候 clone；寬照頭寬縮
let shadesKit: THREE.Object3D | null = null;
let shadesLoading = false;
function loadShades() {
  if (shadesKit || shadesLoading) return;
  shadesLoading = true;
  new GLTFLoader().loadAsync(`${import.meta.env.BASE_URL}models/home/sunglasses.glb`).then((g) => {
    const o = g.scene;
    o.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(o);
    const size = box.getSize(new THREE.Vector3());
    const c = box.getCenter(new THREE.Vector3());
    o.position.set(-c.x, -c.y, -c.z);
    const wrap = new THREE.Group();
    wrap.add(o);
    wrap.userData.width = Math.max(size.x, size.z);
    wrap.userData.alongZ = size.z > size.x;
    shadesKit = wrap;
  }).catch(() => { shadesLoading = false; });
}
/** 在頭骨底下放墨鏡：照頭部網格在頭骨座標的外框，放在眼睛高度、臉的正前面。 */
function wearShades(head: THREE.Object3D): THREE.Object3D | null {
  if (!shadesKit) return null;
  head.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(head.matrixWorld).invert();
  const box = new THREE.Box3();
  head.traverse((m) => {
    if (m === head || !(m instanceof THREE.Mesh)) return;
    m.geometry.computeBoundingBox();
    box.union(m.geometry.boundingBox!.clone().applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, m.matrixWorld)));
  });
  if (box.isEmpty()) return null;
  const size = box.getSize(new THREE.Vector3());
  const g = shadesKit.clone();
  if (g.userData.alongZ) g.rotation.y = Math.PI / 2;
  g.scale.setScalar((size.x * 0.95) / g.userData.width);
  g.position.set((box.min.x + box.max.x) / 2, box.min.y + size.y * 0.45, box.max.z + size.z * 0.02);
  head.add(g);
  return g;
}

function rigOf(root: THREE.Object3D): RiteRig {
  const d = root.userData as { rite?: RiteRig };
  if (!d.rite) {
    const get = (n: string) => root.getObjectByName(n);
    const [r, torso, head, armL, armR, legL, legR] = ['root', 'torso', 'head', 'arm-left', 'arm-right', 'leg-left', 'leg-right'].map(get);
    const bones = r && torso && head && armL && armR && legL && legR ? { root: r, torso, head, armL, armR, legL, legR } : null;
    d.rite = { bones, incense: null, fish: null, beads: null, paper: null, broom: null, cups: null, homeDrink: null, homeDrinkKind: null, on: false };
  }
  return d.rite;
}

/** 把住家冰箱拿出的飲料掛在角色右手骨骼上。 */
export function setHomeDrink(root: THREE.Object3D, kind: 'cola' | 'beer' | null) {
  const rr = rigOf(root);
  if (!rr.bones) return;
  if (!kind) {
    if (rr.homeDrink) rr.homeDrink.visible = false;
    rr.homeDrinkKind = null;
    return;
  }
  if (!rr.homeDrink) {
    const group = new THREE.Group();
    const canMat = new THREE.MeshStandardMaterial({ color: '#dc2626', metalness: 0.38, roughness: 0.35 });
    const can = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.048, 12), canMat);
    group.add(can);
    const label = new THREE.Mesh(new THREE.CylinderGeometry(0.0122, 0.0122, 0.022, 12, 1, true), new THREE.MeshBasicMaterial({ color: '#f8fafc' }));
    group.add(label);
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.002, 12), new THREE.MeshStandardMaterial({ color: '#cbd5e1', metalness: 0.7, roughness: 0.22 }));
    rim.position.y = 0.025;
    group.add(rim);
    group.position.set(0, -0.1, 0.01);
    group.rotation.x = -0.18;
    rr.bones.armR.add(group);
    rr.homeDrink = group;
  }
  rr.homeDrink.visible = true;
  rr.homeDrinkKind = kind;
  const can = rr.homeDrink.children[0] as THREE.Mesh;
  (can.material as THREE.MeshStandardMaterial).color.set(kind === 'beer' ? '#d6a636' : '#dc2626');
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

/** 自己敲木魚、撥念珠的時間與次數（不同步給別人）。 */
export interface RiteTap {
  at: number;
  count: number;
}
const PAPER_REACH = 0.62; // 金紙飛到人物前方多遠（場景單位，金爐口；sacredSpots 的 kiln 點位離爐口約這麼遠）
const PAPER_MOUTH = 0.55; // 爐口高度（場景單位）
const TAP_SECONDS = 0.35; // 敲一下、撥一顆的動作多久
const PEER_TAP = 1.4; // 別人敲、撥的節奏（看不到他實際按的時間）
const BEAD_RING = 18; // 念珠一圈畫幾顆

// 木魚：深紅褐的圓胖木頭、正面一道黑縫，放在盤坐的人前面地上；槌子（名稱 mallet）另外跟著右手
function makeFish(): THREE.Group {
  const g = new THREE.Group();
  const wood = new THREE.MeshLambertMaterial({ color: '#7a2f18' });
  const body = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 8), wood);
  body.scale.set(0.1, 0.07, 0.085);
  body.position.set(0, 0.045, 0.22);
  const slit = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.008, 0.012), new THREE.MeshBasicMaterial({ color: '#1a0d08' }));
  slit.position.set(0, 0.045, 0.305);
  const mallet = new THREE.Group();
  mallet.name = 'mallet';
  const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.11, 5), new THREE.MeshLambertMaterial({ color: '#c9a46a' }));
  stick.position.set(0, 0, 0.05);
  stick.rotation.x = Math.PI / 2;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.014, 8, 6), new THREE.MeshLambertMaterial({ color: '#3a2a1a' }));
  head.position.set(0, 0, 0.105);
  mallet.add(stick, head);
  body.castShadow = true;
  g.add(body, slit, mallet);
  return g;
}

// 金紙（使用者要一整疊很多張）：PAPER_SHEETS 張金黃色的薄紙疊起來、每張歪一點，中間一塊紅色印記；
// 每張是一個子物件（名稱 sheet），從最上面一張一張飛進爐口
function makePaper(): THREE.Group {
  const g = new THREE.Group();
  const sheetGeo = new THREE.BoxGeometry(0.11, 0.002, 0.075);
  const sealGeo = new THREE.BoxGeometry(0.035, 0.0022, 0.035);
  const gold = [new THREE.MeshLambertMaterial({ color: '#e8bd45', emissive: '#3a2a00' }), new THREE.MeshLambertMaterial({ color: '#d9a830', emissive: '#3a2a00' })];
  const red = new THREE.MeshLambertMaterial({ color: '#b3261e' });
  for (let i = 0; i < PAPER_SHEETS; i++) {
    const sheet = new THREE.Group();
    sheet.name = 'sheet';
    sheet.add(new THREE.Mesh(sheetGeo, gold[i % 2]!), new THREE.Mesh(sealGeo, red));
    sheet.position.y = i * 0.0028;
    sheet.rotation.y = ((i * 37) % 11) * 0.012 - 0.06;
    sheet.userData.base = { y: sheet.position.y, ry: sheet.rotation.y };
    g.add(sheet);
  }
  return g;
}

const SWEEP_TWIST = 0.35; // 掃地時腰左右扭多少（弧度）
const SWEEP_YAW = 0.6; // 掃帚頭左右劃多開
const BROOM_SIZE = 1.4; // 掃帚放大多少（約 1 公尺長）：角色的手只離地約 0.12，太長掃把頭會插進地裡（量過）
const SWEEP_TILT = 1.05; // 掃帚往前倒多少（往前下方貼地）
const SWEEP_LIFT = 0.25; // 收回來時抬起多少

// 掃帚：竹柄往下（本地 −y），尾端一束褐色掃帚毛
export function makeBroom(): THREE.Group {
  // 竹掃把（使用者回報原本一根棍子加一塊方塊不像掃把）：竹柄有竹節，柄尾紅繩綁住一大把往外散開的稻草，
  // 稻草一根一根排成扇形、顏色深淺不一、末端略彎；原點在握的地方，柄往下（本地 −y），掃把頭的扇面在 xy 平面
  const g = new THREE.Group();
  const bamboo = new THREE.MeshLambertMaterial({ color: '#c8a15c' });
  const node = new THREE.MeshLambertMaterial({ color: '#8f6b34' });
  const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.0055, 0.0065, 0.22, 6), bamboo);
  stick.position.y = -0.09;
  g.add(stick);
  for (const y of [0.0, -0.07, -0.14]) {
    const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.0072, 0.0072, 0.005, 6), node);
    ring.position.y = y;
    g.add(ring);
  }
  // 綁頭：一截收束的稻草加兩圈紅繩
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.016, 0.04, 8), new THREE.MeshLambertMaterial({ color: '#b8923f' }));
  neck.position.y = -0.215;
  g.add(neck);
  const red = new THREE.MeshLambertMaterial({ color: '#b3261e' });
  for (const y of [-0.203, -0.225]) {
    const tie = new THREE.Mesh(new THREE.CylinderGeometry(0.0145, 0.0145, 0.005, 8), red);
    tie.position.y = y;
    g.add(tie);
  }
  // 稻草：從綁頭往下散開成扇形，兩層前後錯開才有厚度
  const straws = [new THREE.MeshLambertMaterial({ color: '#d9b45a' }), new THREE.MeshLambertMaterial({ color: '#b9913d' }), new THREE.MeshLambertMaterial({ color: '#e6c977' })];
  const strand = new THREE.CylinderGeometry(0.0022, 0.0035, 0.1, 4);
  strand.translate(0, -0.05, 0); // 從頂端轉
  const N = 15;
  for (let layer = 0; layer < 2; layer++) {
    for (let i = 0; i < N; i++) {
      const a = (i / (N - 1) - 0.5) * 0.95 + (layer ? 0.03 : 0);
      const m = new THREE.Mesh(strand, straws[(i + layer) % straws.length]!);
      m.position.set(Math.sin(a) * 0.012, -0.232, (layer - 0.5) * 0.007);
      m.rotation.set((layer - 0.5) * 0.18, 0, a);
      m.scale.y = 0.9 + ((i * 7 + layer * 3) % 5) * 0.05; // 長短不齊
      g.add(m);
    }
  }
  return g;
}

// 念珠：一圈深色木珠加一顆紅色母珠，圈的平面是本地 xy
function makeBeads(): THREE.Group {
  const g = new THREE.Group();
  const bead = new THREE.SphereGeometry(0.013, 6, 4);
  const wood = new THREE.MeshLambertMaterial({ color: '#4a2b17' });
  const red = new THREE.MeshLambertMaterial({ color: '#b3261e' });
  for (let i = 0; i < BEAD_RING; i++) {
    const a = (i / BEAD_RING) * Math.PI * 2;
    const m = new THREE.Mesh(bead, i ? wood : red);
    m.position.set(Math.cos(a) * 0.07, Math.sin(a) * 0.07, 0);
    g.add(m);
  }
  return g;
}

// 一片筊：拉長的半顆蛋，凸面朝本地 +y（紅色），平面在 y = 0（木頭色）
function makeCup(): THREE.Group {
  const g = new THREE.Group();
  const dome = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshLambertMaterial({ color: '#b8261a' }));
  const face = new THREE.Mesh(new THREE.CircleGeometry(1, 12).rotateX(Math.PI / 2), new THREE.MeshLambertMaterial({ color: '#d9a27a', side: THREE.DoubleSide }));
  for (const m of [dome, face]) {
    m.scale.set(0.06, 0.024, 0.032); // 原本 0.03 在畫面上只剩一個點（截圖），放大一倍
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
export function poseRite(root: THREE.Object3D, rite: Rite | null, now: number, tap?: RiteTap, carry = false) {
  const rr = rigOf(root);
  const b = rr.bones;
  if (!b) return;
  const lying = !!rite && rite.kind === 'lie' && !riteOver(rite, now);
  if (lying && !rr.shades) {
    loadShades();
    rr.shades = wearShades(b.head);
  } else if (!lying && rr.shades) {
    rr.shades.removeFromParent();
    rr.shades = null;
  }
  if (!rite || riteOver(rite, now)) {
    // 領了打掃用具、還沒在掃（S50-7）：右手垂著拿掃帚，看得到手上有東西
    if (carry) {
      if (!rr.broom) root.add((rr.broom = makeBroom()));
      root.updateMatrixWorld(true);
      root.worldToLocal(b.armR.localToWorld(rr.broom.position.copy(HAND)));
      rr.broom.position.y += 0.24; // 握在柄的中段，掃把頭剛好在腳邊、不插進地裡
      rr.broom.scale.setScalar(BROOM_SIZE);
      rr.broom.rotation.set(0.1, 0, 0);
    }
    if (rr.on) {
      b.legL.quaternion.identity();
      b.legR.quaternion.identity();
      b.root.position.y = 0;
      rr.on = false;
    }
    dropProp(rr.incense);
    rr.incense = null;
    dropProp(rr.fish);
    rr.fish = null;
    dropProp(rr.beads);
    rr.beads = null;
    dropProp(rr.paper);
    rr.paper = null;
    if (!carry) {
      dropProp(rr.broom);
      rr.broom = null;
    }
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
  turn(b.legL, KNEEL_LEGS * p.kneel - SIT_LEGS * p.sit, 0, 1, true);
  turn(b.legR, KNEEL_LEGS * p.kneel - SIT_LEGS * p.sit, 0, 1, true);
  b.root.position.y = -LEG * (KNEEL_DROP * p.kneel + p.seat * p.sit);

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

  // 木魚（S38，使用者要看得到）：木魚放在盤坐的人前面地上，右手握槌子，每敲一下（tap.at）右手抬起再落下；
  // 別人沒有敲的時間（不同步），照 PEER_TAP 秒一下自己敲
  const sinceTap = tap ? now - tap.at : (t % PEER_TAP);
  if (rite.kind === 'moktak') {
    if (!rr.fish) root.add((rr.fish = makeFish()));
    const swing = sinceTap < TAP_SECONDS ? Math.sin((sinceTap / TAP_SECONDS) * Math.PI) : 0;
    turn(b.armR, p.armX - 0.9 * swing, p.armIn * 0.5, 1);
    root.updateMatrixWorld(true);
    const mallet = rr.fish.getObjectByName('mallet')!;
    mallet.position.copy(root.worldToLocal(b.armR.localToWorld(vec.copy(HAND))));
    mallet.rotation.set(0.6 - 0.9 * swing, 0, 0);
  } else if (rr.fish) {
    dropProp(rr.fish);
    rr.fish = null;
  }
  // 念珠：一圈珠子捧在兩手間，每撥一顆（tap.count）整串轉一格，撥的那一下拇指那邊往下拉
  if (rite.kind === 'beads') {
    if (!rr.beads) root.add((rr.beads = makeBeads()));
    handsAt(root, b, rr.beads.position);
    rr.beads.position.z += 0.05; // 往前一點，不然被手臂擋住（截圖）
    const pull = sinceTap < TAP_SECONDS ? Math.sin((sinceTap / TAP_SECONDS) * Math.PI) : 0;
    const count = tap ? tap.count : Math.floor(t / PEER_TAP);
    rr.beads.rotation.set(Math.PI / 2 - 0.4, 0, ((count + pull) * Math.PI * 2) / BEAD_RING);
  } else if (rr.beads) {
    dropProp(rr.beads);
    rr.beads = null;
  }

  // 金紙：一整疊捧在兩手間；從最上面一張開始，每 PAPER_STAGGER 秒一張飛進前方的爐口（PAPER_FLY 秒，中間拋高一點、翻轉），
  // 進爐就藏起來，手上那疊跟著變薄；最後一張進爐（PAPER_LAST）整疊收掉
  if (rite.kind === 'paper' && t < PAPER_LAST) {
    if (!rr.paper) root.add((rr.paper = makePaper()));
    const g = rr.paper;
    handsAt(root, b, g.position);
    g.position.z += 0.04;
    g.position.y += 0.03; // 捧在手上面一點，側面看不會被手臂擋住
    g.rotation.set(0, 0, 0);
    const s = root.scale.x || 1;
    const mouth = vec.set(0, PAPER_MOUTH / s, PAPER_REACH / s).sub(g.position); // 爐口在這疊的座標
    g.children.forEach((c, i) => {
      const base = c.userData.base as { y: number; ry: number };
      const launch = PAPER_RELEASE + (PAPER_SHEETS - 1 - i) * PAPER_STAGGER; // 最上面（i 最大）先飛
      const u = (t - launch) / PAPER_FLY;
      if (u < 0) {
        c.visible = true;
        c.position.set(0, base.y, 0);
        c.rotation.set(-0.3, base.ry, 0);
        return;
      }
      if (u >= 1) {
        c.visible = false;
        return;
      }
      c.visible = true;
      const side = ((i * 7) % 5) / 5 - 0.4; // 每張飛的路線左右偏一點
      c.position.set(mouth.x * u + side * 0.05 * Math.sin(u * Math.PI), base.y + mouth.y * u + Math.sin(u * Math.PI) * 0.1, mouth.z * u);
      c.rotation.set(-0.3 - u * 2.2, base.ry + side * 2 * u, side * 1.5 * u);
    });
  } else if (rr.paper) {
    dropProp(rr.paper);
    rr.paper = null;
  }

  // 掃帚（S50-7）：一下一下往左掃（sweepStroke）。腰往掃帚頭那邊扭、右手在下面推、左手在上面握柄頭，
  // 掃帚頭朝前下方貼地，掃過去時從右前方劃到左前方，收回來時抬起一點
  if (rite.kind === 'sweep') {
    if (!rr.broom) root.add((rr.broom = makeBroom()));
    rr.broom.scale.setScalar(BROOM_SIZE);
    const { side, lift } = sweepStroke(t);
    const k = Math.min(1, t / 0.4);
    quat.setFromEuler(euler.set(p.torso, SWEEP_TWIST * side * k, 0));
    b.torso.quaternion.copy(quat);
    turn(b.armR, p.armX + 0.25 - 0.2 * lift, p.armIn + 0.25 * side, 1); // 右手低、往前推
    turn(b.armL, p.armX - 0.35 - 0.2 * lift, -p.armIn + 0.25 * side, 1); // 左手高、靠近身體
    handsAt(root, b, rr.broom.position);
    rr.broom.rotation.order = 'YXZ';
    rr.broom.rotation.set(-(SWEEP_TILT - SWEEP_LIFT * lift), SWEEP_YAW * side, 0);
  } else if (rr.broom) {
    dropProp(rr.broom);
    rr.broom = null;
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
    // 壓得很薄（約 4 公分）：原本 0.035（13 公分）跪坐、盤坐時腳陷進拜墊裡（使用者回報被吃掉）
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.01, 0.28), new THREE.MeshLambertMaterial({ color }));
    m.position.set(s.x, 0.005, s.z);
    m.receiveShadow = true;
    site.add(m);
  }
}
