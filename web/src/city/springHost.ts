import * as THREE from 'three';
import { releaseCanvasMaps } from './staleMaterials';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { dressNpc } from './npcModel';
import type { Point } from './walk';

/** 居民模板（CityScene 的 resKit 一項）：Kenney Mini Characters 的骨架場景、動畫、縮放到 AVATAR_HEIGHT 的倍率。 */
export interface CharacterKit { scene: THREE.Object3D; clips: THREE.AnimationClip[]; scale: number }

const TURN_RANGE = 4; // 玩家在這距離內大姐轉頭看過來
const HEAD_MAX = 0.8; // 頭最多轉多少（弧度）；下巴靠在手上，轉太多會離開手臂
const BREATH = 0.006; // 呼吸時整個人上下起伏多少
const PLUMP = 1.12; // 身形左右加寬（圓潤一點）
// 趴在池邊的姿勢（骨頭角度，YXZ：先往前抬再往內收）：上身前傾、兩手往前交疊擱在面前的矮石上、下巴靠在手上、頭微歪
const POSE = {
  torso: new THREE.Euler(0.3, 0, 0, 'YXZ'),
  armL: new THREE.Euler(-1.78, 0.8, 0, 'YXZ'), // 扣掉上身前傾，手臂大約水平往前、擱在面前的矮石上
  armR: new THREE.Euler(-1.78, -0.8, 0, 'YXZ'),
  head: { x: -0.3, z: 0.18 },
};
const headEuler = new THREE.Euler(0, 0, 0, 'YXZ');

/**
 * 溫泉常客大姐（S122 改用 Kenney Mini Characters；S122 前是方塊、圓球拼的頭，使用者要求「不要自行拼湊」）。
 * 比照 S50-6 聖地 NPC：複製居民模板的骨架、`dressNpc('spring')`（露肩、頭上包白毛巾）。
 * 2026-11-12 起趴在池邊（`LeisureModel` 放在池緣內側、面向池外）：idle 播完每格用 `POSE` 蓋掉骨頭角度，
 * 靠近時頭照樣轉過來（只轉 head、角度收小）、呼吸輕晃；依使用者要求沒有對白、名牌、語音。
 * 骨架與身體幾何材質是自己複製的，`dispose` 放掉；頭的幾何材質跟居民模板共用，不放。
 */
export class SpringHost {
  readonly root: THREE.Object3D;
  private mixer: THREE.AnimationMixer;
  private bones: { torso: THREE.Object3D; armL: THREE.Object3D; armR: THREE.Object3D; head: THREE.Object3D } | null;
  private headYaw = 0;
  private last: number | null = null;
  constructor(kit: CharacterKit, private at: { x: number; y: number; z: number; heading: number }) {
    this.root = cloneSkinned(kit.scene);
    this.root.scale.set(kit.scale * PLUMP, kit.scale, kit.scale * PLUMP);
    dressNpc(this.root, 'spring');
    this.root.position.set(at.x, at.y, at.z);
    this.root.rotation.y = at.heading;
    this.mixer = new THREE.AnimationMixer(this.root);
    const idle = THREE.AnimationClip.findByName(kit.clips, 'idle');
    if (idle) this.mixer.clipAction(idle).play();
    const get = (n: string) => this.root.getObjectByName(n);
    const [torso, armL, armR, head] = ['torso', 'arm-left', 'arm-right', 'head'].map(get);
    this.bones = torso && armL && armR && head ? { torso, armL, armR, head } : null;
  }
  update(t: number, player?: Point) {
    const dt = this.last === null ? 0 : Math.min(0.1, t - this.last);
    this.last = t;
    this.mixer.update(dt);
    this.root.position.y = this.at.y + Math.sin(t * 1.25) * BREATH;
    // 只在近處轉頭迎人，不會在俯瞰時一直對著鏡頭
    let want = 0;
    if (player && Math.hypot(player.x - this.at.x, player.z - this.at.z) < TURN_RANGE) {
      const d = Math.atan2(player.x - this.at.x, player.z - this.at.z) - this.at.heading;
      want = THREE.MathUtils.clamp(Math.atan2(Math.sin(d), Math.cos(d)), -HEAD_MAX, HEAD_MAX);
    }
    this.headYaw += (want - this.headYaw) * Math.min(1, dt * 4);
    const b = this.bones;
    if (!b) return;
    b.torso.quaternion.setFromEuler(POSE.torso);
    b.armL.quaternion.setFromEuler(POSE.armL);
    b.armR.quaternion.setFromEuler(POSE.armR);
    b.head.quaternion.setFromEuler(headEuler.set(POSE.head.x, this.headYaw, POSE.head.z + Math.sin(t * 0.65) * 0.04));
  }
  dispose() {
    this.mixer.stopAllAction();
    this.root.parent?.remove(this.root);
    this.root.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return;
      if (o instanceof THREE.SkinnedMesh) o.skeleton.dispose();
      if (o.name.startsWith('head-mesh')) return; // 頭的幾何、材質與居民模板共用
      o.geometry.dispose();
      releaseCanvasMaps(o.material);
    });
  }
}
