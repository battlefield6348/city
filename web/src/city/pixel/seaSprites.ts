import * as THREE from 'three';
import type { SeaModelKind } from '../seaModel';
import { SEA_Y } from '../pier';
import { nightTone, tintNight } from './PixelView';

export const SEA_SPRITE_SPANS = { leviathan: 32, kraken: 32, tentacle: 16, navy: 8, heli: 8, cruiser: 20, speedboat: 6 } as const;
export type SeaSpriteKind = keyof typeof SEA_SPRITE_SPANS;
const FRAMES: Partial<Record<SeaSpriteKind, number>> = { tentacle: 4, heli: 2 };
export interface SeaSpritePose { id: string; kind: SeaModelKind; x: number; z: number; heading: number; y?: number; visible: boolean }

/** Shared image sheets; each view owns only its UV transform and material. */
export class SeaSprites {
  readonly root = new THREE.Group();
  private sheets = new Map<SeaSpriteKind, THREE.Texture>();
  private ready = new Set<SeaSpriteKind>();
  private views = new Map<string, THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>>();
  private disposed = false;

  constructor() {
    const loader = new THREE.TextureLoader();
    for (const kind of ['leviathan', 'kraken', 'tentacle', 'navy', 'heli'] as const) {
      const tex = loader.load(`${import.meta.env.BASE_URL}sprites/sea/${kind}.png`, () => {
        if (!this.disposed) this.ready.add(kind);
      });
      tex.magFilter = tex.minFilter = THREE.NearestFilter;
      tex.generateMipmaps = false; tex.colorSpace = THREE.SRGBColorSpace;
      this.sheets.set(kind, tex);
    }
  }

  has(kind: SeaModelKind) { return this.ready.has(kind); }

  frame(poses: SeaSpritePose[], night: number, seconds: number) {
    const seen = new Set<string>();
    for (const p of poses) {
      if (!this.ready.has(p.kind)) continue;
      seen.add(p.id);
      let mesh = this.views.get(p.id);
      // An id may switch from kraken to leviathan during a new encounter.
      if (mesh && mesh.userData.kind !== p.kind) { this.drop(mesh); this.views.delete(p.id); mesh = undefined; }
      if (!mesh) {
        const tex = this.sheets.get(p.kind)!.clone(); tex.needsUpdate = true;
        const span = SEA_SPRITE_SPANS[p.kind];
        mesh = new THREE.Mesh(new THREE.PlaneGeometry(span, span).rotateX(-Math.PI/2), new THREE.MeshBasicMaterial({ map: tex, transparent: true, alphaTest: 0.5, depthTest: false, depthWrite: false }));
        mesh.userData.kind = p.kind; this.views.set(p.id, mesh); this.root.add(mesh);
      }
      const frames = FRAMES[p.kind] ?? 1;
      const direction = ((Math.round(p.heading / (Math.PI/8)) % 16) + 16) % 16;
      const frame = Math.floor(seconds * 4) % frames;
      mesh.material.map!.repeat.set(1/16, 1/frames);
      mesh.material.map!.offset.set(direction/16, 1-(frame+1)/frames);
      mesh.visible = p.visible;
      mesh.position.set(p.x, p.y ?? SEA_Y, p.z);
      mesh.renderOrder = 10000 + Math.round(p.z * 16);
      tintNight(mesh.material, nightTone(night));
    }
    for (const [id, mesh] of this.views) if (!seen.has(id)) { this.drop(mesh); this.views.delete(id); }
  }

  private drop(mesh: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>) {
    mesh.removeFromParent(); mesh.geometry.dispose(); mesh.material.map?.dispose(); mesh.material.dispose();
  }
  dispose() {
    this.disposed = true;
    for (const mesh of this.views.values()) this.drop(mesh);
    for (const tex of this.sheets.values()) tex.dispose();
    this.views.clear(); this.sheets.clear(); this.root.removeFromParent();
  }
}
