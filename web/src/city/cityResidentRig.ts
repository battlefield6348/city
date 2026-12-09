import * as THREE from 'three';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { type ResidentState } from './residents';

type ResClip = 'walk' | 'run' | 'idle' | 'death';

const RES_CLIPS: Record<ResClip, string> = { walk: 'walk', run: 'sprint', idle: 'idle', death: 'die' };

export const RES_POSE: Record<ResidentState, ResClip> = { walk: 'walk', back: 'walk', idle: 'idle', flee: 'run', down: 'death' };

export type ResKit = { scene: THREE.Object3D; clips: THREE.AnimationClip[]; scale: number }[];

export interface ResRig {
  restoreOutfit?: () => void;
  root: THREE.Object3D;
  mixer: THREE.AnimationMixer;
  actions: Record<ResClip, THREE.AnimationAction>;
  pose: ResClip;
  model: number;
  shown: { x: number; z: number; heading: number };
}

// 一個居民：骨架照模板複製（幾何、材質共用，不能釋放），縮到 AVATAR_HEIGHT、投影子
export function makeResRig(kit: ResKit[number], model: number, at: { x: number; z: number; heading: number }): ResRig {
  const root = cloneSkinned(kit.scene);
  root.scale.setScalar(kit.scale);
  root.userData.scale = kit.scale; // UFO 抓人會縮放，放回時照這個（模型原始尺寸是巨人）
  root.traverse((o) => (o.castShadow = o instanceof THREE.Mesh));
  const mixer = new THREE.AnimationMixer(root);
  const actions = Object.fromEntries(
    (Object.keys(RES_CLIPS) as ResClip[]).map((k) => [k, mixer.clipAction(THREE.AnimationClip.findByName(kit.clips, RES_CLIPS[k])!)])
  ) as Record<ResClip, THREE.AnimationAction>;
  actions.death.setLoop(THREE.LoopOnce, 1);
  actions.death.clampWhenFinished = true;
  actions.walk.play();
  return { root, mixer, actions, pose: 'walk', model, shown: { ...at } };
}
