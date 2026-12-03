import * as THREE from 'three';
import { inRegion, type Region } from './futureLook';
import type { LocalLight } from './futureShaders';
import { lampPosts, type CityLayout } from './layout';
import { decorSpots } from './decor';
import type { Rail } from './rail';

// AI 城局部光源的挑選（S228）：代表性街區裡固定的光源（路燈、車站、店面、招牌、號誌）建城時列一次，
// 會動的（列車車廂、玩家車燈、車流車燈）每格給；每格挑離鏡頭最近、優先度高的 N 盞寫進著色器（futureShaders.ts 的 LL）。
// 物件池：輸出陣列與顏色都重複用，每格不產生垃圾。

export interface Emitter extends LocalLight {
  prio: number; // 越大越優先（玩家車燈最高）
  walkOnly?: boolean; // 只在走進城市時用（S228 之後加的光源；俯瞰維持原樣，2026-12-03 使用者：不要去動俯視圖）
}

export const LIGHT_KIND = {
  lamp: { color: '#ffd89c', intensity: 1.6, range: 5.5, y: 1.9 }, // 公共照明暖白
  shop: { color: '#ffb45e', intensity: 1.3, range: 3.6, y: 0.9 }, // 店內暖琥珀溢到人行道
  sign: { color: '#e85c83', intensity: 1.1, range: 4, y: 2.2 }, // 洋紅招牌
  tech: { color: '#68d6cd', intensity: 0.9, range: 3.2, y: 0.6 }, // 科技青（導引燈、設備）
  station: { color: '#ffe2b8', intensity: 1.8, range: 7, y: 3 }, // 月台暖白
  under: { color: '#9fe3dc', intensity: 1, range: 4.5, y: 2 }, // 軌道下方
  train: { color: '#ffe6c4', intensity: 1.4, range: 5, y: 3.2 }, // 車廂窗光
  holo: { color: '#eafcff', intensity: 0.8, range: 4, y: 1.0 }, // 全息樹的白光：樹下濕地映亮一圈（2026-12-03 使用者：有全息樹的地方應該會因為反光而亮一點）
  neon: { color: '#6a5cff', intensity: 0.35, range: 5, y: 3 }, // 建築燈條（藍紫為主，主要給倒影；照牆很弱）
  headlight: { color: '#f4f1e8', intensity: 2.4, range: 6, y: 0.35 }, // 車燈
  siren: { color: '#ff2a3a', intensity: 1.8, range: 7, y: 4 }, // 通緝時圍過來的無人機（紅，藍色用 color 換）
  stop: { color: '#e74c4c', intensity: 0.7, range: 2.6, y: 0.08 }, // 停止提示
  walk: { color: '#65d6a0', intensity: 0.7, range: 2.6, y: 0.08 } // 行人通行
} as const;
export type LightKind = keyof typeof LIGHT_KIND;

const colors = new Map<string, THREE.Color>();
function linear(hex: string) {
  let c = colors.get(hex);
  if (!c) colors.set(hex, (c = new THREE.Color(hex)));
  return c;
}

// 每種光在濕地倒影裡的強度：全息樹、建築燈條主要就是要映在地上
const REFLECT: Partial<Record<LightKind, number>> = { holo: 2.4, neon: 1.2, station: 0.45, under: 0.45, train: 0.6 }; // 燈條 3.2 會在濕地變一大團淡紫、蓋掉路面標線

export function emitter(kind: LightKind, x: number, z: number, opts: { y?: number; color?: string; intensity?: number; range?: number; prio?: number } = {}): Emitter {
  const k = LIGHT_KIND[kind];
  return {
    reflect: REFLECT[kind] ?? 1,
    lamp: kind === 'lamp',
    x,
    y: opts.y ?? k.y,
    z,
    range: opts.range ?? k.range,
    color: linear(opts.color ?? k.color),
    intensity: opts.intensity ?? k.intensity,
    prio: opts.prio ?? (kind === 'holo' ? 0.5 : 0)
  };
}

export class LightPicker {
  statics: Emitter[] = [];
  private scored: { e: Emitter; s: number }[] = [];
  private out: LocalLight[] = [];

  /** 挑 max 盞：鏡頭 reach 以內，照「距離 − 優先度」排；超過 max 的截掉 */
  pick(cam: { x: number; z: number }, dynamics: ReadonlyArray<Emitter>, max: number, region: Region | null, walk: boolean, reach = 60): LocalLight[] {
    this.scored.length = 0;
    this.out.length = 0;
    if (max <= 0 || !inRegion(region, cam.x, cam.z, reach)) return this.out;
    const push = (e: Emitter) => {
      if (e.walkOnly && !walk) return;
      const d = Math.hypot(e.x - cam.x, e.z - cam.z) - e.range;
      if (d > reach) return;
      this.scored.push({ e, s: d - e.prio * 10 });
    };
    for (const e of this.statics) push(e);
    for (const e of dynamics) if (inRegion(region, e.x, e.z, 8)) push(e);
    this.scored.sort((a, b) => a.s - b.s);
    for (let i = 0; i < this.scored.length && i < max; i++) this.out.push(this.scored[i]!.e);
    return this.out;
  }
}

/** 代表性街區範圍（S228）：市政廣場街區往西含工單建築群、往東含東門轉乘站；找不到市政廣場就沒有街區 */
export function blockRegion(layout: CityLayout, rails: ReadonlyArray<Rail | null>): Region | null {
  const civic = layout.districts.find((d) => d.civic);
  if (!civic) return null;
  const r: Region = { minX: civic.x - 27, minZ: civic.z, maxX: civic.x + civic.width, maxZ: civic.z + 42 };
  for (const rail of rails) {
    const st = rail?.stations.find((s) => s.name === '東門站');
    if (st && Math.abs(st.center.z - (r.minZ + r.maxZ) / 2) < 30) r.maxX = Math.max(r.maxX, st.center.x + 4);
  }
  return r;
}

/** 街區裡固定的光源：路燈燈頭、兩條捷運東門站月台與站下、範圍內的高架橋墩 */
export function blockEmitters(layout: CityLayout, region: Region, rails: ReadonlyArray<Rail | null>): Emitter[] {
  const out: Emitter[] = [];
  for (const l of lampPosts(layout)) {
    const x = l.x + l.dx * 0.5, z = l.z + l.dz * 0.5;
    if (inRegion(region, x, z)) out.push(emitter('lamp', x, z));
  }
  for (const rail of rails) {
    if (!rail) continue;
    for (const st of rail.stations) {
      if (!inRegion(region, st.center.x, st.center.z, 4)) continue;
      const px = st.center.x + st.side.x * 0.9, pz = st.center.z + st.side.z * 0.9;
      out.push(emitter('station', px, pz, { y: st.floor + 1.1, prio: 0.3 }));
      out.push(emitter('under', st.center.x, st.center.z, { y: Math.max(1.2, st.floor - 0.6) }));
    }
    for (const p of rail.pillars) if (inRegion(region, p.cx, p.cz)) out.push(emitter('under', p.cx, p.cz, { y: 0.9, intensity: 0.55, range: 3 }));
  }
  return out;
}

// 建築燈條的霓虹色（跟 futureShaders.ts 的 fxNeon 同一組比例：藍紫為主）
const NEON = ['#4d8cff', '#9e66ff', '#55dad3', '#e85c83', '#d6ebff', '#ff8c40'];
const NEON_AT = [0.35, 0.7, 0.82, 0.91, 0.97, 1];
function neonAt(x: number, z: number) {
  const h = Math.abs(Math.sin(Math.floor(x / 3) * 127.1 + Math.floor(z / 3) * 311.7) * 43758.5453) % 1;
  return NEON[NEON_AT.findIndex((v) => h < v)] ?? NEON[0]!;
}

/** 街區裡全息樹的白光、建築燈條的藍紫光（S228 走路模式：讓濕地映出來）；buildings 是有燈條的系列建築（x、z、高度） */
export function glowEmitters(layout: CityLayout, region: Region, buildings: ReadonlyArray<{ x: number; z: number; h: number }>): Emitter[] {
  const out: Emitter[] = [];
  for (const s of decorSpots(layout)) if (s.kind !== 'planter' && inRegion(region, s.x, s.z)) out.push(emitter('holo', s.x, s.z));
  for (const b of buildings) if (inRegion(region, b.x, b.z)) out.push(emitter('neon', b.x, b.z, { y: Math.min(b.h * 0.6, 6), color: neonAt(b.x, b.z) }));
  for (const e of out) e.walkOnly = true;
  return out;
}
