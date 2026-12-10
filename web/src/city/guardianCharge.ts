// 召喚守護靈（守護靈衝鋒）的畫面與判定：發光的貓頭鷹守護靈從胸口飛出、自己追最近的魔法兵，
// 撞到一個就轉向附近下一個（每個只撞一次），飛滿 MUSOU_OWL_RANGE 或撞牆散成光霧；附近沒有魔法兵就往準心直飛。
// 貓頭鷹沿用魔法城的「Flying Owl」模型（magicModel.ts 載的原件，幾何共用、不在這裡釋放），換成銀藍色疊加發光的材質。
// 只在本機畫，別人看不到（命中照 hitCop 的結果同步）。
import * as THREE from 'three';
import type { MagicKit } from './magicModel';
import type { SpellFx } from './spellView';
import { MUSOU_OWL_CHAIN, MUSOU_OWL_RADIUS, MUSOU_OWL_RANGE, MUSOU_OWL_SPEED } from './magicGuards';

type V3 = { x: number; y: number; z: number };
export interface GuardianTarget { id: number; x: number; y: number; z: number }
/** 這段路有沒有被建築擋住：回擋住的距離，沒有回 null。 */
type Wall = (from: V3, dir: V3, far: number) => number | null;

const OWL_SPAN = 1.6; // 翼展（世界單位），比城裡飛的貓頭鷹大很多
const GHOST = '#bfe6ff';
const TRAIL_EVERY = 0.04; // 每隔幾秒在身後留一團光霧
const CHEST = 0.22;
const TURN = 7; // 追目標時每秒轉向的力道（越大轉越急）

interface Owl {
  obj: THREE.Object3D;
  mixer: THREE.AnimationMixer | null;
  pos: THREE.Vector3;
  dir: THREE.Vector3;
  flown: number;
  trailIn: number;
  hit: Set<number>;
  lock: number | null;
}

const chest = (t: GuardianTarget) => new THREE.Vector3(t.x, t.y + CHEST, t.z);

export class GuardianCharge {
  private owls: Owl[] = [];
  private ghost = new THREE.MeshBasicMaterial({ color: GHOST, transparent: true, opacity: 0.85, depthWrite: false, blending: THREE.AdditiveBlending });
  private span = 1;

  constructor(
    private scene: THREE.Scene,
    private kit: MagicKit['owl'],
    private fx: SpellFx,
  ) {
    if (kit) {
      kit.scene.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(kit.scene);
      this.span = Math.max(1e-6, box.max.x - box.min.x);
    }
  }

  /** 從 from 放出一隻：range 內看得到、還沒被別隻鎖定的最近魔法兵優先（都被鎖了就照樣挑最近的），沒有就往 fallback 方向直飛。 */
  launch(from: V3, fallback: V3, targets: GuardianTarget[], wall: Wall) {
    const pos = new THREE.Vector3(from.x, from.y, from.z);
    const taken = new Set(this.owls.map((o) => o.lock));
    const lock = this.nearest(pos, targets, MUSOU_OWL_RANGE, new Set(), wall, taken) ?? this.nearest(pos, targets, MUSOU_OWL_RANGE, new Set(), wall);
    const t = targets.find((x) => x.id === lock);
    const d = (t ? chest(t).sub(pos) : new THREE.Vector3(fallback.x, fallback.y, fallback.z)).normalize();
    const obj = new THREE.Group();
    let mixer: THREE.AnimationMixer | null = null;
    if (this.kit) {
      const body = this.kit.scene.clone(true);
      body.scale.setScalar(OWL_SPAN / this.span);
      body.traverse((o) => {
        if (o instanceof THREE.Mesh) o.material = this.ghost;
        o.frustumCulled = false;
      });
      obj.add(body);
      if (this.kit.clip) {
        mixer = new THREE.AnimationMixer(body);
        mixer.clipAction(this.kit.clip).setEffectiveTimeScale(2.2).play(); // 衝鋒時拍得急
      }
    }
    obj.position.copy(pos);
    obj.lookAt(pos.clone().add(d)); // 模型正面是 +z
    this.scene.add(obj);
    this.owls.push({ obj, mixer, pos, dir: d, flown: 0, trailIn: 0, hit: new Set(), lock });
    this.fx.spark(pos, GHOST, 40, 2.2, { life: 0.6, gravity: 0, size: 0.14 }); // 杖尖爆出一團光霧
    this.fx.spark(pos, '#ffffff', 16, 1.2, { life: 0.4, gravity: 0, size: 0.08 });
  }

  /** 每格：追鎖定的目標（不見了就換附近下一個）、貼著地面不鑽進去、撞牆就散掉；沿路離身體 MUSOU_OWL_RADIUS 內的目標各打一次。 */
  update(dt: number, targets: GuardianTarget[], hit: (id: number) => void, floor: (p: V3) => number, wall: Wall) {
    this.owls = this.owls.filter((o) => {
      o.mixer?.update(dt);
      let t = targets.find((x) => x.id === o.lock);
      if (!t && o.lock !== null) {
        o.lock = this.nearest(o.pos, targets, MUSOU_OWL_CHAIN, o.hit, wall);
        t = targets.find((x) => x.id === o.lock);
      }
      if (t) o.dir.lerp(chest(t).sub(o.pos).normalize(), Math.min(1, TURN * dt)).normalize();
      const step = Math.min(MUSOU_OWL_SPEED * dt, MUSOU_OWL_RANGE - o.flown);
      const blockedAt = wall(o.pos, o.dir, step);
      const move = blockedAt ?? step;
      const prev = o.pos.clone();
      o.pos.addScaledVector(o.dir, move);
      o.pos.y = Math.max(o.pos.y, floor(o.pos) + 0.3);
      o.flown += move;
      for (const x of targets) {
        if (o.hit.has(x.id) || segmentDistance(prev, o.pos, chest(x)) > MUSOU_OWL_RADIUS) continue;
        o.hit.add(x.id);
        hit(x.id);
        this.fx.spark(chest(x), GHOST, 24, 2.6, { life: 0.5, size: 0.1 });
        if (x.id === o.lock) o.lock = this.nearest(o.pos, targets, MUSOU_OWL_CHAIN, o.hit, wall); // 撞倒一個就轉向附近下一個
      }
      o.obj.position.copy(o.pos);
      o.obj.lookAt(o.pos.clone().add(o.dir));
      o.trailIn -= dt;
      if (o.trailIn <= 0) {
        o.trailIn = TRAIL_EVERY;
        this.fx.spark(o.pos, GHOST, 6, 0.4, { life: 0.9, gravity: -0.3, spread: 0.25, size: 0.16 });
      }
      if (blockedAt === null && o.flown < MUSOU_OWL_RANGE) return true;
      this.fx.spark(o.pos, GHOST, 50, 3, { life: 0.8, gravity: 0.5, size: 0.14 }); // 撞牆或飛到底：散成光霧
      this.fx.flash(o.pos, 'tap', GHOST, 1.6);
      this.drop(o);
      return false;
    });
  }

  /** from 附近 reach 內、沒被建築擋住、不在 skip 與 taken 裡的最近目標。 */
  private nearest(from: THREE.Vector3, targets: GuardianTarget[], reach: number, skip: Set<number>, wall: Wall, taken: Set<number | null> = new Set()) {
    let best: number | null = null;
    let bestD = reach;
    for (const t of targets) {
      if (skip.has(t.id) || taken.has(t.id)) continue;
      const to = chest(t).sub(from);
      const d = to.length();
      if (d >= bestD || (d > 0.01 && wall(from, to.normalize(), d) !== null)) continue;
      [best, bestD] = [t.id, d];
    }
    return best;
  }

  private drop(o: Owl) {
    o.mixer?.stopAllAction();
    o.obj.removeFromParent(); // 幾何是原件共用的，材質是 this.ghost，都不在這裡放
  }

  dispose() {
    for (const o of this.owls) this.drop(o);
    this.owls = [];
    this.ghost.dispose();
  }
}

/** 點 p 到線段 ab 的距離。 */
function segmentDistance(a: V3, b: V3, p: V3) {
  const abx = b.x - a.x, aby = b.y - a.y, abz = b.z - a.z;
  const len2 = abx * abx + aby * aby + abz * abz;
  const t = len2 > 0 ? Math.max(0, Math.min(1, ((p.x - a.x) * abx + (p.y - a.y) * aby + (p.z - a.z) * abz) / len2)) : 0;
  return Math.hypot(a.x + abx * t - p.x, a.y + aby * t - p.y, a.z + abz * t - p.z);
}
