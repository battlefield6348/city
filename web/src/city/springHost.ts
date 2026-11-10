import * as THREE from 'three';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { dressNpc } from './npcModel';
import type { Point } from './walk';

/** 居民模板（CityScene 的 resKit 一項）：Kenney Mini Characters 的骨架場景、動畫、縮放到 AVATAR_HEIGHT 的倍率。 */
export interface CharacterKit { scene: THREE.Object3D; clips: THREE.AnimationClip[]; scale: number }

const TURN_RANGE = 4; // 玩家在這距離內大姐轉頭看過來
const HEAD_MAX = 1.1; // 頭最多轉多少（弧度），再多就像貓頭鷹
const BREATH = 0.006; // 呼吸時整個人上下起伏多少

/**
 * 溫泉常客大姐（S122 改用 Kenney Mini Characters；S122 前是方塊、圓球拼的頭，使用者要求「不要自行拼湊」）。
 * 比照 S50-6 聖地 NPC：複製居民模板的骨架、`dressNpc` 換成米白浴巾色，站在池底只露頭肩、播 idle。
 * 靠近時轉頭（只轉 head 骨頭）、呼吸輕晃；依使用者要求沒有對白、名牌、語音。頭上的摺毛巾沒有現成模型，先不放。
 * 骨架與身體幾何材質是自己複製的，`dispose` 放掉；頭的幾何材質跟居民模板共用，不放。
 */
export class SpringHost {
  readonly root: THREE.Object3D;
  private mixer: THREE.AnimationMixer;
  private head: THREE.Object3D | null;
  private headRest: THREE.Quaternion | null;
  private headYaw = 0;
  private last: number | null = null;
  constructor(kit: CharacterKit, private at: { x: number; y: number; z: number; heading: number }) {
    this.root = cloneSkinned(kit.scene);
    this.root.scale.setScalar(kit.scale);
    dressNpc(this.root, 'spring');
    this.root.position.set(at.x, at.y, at.z);
    this.root.rotation.y = at.heading;
    this.mixer = new THREE.AnimationMixer(this.root);
    const idle = THREE.AnimationClip.findByName(kit.clips, 'idle');
    if (idle) this.mixer.clipAction(idle).play();
    this.head = this.root.getObjectByName('head') ?? null;
    // idle 沒動到頭的話每格先放回原本的姿勢，不然 rotateY 會一直疊上去
    this.headRest = this.head && !idle?.tracks.some((t) => t.name.startsWith('head.')) ? this.head.quaternion.clone() : null;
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
    if (!this.head) return;
    if (this.headRest) this.head.quaternion.copy(this.headRest);
    this.head.rotateY(this.headYaw);
    this.head.rotateZ(Math.sin(t * 0.65) * 0.05); // 輕輕晃頭
  }
  dispose() {
    this.mixer.stopAllAction();
    this.root.parent?.remove(this.root);
    this.root.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return;
      if (o instanceof THREE.SkinnedMesh) o.skeleton.dispose();
      if (o.name.startsWith('head-mesh')) return; // 頭的幾何、材質與居民模板共用
      o.geometry.dispose();
      (o.material as THREE.Material).dispose();
    });
  }
}
