import * as THREE from 'three';
import { PX } from './grid';
import { pixelTexture, sortOrder, tintNight, nightTone } from './PixelView';
import { kaijuArt, kaijuDirection, type KaijuAction } from './kaijuArt';
import { BREATH_COLORS, kaijuBeamPath, kaijuBreathPixels, type BeamPoint } from './kaijuBreath';

export interface PixelKaijuState extends BeamPoint {
  id: string;
  heading: number;
  action: KaijuAction;
  time: number;
  dying?: number;
  target?: BeamPoint | null;
  source: THREE.Object3D;
  beamSource?: THREE.Object3D | null;
}
interface Look { geometry: THREE.PlaneGeometry; texture: THREE.Texture }
interface Actor {
  mesh: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
  beam: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  firing: boolean;
  changedAt: number;
  beamKey: string;
}
const BEAM_RGB = new Map(BREATH_COLORS.map(c => [c, new THREE.Color(c)]));

export class PixelKaiju {
  readonly root = new THREE.Group();
  readonly effects = new THREE.Scene();
  sources: THREE.Object3D[] = [];
  private actors = new Map<string, Actor>();
  private looks = new Map<string, Look>();
  constructor(scene: THREE.Scene) { scene.add(this.root); }

  frame(list: PixelKaijuState[], night: number, now = performance.now()) {
    const seen = new Set<string>(), active = new Set<string>();
    this.sources = [];
    for (const p of list) {
      seen.add(p.id);
      this.sources.push(p.source);
      if (p.beamSource) this.sources.push(p.beamSource);
      const firing = !!p.target && p.action !== 'death';
      let actor = this.actors.get(p.id);
      if (!actor) {
        actor = {
          mesh: new THREE.Mesh(new THREE.PlaneGeometry(), new THREE.MeshBasicMaterial({ transparent: true, alphaTest: 0.5, depthTest: false, depthWrite: false })),
          beam: new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide })),
          firing, changedAt: firing ? now : -Infinity, beamKey: ''
        };
        // sprite 的幾何由快取接管，先放掉 Mesh 預設的空白幾何。
        actor.mesh.geometry.dispose();
        this.root.add(actor.mesh); this.effects.add(actor.beam);
        actor.beam.frustumCulled = false;
        this.actors.set(p.id, actor);
      }
      if (firing !== actor.firing) { actor.firing = firing; actor.changedAt = now; }
      const age = now - actor.changedAt;
      const jaw = p.action === 'death' ? 0 : firing ? (age < 120 ? 1 : 2) : age < 160 ? 1 : p.action === 'roar' && p.time < 0.8 ? 1 : 0;
      const direction = kaijuDirection(p.heading);
      const walking = p.action === 'walk' || p.action === 'run';
      const step = walking ? Math.floor(p.time / (p.action === 'run' ? 0.13 : 0.22)) % 4 : 0;
      const death = p.action === 'death' ? Math.min(3, Math.floor((p.dying ?? p.time) / 0.45)) : 0;
      const key = `${direction}:${step}:${jaw}:${death}`;
      active.add(key);
      let look = this.looks.get(key);
      if (!look) {
        const image = kaijuArt(direction, step, jaw, death / 3);
        const canvas = document.createElement('canvas'); canvas.width = image.w; canvas.height = image.h;
        canvas.getContext('2d')!.putImageData(new ImageData(new Uint8ClampedArray(image.rgba), image.w, image.h), 0, 0);
        const geometry = new THREE.PlaneGeometry(image.w / PX, image.h / PX).rotateX(-Math.PI / 2);
        geometry.translate(image.x0 + image.w / PX / 2, 0, image.z0 + image.h / PX / 2);
        look = { geometry, texture: pixelTexture(canvas) };
        this.looks.set(key, look);
      } else {
        this.looks.delete(key); this.looks.set(key, look); // LRU
      }
      actor.mesh.geometry = look.geometry; actor.mesh.material.map = look.texture;
      actor.mesh.position.set(p.x, p.y, p.z);
      actor.mesh.renderOrder = sortOrder(p.z + 2.5);
      tintNight(actor.mesh.material, nightTone(night));
      actor.beam.visible = firing;
      if (firing) {
        // 座標每格跟嘴更新；只有色帶脈動降到 12.5fps，轉身時不留下舊起點。
        const phase = Math.floor(now / 80) % 4;
        const path = kaijuBeamPath(p, p.target!);
        const beamKey = [path.from.x, path.from.z, path.to.x, path.to.z].map(v => Math.round(v * PX)).join(':') + `:${phase}`;
        if (beamKey !== actor.beamKey) {
          const spans = kaijuBreathPixels(p, p.target!, phase), count = spans.length * 6;
          let position = actor.beam.geometry.getAttribute('position') as THREE.BufferAttribute | undefined;
          let color = actor.beam.geometry.getAttribute('color') as THREE.BufferAttribute | undefined;
          if (!position || position.count < count) {
            const capacity = 2 ** Math.ceil(Math.log2(Math.max(1, count)));
            // 擴容才重建，避免每格新建／dispose GPU buffer。
            actor.beam.geometry.dispose(); actor.beam.geometry = new THREE.BufferGeometry();
            position = new THREE.BufferAttribute(new Float32Array(capacity * 3), 3).setUsage(THREE.DynamicDrawUsage);
            color = new THREE.BufferAttribute(new Float32Array(capacity * 3), 3).setUsage(THREE.DynamicDrawUsage);
            actor.beam.geometry.setAttribute('position', position); actor.beam.geometry.setAttribute('color', color);
          }
          let i = 0;
          for (const r of spans) {
            const rgb = BEAM_RGB.get(r.color)!;
            for (const [x, z] of [[r.x, r.z], [r.x, r.z + r.h], [r.x + r.w, r.z], [r.x + r.w, r.z], [r.x, r.z + r.h], [r.x + r.w, r.z + r.h]]) {
              position.setXYZ(i, x!, 0, z!); color!.setXYZ(i++, rgb.r, rgb.g, rgb.b);
            }
          }
          position.needsUpdate = true; color!.needsUpdate = true;
          actor.beam.geometry.setDrawRange(0, count); actor.beamKey = beamKey;
        }
        actor.beam.renderOrder = 1;
      }
    }
    for (const [id, actor] of this.actors) if (!seen.has(id)) {
      actor.mesh.removeFromParent(); actor.mesh.material.dispose();
      actor.beam.removeFromParent(); actor.beam.geometry.dispose(); actor.beam.material.dispose();
      this.actors.delete(id);
    }
    // 旋轉／攻擊的方向圖有上限；不隨長時間遊玩累積 GPU 貼圖。
    for (const [key, look] of this.looks) {
      if (this.looks.size <= 96) break;
      if (active.has(key)) continue;
      look.geometry.dispose(); look.texture.dispose(); this.looks.delete(key);
    }
  }
  dispose() {
    for (const a of this.actors.values()) { a.mesh.material.dispose(); a.beam.geometry.dispose(); a.beam.material.dispose(); }
    for (const l of this.looks.values()) { l.geometry.dispose(); l.texture.dispose(); }
    this.actors.clear(); this.looks.clear(); this.sources = []; this.root.clear(); this.root.removeFromParent(); this.effects.clear();
  }
}
