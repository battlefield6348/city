// 魔法城的噬光幽影：親手擊破 WRAITH_KILLS 名魔法兵後（通緝星旁多 RED_STARS 顆紅星）才出現，
// 從玩家四周 WRAITH_SPAWN 外飄過來（別人照 wh 看得到，只畫、打不到），貼近時吸魔力、畫面變冷，魔力吸乾才扣血。
// 守護靈一撞就散；其他攻擊照 WRAITH_SOFT 打折，要打好幾下。
// 模型兩種輪流（`public/models/wraith/`）：Rising Shadow Man（切掉腿、腰部拖煙霧，往前撲的頂點變形動畫）、Mint 幽靈；
// 配色照使用者給的參考（2026-12-10：只參考配色）：近黑深藍灰半透明、暗灰藍煙霧混冷藍。打擊與吸魔力只在本機算。
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import type { SpellFx } from './spellView';

type V3 = { x: number; y: number; z: number };

export const WRAITH_KILLS = 50;
export const RED_STARS = 2;
export const WRAITH_ID = -500; // copTargets 裡的編號：WRAITH_ID − n（衛兵是 −1000 往下、警察是正的）
const ID_SPAN = 400; // 編號只在 −500～−899 之間輪，不撞衛兵
export const WRAITH_SOFT = 0.35; // 守護靈以外的傷害打幾成
const WRAITH_COUNT = 4;
const WRAITH_RESPAWN = 5; // 少了幾秒補一隻
const WRAITH_HP = 100;
const WRAITH_SPEED = 2.4;
const WRAITH_SPAWN = 16; // 從多遠冒出來
const WRAITH_HOVER = 0.35; // 飄在胸口上方多高
const WRAITH_KEEP = 0.7; // 不會貼得比這更近（不穿進身體）
export const WRAITH_DRAIN_R = 2.2; // 這距離內開始吸
export const WRAITH_DRAIN = 40; // 每隻每秒吸多少魔力（MANA_MAX 1000）
export const WRAITH_HURT = 6; // 魔力吸乾後每隻每秒扣多少血
const WRAITH_CHILL_R = 7; // 畫面從這距離開始變冷
const GHOST_HEIGHT = 1; // Mint 幽靈從頭到下擺多高
const SHADOW_LENGTH = 1.3; // Shadow Man 切掉腿後從腰到伸出去的手多長
const SHADOW_CUT_Z = -18; // Shadow Man 原始座標 z 小於這個是腿（頭在 +z、腳在 −z），整個三角形切掉
const BODY_Y = 0.24; // 目標的腳底在身體中心往下多少（射擊、近戰照站著的人算）
// 拖尾照使用者參考圖（2026-12-10：加深煙霧）：近黑的深藍灰濃煙一團團往後散、慢慢變大，中間夾一點冷藍微光
const SMOKE = '#121a22'; // 最深的那層煙
const SMOKE_MID = '#2a3a48'; // 外圍淡一點的煙
const COLD = '#8fb4d9'; // 混在煙裡的冷藍
const DARK = { dark: true, alpha: 0.75 } as const;
const TRAIL_MOVE = 0.3; // 每秒移動超過這麼多算在飄（拖煙）
const IDLE_TRAIL = 0.35; // 停著時隔多久冒一點煙
const BASE = `${import.meta.env.BASE_URL}models/`;

interface Wraith {
  id: number;
  obj: THREE.Object3D;
  pos: THREE.Vector3;
  hp: number;
  phase: number;
  trailIn: number;
  mixer: THREE.AnimationMixer | null;
  tail: THREE.Vector3 | null; // 煙從這裡拖出去（模型自己的座標：幽靈的下擺、Shadow Man 的腰部切口）
  kind: number; // KIND_GHOST／KIND_SHADOW，線上照它畫同一種
}

/** 別人的幽影（只畫，打不到）：照他送的位置靠過去、面向他。 */
interface PeerWraith extends Omit<Wraith, 'id' | 'hp'> {
  target: THREE.Vector3;
}

const KIND_GHOST = 0;
const KIND_SHADOW = 1;
/** 線上格式 wh：每隻 [x, y, z, 種類]，最多 WRAITH_COUNT 隻。 */
export type WraithWire = [number, number, number, number][];

interface Kind {
  root: THREE.Object3D;
  clip: THREE.AnimationClip | null;
  tail: THREE.Vector3 | null;
}

export class WraithSwarm {
  private list: Wraith[] = [];
  private seq = 0;
  private respawnIn = 0;
  private kinds: (Kind | undefined)[] = []; // 照 KIND_* 放，載入順序不同的電腦也對得上
  private loading = false;
  // 幽靈：白色貼圖乘深藍灰；Shadow Man：黑色頂點色，靠自發光透出一點藍，紅眼留著
  private ghostMat = new THREE.MeshLambertMaterial({ color: '#2a3644', emissive: '#0b141c', transparent: true, opacity: 0.8, depthWrite: false });
  private shadowMat = new THREE.MeshLambertMaterial({ vertexColors: true, emissive: '#101c28', transparent: true, opacity: 0.85, depthWrite: false });

  constructor(
    private scene: THREE.Scene,
    private fx: SpellFx,
  ) {}

  private load() {
    if (this.loading) return;
    this.loading = true;
    const loader = new GLTFLoader();
    loader
      .loadAsync(`${BASE}wraith/ghost.glb`)
      .then((g) => {
        g.scene.traverse((o) => {
          if (!(o instanceof THREE.Mesh)) return;
          const map = (o.material as THREE.MeshStandardMaterial).map;
          if (map && !this.ghostMat.map) this.ghostMat.map = map; // 保留眼洞與布紋的明暗
          o.material = this.ghostMat;
        });
        this.kinds[KIND_GHOST] = { root: fit(g.scene, 'y', GHOST_HEIGHT), clip: null, tail: new THREE.Vector3(0, -GHOST_HEIGHT * 0.42, -0.12) }; // 下擺、往後一點
      })
      .catch((err) => console.error('噬光幽影（幽靈）模型載入失敗', err));
    loader
      .loadAsync(`${BASE}wraith/shadow-man.glb`)
      .then((g) => {
        let tail: THREE.Vector3 | null = null;
        g.scene.traverse((o) => {
          if (!(o instanceof THREE.Mesh)) return;
          cutBelow(o.geometry, SHADOW_CUT_Z);
          o.material = this.shadowMat;
          tail = new THREE.Vector3(0, -15, SHADOW_CUT_Z); // 腰部切口中心（原始座標）
        });
        const root = fit(g.scene, 'z', SHADOW_LENGTH);
        if (tail) root.updateMatrixWorld(true), (tail = g.scene.localToWorld(tail)); // 換成 root 的座標（root 本身在原點）
        this.kinds[KIND_SHADOW] = { root, clip: g.animations[0] ?? null, tail };
      })
      .catch((err) => console.error('噬光幽影（Shadow Man）模型載入失敗', err));
  }

  /** 打得到的幽影（照 copTargets 的格式：y 是腳底）。 */
  targets() {
    return this.list.map((w) => ({ id: w.id, x: w.pos.x, y: w.pos.y - BODY_Y, z: w.pos.z }));
  }

  /**
   * 每格：active 時維持 WRAITH_COUNT 隻往 me（胸口）飄過來，不 active 就全部散掉。
   * 回 drain：在 WRAITH_DRAIN_R 內的隻數；chill：最近那隻有多近（0～1）。
   */
  update(dt: number, me: V3 | null, active: boolean) {
    if (!active || !me) {
      this.clear();
      return { drain: 0, chill: 0 };
    }
    this.load();
    if (this.kinds.some(Boolean) && this.list.length < WRAITH_COUNT && (this.respawnIn -= dt) <= 0) {
      this.respawnIn = this.list.length ? WRAITH_RESPAWN : 0.6; // 剛出現時一隻接一隻冒出來
      this.spawn(me);
    }
    let drain = 0;
    let chill = 0;
    const t = performance.now() / 1000;
    for (const w of this.list) {
      const goal = new THREE.Vector3(me.x, me.y + WRAITH_HOVER + Math.sin(t * 2 + w.phase) * 0.12, me.z);
      const to = goal.clone().sub(w.pos);
      const d = Math.hypot(to.x, to.z);
      const step = d > WRAITH_KEEP ? Math.min(WRAITH_SPEED * dt, d - WRAITH_KEEP) : 0;
      if (step) w.pos.addScaledVector(to.normalize(), step);
      else w.pos.y += (goal.y - w.pos.y) * Math.min(1, dt * 3);
      const near = Math.hypot(w.pos.x - me.x, w.pos.z - me.z);
      if (near <= WRAITH_DRAIN_R) drain++;
      chill = Math.max(chill, 1 - near / WRAITH_CHILL_R);
      this.animate(w, dt, me, step, t);
    }
    return { drain, chill: Math.max(0, chill) };
  }

  /** 擺好位置、面向 face、播動作、拖煙；step 是這格移動了多少。 */
  private animate(w: Omit<Wraith, 'id' | 'hp'>, dt: number, face: { x: number; z: number }, step: number, t: number) {
    w.obj.position.copy(w.pos);
    // 面向玩家再左右晃。不能 lookAt 完再改 rotation.z：朝向超過 ±90° 時尤拉角會拆成 x、z 各轉 π，
    // 只覆寫 z 會留下 x 的 π，整隻上下顛倒（2026-12-10 使用者截圖）
    w.obj.rotation.set(0, Math.atan2(face.x - w.pos.x, face.z - w.pos.z), Math.sin(t * 1.7 + w.phase) * 0.12);
    w.mixer?.update(dt);
    // 飄著過來時拖煙（2026-12-10 使用者：煙太多擋視線）；貼在身邊停住只冒一點（同日：停留還是要有一點煙）
    const moving = step > TRAIL_MOVE * dt;
    if ((w.trailIn -= dt) > 0) return;
    w.trailIn = moving ? 0.08 : IDLE_TRAIL;
    const at = w.tail ? w.obj.localToWorld(w.tail.clone()) : w.pos;
    this.fx.spark(at, SMOKE, moving ? 3 : 1, 0.2, { ...DARK, life: 1.1, rise: -1.3, gravity: 0.15, spread: 0.2, size: 0.3, grow: 2 });
    if (moving) this.fx.spark(at, SMOKE_MID, 1, 0.25, { ...DARK, alpha: 0.45, life: 1.3, rise: -1.3, gravity: 0.15, spread: 0.3, size: 0.4, grow: 1.8 });
    this.fx.spark(at, COLD, 1, 0.2, { life: 0.8, rise: -1.3, gravity: 0, spread: 0.2, size: 0.1 });
  }

  /** 照種類做一隻（那種還沒載好就用另一種）；載好的一種都沒有回 null。 */
  private body(want: number, pos: THREE.Vector3) {
    const kind = this.kinds[want] ? want : this.kinds.findIndex(Boolean);
    const k = this.kinds[kind];
    if (!k) return null;
    const obj = k.root.clone(true);
    obj.traverse((o) => (o.frustumCulled = false));
    let mixer: THREE.AnimationMixer | null = null;
    if (k.clip) {
      mixer = new THREE.AnimationMixer(obj);
      mixer.clipAction(k.clip).play();
      mixer.setTime(Math.random() * k.clip.duration); // 動作錯開
    }
    const root = new THREE.Group();
    root.add(obj);
    root.position.copy(pos);
    this.scene.add(root);
    this.fx.spark(pos, SMOKE, 15, 1, { ...DARK, life: 1.1, gravity: 0.3, size: 0.35, grow: 2 });
    return { obj: root as THREE.Object3D, pos, phase: Math.random() * 6, trailIn: 0, mixer, tail: k.tail, kind };
  }

  /** 送給別人的：自己的幽影在哪、哪一種（沒有回 null）。 */
  wire(): WraithWire | null {
    if (!this.list.length) return null;
    const r2 = (n: number) => Math.round(n * 100) / 100;
    return this.list.map((w) => [r2(w.pos.x), r2(w.pos.y), r2(w.pos.z), w.kind]);
  }

  private peers = new Map<number, { list: PeerWraith[]; owner: { x: number; z: number } }>();

  /** 別人送的幽影（每收到一則狀態）：數量、種類變了才增減，位置只更新目標；沒送就散掉。 */
  syncPeer(id: number, wire: WraithWire | undefined, owner: { x: number; z: number }) {
    const cur = this.peers.get(id);
    if (!wire?.length) {
      if (cur) for (const w of cur.list) this.burst(w);
      this.peers.delete(id);
      return;
    }
    this.load();
    const list = cur?.list ?? [];
    while (list.length > wire.length) this.burst(list.pop()!);
    for (let i = 0; i < wire.length; i++) {
      const [x, y, z, kind] = wire[i]!;
      const target = new THREE.Vector3(x, y, z);
      const w = list[i];
      if (w && w.kind === kind) {
        w.target.copy(target);
        continue;
      }
      if (w) this.burst(w);
      const made = this.body(kind, target.clone());
      if (!made) {
        list.length = i; // 模型還沒載好：下一則再補
        break;
      }
      list[i] = { ...made, target };
    }
    this.peers.set(id, { list, owner });
  }

  /** 每格：別人的幽影往收到的位置靠（每秒只收十則）。 */
  updatePeers(dt: number) {
    const t = performance.now() / 1000;
    for (const { list, owner } of this.peers.values())
      for (const w of list) {
        const before = w.pos.clone();
        w.pos.lerp(w.target, Math.min(1, dt * 10));
        this.animate(w, dt, owner, before.distanceTo(w.pos), t);
      }
  }

  hasPeer(id: number) {
    return this.peers.has(id);
  }

  get busy() {
    return this.list.length > 0 || this.peers.size > 0;
  }

  private spawn(me: V3) {
    const a = Math.random() * Math.PI * 2;
    const pos = new THREE.Vector3(me.x + Math.cos(a) * WRAITH_SPAWN, me.y + WRAITH_HOVER + 0.6, me.z + Math.sin(a) * WRAITH_SPAWN);
    const made = this.body(this.seq % 2, pos); // 兩種輪流
    if (made) this.list.push({ ...made, id: WRAITH_ID - (this.seq % ID_SPAN), hp: WRAITH_HP });
    this.seq++;
  }

  /** 打一下；回 true 是打散了。 */
  hit(id: number, damage: number) {
    const w = this.list.find((x) => x.id === id);
    if (!w) return false;
    w.hp -= damage;
    this.fx.spark(w.pos, COLD, 10, 1.2, { life: 0.4, size: 0.08 });
    if (w.hp > 0) return false;
    this.burst(w);
    this.list = this.list.filter((x) => x !== w);
    this.respawnIn = Math.max(this.respawnIn, WRAITH_RESPAWN);
    return true;
  }

  private burst(w: Omit<Wraith, 'id' | 'hp'>) {
    this.fx.spark(w.pos, SMOKE, 25, 2, { ...DARK, life: 1.1, gravity: 0.2, size: 0.35, grow: 2.2 });
    this.fx.spark(w.pos, COLD, 20, 1.8, { life: 0.6, gravity: 0, size: 0.1 });
    w.mixer?.stopAllAction();
    w.obj.removeFromParent(); // 幾何、貼圖是原件共用的，材質是兩份共用的
  }

  clear() {
    for (const w of this.list) this.burst(w);
    this.list = [];
    this.respawnIn = 0;
  }

  dispose() {
    for (const w of this.list) w.obj.removeFromParent();
    for (const { list } of this.peers.values()) for (const w of list) w.obj.removeFromParent();
    this.list = [];
    this.peers.clear();
    for (const k of this.kinds)
      k?.root.traverse((o) => {
        if (o instanceof THREE.Mesh) o.geometry.dispose();
      });
    this.ghostMat.map?.dispose();
    this.ghostMat.dispose();
    this.shadowMat.dispose();
  }
}

export const isWraith = (id: number) => id <= WRAITH_ID && id > WRAITH_ID - ID_SPAN;

/** 縮到 axis 方向長 size、外框中心移到原點；回包著它的 Group（clone 用）。 */
function fit(model: THREE.Object3D, axis: 'y' | 'z', size: number) {
  model.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(model);
  const k = size / Math.max(1e-6, box.max[axis] - box.min[axis]);
  const c = box.getCenter(new THREE.Vector3());
  model.scale.multiplyScalar(k);
  model.position.sub(c.multiplyScalar(k));
  const root = new THREE.Group();
  root.add(model);
  root.updateMatrixWorld(true);
  return root;
}

/** 把有任何頂點 z < cut 的三角形拿掉（只改索引，頂點與變形目標不動，動畫照跑）。 */
function cutBelow(geo: THREE.BufferGeometry, cut: number) {
  const pos = geo.getAttribute('position');
  const idx = geo.getIndex();
  if (!idx) return;
  const keep: number[] = [];
  for (let i = 0; i < idx.count; i += 3) {
    const a = idx.getX(i), b = idx.getX(i + 1), c = idx.getX(i + 2);
    if (pos.getZ(a) < cut || pos.getZ(b) < cut || pos.getZ(c) < cut) continue;
    keep.push(a, b, c);
  }
  geo.setIndex(keep);
}

/** 別人送的 wh：壞掉就當沒有。 */
export function parseWraiths(wh: unknown): WraithWire | undefined {
  if (!Array.isArray(wh) || !wh.length || wh.length > WRAITH_COUNT) return undefined;
  const ok = wh.every((w) => Array.isArray(w) && w.length === 4 && w.slice(0, 3).every((v) => typeof v === 'number' && Number.isFinite(v) && Math.abs(v) < 10000) && (w[3] === KIND_GHOST || w[3] === KIND_SHADOW));
  return ok ? (wh as WraithWire) : undefined;
}
