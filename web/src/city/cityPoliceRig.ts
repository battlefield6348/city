import * as THREE from 'three';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { type Avatar } from './avatars';

// 警察（S56-2）：用玩家同一套 Kenney 角色換成深藍制服、戴警帽（使用者選），警車是車款裡的 police
export const COP_AVATARS: Avatar[] = ['male-a', 'female-c'];

export const SWAT_AVATARS: Avatar[] = ['female-c']; // 特警全副武裝看起來都一樣；頭盔比例照這款調（male-a 頭髮蓋住頭盔、male-b 光頭露出頭頂）

export const NAVY = new THREE.Color('#1d3461');

export const OLIVE = new THREE.Color('#4b5a2a'); // 軍綠（S126 軍隊）

export type CopClip = 'run' | 'aim' | 'idle' | 'down' | 'ride';

const COP_CLIPS: Record<CopClip, string> = { run: 'sprint', aim: 'holding-right-shoot', idle: 'idle', down: 'die', ride: 'drive' };

export type CopKit = { scene: THREE.Object3D; clips: THREE.AnimationClip[]; scale: number }[];

export interface CopRig {
  broom?: THREE.Group;
  root: THREE.Object3D;
  mixer: THREE.AnimationMixer;
  actions: Record<CopClip, THREE.AnimationAction>;
  pose: CopClip;
}

// 制服：角色的色票（一格一色）裡皮膚那幾格保留、其他（衣服、褲子、鞋）換成深藍，保留每格的明暗；只套在身體那塊（頭、臉、頭髮不動）
function policeTexture(src: THREE.Texture, uniform: THREE.Color = NAVY): THREE.Texture {
  const img = src.image as CanvasImageSource & { width: number; height: number };
  const canvas = document.createElement('canvas');
  canvas.width = img.width;
  canvas.height = img.height;
  const ctx = canvas.getContext('2d')!;
  ctx.drawImage(img, 0, 0);
  const data = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const cw = canvas.width / 8;
  const ch = canvas.height / 4;
  // 皮膚：第 2 列（從 0 算）最左一格的淺膚色、第 3 列右邊三格的膚色
  const skin = (cx: number, cy: number) => (cy === 2 && cx === 0) || (cy === 3 && cx >= 5);
  const d = data.data;
  for (let y = 0; y < canvas.height; y++) {
    for (let x = 0; x < canvas.width; x++) {
      if (skin(Math.floor(x / cw), Math.floor(y / ch))) continue;
      const i = (y * canvas.width + x) * 4;
      const lum = (0.3 * d[i]! + 0.59 * d[i + 1]! + 0.11 * d[i + 2]!) / 255;
      const k = 0.55 + lum * 0.9;
      d[i] = Math.min(255, uniform.r * 255 * k);
      d[i + 1] = Math.min(255, uniform.g * 255 * k);
      d[i + 2] = Math.min(255, uniform.b * 255 * k);
    }
  }
  ctx.putImageData(data, 0, 0);
  const tex = new THREE.CanvasTexture(canvas);
  tex.flipY = src.flipY;
  tex.colorSpace = src.colorSpace;
  tex.magFilter = src.magFilter;
  tex.minFilter = src.minFilter;
  return tex;
}

// 警察模板：身體換制服色票、頭上戴一頂深藍警帽（掛在 head 節點，跟著頭動）
// soldier（S126）：軍綠制服、頭上是鋼盔（半球）不是警帽
export function makeCopTemplate(scene: THREE.Object3D, soldier = false) {
  let headMesh: THREE.Mesh | null = null;
  scene.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    if (o.name.startsWith('head-mesh')) headMesh = o;
    if (o.name.startsWith('body-mesh')) {
      const m = (o.material as THREE.MeshStandardMaterial).clone();
      if (m.map) m.map = policeTexture(m.map, soldier ? OLIVE : NAVY);
      o.material = m;
    }
  });
  const head = scene.getObjectByName('head');
  const hm = headMesh as THREE.Mesh | null;
  if (head && hm) {
    // 頭的外框換到 head 節點自己的座標（頭模型、head 節點各自有位移縮放，直接用幾何的外框帽子會飄在頭上、太大）
    scene.updateMatrixWorld(true);
    const world = new THREE.Box3().setFromObject(hm);
    const b = new THREE.Box3().setFromPoints([world.min, world.max].map((v) => head.worldToLocal(v.clone())));
    const w = b.max.x - b.min.x;
    const h = b.max.y - b.min.y;
    const cap = new THREE.Group();
    if (soldier) {
      const helmet = new THREE.Mesh(new THREE.SphereGeometry(w * 0.54, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshLambertMaterial({ color: OLIVE }));
      helmet.scale.y = 0.75; // 扁一點，蓋住頭髮
      helmet.position.set((b.min.x + b.max.x) / 2, b.max.y - h * 0.42, (b.min.z + b.max.z) / 2);
      helmet.castShadow = true;
      head.add(helmet);
      return;
    }
    const navy = new THREE.MeshLambertMaterial({ color: NAVY });
    const crown = new THREE.Mesh(new THREE.CylinderGeometry(w * 0.5, w * 0.56, h * 0.28, 16), navy);
    const brim = new THREE.Mesh(new THREE.BoxGeometry(w * 0.7, h * 0.04, w * 0.35), navy);
    brim.position.set(0, -h * 0.12, w * 0.5);
    const badge = new THREE.Mesh(new THREE.BoxGeometry(w * 0.16, h * 0.1, h * 0.02), new THREE.MeshLambertMaterial({ color: '#f2c94c' }));
    badge.position.set(0, 0, w * 0.53);
    cap.add(crown, brim, badge);
    cap.position.set((b.min.x + b.max.x) / 2, b.max.y - h * 0.06, (b.min.z + b.max.z) / 2);
    cap.traverse((o) => (o.castShadow = o instanceof THREE.Mesh));
    head.add(cap);
  }
}

/** 魔法兵使用深紫長袍、立領披肩與銀扣。 */
export function makeMagicGuardTemplate(scene: THREE.Object3D) {
  const violet = new THREE.Color('#473372');
  scene.traverse((part) => {
    if (!(part instanceof THREE.Mesh) || !part.name.startsWith('body-mesh')) return;
    const material = (part.material as THREE.MeshStandardMaterial).clone();
    if (material.map) material.map = policeTexture(material.map, violet);
    part.material = material;
  });
  const torso = scene.getObjectByName('torso') ?? scene.getObjectByName('body');
  if (!torso) return;
  const cloak = new THREE.Mesh(
    new THREE.CylinderGeometry(0.068, 0.115, 0.22, 12, 1, true, Math.PI * 0.17, Math.PI * 1.66),
    new THREE.MeshLambertMaterial({ color: violet, side: THREE.DoubleSide })
  );
  cloak.position.set(0, -0.06, -0.015);
  cloak.rotation.y = Math.PI;
  torso.add(cloak);
}

// 賽博龐克城市的武裝特警（2026-12-02 使用者：不要太擬人的模型，用原本的 Q 版角色加客製裝備）：
// 制服換近黑、頭上黑色戰術頭盔加發光青色護目鏡、胸前防彈背心（青色警示條）、右手一把步槍（瞄準動作時槍管朝前）
const SWAT_BLACK = new THREE.Color('#1b1e25');

const SWAT_GUN_LEN = 0.3; // 槍長，Kenney 角色模型座標（全身約 0.55）

export function makeSwatTemplate(scene: THREE.Object3D, clips: THREE.AnimationClip[], makeRifle: () => THREE.Group) {
  let headMesh: THREE.Mesh | null = null;
  scene.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    if (o.name.startsWith('head-mesh')) headMesh = o;
    if (o.name.startsWith('body-mesh')) {
      const m = (o.material as THREE.MeshStandardMaterial).clone();
      if (m.map) m.map = policeTexture(m.map, SWAT_BLACK);
      o.material = m;
    }
  });
  scene.updateMatrixWorld(true);
  const dark = new THREE.MeshLambertMaterial({ color: '#2a2f3a' });
  const plate = new THREE.MeshLambertMaterial({ color: '#3d4556' }); // 背心比制服亮一階，看得出來
  const glow = new THREE.MeshBasicMaterial({ color: '#00f0ff', toneMapped: false });
  const head = scene.getObjectByName('head');
  const hm = headMesh as THREE.Mesh | null;
  if (head && hm) {
    // 頭的外框換到 head 節點自己的座標（同 makeCopTemplate）
    const world = new THREE.Box3().setFromObject(hm);
    const b = new THREE.Box3().setFromPoints([world.min, world.max].map((v) => head.worldToLocal(v.clone())));
    const w = b.max.x - b.min.x;
    const h = b.max.y - b.min.y;
    const cx = (b.min.x + b.max.x) / 2;
    const cz = (b.min.z + b.max.z) / 2;
    const d = b.max.z - b.min.z;
    // 方塊頭盔（Kenney 角色是方頭，圓頭盔像香菇）：從護目鏡上緣蓋到頭頂再高一點
    // head-mesh 的外框比看得到的頭高很多（約一半是空的），高度照截圖對的比例
    const top = b.min.y + h * SWAT_HELMET_TOP;
    const bottom = b.min.y + h * SWAT_HELMET_FROM;
    const helmet = new THREE.Mesh(new THREE.BoxGeometry(w * 0.82, top - bottom, d * 0.82), dark);
    helmet.position.set(cx, (top + bottom) / 2, cz);
    const visor = new THREE.Mesh(new THREE.BoxGeometry(w * 0.76, h * 0.07, d * 0.06), glow);
    visor.position.set(cx, b.min.y + h * SWAT_VISOR_AT, cz + d * 0.41);
    head.add(helmet, visor);
  }
  const torso = scene.getObjectByName('torso');
  const armR = scene.getObjectByName('arm-right');
  if (torso && head) {
    // 背心：torso 到 head 之間，寬照兩肩
    const neck = head.position.y;
    const shoulders = armR ? Math.abs(armR.position.x) * 2 : neck;
    const vest = new THREE.Mesh(new THREE.BoxGeometry(shoulders * SWAT_VEST_W, neck * 0.8, shoulders * SWAT_VEST_D), plate);
    vest.position.set(0, neck * 0.48, head.position.z * SWAT_VEST_Z);
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(shoulders * SWAT_VEST_W * 1.01, neck * 0.08, shoulders * SWAT_VEST_D * 1.02), glow);
    stripe.position.copy(vest.position).setY(neck * 0.6);
    torso.add(vest, stripe);
  }
  if (armR) {
    // 先擺成瞄準動作再算槍的方向（綁定姿勢的手是垂下的）
    const aim = THREE.AnimationClip.findByName(clips, COP_CLIPS.aim);
    const mixer = new THREE.AnimationMixer(scene);
    if (aim) mixer.clipAction(aim).play();
    mixer.update(0.3);
    scene.updateMatrixWorld(true);
    const gun = makeRifle();
    const size = new THREE.Box3().setFromObject(gun).getSize(new THREE.Vector3());
    gun.scale.setScalar(SWAT_GUN_LEN / Math.max(size.x, 1e-6) / armR.getWorldScale(new THREE.Vector3()).x);
    gun.quaternion.copy(armR.getWorldQuaternion(new THREE.Quaternion()).invert()).multiply(new THREE.Quaternion().setFromAxisAngle(THREE.Object3D.DEFAULT_UP, -Math.PI / 2));
    gun.position.set(0, -SWAT_HAND, 0); // 手的位置：手臂往下
    armR.add(gun);
    mixer.stopAllAction();
    mixer.uncacheRoot(scene);
  }
  scene.traverse((o) => (o.castShadow = o instanceof THREE.Mesh));
}

const SWAT_HELMET_FROM = 0.37; // 頭盔下緣（從頭底往上，頭高比例）

const SWAT_HELMET_TOP = 0.6;

const SWAT_VISOR_AT = 0.3; // 護目鏡中心（從頭底往上，頭高比例，對到眼睛）

const SWAT_VEST_W = 1.35;

const SWAT_VEST_D = 1.0;

const SWAT_VEST_Z = 0;

const SWAT_HAND = 0.1; // 手臂節點到手的距離（模型座標）

export function makeCopRig(kit: CopKit[number]): CopRig {
  const root = cloneSkinned(kit.scene);
  root.scale.setScalar(kit.scale);
  root.traverse((o) => (o.castShadow = o instanceof THREE.Mesh));
  const mixer = new THREE.AnimationMixer(root);
  const actions = Object.fromEntries(
    (Object.keys(COP_CLIPS) as CopClip[]).map((k) => [k, mixer.clipAction(THREE.AnimationClip.findByName(kit.clips, COP_CLIPS[k])!)])
  ) as Record<CopClip, THREE.AnimationAction>;
  actions.down.setLoop(THREE.LoopOnce, 1);
  actions.down.clampWhenFinished = true;
  actions.idle.play();
  return { root, mixer, actions, pose: 'idle' };
}

// 警察、士兵（S126）換動作
export function setCopPose(rig: CopRig, pose: CopClip) {
  if (pose === rig.pose) return;
  rig.actions[pose].reset().play().crossFadeFrom(rig.actions[rig.pose], 0.2, false);
  rig.pose = pose;
}
