// 自行車道上散步的人畫出來（S159）：居民同一套 Kenney 角色（resKit 複製骨架，骨架、幾何、材質跟模板共用不釋放），
// 位置照 strollers.ts 的排程；被連按鈴時停下來、讓到路邊、轉身看按鈴的人，看完 BACK_SECONDS 走回排程。
import * as THREE from 'three';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';
import type { Beach } from './beach';
import type { Bikeway } from './bikeway';
import type { CharacterKit } from './springHost';
import { STUN_SECONDS, asideOf, BUMP_SECONDS, DODGE_SECONDS, LOOK_SECONDS, lookBlend, REACT_RANGE, shouldDodge, strollerAt, strollersFor, type StrollerSpec } from './strollers';
import type { Point } from './walk';

interface Walker {
  spec: StrollerSpec;
  root: THREE.Object3D;
  mixer: THREE.AnimationMixer;
  walk: THREE.AnimationAction;
  idle: THREE.AnimationAction | null;
  down: THREE.AnimationAction | null; // 跌倒（模型的 die：倒下去停在最後一格）
  pose: 'walk' | 'idle' | 'down';
  downAt: number | null; // 被撞倒的時間（Date.now 秒）
  look: { at: number; hold: number; stop: Point; face: number | null } | null; // 反應：停在 stop、face 是轉身看的方向（null 照原本朝向）
  shown: Point & { heading: number };
}

const lerpAngle = (a: number, b: number, k: number) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * k;

export class StrollerView {
  readonly root = new THREE.Group();
  private walkers: Walker[] = [];
  private clock = 0; // 上次 update 的時間（Date.now 秒）：反應都照它記，呼叫的人不用（也不能）自己給時間
  constructor(private w: Bikeway, private beach: Pick<Beach, 'out' | 'sand'>, kit: CharacterKit[]) {
    strollersFor(w).forEach((spec, i) => {
      const k = kit[(i * 7 + 3) % kit.length]!;
      const root = cloneSkinned(k.scene);
      root.scale.setScalar(k.scale);
      root.traverse((o) => (o.castShadow = false)); // 圓影另外畫（S135：會動的不投大陰影）
      const mixer = new THREE.AnimationMixer(root);
      const walkClip = THREE.AnimationClip.findByName(k.clips, 'walk');
      const idleClip = THREE.AnimationClip.findByName(k.clips, 'idle');
      if (!walkClip) return;
      const walk = mixer.clipAction(walkClip);
      walk.play();
      const idle = idleClip ? mixer.clipAction(idleClip) : null;
      const dieClip = THREE.AnimationClip.findByName(k.clips, 'die');
      const down = dieClip ? mixer.clipAction(dieClip) : null;
      if (down) {
        down.setLoop(THREE.LoopOnce, 1);
        down.clampWhenFinished = true;
      }
      mixer.update(i * 0.31);
      this.root.add(root);
      this.walkers.push({ spec, root, mixer, walk, idle, down, pose: 'walk', downAt: null, look: null, shown: strollerAt(spec, w, beach, 0) });
    });
  }

  /** 有人按一下鈴：他前方 DODGE_RANGE 內的人往路邊讓（已經在看他的不打斷）。 */
  dodge(from: Point & { heading: number }) {
    const now = this.clock;
    for (const wk of this.walkers) {
      if (wk.look?.face != null || !shouldDodge(wk.shown, from)) continue;
      wk.look = { at: now, hold: DODGE_SECONDS, stop: asideOf(wk.shown, this.w, this.beach), face: null };
    }
  }

  /** 有人在 from 連按鈴：REACT_RANGE 內的人讓到路邊、轉身看他（回傳轉頭的人的編號，給頭上冒驚嘆號）。 */
  startle(from: Point): number[] {
    const now = this.clock;
    const hit: number[] = [];
    this.walkers.forEach((wk, i) => {
      const p = wk.shown;
      if (Math.hypot(p.x - from.x, p.z - from.z) > REACT_RANGE) return;
      const stop = asideOf(p, this.w, this.beach);
      wk.look = { at: now, hold: LOOK_SECONDS, stop, face: Math.atan2(from.x - stop.x, from.z - stop.z) };
      hit.push(i);
    });
    return hit;
  }

  /** 被腳踏車、滑板車撞倒（S159 使用者決定）：原地跌倒 STUN_SECONDS 再站起來走回車道（不受傷）。 */
  knock(i: number) {
    const wk = this.walkers[i];
    if (!wk) return;
    wk.downAt = this.clock;
    wk.look = { at: this.clock, hold: STUN_SECONDS, stop: { x: wk.shown.x, z: wk.shown.z }, face: wk.shown.heading };
  }

  /** 被車撞開（S159）：第 i 個人推到 to、停 BUMP_SECONDS 再走回去（在看人的照樣看）。 */
  bump(i: number, to: Point) {
    const now = this.clock;
    const wk = this.walkers[i];
    if (!wk) return;
    wk.shown.x = to.x;
    wk.shown.z = to.z;
    wk.look = { at: now, hold: Math.max(BUMP_SECONDS, wk.look ? wk.look.hold - (now - wk.look.at) : 0), stop: { ...to }, face: wk.look?.face ?? null };
  }

  /** 每格：照排程走；在看的人停在路邊面向按鈴的人，看完慢慢混回排程。animDt 是場景照距離降頻的動畫時間。 */
  update(now: number, dt: number, groundAt: (p: Point) => number, animDt: (owner: object, at: Point, dt: number) => number) {
    this.clock = now;
    const k = Math.min(1, dt * 6);
    for (const wk of this.walkers) {
      const sched = strollerAt(wk.spec, this.w, this.beach, now);
      const blend = wk.look ? lookBlend(wk.look.at, now, wk.look.hold) : null;
      if (wk.look && blend === null) wk.look = null;
      let target = sched;
      if (wk.look && blend !== null) {
        const st = wk.look.stop;
        // 走到路邊的途中面向路邊、到了照 face（閃開的照原本朝向），回去時面向排程那點
        const toStop = Math.atan2(st.x - wk.shown.x, st.z - wk.shown.z);
        const arrived = Math.hypot(st.x - wk.shown.x, st.z - wk.shown.z) < 0.08;
        const heading = blend > 0 ? sched.heading : arrived ? (wk.look.face ?? wk.shown.heading) : toStop;
        target = { x: st.x + (sched.x - st.x) * blend, z: st.z + (sched.z - st.z) * blend, heading };
      }
      const s = wk.shown;
      s.x += (target.x - s.x) * k;
      s.z += (target.z - s.z) * k;
      s.heading = lerpAngle(s.heading, target.heading, k);
      if (wk.downAt !== null && now - wk.downAt >= STUN_SECONDS) wk.downAt = null;
      const pose = wk.downAt !== null && wk.down ? 'down' : wk.look && blend === 0 && Math.hypot(target.x - s.x, target.z - s.z) < 0.08 ? 'idle' : 'walk';
      const act = { walk: wk.walk, idle: wk.idle, down: wk.down };
      const to = act[pose];
      const from = act[wk.pose];
      if (pose !== wk.pose && to && from) {
        to.reset().play().crossFadeFrom(from, pose === 'down' ? 0.1 : 0.35, false); // 站起來交叉淡回去
        wk.pose = pose;
      }
      wk.root.position.set(s.x, groundAt(s), s.z);
      wk.root.rotation.y = s.heading;
      wk.mixer.update(animDt(wk, s, dt));
    }
  }

  /** 第 i 個人頭頂上方（驚嘆號用）。 */
  head(i: number, top: number): THREE.Vector3 | null {
    const wk = this.walkers[i];
    return wk ? new THREE.Vector3(wk.shown.x, wk.root.position.y + top, wk.shown.z) : null;
  }

  /** 圓影、撞人用：每個人畫出來的位置。 */
  positions(): Point[] {
    return this.walkers.map((wk) => wk.shown);
  }

  dispose() {
    for (const wk of this.walkers) {
      wk.mixer.stopAllAction();
      wk.root.traverse((o) => o instanceof THREE.SkinnedMesh && o.skeleton.dispose());
    }
    this.walkers = [];
    this.root.removeFromParent();
  }
}
