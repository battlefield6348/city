import * as THREE from 'three';
import { releaseCanvasMaps } from './staleMaterials';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { GossipLife, GOSSIP_CROWD_MAX } from './gossipLife';
import { gossipPopulation } from './leisure';
import type { ModelPart } from './kitModel';
import type { CharacterKit } from './springHost';
import type { Point } from './walk';

export const CROWD_MAX = GOSSIP_CROWD_MAX; // gossipPopulation 的群眾上限
export const GHOST_MAX = 10;
const SLICE_SIZE = 0.135; // 手上那片西瓜最長邊（世界單位，約 30 公分）
// 西瓜片掛在 arm-right 骨頭（模型座標）的哪裡：綁定姿勢手臂水平往 −x 伸，手掌在骨頭外約 0.24（解析 glb 身體頂點量的），拿在手掌前端
const SLICE_AT = new THREE.Vector3(-0.34, 0.035, 0.08);
const CLIP = 'holding-right'; // 右手往前拿著東西

interface Person { root: THREE.Object3D; mixer: THREE.AnimationMixer; arm: THREE.Object3D | null; armRest: THREE.Quaternion | null; piece: THREE.Mesh }

/**
 * 八卦山頂的吃瓜群眾與鬼魂（S122 從 leisureModel.ts 搬出來）。
 * 群眾用居民同一套 Kenney Mini Characters（`resKit` 複製骨架、輪流用不同角色），播 holding-right、右手拿一片
 * Food Kit 的西瓜（watermelon.glb 是 8 片 slice 拼成一整顆，取一片縮到手的大小）；S122 前是方塊、圓球拼的人。
 * 圍著傳聞板 `center` 分成小圈、面向鄰近群眾；站位在平台上照 `spots` 挑（避開山路、高低差大的地方），高度照 `heightAt`（山體可能改平台高度與半徑）。
 * 鬼魂沒有現成模型，照舊是半透明球（不再新拼）。數量照 `gossipPopulation`。
 * 骨架、身體幾何材質跟居民模板共用不釋放；西瓜片的幾何、材質與鬼魂是自己的，`dispose` 放掉。
 */
export class GossipCrowd {
  readonly root = new THREE.Group();
  private people: Person[] = [];
  private ghosts: THREE.Group[] = [];
  private slice: { geo: THREE.BufferGeometry; mat: THREE.Material } | null = null;
  private count = 0;
  readonly life = new GossipLife();
  private last: number | null = null;
  private top: number;
  constructor(private center: Point, private heightAt: (p: Point) => number, private standable: (p: Point) => boolean = () => true, private boards: Point[] = [center]) {
    this.top = heightAt(center);
    for (let i = 0; i < GHOST_MAX; i++) {
      const ghost = new THREE.Group();
      const body = new THREE.Mesh(new THREE.SphereGeometry(0.5, 12, 8), new THREE.MeshBasicMaterial({ color: '#dcefe8', transparent: true, opacity: 0.55, depthWrite: false }));
      ghost.scale.setScalar(0.25);
      body.scale.set(0.75, 1.3, 0.7);
      ghost.add(body);
      for (const x of [-0.13, 0.13]) {
        const eye = new THREE.Mesh(new THREE.SphereGeometry(0.065, 12, 8), new THREE.MeshLambertMaterial({ color: '#40576b' }));
        eye.position.set(x, 0.15, 0.3);
        ghost.add(eye);
      }
      this.root.add(ghost);
      this.ghosts.push(ghost);
    }
    this.setCount(0);
  }

  /** 角色模板與西瓜載好後才放人（任一個先到都可以呼叫，兩個都有才放；已經放過不重放）。 */
  setPeople(kit: CharacterKit[] | null, melon: ModelPart | null) {
    if (!kit?.length || !melon || this.people.length) return;
    const geo = melon.geo.clone();
    geo.computeBoundingBox();
    const box = geo.boundingBox!;
    const size = box.getSize(new THREE.Vector3());
    geo.translate(-(box.min.x + box.max.x) / 2, -(box.min.y + box.max.y) / 2, -(box.min.z + box.max.z) / 2);
    geo.scale(SLICE_SIZE / Math.max(size.x, size.y, size.z), SLICE_SIZE / Math.max(size.x, size.y, size.z), SLICE_SIZE / Math.max(size.x, size.y, size.z));
    this.slice = { geo, mat: new THREE.MeshLambertMaterial({ map: melon.map, color: melon.color }) };
    const spots = this.spots();
    for (let i = 0; i < CROWD_MAX; i++) {
      const k = kit[(i * 5) % kit.length]!; // 跳著挑，相鄰的不會是同一款
      const p = spots[i];
      if (!p) break;
      const root = cloneSkinned(k.scene);
      root.scale.setScalar(k.scale);
      root.traverse((o) => (o.castShadow = o instanceof THREE.Mesh));
      root.position.set(p.x, this.heightAt(p), p.z);
      const partners = spots.filter(q => q !== p && Math.hypot(q.x - p.x, q.z - p.z) < 1.5);
      const target = partners.length ? partners.reduce((t, q) => ({ x: t.x + q.x / partners.length, z: t.z + q.z / partners.length }), { x: 0, z: 0 }) : this.center;
      root.rotation.y = Math.atan2(target.x - p.x, target.z - p.z); // 模型正面是 +z，面向圈內
      const mixer = new THREE.AnimationMixer(root);
      const clip = THREE.AnimationClip.findByName(k.clips, CLIP) ?? THREE.AnimationClip.findByName(k.clips, 'idle');
      if (clip) mixer.clipAction(clip).play();
      mixer.update(i * 0.37); // 每個人動作錯開
      const arm = root.getObjectByName('arm-right') ?? null;
      const piece = new THREE.Mesh(geo, this.slice.mat);
      piece.castShadow = true;
      piece.position.copy(SLICE_AT);
      piece.scale.setScalar(1 / k.scale); // 骨架整個縮了 k.scale，西瓜片要維持世界大小
      (arm ?? root).add(piece);
      const armRest = arm && !clip?.tracks.some((t) => t.name.startsWith('arm-right.')) ? arm.quaternion.clone() : null;
      this.root.add(root);
      this.people.push({ root, mixer, arm, armRest, piece });
    }
    this.setCount(this.count);
  }

  /** 群眾站位：傳聞板旁三個討論圈，避開正面的玩家通道及道路／停車格。 */
  private spots(): Point[] {
    const out: Point[] = [];
    // 三個四人小圈：兩側與後方；牌子正面 x ±0.9、z 0～2.4 留給玩家。
    const mid = this.boards[Math.floor(this.boards.length / 2)] ?? this.center;
    for (const group of [{ x: -2.1, z: 0.8 }, { x: 2.1, z: 0.8 }, { x: 2.1, z: -1.0 }]) {
      const target = { x: mid.x + group.x, z: mid.z + group.z };
      for (let i = 0; i < 4; i++) {
        const a = Math.PI / 4 + i * Math.PI / 2;
        const p = { x: target.x + Math.cos(a) * 0.7, z: target.z + Math.sin(a) * 0.7 };
        if (Math.abs(this.heightAt(p) - this.top) <= 0.35 && this.standable(p)) out.push(p);
      }
    }
    // 若個別位置被道路／停車格占用，再沿板後方找安全位置，不退回玩家通道。
    for (const r of [2.6, 3.4, 4.2]) for (let i = 0; i < 24 && out.length < CROWD_MAX; i++) {
      const a = i / 24 * Math.PI * 2;
      const p = { x: this.center.x + Math.cos(a) * r, z: this.center.z + Math.sin(a) * r };
      if (this.boards.some(board => Math.hypot(p.x - board.x, p.z - board.z) < 1.4)) continue;
      if (Math.abs(this.heightAt(p) - this.top) > 0.35 || !this.standable(p)) continue;
      if (out.some(q => Math.hypot(q.x - p.x, q.z - p.z) < 0.8)) continue;
      out.push(p);
    }
    return out;
  }

  setCount(count: number) {
    this.count = count;
    const n = gossipPopulation(count);
    this.people.forEach((m, i) => { m.root.visible = i < n.crowd && this.life.phase(-i - 1) !== 'hidden'; });
    this.ghosts.forEach((m, i) => { m.visible = i < n.ghosts; });
  }

  pixelFigures() {
    return [...this.people.map((p,i)=>({id:`crowd:${i}`,kind:'person' as const,variant:i,source:p.root,down:this.life.phase(-i-1)==='down'})),...this.ghosts.map((source,i)=>({id:`ghost:${i}`,kind:'ghost' as const,source,down:false}))];
  }
  targets() {
    return this.people.flatMap((m, i) => i < gossipPopulation(this.count).crowd && this.life.phase(-i - 1) === 'alive' ? [{ id: -i - 1, x: m.root.position.x, y: m.root.position.y, z: m.root.position.z }] : []);
  }
  hit(id: number) { return this.targets().some(p => p.id === id) && this.life.hit(id); }
  update(t: number) {
    const dt = this.last === null ? 0 : Math.min(0.1, t - this.last);
    this.last = t;
    this.people.forEach((m, i) => {
      const phase = this.life.phase(-i - 1);
      m.root.visible = i < gossipPopulation(this.count).crowd && phase !== 'hidden';
      if (!m.root.visible) return;
      if (phase === 'down') { m.root.rotation.z = Math.PI / 2; m.piece.visible = false; return; }
      m.piece.visible = true;
      m.mixer.update(dt);
      m.root.rotation.z = Math.sin(t * 1.5 + i) * 0.035; // 邊吃邊聊，身體輕晃
      if (!m.arm) return;
      if (m.armRest) m.arm.quaternion.copy(m.armRest);
      // 隔一陣子把西瓜往嘴邊送一下
      const bite = Math.max(0, Math.sin(t * 0.9 + i * 1.7)) ** 6;
      m.arm.rotateX(-bite * 0.5);
      // 拿著時保留果肉切面的可見角度；骨頭的持物姿勢不能把果皮轉到正面。
      const rootQ = m.root.getWorldQuaternion(new THREE.Quaternion());
      const armQ = m.arm.getWorldQuaternion(new THREE.Quaternion());
      m.piece.quaternion.copy(armQ.invert().multiply(rootQ).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), -Math.PI / 2)));
    });
    this.ghosts.forEach((m, i) => {
      const a = t * (0.12 + i * 0.012) + i * Math.PI / 5;
      const mid = this.boards[Math.floor(this.boards.length / 2)] ?? this.center;
      const x = mid.x + Math.cos(a) * (2.8 + i * 0.12), z = mid.z + Math.sin(a) * (2.8 + i * 0.12);
      m.position.set(x, this.heightAt({ x, z }) + 0.35 + Math.sin(t * 0.8 + i) * 0.06, z);
      m.rotation.y = -a;
    });
  }

  dispose() {
    this.root.parent?.remove(this.root);
    for (const p of this.people) {
      p.mixer.stopAllAction();
      p.root.traverse((o) => { if (o instanceof THREE.SkinnedMesh) o.skeleton.dispose(); });
    }
    this.people = [];
    this.slice?.geo.dispose();
    if (this.slice) releaseCanvasMaps(this.slice.mat);
    this.slice = null;
    for (const g of this.ghosts) g.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return;
      o.geometry.dispose();
      releaseCanvasMaps(o.material);
    });
    this.ghosts = [];
  }
}
