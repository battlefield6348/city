import * as THREE from 'three';

interface VenomDecal {
  mesh: THREE.Mesh;
  x: number;
  z: number;
  age: number;
  life: number;
  baseScale: number;
  fromPeer: boolean;
}

interface SkillParticle {
  mesh: THREE.Mesh;
  vx: number;
  vy: number;
  vz: number;
  age: number;
  life: number;
  kind: 'fire' | 'water' | 'haunt' | 'venom' | 'standpunch' | 'fairy' | 'bubble';
  baseScale: number;
}

interface MistCloud {
  mesh: THREE.Mesh;
  x: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  age: number;
  life: number;
  baseScale: number;
  fromPeer: boolean;
}

interface CashBill {
  mesh: THREE.Mesh;
  vx: number;
  vy: number;
  vz: number;
  spinY: number;
  spinX: number;
  floorY: number;
  landed: boolean;
  age: number;
  life: number;
}

export interface LeafProjectile {
  mesh: THREE.Mesh;
  x: number;
  y: number;
  z: number;
  vx: number;
  vz: number;
  age: number;
  life: number;
  mine: boolean;
}

interface CharChunk {
  mesh: THREE.Mesh;
  vx: number;
  vy: number;
  vz: number;
  rx: number;
  ry: number;
  floorY: number;
  age: number;
  life: number;
}

const MAX_VENOM = 48;
const MAX_CASH = 140;
const MAX_MIST = 96;
const MAX_CHUNKS = 90;

let cachedCashTex: THREE.CanvasTexture | null = null;
function getCashTexture(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  if (cachedCashTex) return cachedCashTex;
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 64;
  const ctx = c.getContext('2d');
  if (!ctx) return null;
  ctx.fillStyle = '#dcfce7';
  ctx.fillRect(0, 0, 128, 64);
  ctx.strokeStyle = '#15803d';
  ctx.lineWidth = 6;
  ctx.strokeRect(4, 4, 120, 56);
  ctx.fillStyle = '#bbf7d0';
  ctx.fillRect(10, 10, 108, 44);
  ctx.strokeStyle = '#ca8a04';
  ctx.lineWidth = 2;
  ctx.strokeRect(12, 12, 104, 40);
  ctx.fillStyle = '#14532d';
  ctx.font = 'bold 28px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('$1000', 64, 34);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  cachedCashTex = tex;
  return tex;
}

/**
 * 7 種元素大豬的世界空間特效管理器：
 * - 綠豬移動留下的綠色毒液痕跡（自動淡出消失，不永久殘留）
 * - 火焰豬噴火粒子流
 * - 水豬高速水槍水柱
 * - 木頭豬飛葉快刀（高速旋轉葉片投射物，可偵測命中目標）
 */
export class PigSkillFx {
  readonly root = new THREE.Group();
  private venoms: VenomDecal[] = [];
  private particles: SkillParticle[] = [];
  private leaves: LeafProjectile[] = [];
  private bills: CashBill[] = [];
  private mists: MistCloud[] = [];
  private chunks: CharChunk[] = [];

  private readonly venomGeo = new THREE.CircleGeometry(0.16, 12);
  private readonly sphereGeo = new THREE.SphereGeometry(1, 7, 6);
  private readonly cashGeo = new THREE.PlaneGeometry(0.17, 0.09);
  private readonly chunkGeo = new THREE.BoxGeometry(0.085, 0.075, 0.085);
  private readonly leafGeo = (() => {
    const s = new THREE.Shape();
    s.moveTo(0, -0.09);
    s.quadraticCurveTo(0.06, 0, 0, 0.11);
    s.quadraticCurveTo(-0.06, 0, 0, -0.09);
    const g = new THREE.ShapeGeometry(s, 6);
    g.rotateX(-Math.PI / 2);
    return g;
  })();

  constructor() {
    this.venomGeo.rotateX(-Math.PI / 2);
  }

  /** 綠豬移動時在腳下留下毒液痕跡（約 2.8 秒漸淡消失；fromPeer=true 代表別人的毒，踩到會扣血）。 */
  addVenom(x: number, y: number, z: number, fromPeer = false) {
    if (this.venoms.length >= MAX_VENOM) {
      const old = this.venoms.shift()!;
      this.root.remove(old.mesh);
      (old.mesh.material as THREE.Material).dispose();
    }
    const mat = new THREE.MeshBasicMaterial({
      color: Math.random() < 0.5 ? '#22c55e' : '#4ade80',
      transparent: true,
      opacity: 0.62,
      depthWrite: false
    });
    const mesh = new THREE.Mesh(this.venomGeo, mat);
    const sx = 0.7 + Math.random() * 0.65;
    const sz = 0.7 + Math.random() * 0.65;
    const vx = x + (Math.random() - 0.5) * 0.14;
    const vz = z + (Math.random() - 0.5) * 0.14;
    mesh.position.set(vx, y + 0.014, vz);
    mesh.rotation.y = Math.random() * Math.PI * 2;
    mesh.scale.set(sx, 1, sz);
    this.root.add(mesh);
    this.venoms.push({ mesh, x: vx, z: vz, age: 0, life: 2.6 + Math.random() * 0.8, baseScale: 1, fromPeer });
  }

  /** 檢查座標是否踩在別隻毒豬留下的毒液上。 */
  inPeerVenom(x: number, z: number): boolean {
    return this.venoms.some((v) => v.fromPeer && Math.hypot(v.x - x, v.z - z) < 0.28);
  }

  /** 中毒頭頂綠色冒泡特效：在頭上方冒出漸大爆破的螢光綠泡泡。 */
  spawnPoisonBubbles(x: number, y: number, z: number) {
    const colors = ['#22c55e', '#4ade80', '#86efac', '#16a34a'];
    for (let i = 0; i < 3; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: colors[Math.floor(Math.random() * colors.length)]!,
        transparent: true,
        opacity: 0.78,
        depthWrite: false
      });
      const mesh = new THREE.Mesh(this.sphereGeo, mat);
      const baseScale = 0.032 + Math.random() * 0.032;
      mesh.position.set(
        x + (Math.random() - 0.5) * 0.34,
        y + (Math.random() - 0.3) * 0.14,
        z + (Math.random() - 0.5) * 0.34
      );
      mesh.scale.setScalar(baseScale * 0.6);
      mesh.renderOrder = 9;
      this.root.add(mesh);
      this.particles.push({
        mesh,
        vx: (Math.random() - 0.5) * 0.22,
        vy: 0.42 + Math.random() * 0.32,
        vz: (Math.random() - 0.5) * 0.22,
        age: 0,
        life: 0.55 + Math.random() * 0.32,
        kind: 'bubble',
        baseScale
      });
    }
  }

  /** 妖精豬白色毒霧（自己與被感染的小妖精豬都可散發）：飄浮擴散約 3.2 秒，走進去持續扣血並中毒。 */
  spawnWhiteMist(x: number, y: number, z: number, fromPeer = false) {
    for (let i = 0; i < 2; i++) {
      if (this.mists.length >= MAX_MIST) {
        const old = this.mists.shift()!;
        this.root.remove(old.mesh);
        (old.mesh.material as THREE.Material).dispose();
      }
      const mat = new THREE.MeshBasicMaterial({
        color: i === 0 ? '#f8fafc' : '#e2e8f0',
        transparent: true,
        opacity: 0.44,
        depthWrite: false
      });
      const mesh = new THREE.Mesh(this.sphereGeo, mat);
      const ox = x + (Math.random() - 0.5) * 0.9;
      const oz = z + (Math.random() - 0.5) * 0.9;
      const baseScale = 0.34 + Math.random() * 0.24;
      mesh.position.set(ox, y + 0.24 + Math.random() * 0.26, oz);
      mesh.scale.set(baseScale * 1.25, baseScale * 0.72, baseScale * 1.25);
      mesh.renderOrder = 7;
      this.root.add(mesh);
      this.mists.push({
        mesh,
        x: ox,
        z: oz,
        vx: (Math.random() - 0.5) * 0.28,
        vy: 0.06 + Math.random() * 0.08,
        vz: (Math.random() - 0.5) * 0.28,
        age: 0,
        life: 2.8 + Math.random() * 0.9,
        baseScale,
        fromPeer
      });
    }
  }

  /** 檢查座標是否在別隻妖精豬（或其小妖精豬）散發的白色毒霧裡。 */
  inPeerMist(x: number, z: number): boolean {
    return this.mists.some((m) => m.fromPeer && Math.hypot(m.x - x, m.z - z) < 1.35);
  }

  /** 檢查座標是否在自己（或自己感染的小妖精豬）散發的白色毒霧裡（供傷害 NPC／警察用）。 */
  inOwnMist(x: number, z: number): boolean {
    return this.mists.some((m) => !m.fromPeer && Math.hypot(m.x - x, m.z - z) < 1.35);
  }

  /** 妖精豬感染波：往前灑出亮白淡粉妖精粉塵波，將居民與其他豬同化成妖精豬。 */
  spawnFairyWave(origin: THREE.Vector3, heading: number) {
    const fx = Math.sin(heading);
    const fz = Math.cos(heading);
    const colors = ['#ffffff', '#f5d0fe', '#fbcfe8', '#e0f2fe'];
    for (let i = 0; i < 20; i++) {
      const spread = (Math.random() - 0.5) * 0.45;
      const a = heading + spread;
      const spd = 2.8 + Math.random() * 2.4;
      const mat = new THREE.MeshBasicMaterial({
        color: colors[i % colors.length]!,
        transparent: true,
        opacity: 0.86,
        depthWrite: false
      });
      const mesh = new THREE.Mesh(this.sphereGeo, mat);
      const baseScale = 0.042 + Math.random() * 0.036;
      mesh.position.set(origin.x + fx * 0.34, origin.y + 0.28 + (Math.random() - 0.5) * 0.1, origin.z + fz * 0.34);
      mesh.scale.setScalar(baseScale);
      this.root.add(mesh);
      this.particles.push({
        mesh,
        vx: Math.sin(a) * spd,
        vy: 0.18 + (Math.random() - 0.3) * 0.3,
        vz: Math.cos(a) * spd,
        age: 0,
        life: 0.52 + Math.random() * 0.25,
        kind: 'fairy',
        baseScale
      });
    }
  }

  /** 幽靈豬索命波：往前噴出一股詭異紫青幽魂波動。 */
  spawnGhostCurse(origin: THREE.Vector3, heading: number) {
    const fx = Math.sin(heading);
    const fz = Math.cos(heading);
    const colors = ['#c4b5fd', '#a855f7', '#67e8f9', '#e2e8f0'];
    for (let i = 0; i < 18; i++) {
      const spread = (Math.random() - 0.5) * 0.42;
      const a = heading + spread;
      const spd = 2.8 + Math.random() * 2.2;
      const mat = new THREE.MeshBasicMaterial({
        color: colors[i % colors.length]!,
        transparent: true,
        opacity: 0.78,
        depthWrite: false
      });
      const mesh = new THREE.Mesh(this.sphereGeo, mat);
      const baseScale = 0.05 + Math.random() * 0.045;
      mesh.position.set(origin.x + fx * 0.34, origin.y + 0.36 + (Math.random() - 0.5) * 0.1, origin.z + fz * 0.34);
      mesh.scale.setScalar(baseScale);
      this.root.add(mesh);
      this.particles.push({
        mesh,
        vx: Math.sin(a) * spd,
        vy: (Math.random() - 0.4) * 0.3,
        vz: Math.cos(a) * spd,
        age: 0,
        life: 0.55 + Math.random() * 0.25,
        kind: 'haunt',
        baseScale
      });
    }
  }

  /** 毒豬噴毒：往前噴射劇毒螢光綠紫毒液霧滴，並在落點留下毒液漬。 */
  spawnVenomSpray(origin: THREE.Vector3, heading: number, fromPeer = false) {
    const fx = Math.sin(heading);
    const fz = Math.cos(heading);
    const colors = ['#22c55e', '#4ade80', '#86efac', '#a855f7'];
    for (let i = 0; i < 18; i++) {
      const spread = (Math.random() - 0.5) * 0.28;
      const a = heading + spread;
      const spd = 3.2 + Math.random() * 2.2;
      const mat = new THREE.MeshBasicMaterial({
        color: colors[i % colors.length]!,
        transparent: true,
        opacity: 0.86,
        depthWrite: false
      });
      const mesh = new THREE.Mesh(this.sphereGeo, mat);
      const baseScale = 0.038 + Math.random() * 0.032;
      mesh.position.set(origin.x + fx * 0.34, origin.y + 0.24 + (Math.random() - 0.5) * 0.05, origin.z + fz * 0.34);
      mesh.scale.setScalar(baseScale);
      this.root.add(mesh);
      this.particles.push({
        mesh,
        vx: Math.sin(a) * spd,
        vy: 0.14 + (Math.random() - 0.3) * 0.24,
        vz: Math.cos(a) * spd,
        age: 0,
        life: 0.48 + Math.random() * 0.24,
        kind: 'venom',
        baseScale
      });
    }
    this.addVenom(origin.x + fx * 1.15, origin.y, origin.z + fz * 1.15, fromPeer);
  }

  private pushCashBill(x: number, y: number, z: number, vx: number, vy: number, vz: number, floorY: number) {
    if (this.bills.length >= MAX_CASH) {
      const old = this.bills.shift()!;
      this.root.remove(old.mesh);
      (old.mesh.material as THREE.Material).dispose();
    }
    const tex = getCashTexture();
    const mat = new THREE.MeshBasicMaterial({
      map: tex ?? undefined,
      color: tex ? '#ffffff' : '#86efac',
      transparent: true,
      opacity: 0.96,
      side: THREE.DoubleSide,
      polygonOffset: true,
      polygonOffsetFactor: -3,
      polygonOffsetUnits: -3
    });
    const mesh = new THREE.Mesh(this.cashGeo, mat);
    mesh.position.set(x, y, z);
    mesh.rotation.set(Math.random() * Math.PI, Math.random() * Math.PI * 2, Math.random() * Math.PI);
    mesh.renderOrder = 8;
    this.root.add(mesh);
    this.bills.push({
      mesh,
      vx,
      vy,
      vz,
      spinY: (Math.random() - 0.5) * 8,
      spinX: (Math.random() - 0.5) * 7,
      floorY: floorY + 0.022 + Math.random() * 0.016,
      landed: false,
      age: 0,
      life: 9.5 + Math.random() * 3.0
    });
  }

  /** 黃金豬噴鈔票：朝前方噴出一堆 $1000 鈔票，掉到地上累積一陣子再淡出消失。 */
  spawnCashSpray(origin: THREE.Vector3, heading: number) {
    const fx = Math.sin(heading);
    const fz = Math.cos(heading);
    for (let i = 0; i < 8; i++) {
      const a = heading + (Math.random() - 0.5) * 0.55;
      const spd = 2.0 + Math.random() * 2.4;
      this.pushCashBill(
        origin.x + fx * 0.32,
        origin.y + 0.30 + Math.random() * 0.08,
        origin.z + fz * 0.32,
        Math.sin(a) * spd,
        0.9 + Math.random() * 0.9,
        Math.cos(a) * spd,
        origin.y
      );
    }
  }

  /** 黃金豬被打時爆出一地鈔票（向四周散落並累積在地上一段時間後消失）。 */
  spawnCashBurst(origin: THREE.Vector3) {
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2 + (Math.random() - 0.5) * 0.4;
      const spd = 0.8 + Math.random() * 1.4;
      this.pushCashBill(
        origin.x,
        origin.y + 0.34 + Math.random() * 0.12,
        origin.z,
        Math.sin(a) * spd,
        1.4 + Math.random() * 1.1,
        Math.cos(a) * spd,
        origin.y
      );
    }
  }

  /** 格鬥豬 JOJO 替身豬腳連打衝擊波（紫金歐拉歐拉殘影）。 */
  spawnStandPunch(origin: THREE.Vector3, heading: number) {
    const fx = Math.sin(heading);
    const fz = Math.cos(heading);
    const rx = Math.cos(heading);
    const rz = -Math.sin(heading);
    const colors = ['#a855f7', '#c084fc', '#e879f9', '#fde047'];
    for (let i = 0; i < 14; i++) {
      const side = (Math.random() - 0.5) * 0.42;
      const a = heading + (Math.random() - 0.5) * 0.18;
      const spd = 4.6 + Math.random() * 2.4;
      const mat = new THREE.MeshBasicMaterial({
        color: colors[i % colors.length]!,
        transparent: true,
        opacity: 0.82,
        depthWrite: false
      });
      const mesh = new THREE.Mesh(this.sphereGeo, mat);
      const baseScale = 0.048 + Math.random() * 0.036;
      mesh.position.set(
        origin.x + fx * 0.45 + rx * side,
        origin.y + 0.32 + (Math.random() - 0.5) * 0.24,
        origin.z + fz * 0.45 + rz * side
      );
      mesh.scale.set(baseScale * 0.9, baseScale * 0.9, baseScale * 1.8);
      this.root.add(mesh);
      this.particles.push({
        mesh,
        vx: Math.sin(a) * spd,
        vy: (Math.random() - 0.5) * 0.35,
        vz: Math.cos(a) * spd,
        age: 0,
        life: 0.24 + Math.random() * 0.14,
        kind: 'standpunch',
        baseScale
      });
    }
  }

  /** 火焰豬連續烤焦超過 5 秒：全身焦黑分崩離析成炭塊碎片炸裂四散！ */
  spawnCharredCrumble(origin: THREE.Vector3) {
    const colors = ['#0c0a09', '#1c1917', '#292524', '#18181b', '#7c2d12'];
    for (let i = 0; i < 28; i++) {
      if (this.chunks.length >= MAX_CHUNKS) {
        const old = this.chunks.shift()!;
        this.root.remove(old.mesh);
        (old.mesh.material as THREE.Material).dispose();
      }
      const mat = new THREE.MeshBasicMaterial({
        color: colors[i % colors.length]!,
        transparent: true,
        opacity: 0.98
      });
      const mesh = new THREE.Mesh(this.chunkGeo, mat);
      const a = Math.random() * Math.PI * 2;
      const spd = 1.0 + Math.random() * 2.6;
      const sc = 0.65 + Math.random() * 0.9;
      mesh.position.set(
        origin.x + (Math.random() - 0.5) * 0.28,
        origin.y + 0.18 + Math.random() * 0.45,
        origin.z + (Math.random() - 0.5) * 0.28
      );
      mesh.scale.set(sc, sc * (0.7 + Math.random() * 0.5), sc);
      this.root.add(mesh);
      this.chunks.push({
        mesh,
        vx: Math.cos(a) * spd,
        vy: 1.4 + Math.random() * 2.2,
        vz: Math.sin(a) * spd,
        rx: (Math.random() - 0.5) * 14,
        ry: (Math.random() - 0.5) * 14,
        floorY: origin.y + 0.035,
        age: 0,
        life: 3.2 + Math.random() * 1.4
      });
    }
  }

  /** 火焰豬噴火：朝 heading 方向噴出一股熾熱橘紅火焰粒子。 */
  spawnFlame(origin: THREE.Vector3, heading: number) {
    const fx = Math.sin(heading);
    const fz = Math.cos(heading);
    const colors = ['#fde047', '#fb923c', '#f97316', '#ef4444'];
    for (let i = 0; i < 18; i++) {
      const spread = (Math.random() - 0.5) * 0.36;
      const a = heading + spread;
      const spd = 2.6 + Math.random() * 2.4;
      const mat = new THREE.MeshBasicMaterial({
        color: colors[i % colors.length]!,
        transparent: true,
        opacity: 0.88,
        depthWrite: false
      });
      const mesh = new THREE.Mesh(this.sphereGeo, mat);
      const baseScale = 0.045 + Math.random() * 0.04;
      mesh.position.set(origin.x + fx * 0.32, origin.y + 0.24 + (Math.random() - 0.5) * 0.06, origin.z + fz * 0.32);
      mesh.scale.setScalar(baseScale);
      this.root.add(mesh);
      this.particles.push({
        mesh,
        vx: Math.sin(a) * spd,
        vy: 0.15 + Math.random() * 0.35,
        vz: Math.cos(a) * spd,
        age: 0,
        life: 0.42 + Math.random() * 0.26,
        kind: 'fire',
        baseScale
      });
    }
  }

  /** 水豬水槍：朝 heading 方向噴出一道高速藍白水柱＋水花。 */
  spawnWaterJet(origin: THREE.Vector3, heading: number) {
    const fx = Math.sin(heading);
    const fz = Math.cos(heading);
    const colors = ['#38bdf8', '#7dd3fc', '#bae6fd', '#e0f2fe'];
    for (let i = 0; i < 20; i++) {
      const spread = (Math.random() - 0.5) * 0.14;
      const a = heading + spread;
      const spd = 4.2 + Math.random() * 2.2;
      const mat = new THREE.MeshBasicMaterial({
        color: colors[i % colors.length]!,
        transparent: true,
        opacity: 0.84,
        depthWrite: false
      });
      const mesh = new THREE.Mesh(this.sphereGeo, mat);
      const baseScale = 0.032 + Math.random() * 0.026;
      mesh.position.set(origin.x + fx * 0.34, origin.y + 0.24 + (Math.random() - 0.5) * 0.04, origin.z + fz * 0.34);
      mesh.scale.setScalar(baseScale);
      this.root.add(mesh);
      this.particles.push({
        mesh,
        vx: Math.sin(a) * spd,
        vy: 0.12 + (Math.random() - 0.3) * 0.22,
        vz: Math.cos(a) * spd,
        age: 0,
        life: 0.5 + Math.random() * 0.22,
        kind: 'water',
        baseScale
      });
    }
  }

  /** 木頭豬飛葉快刀：發射 5 片高速旋轉綠色葉刃。 */
  spawnRazorLeaves(origin: THREE.Vector3, heading: number, mine: boolean) {
    const fx = Math.sin(heading);
    const fz = Math.cos(heading);
    const offsets = [-0.22, -0.11, 0, 0.11, 0.22];
    for (const off of offsets) {
      const a = heading + off;
      const spd = 5.4;
      const mat = new THREE.MeshBasicMaterial({
        color: '#22c55e',
        side: THREE.DoubleSide
      });
      const mesh = new THREE.Mesh(this.leafGeo, mat);
      const x = origin.x + fx * 0.36;
      const y = origin.y + 0.25;
      const z = origin.z + fz * 0.36;
      mesh.position.set(x, y, z);
      mesh.rotation.y = a;
      this.root.add(mesh);
      this.leaves.push({
        mesh,
        x,
        y,
        z,
        vx: Math.sin(a) * spd,
        vz: Math.cos(a) * spd,
        age: 0,
        life: 0.95,
        mine
      });
    }
  }

  /** 每格更新所有毒液、火／水粒子與飛葉快刀；若提供 onLeafHit，命中時移除該片葉子。 */
  update(dt: number, onLeafHit?: (leaf: LeafProjectile) => boolean) {
    const step = Math.max(0, Math.min(0.1, dt));
    for (let i = this.venoms.length - 1; i >= 0; i--) {
      const v = this.venoms[i]!;
      v.age += step;
      if (v.age >= v.life) {
        this.root.remove(v.mesh);
        (v.mesh.material as THREE.Material).dispose();
        this.venoms.splice(i, 1);
        continue;
      }
      const k = 1 - v.age / v.life;
      (v.mesh.material as THREE.MeshBasicMaterial).opacity = 0.62 * k;
    }

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i]!;
      p.age += step;
      if (p.age >= p.life) {
        this.root.remove(p.mesh);
        (p.mesh.material as THREE.Material).dispose();
        this.particles.splice(i, 1);
        continue;
      }
      const t = p.age / p.life;
      p.mesh.position.x += p.vx * step;
      p.mesh.position.y += p.vy * step;
      p.mesh.position.z += p.vz * step;
      if (p.kind === 'water' || p.kind === 'venom') p.vy -= 4.2 * step;
      else if (p.kind === 'standpunch') p.vy *= 0.9;
      else if (p.kind === 'bubble') p.vy += 0.15 * step;
      else p.vy += 0.5 * step;
      const s = p.baseScale * (p.kind === 'fire' ? 1 + t * 1.4 : p.kind === 'bubble' ? 0.65 + t * 1.05 : 1 - t * 0.35);
      p.mesh.scale.setScalar(Math.max(0.005, s));
      (p.mesh.material as THREE.MeshBasicMaterial).opacity = (1 - t) * 0.85;
    }

    for (let i = this.leaves.length - 1; i >= 0; i--) {
      const l = this.leaves[i]!;
      l.age += step;
      l.x += l.vx * step;
      l.z += l.vz * step;
      l.mesh.position.set(l.x, l.y, l.z);
      l.mesh.rotation.y += step * 24;
      const hit = l.mine && onLeafHit ? onLeafHit(l) : false;
      if (hit || l.age >= l.life) {
        this.root.remove(l.mesh);
        (l.mesh.material as THREE.Material).dispose();
        this.leaves.splice(i, 1);
      }
    }

    for (let i = this.bills.length - 1; i >= 0; i--) {
      const b = this.bills[i]!;
      b.age += step;
      if (b.age >= b.life) {
        this.root.remove(b.mesh);
        (b.mesh.material as THREE.Material).dispose();
        this.bills.splice(i, 1);
        continue;
      }
      if (!b.landed) {
        b.vy -= 4.8 * step;
        b.vx *= Math.max(0, 1 - 1.6 * step);
        b.vz *= Math.max(0, 1 - 1.6 * step);
        b.mesh.position.x += b.vx * step;
        b.mesh.position.y += b.vy * step;
        b.mesh.position.z += b.vz * step;
        b.mesh.rotation.y += b.spinY * step;
        b.mesh.rotation.x += b.spinX * step;
        if (b.mesh.position.y <= b.floorY) {
          b.landed = true;
          b.mesh.position.y = b.floorY;
          b.mesh.rotation.set(-Math.PI / 2, b.mesh.rotation.y, 0);
        }
      }
      if (b.age > b.life - 1.5) {
        const fade = Math.max(0, (b.life - b.age) / 1.5);
        (b.mesh.material as THREE.MeshBasicMaterial).opacity = 0.96 * fade;
      }
    }

    for (let i = this.mists.length - 1; i >= 0; i--) {
      const m = this.mists[i]!;
      m.age += step;
      if (m.age >= m.life) {
        this.root.remove(m.mesh);
        (m.mesh.material as THREE.Material).dispose();
        this.mists.splice(i, 1);
        continue;
      }
      const t = m.age / m.life;
      m.x += m.vx * step;
      m.z += m.vz * step;
      m.mesh.position.x = m.x;
      m.mesh.position.y += m.vy * step;
      m.mesh.position.z = m.z;
      const grow = 1 + t * 1.45;
      m.mesh.scale.set(m.baseScale * 1.25 * grow, m.baseScale * 0.72 * grow, m.baseScale * 1.25 * grow);
      const fadeIn = Math.min(1, t * 4);
      const fadeOut = 1 - t;
      (m.mesh.material as THREE.MeshBasicMaterial).opacity = 0.42 * fadeIn * fadeOut;
    }

    for (let i = this.chunks.length - 1; i >= 0; i--) {
      const c = this.chunks[i]!;
      c.age += step;
      if (c.age >= c.life) {
        this.root.remove(c.mesh);
        (c.mesh.material as THREE.Material).dispose();
        this.chunks.splice(i, 1);
        continue;
      }
      c.vy -= 7.2 * step;
      c.mesh.position.x += c.vx * step;
      c.mesh.position.y += c.vy * step;
      c.mesh.position.z += c.vz * step;
      if (c.mesh.position.y <= c.floorY) {
        c.mesh.position.y = c.floorY;
        c.vy = -c.vy * 0.25;
        c.vx *= 0.65;
        c.vz *= 0.65;
        c.rx *= 0.5;
        c.ry *= 0.5;
      }
      c.mesh.rotation.x += c.rx * step;
      c.mesh.rotation.y += c.ry * step;
      if (c.age > c.life - 1.0) {
        (c.mesh.material as THREE.MeshBasicMaterial).opacity = Math.max(0, (c.life - c.age) / 1.0);
      }
    }
  }

  dispose() {
    for (const v of this.venoms) (v.mesh.material as THREE.Material).dispose();
    for (const p of this.particles) (p.mesh.material as THREE.Material).dispose();
    for (const l of this.leaves) (l.mesh.material as THREE.Material).dispose();
    for (const b of this.bills) (b.mesh.material as THREE.Material).dispose();
    for (const m of this.mists) (m.mesh.material as THREE.Material).dispose();
    for (const c of this.chunks) (c.mesh.material as THREE.Material).dispose();
    this.venoms = [];
    this.particles = [];
    this.leaves = [];
    this.bills = [];
    this.mists = [];
    this.chunks = [];
    this.venomGeo.dispose();
    this.sphereGeo.dispose();
    this.leafGeo.dispose();
    this.cashGeo.dispose();
    this.chunkGeo.dispose();
    this.root.removeFromParent();
  }
}
