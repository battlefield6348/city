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
  kind: 'fire' | 'water' | 'haunt';
  baseScale: number;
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

const MAX_VENOM = 48;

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

  private readonly venomGeo = new THREE.CircleGeometry(0.16, 12);
  private readonly sphereGeo = new THREE.SphereGeometry(1, 7, 6);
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
      if (p.kind === 'water') p.vy -= 4.2 * step;
      else p.vy += 0.5 * step;
      const s = p.baseScale * (p.kind === 'fire' ? 1 + t * 1.4 : 1 - t * 0.35);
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
  }

  dispose() {
    for (const v of this.venoms) (v.mesh.material as THREE.Material).dispose();
    for (const p of this.particles) (p.mesh.material as THREE.Material).dispose();
    for (const l of this.leaves) (l.mesh.material as THREE.Material).dispose();
    this.venoms = [];
    this.particles = [];
    this.leaves = [];
    this.venomGeo.dispose();
    this.sphereGeo.dispose();
    this.leafGeo.dispose();
    this.root.removeFromParent();
  }
}
