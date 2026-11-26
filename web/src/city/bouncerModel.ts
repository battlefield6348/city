import * as THREE from 'three';
import { CSS2DObject } from 'three/examples/jsm/renderers/CSS2DRenderer.js';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { BOUNCER_LOOK, pushAt, STEP_IN } from './bouncer';
import { dressNpc } from './npcModel';
import { releaseCanvasMaps } from './staleMaterials';
import type { CharacterKit } from './springHost';
import type { Point } from './walk';

// 骨頭角度（YXZ，同溫泉大姐的 POSE）。Kenney Mini Characters 的手臂是一整隻、不會彎，
// 抱胸＝兩手往前上抬、往內交叉疊在胸前；交握＝兩手垂在前面往內收、手在腹前碰在一起
type Arms = { l: [number, number, number]; r: [number, number, number]; lean?: number };
const STANCE: Record<'cross' | 'clasp', Arms> = {
  cross: { l: [-1.32, 0.82, 0], r: [-1.18, -0.86, 0] },
  clasp: { l: [-0.42, 0.25, 0.38], r: [-0.42, -0.25, -0.38] },
};
// 偶爾的小動作：整理袖口、推墨鏡、手扶耳麥（只有戴耳麥的會扶）
const FIDGET: Record<'cuff' | 'glasses' | 'ear', Arms> = {
  cuff: { l: [-0.95, 0.95, 0], r: [-1.05, -0.55, 0] },
  glasses: { l: [-1.32, 0.82, 0], r: [-2.55, -0.55, 0], lean: -0.03 },
  ear: { l: [-0.42, 0.25, 0.38], r: [-2.75, 0.05, -0.15] },
};
const SHOVE: Arms = { l: [-1.5, -0.2, 0], r: [-1.5, 0.2, 0], lean: 0.22 };
const FIDGET_EVERY = [6.5, 9.5]; // 每隔幾秒做一次小動作（兩個人錯開）
const FIDGET_SECONDS = 1.8;
const HEAD_MAX = 1.1;
const BUBBLE_SECONDS = 3.2;

const mix = (a: number, b: number, k: number) => a + (b - a) * k;
const euler = new THREE.Euler(0, 0, 0, 'YXZ');

/**
 * 夜店門口的一位保鏢（S195）：居民同一套 Kenney 角色（照 `CharacterKit` 複製骨架）、`dressNpc` 換黑西裝墨鏡；
 * 左邊壯碩抱胸、右邊戴耳麥雙手交握，髮型臉型照用的角色不同。待機：呼吸、重心左右換、轉頭張望、偶爾小動作，
 * 玩家靠近轉頭盯著看；`shove(秒)` 播推人那段（轉向玩家、往前跨、兩手推出去再退回原位）。
 * 骨架與身體幾何材質是自己複製的，`dispose` 放掉；頭的幾何材質跟居民模板共用，不放。
 */
export class BouncerView {
  readonly root: THREE.Object3D;
  private mixer: THREE.AnimationMixer;
  private bones: { torso: THREE.Object3D; armL: THREE.Object3D; armR: THREE.Object3D; head: THREE.Object3D } | null;
  private headYaw = 0;
  private bodyYaw = 0;
  private stance: 'cross' | 'clasp';
  private fidgets: Array<keyof typeof FIDGET>;
  private seed: number;
  private bubble: CSS2DObject;
  private bubbleEl: HTMLDivElement;
  private bubbleUntil = 0;
  constructor(kit: CharacterKit, readonly post: Point & { heading: number }, readonly side: 0 | 1) {
    this.root = cloneSkinned(kit.scene);
    const burly = side === 0;
    this.root.scale.set(kit.scale * (burly ? 1.17 : 1.03), kit.scale * (burly ? 1.04 : 1.08), kit.scale * (burly ? 1.15 : 1.02));
    dressNpc(this.root, burly ? 'bouncer' : 'bouncer-ear');
    this.stance = burly ? 'cross' : 'clasp';
    this.fidgets = burly ? ['glasses', 'cuff'] : ['ear', 'cuff', 'glasses'];
    this.seed = side * 3.7 + 1.3;
    this.root.position.set(post.x, 0, post.z);
    this.root.rotation.y = post.heading;
    this.mixer = new THREE.AnimationMixer(this.root);
    const idle = THREE.AnimationClip.findByName(kit.clips, 'idle');
    if (idle) {
      const a = this.mixer.clipAction(idle);
      a.play();
      a.time = side * 0.9; // 兩個人的呼吸不同步
    }
    const get = (n: string) => this.root.getObjectByName(n);
    const [torso, armL, armR, head] = ['torso', 'arm-left', 'arm-right', 'head'].map(get);
    this.bones = torso && armL && armR && head ? { torso, armL, armR, head } : null;
    // 台詞泡泡：同玩家聊天泡泡的錨點與樣式（CityView 不加 scoped 的 .city-bubble）
    const anchor = document.createElement('div');
    anchor.className = 'city-bubble-anchor';
    this.bubbleEl = document.createElement('div');
    this.bubbleEl.className = 'city-bubble';
    this.bubbleEl.hidden = true;
    anchor.append(this.bubbleEl);
    this.bubble = new CSS2DObject(anchor);
    // 模型座標（root 有縮放）：照模型原本的身高放在頭頂上方一點（2026-11-26 使用者截圖：原本寫死 2.05 飄在二樓窗邊）
    const tall = new THREE.Box3().setFromObject(kit.scene).getSize(new THREE.Vector3()).y;
    this.bubble.position.set(0, tall * 1.04, 0);
    this.root.add(this.bubble);
  }

  say(text: string, now: number) {
    this.bubbleEl.textContent = text;
    this.bubbleEl.hidden = false;
    this.bubbleUntil = now + BUBBLE_SECONDS;
  }

  /**
   * 每格：t 是秒（performance.now）、y 是門口地面高、player 是看得到的玩家（null＝不轉頭）；
   * push 是正在推的那段 { 秒, 玩家起點 }（null＝待機）。
   */
  update(t: number, dt: number, y: number, player: Point | null, push: { age: number; at: Point } | null) {
    this.mixer.update(dt);
    if (t > this.bubbleUntil) this.bubbleEl.hidden = true;
    const p = this.post;
    const s = push ? pushAt(push.age) : null;
    // 推的時候轉向玩家、往前跨一步；平常站原位，重心左右換一點
    let wantBody = 0;
    let target = player;
    if (s && push) {
      const d = Math.atan2(push.at.x - p.x, push.at.z - p.z) - p.heading;
      wantBody = Math.atan2(Math.sin(d), Math.cos(d)) * s.turn;
      target = push.at;
    }
    this.bodyYaw += (wantBody - this.bodyYaw) * Math.min(1, dt * 10);
    const h = p.heading + this.bodyYaw;
    const step = s ? s.step * STEP_IN : 0;
    const sway = Math.sin(t * 0.45 + this.seed) * 0.012;
    this.root.position.set(p.x + Math.sin(h) * step + Math.cos(p.heading) * sway, y + Math.sin(t * 1.3 + this.seed) * 0.004, p.z + Math.cos(h) * step - Math.sin(p.heading) * sway);
    this.root.rotation.set(0, h, Math.sin(t * 0.45 + this.seed) * 0.02);
    const b = this.bones;
    if (!b) return;
    // 手：待機姿勢 → 偶爾小動作 → 推人蓋過去
    let arms: Arms = STANCE[this.stance];
    let k = 0;
    const period = FIDGET_EVERY[this.side]!;
    const phase = (t + this.seed * 2) % period;
    let fidget = FIDGET[this.fidgets[Math.floor((t + this.seed * 2) / period) % this.fidgets.length]!];
    if (phase < FIDGET_SECONDS) k = Math.sin((phase / FIDGET_SECONDS) * Math.PI);
    if (s && s.shove > 0) {
      fidget = SHOVE;
      k = s.shove;
    } else if (s) k = 0;
    arms = {
      l: arms.l.map((v, i) => mix(v, fidget.l[i]!, k)) as Arms['l'],
      r: arms.r.map((v, i) => mix(v, fidget.r[i]!, k)) as Arms['r'],
      lean: mix(arms.lean ?? 0, fidget.lean ?? 0, k),
    };
    b.torso.quaternion.setFromEuler(euler.set((arms.lean ?? 0) + Math.sin(t * 1.3 + this.seed) * 0.015, 0, 0));
    b.armL.quaternion.setFromEuler(euler.set(...arms.l));
    b.armR.quaternion.setFromEuler(euler.set(...arms.r));
    // 頭：近處盯著玩家，不然慢慢左右張望
    let want = Math.sin(t * 0.35 + this.seed) * 0.55 * Math.max(0, Math.sin(t * 0.17 + this.seed));
    if (target && Math.hypot(target.x - p.x, target.z - p.z) < BOUNCER_LOOK) {
      const d = Math.atan2(target.x - p.x, target.z - p.z) - h;
      want = THREE.MathUtils.clamp(Math.atan2(Math.sin(d), Math.cos(d)), -HEAD_MAX, HEAD_MAX);
    }
    this.headYaw += (want - this.headYaw) * Math.min(1, dt * 3);
    b.head.quaternion.setFromEuler(euler.set(-0.05, this.headYaw, 0));
  }

  dispose() {
    this.mixer.stopAllAction();
    this.bubbleEl.parentElement?.remove();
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
