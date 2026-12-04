import { treeKey } from '../treeDamage';
import { paintNature } from './natureArt';
import * as THREE from 'three';
import type { LeisureLayout } from '../leisure';
import { mountainPlantSpots, springBambooWorld } from '../leisurePlants';
import { plantSpots, SITE_GROUND, slopeY, type Plaza, type Suburbs } from '../suburbs';
import type { Point } from '../walk';
import { shown } from './grid';
import { nightTone, sortOrder } from './PixelView';

// 城外的樹在 2D 畫成像素樹（S125）：郊區森林與竹林、教堂行道樹、八卦山松樹、溫泉竹叢。
// 位置一律從 3D 種樹用的同一份純函式拿（不重新亂數），3D 那份標上 PIXEL_TREE，renderPixel 畫底層時藏起來。

/** 3D 的樹（mesh 或群組）標這個：2D 畫底層 3D 世界時藏起來，改畫像素樹。 */
export const PIXEL_TREE = 'pixelTree';
export function markPixelTree<T extends THREE.Object3D>(o: T): T {
  o.userData[PIXEL_TREE] = true;
  return o;
}

/** root 底下標了 PIXEL_TREE 的物件（renderPixel 藏起來的那批）。 */
export function treeMeshes(root: THREE.Object3D | null): THREE.Object3D[] {
  const out: THREE.Object3D[] = [];
  root?.traverse((o) => {
    if (o.userData[PIXEL_TREE]) out.push(o);
  });
  return out;
}

// 森林、竹林撒點的參數（數量、間距、種子）：3D（CityScene.plants）與 2D 共用，兩邊才會種在同一個地方
export const PLANT_ARGS: Record<'forest' | 'bamboo', [count: number, gap: number, seed: number]> = { forest: [70, 1.3, 11], bamboo: [90, 0.9, 23] };

// 像素樹的樣子（tilemap_packed.png 的格號，tile 是最上面那格，rows 是往下幾格）
// conifer：有樹幹的小針葉樹（森林）；tall：兩格高的大樹（八卦山 16 公尺的松樹）；slender：兩格高的細樹（竹叢）；round：圓樹冠（教堂行道樹）
export type TreeKind = 'conifer' | 'tall' | 'slender' | 'round' | 'rock';
export const TREE_SPRITES: Record<TreeKind, { tile: number; rows: 1 | 2 }> = {
  rock: { tile: 0, rows: 1 },
  conifer: { tile: 265, rows: 1 },
  tall: { tile: 232, rows: 2 },
  slender: { tile: 233, rows: 2 },
  round: { tile: 292, rows: 1 }
};

/** 一棵像素樹：y 是那裡的地形（真實高度，畫的時候再照 CityScene.pixelHeight 換算）。 */
export interface TreeSpot { x: number; z: number; y: number; kind: TreeKind; scale?: number }

/** 森林、竹林那座腹地的樹（位置與高度同 CityScene.plants）。 */
function siteTrees(s: Suburbs, z: Plaza): TreeSpot[] {
  const ground = SITE_GROUND[z.kind];
  if (ground !== 'forest' && ground !== 'bamboo') return [];
  const [count, gap, seed] = PLANT_ARGS[ground];
  const yAt = (p: Point) => (s.hill && z.y ? slopeY(s.hill, p) : z.y);
  return plantSpots(s, z, count, gap, seed).map((p) => ({ ...p, y: yAt(p), kind: ground === 'forest' ? 'conifer' : 'slender' }));
}

/** 城外所有要畫成像素的樹。 */
export function treeSpots(s: Suburbs | null, leisure: LeisureLayout | null): TreeSpot[] {
  const out: TreeSpot[] = [];
  for (const z of s?.plazas ?? []) {
    out.push(...siteTrees(s!, z));
    for (const p of (z.decor.churchTrees as Point[] | undefined) ?? []) out.push({ x: p.x, z: p.z, y: z.y, kind: 'round' });
  }
  if (leisure) {
    const { pines, rocks } = mountainPlantSpots(leisure);
    for (const p of pines) out.push({ x: p.x, z: p.z, y: p.y, kind: 'tall', scale: p.s });
    for (const p of rocks) out.push({ x: p.x, z: p.z, y: p.y, kind: 'rock', scale: p.s });
    for (const site of leisure.sites) if (site.kind === 'spring') for (const p of springBambooWorld(site)) out.push({ ...p, y: 0.06, kind: 'slender' });
  }
  return out;
}

/** 畫面上蓋住的範圍（地面座標）：樹腳在 (x, z)、畫的高度 y；圖往北延伸 rows 格。 */
export function treeRect(t: { x: number; z: number; kind: TreeKind; scale?: number }, y: number) {
  const foot = shown(t, y);
  const { w, h } = treeSize(t);
  return { minX: t.x - w / 2, maxX: t.x + w / 2, minZ: foot.z - h, maxZ: foot.z };
}

export function treeSize(t: { kind: TreeKind; scale?: number }) {
  const scale = t.scale ?? 1;
  return { w: (t.kind === 'tall' ? 2.8 : t.kind === 'rock' ? 1.5 : t.kind === 'round' ? 2.2 : t.kind === 'slender' ? 1.1 : 1.8) * scale, h: (t.kind === 'tall' ? 4.2 : t.kind === 'rock' ? 1.1 : t.kind === 'round' ? 3.1 : t.kind === 'slender' ? 1.5125 : 2.8) * scale };
}

const SEE_THROUGH = 0.35; // 擋住自己的樹變多透明（同建築）

/**
 * 2D 的像素樹：每棵一片平面（共用每種的幾何與材質），放在 PixelView.actors，跟人、車、建築一起照樹腳的 z 排先後。
 * 只有幾百棵、靜態、畫面外的照視錐剔除，所以不烤進大圖也不用 InstancedMesh（那樣就不能跟人車穿插前後）。
 */
export class PixelTrees {
  ready = false;
  private disposed = false;
  private looks = new Map<TreeKind, { geo: THREE.PlaneGeometry; mat: THREE.MeshBasicMaterial; see: THREE.MeshBasicMaterial; tex: THREE.Texture }>();
  private trees: { mesh: THREE.Mesh; spot: TreeSpot; y: number }[] = [];
  private key: { s: Suburbs | null; l: LeisureLayout | null } | null = null;

  constructor(private readonly scene: THREE.Scene) {
    for (const kind of Object.keys(TREE_SPRITES) as TreeKind[]) {
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = 32;
      paintNature(canvas.getContext('2d')!, kind === 'rock' ? 'rock' : kind === 'slender' ? 'bamboo' : kind === 'round' ? 'round' : 'pine');
      const tex = new THREE.CanvasTexture(canvas);
      tex.magFilter = tex.minFilter = THREE.NearestFilter;
      tex.generateMipmaps = false;
      tex.colorSpace = THREE.SRGBColorSpace;
      const opts = { map: tex, transparent: true, depthTest: false, depthWrite: false, alphaTest: 0.5 };
      this.looks.set(kind, {
        geo: new THREE.PlaneGeometry(treeSize({ kind }).w, treeSize({ kind }).h).rotateX(-Math.PI / 2), // 圖的上緣在北（−z）
        mat: new THREE.MeshBasicMaterial(opts),
        see: new THREE.MeshBasicMaterial({ ...opts, opacity: SEE_THROUGH, alphaTest: 0.05 }),
        tex
      });
    }
    const img = new Image();
    img.onload = () => {
      if (this.disposed) return;
      const look = this.looks.get('slender')!;
      const tex = new THREE.Texture(img);
      tex.magFilter = tex.minFilter = THREE.NearestFilter;
      tex.generateMipmaps = false; tex.colorSpace = THREE.SRGBColorSpace; tex.needsUpdate = true;
      look.tex.dispose(); look.tex = tex; look.mat.map = look.see.map = tex;
      look.mat.needsUpdate = look.see.needsUpdate = true;
      this.ready = true;
    };
    img.onerror = () => { if (!this.disposed) this.ready = true; };
    img.src = import.meta.env.BASE_URL + 'sprites/shrine-pixel/bamboo.png';
  }

  /** 郊區或八卦山換了（重建城市）才重種；height 是 CityScene.pixelHeight（地形照實、高出的壓縮）。 */
  sync(s: Suburbs | null, leisure: LeisureLayout | null, height: (p: Point, y: number) => number) {
    if (this.key && this.key.s === s && this.key.l === leisure) return;
    this.key = { s, l: leisure };
    this.clear();
    for (const spot of treeSpots(s, leisure)) {
      const look = this.looks.get(spot.kind)!;
      const mesh = new THREE.Mesh(look.geo, look.mat);
      const y = height(spot, spot.y);
      // 樹幹底部踩在種的位置：圖往北挪半張（再往南 0.1，素材的樹幹底下留了一兩個像素）
      const { h } = treeSize(spot);
      mesh.scale.setScalar(spot.scale ?? 1);
      mesh.position.set(spot.x, y, spot.z - h / 2 + 0.1);
      mesh.renderOrder = sortOrder(spot.z);
      mesh.matrixAutoUpdate = false;
      mesh.updateMatrix();
      this.scene.add(mesh);
      this.trees.push({ mesh, spot, y });
    }
  }

  /** 每格：夜色、擋住自己（鏡頭跟的那個，y 是畫的腳下高度）的樹變半透明。 */
  frame(night: number, follow: { x: number; y?: number; z: number } | null, exclude?: Plaza, destroyed: ReadonlySet<string> = new Set()) {
    const tone = nightTone(night);
    for (const look of this.looks.values()) for (const m of [look.mat, look.see]) m.color.setRGB(tone, tone, Math.min(1, tone * 1.08));
    const me = follow && shown({ x: follow.x, z: follow.z - 0.4 }, Math.max(0, follow.y ?? 0));
    const bounds = exclude ? { minX: Math.min(...exclude.area.map(p=>p.x)), maxX: Math.max(...exclude.area.map(p=>p.x)), minZ: Math.min(...exclude.area.map(p=>p.z)), maxZ: Math.max(...exclude.area.map(p=>p.z)) } : null;
    for (const t of this.trees) {
      t.mesh.visible = this.ready && !destroyed.has(treeKey(t.spot)) && (!bounds || t.spot.x < bounds.minX || t.spot.x > bounds.maxX || t.spot.z < bounds.minZ || t.spot.z > bounds.maxZ);
      let see = false;
      if (me && t.spot.z > follow!.z + 0.05 && Math.abs(t.spot.x - me.x) < treeSize(t.spot).w / 2) {
        const r = treeRect(t.spot, t.y);
        see = me.z >= r.minZ && me.z <= r.maxZ;
      }
      const look = this.looks.get(t.spot.kind)!;
      t.mesh.material = see ? look.see : look.mat;
    }
  }

  private clear() {
    for (const t of this.trees) t.mesh.removeFromParent();
    this.trees = [];
  }

  dispose() {
    this.disposed = true;
    this.clear();
    for (const look of this.looks.values()) {
      look.geo.dispose();
      look.mat.dispose();
      look.see.dispose();
      look.tex.dispose();
    }
  }
}
