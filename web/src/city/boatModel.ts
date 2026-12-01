// 碼頭與船的樣子（S139）：Kenney Watercraft Kit（CC0，web/public/models/watercraft-kit/）。
// 船一艘一份（partsObject：殘骸要燒黑、dropModel 會釋放）；碼頭用 ramp 棧板拼（岸上那塊照原樣當斜坡，其他轉平鋪成棧板）、海上放浮標；
// 快艇的尾浪是共用的一組 InstancedMesh（疊加混色，顏色淡到黑就看不見）。
import * as THREE from 'three';
import { bobbing, BOATS, WAKE_EVERY, WAKE_LIFE, wakePuff, type BoatKind } from './boat';
import { fitMatrix, mergeStatic, partsObject, type ModelPart } from './kitModel';
import { PIER_DECK_Y, PIER_RAMP, pierWorld, SEA_Y, type Pier } from './pier';

export const BOAT_URL = `${import.meta.env.BASE_URL}models/watercraft-kit/`;
// 用到的檔（只放這幾個 glb 進 repo）
export const BOAT_FILES = { cruiser: 'ship-ocean-liner', speedboat: 'boat-speed-a', ramp: 'ramp', buoy: 'buoy', buoyFlag: 'buoy-flag' } as const;
export type BoatKit = Record<keyof typeof BOAT_FILES, ModelPart[]>;

// 船身吃水（船底在海面下多深）
export const DRAFT: Record<BoatKind, number> = { cruiser: 0.45, speedboat: 0.1 };
// ramp.glb 原始尺寸：寬 2.72、長 2.81；頂面從 z −1.4 高 0.24 斜到 z 1.4 高 1.14
const RAMP = { w: 2.72, len: 2.81, lo: 0.24, hi: 1.14 };
const RAMP_TILT = Math.atan2(RAMP.hi - RAMP.lo, RAMP.len - 0.01); // 轉平用的角度
const RAMP_TOP = Math.hypot(RAMP.hi - RAMP.lo, RAMP.len - 0.01); // 轉平後頂面多長
const BUOY_SIZE = 0.65; // 浮標寬（原始 0.92）

/** 載好的原件轉正：船頭朝 +z、照船身長度縮放、原點在中心、船底 y = 0；棧板與浮標不動（擺的時候再縮）。 */
export function fitBoatKit(kit: BoatKit): BoatKit {
  for (const kind of ['cruiser', 'speedboat'] as const) {
    const fit = fitMatrix(kit[kind], 0, BOATS[kind].body.len * 2);
    for (const p of kit[kind]) p.geo.applyMatrix4(fit);
  }
  return kit;
}

/** 一艘船：模型放在 hull 裡（起伏、搖晃轉 hull），obj 照船的位置與朝向擺。 */
export interface BoatView {
  kind: BoatKind;
  obj: THREE.Group;
  seed: number; // 起伏的相位，每艘不一樣
}

export function makeBoatView(kit: BoatKit, kind: BoatKind, seed: number): BoatView {
  const obj = partsObject(kit[kind]);
  obj.rotation.order = 'YXZ';
  obj.userData.mover = true;
  return { kind, obj, seed };
}

/** 照狀態擺船：海面高減吃水加起伏，船頭仰角、左右搖晃（rotation 同小飛機：x 是 −仰角、z 是 −傾斜）。 */
export function placeBoatView(v: BoatView, s: { x: number; z: number; heading: number; speed: number }, t: number, sinking = 0) {
  const bob = bobbing(v.kind, t, s.speed, v.seed);
  v.obj.position.set(s.x, SEA_Y - DRAFT[v.kind] + bob.y - sinking, s.z);
  v.obj.rotation.set(-bob.pitch - sinking * 0.08, s.heading, -bob.roll + sinking * 0.05);
}

/** 船尾在哪（尾浪從這裡冒）。 */
export function sternOf(kind: BoatKind, s: { x: number; z: number; heading: number }) {
  const back = BOATS[kind].body.len * 0.9;
  return { x: s.x - Math.sin(s.heading) * back, z: s.z - Math.cos(s.heading) * back };
}

/**
 * 平的棧板（S158 觀海平台用，同 drawPier 平的那段的做法）：ramp 每塊轉 RAMP_TILT 讓頂面變平，沿 +z 從 0 鋪到 len、寬 width、頂面高 topY。
 * 模型是斜坡、沒有平的棧板（使用者原則：不自己拼幾何）。
 */
export function flatPlanks(ramp: ModelPart[], width: number, len: number, topY: number): THREE.Group {
  const g = new THREE.Group();
  const n = Math.max(1, Math.ceil(len / 2.6));
  const segLen = len / n;
  const s = segLen / RAMP_TOP;
  const c = Math.cos(RAMP_TILT);
  const sn = Math.sin(RAMP_TILT);
  const top = (RAMP.lo * c + 1.4 * sn) * s;
  const midZ = ((RAMP.lo * sn - 1.4 * c + RAMP.hi * sn + 1.4 * c) / 2) * s;
  for (let i = 0; i < n; i++) {
    const seg = partsObject(ramp);
    seg.scale.set(width / RAMP.w, s, s);
    seg.rotation.x = RAMP_TILT;
    seg.position.set(0, topY - top, segLen * (i + 0.5) - midZ);
    g.add(seg);
  }
  return g;
}

/**
 * 碼頭：一個群組，原點在碼頭中間、照碼頭方向轉（2D 用它的位置與朝向畫像素版），裡面是棧板與浮標。
 * 岸上那頭一塊照原樣當斜坡（從沙灘爬到 PIER_DECK_Y），其他每塊轉 RAMP_TILT 讓頂面變平、接成一條棧板。
 */
export function drawPier(kit: BoatKit, pier: Pier): { group: THREE.Group; buoys: THREE.Object3D[] } {
  const group = new THREE.Group();
  const center = pierWorld(pier, pier.len / 2, 0);
  group.position.set(center.x, 0, center.z);
  group.rotation.y = pier.heading;
  const sx = (pier.halfW * 2) / RAMP.w;
  const local = (a: number) => a - pier.len / 2; // 碼頭座標 a 換成群組裡的 z
  // 斜坡：長 PIER_RAMP、從 rootY 爬到棧板高
  const rise = PIER_DECK_Y - pier.rootY;
  const sy = rise / (RAMP.hi - RAMP.lo);
  const ramp = partsObject(kit.ramp);
  ramp.scale.set(sx, sy, PIER_RAMP / RAMP.len);
  ramp.position.set(0, pier.rootY - RAMP.lo * sy, local(PIER_RAMP / 2));
  group.add(ramp);
  // 平的棧板：剩下的長度平均切幾塊
  const rest = pier.len - PIER_RAMP;
  const n = Math.max(1, Math.ceil(rest / 2.6));
  const segLen = rest / n;
  const s = segLen / RAMP_TOP;
  const c = Math.cos(RAMP_TILT);
  const sn = Math.sin(RAMP_TILT);
  const topY = (RAMP.lo * c + 1.4 * sn) * s; // 轉完頂面離原點多高
  const midZ = ((RAMP.lo * sn - 1.4 * c + RAMP.hi * sn + 1.4 * c) / 2) * s; // 轉完頂面中心的 z
  for (let i = 0; i < n; i++) {
    const seg = partsObject(kit.ramp);
    seg.scale.set(sx, s, s);
    seg.rotation.x = RAMP_TILT;
    seg.position.set(0, PIER_DECK_Y - topY, local(PIER_RAMP + segLen * (i + 0.5)) - midZ);
    group.add(seg);
  }
  mergeStatic(group);
  // 浮標：航道兩側各一顆、碼頭盡頭外一顆旗標（只是裝飾，不擋船）
  const buoys: THREE.Object3D[] = [];
  const buoy = (parts: ModelPart[], a: number, b: number) => {
    const o = partsObject(parts);
    o.scale.setScalar(BUOY_SIZE / 0.92);
    o.position.set(-b, SEA_Y, local(a)); // 群組照 heading 轉後 +z 是往海、+x 是碼頭的 −side
    o.userData.base = o.position.clone();
    o.userData.seed = a * 0.37 + b;
    group.add(o);
    buoys.push(o);
  };
  buoy(kit.buoy, pier.len + 7, 5);
  buoy(kit.buoy, pier.len + 7, -5);
  buoy(kit.buoyFlag, pier.len + 2.5, 0);
  return { group, buoys };
}

/** 浮標跟著浪起伏。 */
export function bobBuoys(buoys: THREE.Object3D[], t: number) {
  for (const o of buoys) {
    const seed = o.userData.seed as number;
    o.position.y = (o.userData.base as THREE.Vector3).y + 0.05 * Math.sin(1.3 * t + seed);
    o.rotation.z = 0.08 * Math.sin(1.1 * t + seed * 1.7);
    o.rotation.x = 0.06 * Math.sin(0.8 * t + seed * 0.9);
  }
}

const WAKE_MAX = 96;
const WAKE_COLOR = new THREE.Color('#dfeef2');

/** 快艇尾浪：船尾一直冒白色小圓、往外擴散淡掉（疊加混色，顏色乘上淡出，黑的就看不見）。全部船共用一組。 */
export class Wake {
  readonly mesh: THREE.InstancedMesh;
  private puffs: { x: number; z: number; age: number; size: number }[] = [];
  private since = new Map<unknown, number>();
  private m = new THREE.Matrix4();
  private c = new THREE.Color();

  constructor() {
    const geo = new THREE.CircleGeometry(0.5, 12).rotateX(-Math.PI / 2);
    const mat = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
    this.mesh = new THREE.InstancedMesh(geo, mat, WAKE_MAX);
    this.mesh.frustumCulled = false;
    this.mesh.count = 0;
    this.mesh.renderOrder = 2; // 海面（1）之後
    this.mesh.setColorAt(0, this.c.set(0, 0, 0));
  }

  /** 這艘船（key）這格冒不冒：照速度比例，慢的冒得少、停著不冒。 */
  emit(key: unknown, at: { x: number; z: number }, speed: number, top: number, dt: number) {
    const v = Math.min(1, Math.abs(speed) / top);
    if (v < 0.15) return;
    const t = (this.since.get(key) ?? 0) + dt * v;
    if (t < WAKE_EVERY) return void this.since.set(key, t);
    this.since.set(key, 0);
    if (this.puffs.length >= WAKE_MAX) this.puffs.shift();
    this.puffs.push({ x: at.x + (Math.random() - 0.5) * 0.2, z: at.z + (Math.random() - 0.5) * 0.2, age: 0, size: 0.6 + v });
  }

  update(dt: number, night: number) {
    this.puffs = this.puffs.filter((p) => (p.age += dt) < WAKE_LIFE);
    const bright = 0.55 * (1 - 0.6 * night);
    this.puffs.forEach((p, i) => {
      const { scale, fade } = wakePuff(p.age);
      const s = scale * p.size;
      this.m.makeScale(s, 1, s).setPosition(p.x, SEA_Y + 0.04, p.z);
      this.mesh.setMatrixAt(i, this.m);
      this.mesh.setColorAt(i, this.c.copy(WAKE_COLOR).multiplyScalar(fade * bright));
    });
    this.mesh.count = this.puffs.length;
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }

  dispose() {
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
    (this.mesh.material as THREE.Material).dispose();
    this.mesh.dispose();
  }
}
