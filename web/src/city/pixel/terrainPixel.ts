// 2D 城外的地形與「3D 那份不畫」的標記（郊外地面第 2 輪，2026-11-12）。
// 山寺那座山：照 hillY 一格一格畫成像素地形（等高分層、明暗、等高線），山路、山頂平台、停車場也畫在同一張圖上，
// 貼在跟 3D 山同一套格線（hillGrid）的網格上——網格有真實高度，斜俯視（OBLIQUE）自動把高的地方往北畫，
// 人車照 pixelHeight 畫的位置就跟山路對得上。2D 底層那次把這片網格暫時放進 3D scene 畫，3D 的山、山路、山頂平台藏起來。
// paintHillTerrain、hillGround、hillBand、hillLight 是純計算（有測試）；PixelHill 才碰 DOM 與 Three.js。
import * as THREE from 'three';
import type { Point } from '../walk';
import { hillGrid, hillY, type Hill, type Suburbs } from '../suburbs';
import { PX, SHEET, TILE } from './grid';
import { nightTone, SHEET_URL } from './PixelView';
import { boxPoly, paintGround, PLATFORM_TILE, type WorldGround } from './world';
import { hash, PLATFORM_RIM, shadeRGB, type RGB } from './groundArt';

// ---- 3D 那份不畫的標記（同 ShrinePixel 的 markShrine） ----
const PIXEL_GROUND = 'pixelGround';
/** 'plaza'：平地聖地的平台方塊（2D 換成 world.ts 的地磚）；'hill'：山寺的山、山上的路、山頂平台（2D 換成 PixelHill） */
export type GroundMark = 'plaza' | 'hill';
export function markPixelGround<T extends THREE.Object3D>(o: T, kind: GroundMark): T {
  o.userData[PIXEL_GROUND] = kind;
  return o;
}
/** 標了的 3D 物件（hill：山的像素地形畫得出來才收 'hill' 的） */
export function pixelGroundMeshes(root: THREE.Object3D | null, hill: boolean): THREE.Object3D[] {
  const out: THREE.Object3D[] = [];
  root?.traverse((o) => {
    const k = o.userData[PIXEL_GROUND] as GroundMark | undefined;
    if (k === 'plaza' || (k === 'hill' && hill)) out.push(o);
  });
  return out;
}
/** 會投影子的 3D 物件（2D 底層那次暫時關掉：郊外的建築、模型在像素地面上投出很長的斜影，使用者回報不搭） */
export function shadowCasters(root: THREE.Object3D | null): THREE.Object3D[] {
  const out: THREE.Object3D[] = [];
  root?.traverse((o) => {
    if (o.castShadow) out.push(o);
  });
  return out;
}

// ---- 山的像素地形（純計算） ----
export const HILL_STEP = 0.5; // 等高分層：每 0.5 單位高一層（HILL 3 → 坡上 6 層、山頂 1 層）
export const HILL_MIN = 0.05; // 比這個低的當平地：透明，露出底下的像素草地（緩坡外緣跟草地接得起來）
// 由低到高（偏森林色往上變亮、偏黃），最後一個是山頂平地
const HILL_COLORS: RGB[] = ['#3b8f6e', '#44966f', '#4f9c6c', '#5ba268', '#68a764', '#76ac60', '#86b25e'].map(
  (c) => [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)] as const
);
const LIGHT = { x: -0.45, z: -0.89 }; // 往光源的方向（西北偏北：朝北、朝西的坡亮）
const CONTOUR = 0.72; // 等高線壓暗到幾成

/** 高度 y 落在第幾層：比 HILL_MIN 低是 −1（不畫）；到山頂 top 是最上面那層（山頂平地） */
export function hillBand(y: number, top: number): number {
  const n = Math.round(top / HILL_STEP);
  if (y < HILL_MIN) return -1;
  if (y >= top - 1e-3) return n;
  return Math.min(n - 1, Math.floor(y / HILL_STEP));
}
/** 坡面明暗（gx、gz 是往上坡的斜率）：面向光源的亮、背光的暗，量化成三階（像素畫的明暗分層，不是漸層） */
export function hillLight(gx: number, gz: number): number {
  const v = -(gx * LIGHT.x + gz * LIGHT.z);
  return v > 0.05 ? 1.1 : v < -0.05 ? 0.84 : 1;
}

export interface Rect { minX: number; maxX: number; minZ: number; maxZ: number }
/** 山（含緩坡）的世界範圍，左上角對齊 4 的整數倍（圖樣跟地面的格子對齊） */
export function hillRect(h: Hill): Rect {
  const { us, ss, world } = hillGrid(h);
  const u1 = us[us.length - 1]!;
  const s1 = ss[ss.length - 1]!;
  const pts = [world(us[0]!, ss[0]!), world(u1, ss[0]!), world(us[0]!, s1), world(u1, s1)];
  return {
    minX: Math.floor(Math.min(...pts.map((p) => p.x)) / 4) * 4,
    maxX: Math.ceil(Math.max(...pts.map((p) => p.x))),
    minZ: Math.floor(Math.min(...pts.map((p) => p.z)) / 4) * 4,
    maxZ: Math.ceil(Math.max(...pts.map((p) => p.z)))
  };
}

/**
 * 把山的地形畫進 RGBA 陣列（寬 width、每單位 px 像素、左上角是 r 的 minX、minZ）：每個像素照中心那點的 hillY 分層上色、
 * 照坡向分明暗，相鄰像素跨層的畫等高線（壓暗），再撒一點雜點；平地透明。
 */
export function paintHillTerrain(data: Uint8ClampedArray, width: number, h: Hill, r: Rect, px = PX) {
  const height = data.length / 4 / width;
  const top = h.y;
  const step = 1 / px;
  const ys = new Float32Array((width + 1) * (height + 1));
  // 先算每個像素中心的高度（多算右邊、下面一排，等高線與坡向要看鄰居）
  for (let j = 0; j <= height; j++)
    for (let i = 0; i <= width; i++) ys[j * (width + 1) + i] = hillY(h, { x: r.minX + (i + 0.5) * step, z: r.minZ + (j + 0.5) * step });
  const Y = (i: number, j: number) => ys[Math.min(j, height) * (width + 1) + Math.min(i, width)]!;
  for (let j = 0; j < height; j++)
    for (let i = 0; i < width; i++) {
      const y = Y(i, j);
      const band = hillBand(y, top);
      const k = (j * width + i) * 4;
      if (band < 0) {
        data[k + 3] = 0;
        continue;
      }
      // 坡向：用往前 2 個像素的差（1 個像素在緩坡上太小、量化後一格一格跳）
      const gx = (Y(i + 2, j) - Y(Math.max(0, i - 2), j)) / ((Math.min(i + 2, width) - Math.max(0, i - 2)) * step);
      const gz = (Y(i, j + 2) - Y(i, Math.max(0, j - 2))) / ((Math.min(j + 2, height) - Math.max(0, j - 2)) * step);
      let c = shadeRGB(HILL_COLORS[Math.min(band, HILL_COLORS.length - 1)]!, band === Math.round(top / HILL_STEP) ? 1 : hillLight(gx, gz));
      const right = hillBand(Y(i + 1, j), top);
      const down = hillBand(Y(i, j + 1), top);
      if ((right >= 0 && right !== band) || (down >= 0 && down !== band)) c = shadeRGB(c, CONTOUR);
      else {
        const n = hash(Math.round(r.minX * px) + i, Math.round(r.minZ * px) + j, 21);
        if (n < 0.06) c = shadeRGB(c, 0.88);
        else if (n > 0.965) c = shadeRGB(c, 1.12);
      }
      data[k] = c[0];
      data[k + 1] = c[1];
      data[k + 2] = c[2];
      data[k + 3] = 255;
    }
}

/** 山的圖上要另外畫的：山頂的平台（山寺石板）、停車場，與經過這片的郊區公路（山路、山腳的外環）；護欄另外畫 */
export function hillGround(s: Suburbs, r: Rect): WorldGround {
  const z = s.plazas.find((p) => p.kind === 'sansa' && p.y > 0);
  const fills: WorldGround['fills'] = z
    ? [
        { poly: boxPoly(z.box), tile: PLATFORM_TILE, art: 'pave-sansa', rim: PLATFORM_RIM },
        { poly: boxPoly(z.lot), tile: TILE.asphalt }
      ]
    : [];
  const near = (p: Point) => p.x >= r.minX - 4 && p.x <= r.maxX + 4 && p.z >= r.minZ - 4 && p.z <= r.maxZ + 4;
  const strips: WorldGround['strips'] = s.roads.filter((rd) => !rd.race && rd.pts.some(near)).map((rd) => ({ pts: rd.pts, w: rd.w, kind: 'road' as const }));
  return { fills, strips };
}

// ---- 畫出來（DOM、Three.js） ----
const RAIL = '#e4e2da'; // 山路護欄（一段一段的白色短柱）

/** 山寺那座山的 2D 像素地形：郊區換一份才重烤；素材圖載入前 mesh() 回 null（3D 的山照畫） */
export class PixelHill {
  private sheet: HTMLImageElement | null = null;
  private of: Suburbs | null = null;
  private obj: THREE.Mesh | null = null;

  constructor() {
    const img = new Image();
    img.onload = () => (this.sheet = img);
    img.src = SHEET_URL;
  }

  /** 這一份郊區的山（沒有山、素材還沒好回 null），顏色照夜色調 */
  mesh(s: Suburbs | null, night: number): THREE.Mesh | null {
    if (!this.sheet || !s?.hill) return null;
    if (this.of !== s) {
      this.dispose();
      this.obj = this.build(s, s.hill, this.sheet);
      this.of = s;
    }
    const tone = nightTone(night);
    (this.obj!.material as THREE.MeshBasicMaterial).color.setRGB(tone, tone, Math.min(1, tone * 1.08));
    return this.obj;
  }

  private build(s: Suburbs, h: Hill, sheet: HTMLImageElement) {
    const r = hillRect(h);
    const w = (r.maxX - r.minX) * PX;
    const d = (r.maxZ - r.minZ) * PX;
    const c = document.createElement('canvas');
    c.width = w;
    c.height = d;
    const g = c.getContext('2d')!;
    const img = g.createImageData(w, d);
    paintHillTerrain(img.data, w, h, r);
    g.putImageData(img, 0, 0);
    paintGround(g, sheet, SHEET, hillGround(s, r), r, false);
    // 護欄：沿下坡那側一段一段的短柱
    g.strokeStyle = RAIL;
    g.lineWidth = 0.12 * PX;
    g.setLineDash([0.18 * PX, 0.32 * PX]);
    for (const rd of s.roads)
      for (const rail of rd.rails ?? []) {
        g.beginPath();
        rail.forEach((p, i) => (i ? g.lineTo((p.x - r.minX) * PX, (p.z - r.minZ) * PX) : g.moveTo((p.x - r.minX) * PX, (p.z - r.minZ) * PX)));
        g.stroke();
      }
    g.setLineDash([]);
    const tex = new THREE.CanvasTexture(c);
    tex.magFilter = tex.minFilter = THREE.NearestFilter;
    tex.generateMipmaps = false;
    tex.colorSpace = THREE.SRGBColorSpace;
    // 網格：同 CityScene.hillMesh（hillGrid 格線上取 hillY，整格都在平地的不畫），多一組照世界 x、z 的 uv
    const { us, ss, world } = hillGrid(h);
    const pos: number[] = [];
    const uv: number[] = [];
    const ys: number[] = [];
    for (const sv of ss)
      for (const uvv of us) {
        const p = world(uvv, sv);
        const y = hillY(h, p);
        pos.push(p.x, y, p.z);
        uv.push((p.x - r.minX) / (r.maxX - r.minX), 1 - (p.z - r.minZ) / (r.maxZ - r.minZ));
        ys.push(y);
      }
    const n = us.length;
    const index: number[] = [];
    for (let j = 0; j + 1 < ss.length; j++)
      for (let i = 0; i + 1 < n; i++) {
        const a = j * n + i;
        if ([a, a + 1, a + n, a + n + 1].every((k) => ys[k]! < 0.005)) continue;
        index.push(a, a + n, a + 1, a + 1, a + n, a + n + 1);
      }
    const geo = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)).setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geo.setIndex(index);
    // 不受光、不收影子（像素圖自己有明暗）；平地那圈透明（alphaTest）露出底下的像素草地
    return new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: tex, alphaTest: 0.5, side: THREE.DoubleSide }));
  }

  dispose() {
    if (!this.obj) return;
    this.obj.removeFromParent();
    this.obj.geometry.dispose();
    const m = this.obj.material as THREE.MeshBasicMaterial;
    m.map?.dispose();
    m.dispose();
    this.obj = null;
    this.of = null;
  }
}
