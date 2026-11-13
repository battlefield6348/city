// 八卦山的像素台地：以實際高度網格承載手繪色階，路面保持原連續坡度。
import * as THREE from 'three';
import { mountainGround, mountainMesh, SUMMIT_R, type Mountain } from '../mountain';
import type { Point } from '../walk';
import { PX, SHEET, TILE } from './grid';
import { hex, type RGB } from './groundArt';
import { nightTone, pixelTexture, SHEET_URL, tintNight } from './PixelView';
import { boxPoly, paintGround, type Rect } from './world';

export const TERRACE_HEIGHT = 3;
const GRASS = ['#54794b', '#60894e', '#6e9953', '#7da75b', '#8eb566', '#9cbe6d', '#acc878'].map(hex);
const ROCK = ['#53534f', '#6e6b5a', '#89816a', '#a39b79'].map(hex);
const LIP = hex('#b2c97a');

/** 固定色票的台面、岩壁與草皮亮邊；不使用連續法線光照或逐點雜訊。 */
export function terraceColor(y: number, north: number, south: number, x: number, z: number): RGB | null {
  if (y < 0.04) return null;
  const band = Math.floor(y / TERRACE_HEIGHT);
  const phase = y / TERRACE_HEIGHT - band;
  const slope = Math.abs(south - north);
  if (band > 0 && phase < 0.23 && slope > 0.015) {
    // 每層下方的岩壁：石層橫縫與錯開的短裂紋。
    const row = Math.floor(z * PX);
    if (row % 9 === 0 || (Math.floor(x * PX) + Math.floor(row / 9) * 7) % 27 === 0) return ROCK[0]!;
    return ROCK[south < north ? 1 : 2]!;
  }
  if (band > 0 && phase >= 0.23 && phase < 0.27 && slope > 0.015) return LIP;
  const base = GRASS[Math.min(6, band)]!;
  // 小片草葉，避免密集碎點；同一張世界格線不因重建而閃爍。
  const ix = Math.floor(x * PX), iz = Math.floor(z * PX);
  if (((ix % 53 + 53) % 53) < 3 && ((iz % 47 + 47) % 47) === 0) return GRASS[Math.min(6, band + 1)]!;
  return base;
}

export function mountainRect(m: Mountain): Rect {
  return { minX: Math.floor(m.box.minX / 4) * 4, minZ: Math.floor(m.box.minZ / 4) * 4, maxX: Math.ceil(m.box.maxX / 4) * 4, maxZ: Math.ceil(m.box.maxZ / 4) * 4 };
}

export function paintMountainTerrain(data: Uint8ClampedArray, width: number, m: Mountain, r: Rect, px = PX) {
  const height = data.length / (4 * width);
  // 每像素只查一次高度；整張圖的相鄰列拿來判斷岩壁方向。
  const ys = new Float32Array(width * (height + 2));
  for (let j = -1; j <= height; j++) for (let i = 0; i < width; i++)
    ys[(j + 1) * width + i] = mountainGround(m, { x: r.minX + (i + 0.5) / px, z: r.minZ + (j + 0.5) / px }) ?? 0;
  for (let j = 0; j < height; j++) for (let i = 0; i < width; i++) {
    const c = terraceColor(ys[(j + 1) * width + i]!, ys[j * width + i]!, ys[(j + 2) * width + i]!, r.minX + i / px, r.minZ + j / px);
    const k = (j * width + i) * 4;
    if (c) { data[k] = c[0]; data[k + 1] = c[1]; data[k + 2] = c[2]; }
    data[k + 3] = c ? 255 : 0;
  }
}

const MARK = 'pixelMountain';
export function markMountain<T extends THREE.Object3D>(o: T): T { o.userData[MARK] = true; return o; }
export function mountainMeshes(root: THREE.Object3D | null): THREE.Object3D[] {
  const out: THREE.Object3D[] = [];
  root?.traverse(o => { if (o.userData[MARK]) out.push(o); });
  return out;
}

export class PixelMountain {
  private sheet: HTMLImageElement | null = null;
  private of: Mountain | null = null;
  private obj: THREE.Mesh | null = null;
  constructor() {
    const img = new Image();
    img.onload = () => { this.sheet = img; };
    img.src = SHEET_URL;
  }
  mesh(m: Mountain | null, night: number): THREE.Mesh | null {
    if (!m || !this.sheet) return null;
    if (this.of !== m) {
      this.dispose();
      this.obj = this.build(m, this.sheet);
      this.of = m;
    }
    tintNight(this.obj!.material as THREE.MeshBasicMaterial, nightTone(night));
    return this.obj;
  }
  private build(m: Mountain, sheet: HTMLImageElement) {
    const r = mountainRect(m), w = (r.maxX - r.minX) * PX, h = (r.maxZ - r.minZ) * PX;
    const canvas = document.createElement('canvas'); canvas.width = w; canvas.height = h;
    const g = canvas.getContext('2d')!, image = g.createImageData(w, h);
    paintMountainTerrain(image.data, w, m, r); g.putImageData(image, 0, 0);
    const summit = Array.from({ length: 64 }, (_, i) => ({ x: m.summit.x + Math.cos(i / 64 * Math.PI * 2) * SUMMIT_R, z: m.summit.z + Math.sin(i / 64 * Math.PI * 2) * SUMMIT_R }));
    paintGround(g, sheet, SHEET, { fills: [{ poly: boxPoly(m.lot), tile: TILE.asphalt }, { poly: summit, tile: 36, art: 'pave-sansa', rim: '#4b6246' }], strips: [{ pts: m.road.pts, w: m.road.w, kind: 'road' }] }, r, false);
    const path = (pts: Point[]) => { g.beginPath(); pts.forEach((p, i) => { const x = (p.x - r.minX) * PX, z = (p.z - r.minZ) * PX; if (i) g.lineTo(x, z); else g.moveTo(x, z); }); };
    // 兩色護欄有接觸陰影，不再混入原本細密的 3D 金屬桿。
    for (const rail of m.road.rails ?? []) {
      path(rail); g.strokeStyle = '#3d4947'; g.lineWidth = 0.2 * PX; g.stroke();
      path(rail); g.strokeStyle = '#d1d5ba'; g.lineWidth = 0.1 * PX; g.setLineDash([0.5 * PX, 0.25 * PX]); g.stroke(); g.setLineDash([]);
    }
    g.strokeStyle = '#e3dfc9'; g.lineWidth = 1;
    for (const slots of [m.slots, m.summitSlots]) for (const s of slots) {
      const c = Math.cos(s.heading), n = Math.sin(s.heading);
      for (const side of [-0.8, 0.8]) {
        path([-1, 1].map(d => ({ x: s.x + c * side + n * d, z: s.z - n * side + c * d }))); g.stroke();
      }
    }
    const { pos, index } = mountainMesh(m), uv: number[] = [];
    for (let i = 0; i < pos.length; i += 3) uv.push((pos[i]! - r.minX) / (r.maxX - r.minX), 1 - (pos[i + 2]! - r.minZ) / (r.maxZ - r.minZ));
    const geo = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(pos, 3)).setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(index);
    return new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: pixelTexture(canvas), alphaTest: 0.5, side: THREE.DoubleSide }));
  }
  dispose() {
    if (this.obj) { this.obj.removeFromParent(); this.obj.geometry.dispose(); const m = this.obj.material as THREE.MeshBasicMaterial; m.map?.dispose(); m.dispose(); }
    this.obj = null; this.of = null;
  }
}
