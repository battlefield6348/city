import * as THREE from 'three';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';

// 調查兵團叫的馬（S197）：Quaternius「Horse」（CC0，public/models/poly-pizza/horse.glb），有骨架與 Idle／Walk／Gallop 動作。
// 不進車的 InstancedMesh（carKit 沒有 horse）：每匹一個骨架複製品，照速度換動作。
export const HORSE_LENGTH = 0.7; // 鼻子到尾巴約 2.6 公尺（1 單位約 3.75 公尺）
export const HORSE_SEAT = 0.38; // 騎士腳底（坐姿原點，屁股差不多在這）離地多高：馬背約在馬高（0.6）的 6 成多（2026-11-26 使用者：人沒騎在馬背上，原本 0.27 陷在馬身裡）
const WALK_MAX = 1.6; // 比這快就改跑（場景單位／秒）
const FADE = 0.25;

export interface HorseKit { scene: THREE.Object3D; clips: THREE.AnimationClip[] }
export interface HorseRig { root: THREE.Object3D; mixer: THREE.AnimationMixer; actions: Record<'idle' | 'walk' | 'gallop', THREE.AnimationAction>; pose: 'idle' | 'walk' | 'gallop' }

/** 載好的 glTF 轉成模板：頭（Head 骨頭）轉到 +z、鼻子到尾巴縮到 HORSE_LENGTH、腳底在 y = 0、中心在原點。 */
export function horseKit(g: { scene: THREE.Object3D; animations: THREE.AnimationClip[] }): HorseKit {
  const pivot = new THREE.Group();
  pivot.add(g.scene);
  const root = new THREE.Group();
  root.add(pivot);
  const measure = () => { root.updateMatrixWorld(true); return new THREE.Box3().setFromObject(root, true); };
  let box = measure();
  const center = box.getCenter(new THREE.Vector3());
  const head = g.scene.getObjectByName('Head')?.getWorldPosition(new THREE.Vector3()) ?? center.clone().setZ(box.max.z);
  pivot.rotation.y = -Math.atan2(head.x - center.x, head.z - center.z); // 頭轉到 +z
  box = measure();
  const size = box.getSize(new THREE.Vector3());
  pivot.scale.setScalar(HORSE_LENGTH / Math.max(size.z, 1e-6));
  box = measure();
  const c = box.getCenter(new THREE.Vector3());
  pivot.position.set(-c.x, -box.min.y, -c.z);
  root.traverse((o) => { if (o instanceof THREE.Mesh) o.castShadow = true; });
  return { scene: root, clips: g.animations };
}

export function makeHorse(kit: HorseKit): HorseRig {
  const root = cloneSkinned(kit.scene);
  const mixer = new THREE.AnimationMixer(root);
  const clip = (name: string) => mixer.clipAction(THREE.AnimationClip.findByName(kit.clips, name) ?? kit.clips[0]!);
  const actions = { idle: clip('Idle'), walk: clip('Walk'), gallop: clip('Gallop') };
  actions.idle.play();
  return { root, mixer, actions, pose: 'idle' };
}

/** 照速度（場景單位／秒）換待機、走、跑，動作快慢跟著速度。 */
export function poseHorse(h: HorseRig, speed: number, dt: number) {
  const v = Math.abs(speed);
  const pose = v < 0.15 ? 'idle' : v < WALK_MAX ? 'walk' : 'gallop';
  if (pose !== h.pose) {
    const next = h.actions[pose];
    next.reset().play();
    h.actions[h.pose].crossFadeTo(next, FADE, false);
    h.pose = pose;
  }
  if (pose === 'walk') h.actions.walk.timeScale = THREE.MathUtils.clamp(v / 0.9, 0.5, 1.8);
  if (pose === 'gallop') h.actions.gallop.timeScale = THREE.MathUtils.clamp(v / 4, 0.7, 1.6);
  h.mixer.update(dt);
}

/** 收掉一匹：幾何材質跟模板共用（不釋放），只放骨架。 */
export function dropHorse(h: HorseRig) {
  h.mixer.stopAllAction();
  h.root.parent?.remove(h.root);
  h.root.traverse((o) => { if (o instanceof THREE.SkinnedMesh) o.skeleton.dispose(); });
}
