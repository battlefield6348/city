import * as THREE from 'three';
import type { Point } from '../walk';
import { PX, OBLIQUE } from './grid';
import { nightTone, pixelTexture, SEE_THROUGH, sortOrder, tintNight } from './PixelView';
import { opaqueAt, raster, type Raster, type Shape } from './siteRaster';

/** 原生像素景物；每個物件有自己的腳點、排序、遮擋與破壞編號。 */
export interface SceneryPart { key: string; shape: Shape; at: Point; y?: number; dir?: number; frontView?: boolean; ground?: boolean; destroy?: string; underground?: boolean }
interface Drawn { part: SceneryPart; image: Raster; mesh: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial> }
const MARK = 'pixelScenery';
export function markScenery<T extends THREE.Object3D>(o: T, key: string): T { o.userData[MARK] = key; return o; }
export function sceneryMeshes(root: THREE.Object3D | null, ready: (key: string) => boolean) {
  const list: THREE.Object3D[] = [];
  root?.traverse(o => { if (typeof o.userData[MARK] === 'string' && ready(o.userData[MARK])) list.push(o); });
  return list;
}
export class ScenerySprites {
  readonly root = new THREE.Group();
  private ground = new THREE.Group();
  private drawn: Drawn[] = [];
  private readyKeys = new Set<string>();
  constructor(scene: THREE.Scene, groundScene?: THREE.Scene) { scene.add(this.root); (groundScene ?? scene).add(this.ground); }
  ready = (key: string) => this.readyKeys.has(key);
  build(parts: SceneryPart[], keys: string[]) {
    this.clear();
    for (const part of parts) {
      if (!part.shape.faces.length) continue;
      const image = raster(part.shape, part.dir ?? 0, part.frontView ?? false);
      const c = document.createElement('canvas'); c.width = image.w; c.height = image.h;
      c.getContext('2d')!.putImageData(new ImageData(new Uint8ClampedArray(image.rgba), image.w, image.h), 0, 0);
      const geo = new THREE.PlaneGeometry(image.w / PX, image.h / PX).rotateX(-Math.PI / 2);
      const material = new THREE.MeshBasicMaterial({ map: pixelTexture(c), transparent: true, depthTest: false, depthWrite: false, alphaTest: 0.08 });
      const mesh = new THREE.Mesh(geo, material);
      mesh.position.set(part.at.x + image.x0 + image.w / PX / 2, (part.y ?? 0) + 0.06, part.at.z + image.z0 + image.h / PX / 2);
      mesh.renderOrder = part.ground ? 5 : sortOrder(part.at.z + image.front);
      (part.ground && (part.y ?? 0) < 0.01 ? this.ground : this.root).add(mesh); this.drawn.push({ part, image, mesh });
    }
    keys.forEach(k => this.readyKeys.add(k));
  }
  frame(night: number, follow: (Point & { y?: number }) | null, destroyed?: ReadonlySet<string>) {
    for (const d of this.drawn) {
      tintNight(d.mesh.material, nightTone(night));
      d.mesh.visible = (!d.part.destroy || !destroyed?.has(d.part.destroy)) && (!d.part.underground || (follow?.y ?? 0) < -0.3);
      const p = follow && { x: follow.x, z: follow.z - 0.4 - OBLIQUE * (follow.y ?? 0) };
      d.mesh.material.opacity = p && this.covered(d, p, follow!.z) ? SEE_THROUGH : 1;
    }
  }
  private covered(d: Drawn, p: Point, z: number) {
    return !d.part.ground && d.mesh.visible && z < d.part.at.z + d.image.front - 0.05 && opaqueAt(d.image, p.x - d.part.at.x, p.z + OBLIQUE * (d.part.y ?? 0) - d.part.at.z);
  }
  covers(p: Point, z: number) { return this.drawn.some(d => this.covered(d, p, z)); }
  clear() {
    for (const d of this.drawn) { d.mesh.geometry.dispose(); d.mesh.material.map?.dispose(); d.mesh.material.dispose(); }
    this.root.clear(); this.ground.clear(); this.drawn = []; this.readyKeys.clear();
  }
  dispose() { this.clear(); this.root.removeFromParent(); this.ground.removeFromParent(); }
}
