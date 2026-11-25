// 變身怪獸的樣子（S126，Three.js）：Quaternius 的 CC0 T-Rex 放大到 KAIJU_HEIGHT、換成火山色，背上沿脊椎掛一排發光的背鰭。
// 刻意不做成哥吉拉（東寶的角色）：顏色、背鰭、吐息都是自己的設計（熔岩橘，不是藍光）
import * as THREE from 'three';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { KAIJU_HEIGHT, KAIJU_RUN, KAIJU_WALK } from './kaiju';

export interface KaijuKit {
  scene: THREE.Object3D; // 已經縮放、轉正（頭朝 +z）、腳底在 y = 0、掛好背鰭的模板
  clips: THREE.AnimationClip[];
}

export type KaijuPose = 'idle' | 'walk' | 'run' | 'roar' | 'death';

export interface KaijuRig {
  root: THREE.Group;
  mixer: THREE.AnimationMixer;
  actions: Record<KaijuPose, THREE.AnimationAction>;
  pose: KaijuPose;
  head: THREE.Object3D; // 吐息從這裡出去
  glow: THREE.MeshLambertMaterial; // 背鰭（吐息時變亮）；巨人是全身的肌肉材質（蓄力時發紅）
  titan?: boolean; // 巨人（S188，titanModel.ts）
}

// 原本的材質名 → 新顏色：深橄欖綠身體、沙色肚子、黑色爪、紅眼
const RECOLOR: Record<string, string> = { Green: '#4f6438', LightGreen: '#6b8048', LightYellow: '#c9ab70', Black: '#1a1a1a', Red: '#ff3b1f' };
const SPIKE_COLOR = '#ff7a1a';
// 背鰭：掛在哪根骨頭、大小（高，世界單位）、往背外推多少（世界單位，大約是那裡身體的半厚）
const SPIKES: [bone: string, h: number, out: number][] = [
  ['Neck', 1.6, 0.7], ['Shoulders', 2.5, 1.0], ['Torso', 3.0, 1.2], ['Hips', 2.7, 1.1],
  ['Tail1', 2.2, 0.9], ['Tail2', 1.8, 0.7], ['Tail3', 1.3, 0.5], ['Tail4', 0.9, 0.35]
];

/** 載好的 glTF 整理成模板：放大、頭轉到 +z、腳底貼地、換色、掛背鰭。 */
export function kaijuTemplate(gltf: { scene: THREE.Object3D; animations: THREE.AnimationClip[] }): KaijuKit {
  const src = gltf.scene;
  const box = new THREE.Box3().setFromObject(src);
  src.scale.multiplyScalar(KAIJU_HEIGHT / box.getSize(new THREE.Vector3()).y);
  src.updateMatrixWorld(true);
  // 頭朝 +z：照 Head 與尾巴尖的骨頭位置算現在朝哪
  const head = src.getObjectByName('Head');
  const tail = src.getObjectByName('Tail5');
  const wrap = new THREE.Group();
  wrap.add(src);
  if (head && tail) {
    const h = head.getWorldPosition(new THREE.Vector3());
    const t = tail.getWorldPosition(new THREE.Vector3());
    src.rotation.y += -Math.atan2(h.x - t.x, h.z - t.z);
  }
  wrap.updateMatrixWorld(true);
  const b = new THREE.Box3().setFromObject(wrap);
  src.position.y -= b.min.y;
  src.position.x -= (b.min.x + b.max.x) / 2;
  src.position.z -= (b.min.z + b.max.z) / 2;
  wrap.updateMatrixWorld(true);
  src.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    o.castShadow = true;
    o.frustumCulled = false; // 骨架動畫會讓包圍盒失準，大怪獸常被誤剔掉
    const mats = (Array.isArray(o.material) ? o.material : [o.material]).map((m: THREE.Material) => {
      const c = RECOLOR[m.name];
      const n = new THREE.MeshLambertMaterial({ color: c ?? (m as THREE.MeshStandardMaterial).color ?? '#556644' });
      n.name = m.name;
      if (m.name === 'Red') n.emissive.set('#aa1100');
      m.dispose();
      return n;
    });
    o.material = Array.isArray(o.material) ? mats : mats[0]!;
  });
  // 背鰭：每根骨頭上一片朝背（世界 +y）的扁四角錐，大小照世界單位換回骨頭自己的縮放
  const glow = new THREE.MeshLambertMaterial({ color: SPIKE_COLOR, emissive: SPIKE_COLOR, emissiveIntensity: 0.6 });
  glow.name = 'kaiju-spike';
  const cone = new THREE.ConeGeometry(0.5, 1, 4);
  cone.translate(0, 0.5, 0);
  const up = new THREE.Vector3(0, 1, 0);
  for (const [name, h, out] of SPIKES) {
    const bone = src.getObjectByName(name);
    if (!bone) continue;
    const q = bone.getWorldQuaternion(new THREE.Quaternion()).invert();
    const s = bone.getWorldScale(new THREE.Vector3()).x;
    const dir = up.clone().applyQuaternion(q).normalize();
    const spike = new THREE.Mesh(cone, glow);
    spike.quaternion.setFromUnitVectors(up, dir);
    spike.scale.set((h * 0.55) / s, h / s, (h * 0.18) / s);
    spike.position.copy(dir).multiplyScalar(out / s);
    spike.castShadow = true;
    bone.add(spike);
  }
  const clip = (n: string) => gltf.animations.find((c) => c.name.endsWith(n));
  const feet = ['FrontFootL', 'FrontFootR', 'BackFootL', 'BackFootR']; // three 載入時會拿掉節點名稱裡的點
  const walk = clip('TRex_Walk');
  const run = clip('TRex_Run');
  wrap.userData.stride = { walk: walk ? strideSpeed(wrap, walk, feet) : 0, run: run ? strideSpeed(wrap, run, feet) : 0 };
  return { scene: wrap, clips: gltf.animations };
}

/**
 * 原速播放這段走、跑動作時一秒走幾單位（S188，2026-11-25 使用者：步伐跟移動對不起來）：實際播一遍，量腳掌在身體座標裡
 * 前後移動的範圍（著地那段腳往後退多少，身體就往前走多少），一個循環約走兩倍。量完把骨頭放回原樣。
 */
export function strideSpeed(root: THREE.Object3D, clip: THREE.AnimationClip, feet: string[]): number {
  const saved: [THREE.Object3D, THREE.Vector3, THREE.Quaternion, THREE.Vector3][] = [];
  root.traverse((o) => saved.push([o, o.position.clone(), o.quaternion.clone(), o.scale.clone()]));
  const mixer = new THREE.AnimationMixer(root);
  mixer.clipAction(clip).play();
  const nodes = feet.map((n) => root.getObjectByName(n)).filter((n): n is THREE.Object3D => !!n);
  const lo = nodes.map(() => Infinity);
  const hi = nodes.map(() => -Infinity);
  const v = new THREE.Vector3();
  for (let i = 0; i <= 48; i++) {
    mixer.setTime((clip.duration * i) / 48);
    root.updateMatrixWorld(true);
    nodes.forEach((n, k) => {
      const z = root.worldToLocal(n.getWorldPosition(v)).z;
      lo[k] = Math.min(lo[k]!, z);
      hi[k] = Math.max(hi[k]!, z);
    });
  }
  mixer.stopAllAction();
  mixer.uncacheRoot(root);
  for (const [o, p, q, s] of saved) o.position.copy(p), o.quaternion.copy(q), o.scale.copy(s);
  root.updateMatrixWorld(true);
  const range = Math.max(0, ...nodes.map((_, k) => hi[k]! - lo[k]!));
  return (2 * range) / clip.duration;
}

/** 複製一隻（自己變身、別人變身各一隻）；幾何材質跟模板共用，只複製骨架。 */
export function makeKaiju(kit: KaijuKit): KaijuRig {
  const root = cloneSkinned(kit.scene) as THREE.Group;
  // 背鰭材質每隻自己一份（吐息時各自變亮）
  const glow = new THREE.MeshLambertMaterial({ color: SPIKE_COLOR, emissive: SPIKE_COLOR, emissiveIntensity: 0.6 });
  root.traverse((o) => {
    if (o instanceof THREE.Mesh && (o.material as THREE.Material).name === 'kaiju-spike') o.material = glow;
  });
  const mixer = new THREE.AnimationMixer(root);
  const clip = (n: string) => mixer.clipAction(kit.clips.find((c) => c.name.endsWith(n)) ?? kit.clips[0]!);
  const actions = { idle: clip('TRex_Idle'), walk: clip('TRex_Walk'), run: clip('TRex_Run'), roar: clip('TRex_Attack'), death: clip('TRex_Death') };
  for (const a of [actions.roar, actions.death]) {
    a.setLoop(THREE.LoopOnce, 1);
    a.clampWhenFinished = true;
  }
  // 動畫速度照移動速度，腳才不會在地上滑（量不到就照原速）
  const stride = kit.scene.userData.stride as { walk: number; run: number } | undefined;
  if (stride?.walk) actions.walk.timeScale = KAIJU_WALK / stride.walk;
  if (stride?.run) actions.run.timeScale = KAIJU_RUN / stride.run;
  actions.idle.play();
  return { root, mixer, actions, pose: 'idle', head: root.getObjectByName('Head') ?? root, glow };
}

export function setKaijuPose(r: KaijuRig, pose: KaijuPose) {
  if (r.pose === pose) return;
  const to = r.actions[pose];
  to.reset().play();
  r.actions[r.pose].crossFadeTo(to, 0.25, false);
  r.pose = pose;
}

/** 收掉一隻（只放自己的背鰭材質；幾何、身體材質是模板的） */
export function dropKaiju(r: KaijuRig) {
  r.mixer.stopAllAction();
  r.root.removeFromParent();
  r.glow.dispose();
}

// 光束吐息（熔岩橘，外層半透明、內層亮芯）：從 from 拉到 to；別人變身時照他送的終點畫
export function makeBeam(): THREE.Group {
  const g = new THREE.Group();
  const geo = new THREE.CylinderGeometry(1, 1, 1, 10, 1, true);
  geo.translate(0, 0.5, 0);
  geo.rotateX(Math.PI / 2); // 沿 +z 長
  const outer = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: '#ff6a00', transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false }));
  outer.scale.set(0.8, 0.8, 1);
  const core = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: '#fff3b0', transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false }));
  core.scale.set(0.3, 0.3, 1);
  g.add(outer, core);
  g.visible = false;
  return g;
}

export function placeBeam(beam: THREE.Group, from: THREE.Vector3, to: THREE.Vector3, t: number) {
  const len = from.distanceTo(to);
  beam.visible = len > 0.01;
  beam.position.copy(from);
  beam.lookAt(to);
  const wob = 1 + Math.sin(t * 40) * 0.12; // 光束粗細一直抖，看起來在噴
  beam.children.forEach((c, i) => c.scale.set((i ? 0.3 : 0.8) * wob, (i ? 0.3 : 0.8) * wob, len));
}

export function disposeBeam(beam: THREE.Group) {
  beam.removeFromParent();
  const [outer, core] = beam.children as THREE.Mesh[];
  outer!.geometry.dispose();
  (outer!.material as THREE.Material).dispose();
  (core!.material as THREE.Material).dispose();
}
