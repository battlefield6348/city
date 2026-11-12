// 2D 像素模式的四座聖地（媽祖廟、山寺、教堂、金字塔；S125，2026-11-12）：照 siteModels 的描述、siteRaster 逐像素畫成獨立的圖，
// 擺在 3D 模型的世界座標（siteCenter、rotY），碰撞與互動點照舊用 3D 的資料；神社另外由 ShrinePixel 畫（不動它）。
// 圖是程式畫的、同步就好，所以 sync 那一格就 ready，3D 那份（markSite 標的）同時藏起來。
import * as THREE from 'three';
import { siteCenter, siteToWorld, type Plaza, type SiteKind } from '../suburbs';
import type { Point } from '../walk';
import { OBLIQUE, PX } from './grid';
import { sortOrder } from './PixelView';
import { ART_KINDS, siteArt, type ArtKind, type Glow, type SiteArt } from './siteModels';
import { dirOf, opaqueAt, raster, type Raster, type Shape } from './siteRaster';

const PIXEL_SITE = 'pixelSite';
/** 標成「2D 有像素版本」的 3D 聖地模型（renderPixel 畫底層時藏起來）。 */
export function markSite<T extends THREE.Object3D>(object: T, kind: SiteKind): T {
  object.userData[PIXEL_SITE] = kind;
  return object;
}
/** root 底下標過、而且 ready(那座) 的 3D 物件。 */
export function siteMeshes(root: THREE.Object3D | null, ready: (kind: SiteKind) => boolean) {
  const result: THREE.Object3D[] = [];
  root?.traverse((o) => {
    const k = o.userData[PIXEL_SITE] as SiteKind | undefined;
    if (k && ready(k)) result.push(o);
  });
  return result;
}

/** 世界座標換成那座聖地的建築座標（siteToWorld 的反向）。 */
export function siteLocal(site: Plaza, p: Point): Point {
  const c = siteCenter(site), dx = p.x - c.x, dz = p.z - c.z;
  return { x: dx * Math.cos(site.rotY) - dz * Math.sin(site.rotY), z: dx * Math.sin(site.rotY) + dz * Math.cos(site.rotY) };
}

/** 那座聖地的那一張圖（同一個朝向只畫一次）。 */
const rasters = new Map<string, Raster>();
export function siteRaster(kind: ArtKind, dir: number, part: string, shape: Shape) {
  const key = `${kind}:${dir}:${part}`;
  let r = rasters.get(key);
  if (!r) rasters.set(key, (r = raster(shape, dir)));
  return r;
}

const SEE_THROUGH = 0.35; // 擋住自己時建築變多透明（同城市建築）
const GROUND_ORDER = 5; // 石板、拜墊：在所有人車下面
const CUT_ORDER = 6; // 室內剖面
const tone = (night: number) => 1 - night * 0.55;

interface Sprite { mesh: THREE.Mesh; raster: Raster; front: number }
interface Built {
  kind: ArtKind;
  site: Plaza;
  dir: number;
  art: SiteArt;
  building: Sprite;
  cutaway: Sprite;
  props: Sprite[];
  slots: THREE.Mesh[];
  flames: THREE.Mesh[];
  fire: THREE.Mesh | null;
  sticks: THREE.Mesh[];
}

export interface SiteState {
  lamps: number; // 媽祖廟光明燈亮幾盞
  candles: number; // 教堂獻燭台點了幾根
  fire: boolean; // 金爐在燒
  incense: number; // 天公爐插了幾把香
}

export class SitePixel {
  private root = new THREE.Group();
  private built = new Map<ArtKind, Built>();
  private plazas: Plaza[] | null = null;
  private materials: THREE.MeshBasicMaterial[] = [];
  private textures: THREE.Texture[] = [];

  constructor(actors: THREE.Scene) {
    actors.add(this.root);
  }

  /** 這座的像素版本畫好了沒（好了 3D 那份才藏）。 */
  ready(kind: SiteKind) {
    return this.built.has(kind as ArtKind);
  }

  private material(options: THREE.MeshBasicMaterialParameters) {
    const m = new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, depthTest: false, ...options });
    m.userData.base = m.color.clone();
    this.materials.push(m);
    return m;
  }

  private sprite(site: Plaza, r: Raster, order: number | null): Sprite {
    const canvas = document.createElement('canvas');
    canvas.width = r.w;
    canvas.height = r.h;
    canvas.getContext('2d')!.putImageData(new ImageData(new Uint8ClampedArray(r.rgba), r.w, r.h), 0, 0);
    const texture = new THREE.CanvasTexture(canvas);
    texture.minFilter = texture.magFilter = THREE.NearestFilter;
    texture.generateMipmaps = false;
    texture.colorSpace = THREE.SRGBColorSpace;
    this.textures.push(texture);
    const w = r.w / PX, h = r.h / PX, c = siteCenter(site);
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h).rotateX(-Math.PI / 2), this.material({ map: texture, alphaTest: 0.08 }));
    mesh.position.set(c.x + r.x0 + w / 2, site.y + 0.06, c.z + r.z0 + h / 2);
    const front = c.z + r.front;
    mesh.renderOrder = order ?? sortOrder(front);
    this.root.add(mesh);
    return { mesh, raster: r, front };
  }

  /** 一個疊上去的小亮點（點亮的燈、燭火）：建築座標的點照斜俯視往北挪。 */
  private glow(site: Plaza, g: Glow, w: number, h: number, order: number | null) {
    const at = siteToWorld(site, g);
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h).rotateX(-Math.PI / 2), this.material({ color: g.color }));
    mesh.position.set(at.x, site.y + 0.1, at.z - OBLIQUE * g.y);
    mesh.renderOrder = order ?? sortOrder(at.z) + 1; // 沒指定就照自己的位置排（燈架上的燈跟燈架同一排）
    mesh.visible = false;
    this.root.add(mesh);
    return mesh;
  }

  /** 郊區換了（重建城市）才重畫；同一份不動。 */
  sync(plazas: Plaza[] | null) {
    if (plazas === this.plazas) return;
    this.clear();
    this.plazas = plazas;
    for (const site of plazas ?? []) {
      if (!(ART_KINDS as string[]).includes(site.kind)) continue;
      const kind = site.kind as ArtKind, art = siteArt(kind), dir = dirOf(site.rotY);
      this.sprite(site, siteRaster(kind, dir, 'ground', art.ground), GROUND_ORDER);
      const building = this.sprite(site, siteRaster(kind, dir, 'building', art.building), null);
      const cutaway = this.sprite(site, siteRaster(kind, dir, 'cutaway', art.cutaway), CUT_ORDER);
      cutaway.mesh.visible = false;
      const props = art.props.map((s, i) => this.sprite(site, siteRaster(kind, dir, `prop${i}`, s), null));
      // 光明燈掛在燈架正面：那面朝南（正面朝南的朝向）才看得到
      const slotOrder = art.slotFace === 'inside' ? CUT_ORDER + 1 : null;
      const slots = art.slotFace === 'front' && dir !== 0 ? [] : (art.slots ?? []).map((g) => this.glow(site, g, art.slotFace === 'inside' ? 0.06 : 0.16, art.slotFace === 'inside' ? 0.08 : 0.12, slotOrder));
      const flames = (art.flames ?? []).map((g) => this.glow(site, g, 0.07, 0.1, CUT_ORDER + 1));
      let fire: THREE.Mesh | null = null;
      const sticks: THREE.Mesh[] = [];
      if (kind === 'mazu') {
        // 金爐煙囪口冒火（四個朝向都看得到）、天公爐的香
        fire = this.glow(site, { x: 3.6, y: 2.2, z: 4.6, color: '#ff8a1f' }, 0.26, 0.3, sortOrder(siteToWorld(site, { x: 3.6, z: 5.2 }).z) + 1);
        for (let i = 0; i < 6; i++) sticks.push(this.glow(site, { x: -0.12 + i * 0.05, y: 0.48, z: 4.4 + (i % 2) * 0.04, color: '#b5462b' }, 0.03, 0.18, sortOrder(siteToWorld(site, { x: 0, z: 4.7 }).z) + 1));
      }
      this.built.set(kind, { kind, site, dir, art, building, cutaway, props, slots, flames, fire, sticks });
    }
  }

  /** 每格：夜色、人走進建築就換剖面、擋住自己的建築變半透明、點亮的燈與火。player 是走路中的自己（世界座標）。 */
  frame(night: number, player: Point | null, state: SiteState) {
    for (const m of this.materials) m.color.copy(m.userData.base as THREE.Color).multiplyScalar(tone(night));
    const t = performance.now() / 1000;
    for (const b of this.built.values()) {
      const inside = !!player && b.art.inside(siteLocal(b.site, player));
      b.building.mesh.visible = !inside;
      b.cutaway.mesh.visible = inside;
      const behind = !!player && !inside && this.covered(b, b.building, { x: player.x, z: player.z - 0.4 }, player.z);
      (b.building.mesh.material as THREE.MeshBasicMaterial).opacity = behind ? SEE_THROUGH : 1;
      for (const p of b.props) (p.mesh.material as THREE.MeshBasicMaterial).opacity = player && this.covered(b, p, { x: player.x, z: player.z - 0.4 }, player.z) ? SEE_THROUGH : 1;
      const lit = b.kind === 'mazu' ? state.lamps : state.candles;
      b.slots.forEach((m, i) => (m.visible = i < lit && (b.art.slotFace !== 'inside' || inside)));
      b.flames.forEach((m, i) => {
        m.visible = inside;
        m.scale.z = 0.85 + Math.sin(t * 19 + i * 1.7) * 0.15;
      });
      if (b.fire) {
        b.fire.visible = state.fire;
        b.fire.scale.set(0.8 + Math.sin(t * 23) * 0.2, 1, 0.8 + Math.sin(t * 17) * 0.25);
      }
      b.sticks.forEach((m, i) => (m.visible = i < state.incense));
    }
  }

  // 圖蓋住畫出來的那一點 p（地面座標），而且圖的南緣比腳下 z 更南：被擋住
  private covered(b: Built, s: Sprite, p: Point, z: number) {
    if (!s.mesh.visible || z >= s.front - 0.05) return false;
    const c = siteCenter(b.site);
    return opaqueAt(s.raster, p.x - c.x, p.z + OBLIQUE * b.site.y - c.z);
  }

  /** 畫出來的點 p、腳下 z 的人被哪座聖地的建築或道具擋住（PixelView 畫剪影用）。 */
  covers(p: Point, z: number) {
    for (const b of this.built.values()) {
      if (this.covered(b, b.building, p, z)) return true;
      for (const s of b.props) if (this.covered(b, s, p, z)) return true;
    }
    return false;
  }

  private clear() {
    this.root.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) (o as THREE.Mesh).geometry.dispose();
    });
    this.root.clear();
    for (const m of this.materials) m.dispose();
    for (const t of this.textures) t.dispose();
    this.materials = [];
    this.textures = [];
    this.built.clear();
    this.plazas = null;
  }

  dispose() {
    this.clear();
    this.root.removeFromParent();
  }
}
