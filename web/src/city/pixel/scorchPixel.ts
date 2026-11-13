import * as THREE from 'three';
import { hash, hex } from './groundArt';
import { pixelTexture, tintNight, nightTone } from './PixelView';

export interface PixelScar { id: number; x: number; y: number; z: number; radius: number; seed: number }
export const SCORCH_SIZE = 64;
export const SCORCH_SCALE = 0.6;

/** 灰褐色受損路面、放射裂紋與少量碎石；中心不塗死黑，外緣留出原路面。 */
export function scorchArt(seed: number) {
  const rgba = new Uint8ClampedArray(SCORCH_SIZE * SCORCH_SIZE * 4);
  const cracks = Array.from({ length: 5 }, (_, i) => ({ angle: hash(i, 3, seed) * Math.PI * 2, length: 0.55 + hash(i, 7, seed) * 0.33 }));
  const colors = ['#4e5048', '#777565', '#95917e', '#b0a58b'].map(hex);
  for (let y = 0; y < SCORCH_SIZE; y++) for (let x = 0; x < SCORCH_SIZE; x++) {
    const dx = (x - 31.5) / 30, dy = (y - 31.5) / 30, r = Math.hypot(dx, dy);
    if (r > 0.96) continue;
    const angle = Math.atan2(dy, dx), noise = hash(x >> 1, y >> 1, seed);
    const crack = r > 0.13 && cracks.some(c => {
      const bend = Math.sin(r * 18 + c.angle) * 0.04;
      const d = Math.atan2(Math.sin(angle - c.angle - bend), Math.cos(angle - c.angle - bend));
      return r < c.length && Math.abs(d) * r < 0.025;
    });
    const stone = r > 0.48 && r < 0.85 && hash(x >> 2, y >> 2, seed + 17) > 0.9 && x % 4 < 3 && y % 4 < 2;
    const stain = r < 0.72 + Math.sin(angle * 7 + seed) * 0.07 && noise > 0.36 + r * 0.35;
    if (!crack && !stone && !stain) continue;
    const col = colors[crack ? 0 : stone ? 2 + ((x + y) % 2) : noise > 0.75 ? 1 : 0]!;
    rgba.set([...col, crack || stone ? 230 : 90], (y * SCORCH_SIZE + x) * 4);
  }
  return rgba;
}

export class PixelScars {
  readonly scene = new THREE.Scene();
  sources: THREE.Object3D[] = [];
  private textures = new Map<number, THREE.Texture>();
  private marks = new Map<number, { seed: number; mesh: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial> }>();
  private geometry = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  frame(list: PixelScar[], sources: THREE.Object3D[], night: number) {
    this.sources = sources;
    const seen = new Set<number>();
    for (const p of list) {
      seen.add(p.id);
      let mark = this.marks.get(p.id);
      if (!mark) {
        mark = { seed: -1, mesh: new THREE.Mesh(this.geometry, new THREE.MeshBasicMaterial({ transparent: true, depthTest: false, depthWrite: false })) };
        this.marks.set(p.id, mark); this.scene.add(mark.mesh);
      }
      if (mark.seed !== p.seed) {
        const variant = ((p.seed % 8) + 8) % 8;
        let texture = this.textures.get(variant);
        if (!texture) {
          const canvas = document.createElement('canvas'); canvas.width = canvas.height = SCORCH_SIZE;
          canvas.getContext('2d')!.putImageData(new ImageData(scorchArt(variant), SCORCH_SIZE, SCORCH_SIZE), 0, 0);
          texture = pixelTexture(canvas); this.textures.set(variant, texture);
        }
        mark.mesh.material.map = texture; mark.mesh.material.needsUpdate = true;
        mark.mesh.position.set(p.x, p.y, p.z);
        mark.mesh.scale.set(p.radius * SCORCH_SCALE * 2, 1, p.radius * SCORCH_SCALE * 2);
        mark.mesh.renderOrder = p.id;
        mark.seed = p.seed;
      }
      tintNight(mark.mesh.material, nightTone(night));
    }
    for (const [id, mark] of this.marks) if (!seen.has(id)) {
      mark.mesh.removeFromParent(); mark.mesh.material.dispose(); this.marks.delete(id);
    }
  }
  dispose() {
    for (const m of this.marks.values()) m.mesh.material.dispose();
    for (const t of this.textures.values()) t.dispose();
    this.geometry.dispose(); this.marks.clear(); this.textures.clear(); this.scene.clear(); this.sources = [];
  }
}
