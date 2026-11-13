import * as THREE from 'three';
import { CORNER, DECK_WIDTH, HIGHWAY_HEIGHT, LANE, LANE_WIDTH, MEDIAN, ribbonNormal, type Highway } from '../highway';
import type { Rail } from '../rail';
import type { Box, Point } from '../walk';
import { PX, SHEET, TILE } from './grid';

// 2D 的高架、匝道、橫貫線、環狀線軌道與橋墩（S125）：照 highway.ts／rail.ts 的路線做成貼像素圖的帶子，放在真實高度——
// 斜俯視在鏡頭投影裡做，高的帶子自動往北挪、浮在地面上。3D 那份在 renderPixel 時藏起來（markSwap／hideSwapped）。
// 跟像素城市其他平面不同：這一層自己一次畫（renderPixel 清掉深度後），用深度測試決定上下（上下兩層、環道從自己底下穿過都對），
// 之後畫的 3D 車站、列車跟它共用深度。

const T = SHEET.tile;
const ROAD_PERIOD = 2; // 路面貼圖沿路幾單位重複一次（中線虛線一段 + 空一段）
const RAIL_PERIOD = 1;
const DECK_T = 0.15; // 橋面厚（側面畫多高，同 CityScene.addHighway）
const BED_W = 1.3; // 道床寬（同 addRail）
const BED_T = 0.24; // 道床在軌面下多厚（RAIL_DECK）
const FILL_BELOW = 1.7; // 軌道低於這個的那段底下是填實的（同 addRail）
const RAIL_PIER = 0.36;
const RING_PIER = 0.4;
const PILLAR_EVERY = 5; // 環線橋墩間距（同 CityScene 的 PILLAR_EVERY）
const LIFT = 0.01; // 帶狀路面比環線橋面高一點：加減速車道併進橋面那段蓋過橋面的護欄（開口），不會深度打架
const SIDE = '#8f959c'; // 橋面、道床的側面
const SIDE_DARK = '#6f757c';

/** 圓角矩形的中心線（highway.ts 的環線：半寬 hx、半深 hz、圓角 r），往外 e，每 step 取一點，頭尾同一點（封閉）。 */
export function ringLine(hx: number, hz: number, r: number, step: number, e = 0): Point[] {
  const a = hx + e;
  const b = hz + e;
  const rr = r + e;
  // 四段直線、四個圓角，從北邊直線左端順時針（往 +x）
  const segs: ((t: number) => Point)[] = [];
  const lens: number[] = [];
  const line = (p: Point, q: Point) => {
    segs.push((t) => ({ x: p.x + (q.x - p.x) * t, z: p.z + (q.z - p.z) * t }));
    lens.push(Math.hypot(q.x - p.x, q.z - p.z));
  };
  const arc = (c: Point, a0: number) => {
    segs.push((t) => ({ x: c.x + rr * Math.cos(a0 + (Math.PI / 2) * t), z: c.z + rr * Math.sin(a0 + (Math.PI / 2) * t) }));
    lens.push((Math.PI / 2) * rr);
  };
  line({ x: -a + rr, z: -b }, { x: a - rr, z: -b });
  arc({ x: a - rr, z: -b + rr }, -Math.PI / 2);
  line({ x: a, z: -b + rr }, { x: a, z: b - rr });
  arc({ x: a - rr, z: b - rr }, 0);
  line({ x: a - rr, z: b }, { x: -a + rr, z: b });
  arc({ x: -a + rr, z: b - rr }, Math.PI / 2);
  line({ x: -a, z: b - rr }, { x: -a, z: -b + rr });
  arc({ x: -a + rr, z: -b + rr }, Math.PI);
  const out: Point[] = [];
  segs.forEach((f, i) => {
    const n = Math.max(1, Math.ceil(lens[i]! / step));
    for (let k = 0; k < n; k++) out.push(f(k / n));
  });
  out.push({ ...out[0]! });
  return out;
}

/** 累積長度。 */
export function cumulative(pts: Point[]): number[] {
  const s = [0];
  for (let k = 1; k < pts.length; k++) s.push(s[k - 1]! + Math.hypot(pts[k]!.x - pts[k - 1]!.x, pts[k]!.z - pts[k - 1]!.z));
  return s;
}

/** 帶子的頂點：每點左右各一個（u 0 在法線那側），v 照累積長度 ÷ 貼圖週期；ys 是每點高度。 */
export function stripVerts(pts: Point[], ys: number[], width: number, period: number) {
  const pos: number[] = [];
  const uv: number[] = [];
  const s = cumulative(pts);
  const w = width / 2;
  pts.forEach((p, k) => {
    const n = ribbonNormal(pts, k);
    const y = ys[k]!;
    pos.push(p.x + n.x * w, y, p.z + n.z * w, p.x - n.x * w, y, p.z - n.z * w);
    uv.push(0, s[k]! / period, 1, s[k]! / period);
  });
  return { pos, uv };
}

const inBox = (p: Point, b: Box) => p.x >= b.minX && p.x <= b.maxX && p.z >= b.minZ && p.z <= b.maxZ;

/** 環狀線要畫的段（第 i 點到下一點）：地面以上，或在引道、樓梯口挖開的地方（往下看得到）；機場的地下段不畫。 */
export function railSpans(r: Rail): number[] {
  const n = r.pts.length;
  const out: number[] = [];
  for (let i = 0; i < n; i++) {
    const a = r.pts[i]!;
    const b = r.pts[(i + 1) % n]!;
    const mid = { x: (a.x + b.x) / 2, z: (a.z + b.z) / 2 };
    if ((a.y + b.y) / 2 > -0.05 || r.cuts.some((c) => inBox(mid, c))) out.push(i);
  }
  return out;
}

/** 環線的橋墩：沿中心線每 PILLAR_EVERY 一根，交流道道路、穿越道底下不放（同 CityScene.addHighway）。 */
export function ringPillars(hw: Highway): Point[] {
  const line = ringLine(hw.hx, hw.hz, CORNER, 0.25);
  const s = cumulative(line);
  const crosses = hw.ribbons.filter((r) => r.kind === 'cross' || r.kind === 'link');
  const onCross = (p: Point) => crosses.some((c) => {
    const [a, b] = c.pts as [Point, Point];
    const dx = b.x - a.x;
    const dz = b.z - a.z;
    const f = Math.min(1, Math.max(0, ((p.x - a.x) * dx + (p.z - a.z) * dz) / (dx * dx + dz * dz)));
    return Math.hypot(p.x - a.x - dx * f, p.z - a.z - dz * f) < c.width / 2 + 0.4;
  });
  const out: Point[] = [];
  let next = 0;
  line.forEach((p, k) => {
    if (k === line.length - 1 || s[k]! < next) return;
    next += PILLAR_EVERY;
    if (!onCross(p)) out.push(p);
  });
  return out;
}

// ---------- 貼圖（canvas，跟 bake.ts 一樣從素材圖取格子） ----------

const canvas = (w: number, h: number) => {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d')!;
  g.imageSmoothingEnabled = false;
  return { c, g };
};

// 柏油：素材的柏油格重複鋪滿
function asphalt(g: CanvasRenderingContext2D, img: CanvasImageSource, w: number, h: number) {
  const sx = (TILE.asphalt % SHEET.cols) * T;
  const sy = Math.floor(TILE.asphalt / SHEET.cols) * T;
  for (let y = 0; y < h; y += T) for (let x = 0; x < w; x += T) g.drawImage(img, sx, sy, T, T, x, y, T, T);
}

const texture = (c: HTMLCanvasElement) => {
  const t = new THREE.CanvasTexture(c);
  t.magFilter = t.minFilter = THREE.NearestFilter;
  t.generateMipmaps = false;
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapT = THREE.RepeatWrapping;
  return t;
};

type RoadLook = 'deck' | 'lane' | 'two';
/**
 * 路面貼圖：橫向是路寬（每單位 PX 像素）、縱向 ROAD_PERIOD 單位。deck 是環線橋面（兩個方向、中間分隔島）、lane 一個方向（匝道、橫貫線）、
 * two 地面的雙向道路（中線虛線，同城裡的路）；wall 是兩側有擋牆（淺灰兩格寬、外緣深一格），沒有的話畫白邊線。
 */
function roadTexture(img: CanvasImageSource, width: number, look: RoadLook, wall: boolean) {
  const w = Math.max(4, Math.round(width * PX));
  const h = ROAD_PERIOD * PX;
  const { c, g } = canvas(w, h);
  asphalt(g, img, w, h);
  const col = (x: number, color: string, from = 0, to = h) => {
    g.fillStyle = color;
    g.fillRect(x, from, 1, to - from);
  };
  if (wall) {
    for (const [x, color] of [[0, '#7c838b'], [1, '#d4d8dc'], [w - 2, '#d4d8dc'], [w - 1, '#7c838b']] as const) col(x, color);
    col(3, '#f2f2f2');
    col(w - 4, '#f2f2f2');
  } else {
    col(1, '#f2f2f2');
    col(w - 2, '#f2f2f2');
  }
  const mid = Math.floor(w / 2);
  if (look === 'deck') {
    // 分隔島（MEDIAN 寬，至少 3 像素）：淺灰、兩邊深一格，旁邊各一條白線
    const m = Math.max(3, Math.round(MEDIAN * PX));
    const x0 = mid - Math.floor(m / 2);
    g.fillStyle = '#c9ccd1';
    g.fillRect(x0, 0, m, h);
    col(x0, '#7c838b');
    col(x0 + m - 1, '#7c838b');
    col(x0 - 2, '#f2f2f2');
    col(x0 + m + 1, '#f2f2f2');
    // 每個方向兩線（2026-11-12）：那個方向正中間一條虛線
    const off = Math.round((MEDIAN / 2 + LANE_WIDTH / 2) * PX);
    for (const x of [mid - off, mid + off]) col(x, '#f2f2f2', 4, 4 + PX / 2);
  } else if (look === 'lane' && width >= 2 * LANE) {
    col(mid, '#f2f2f2', 4, 4 + PX / 2); // 兩線的帶狀路面（橫貫線）：中間一條虛線
  } else if (look === 'two') {
    col(mid, '#f2f2f2', 4, 4 + PX / 2); // 一段虛線，跟城裡路的中線差不多長
  }
  return texture(c);
}

// 道床：碎石、枕木、兩條鋼軌（軌距同 3D：中心 ±0.28）
function railTexture() {
  const w = Math.round(BED_W * PX);
  const h = RAIL_PERIOD * PX;
  const { c, g } = canvas(w, h);
  g.fillStyle = '#b8bcc2'; // 沿用原 3D 軌道水泥道床的灰色，不額外改成棕色碎石
  g.fillRect(0, 0, w, h);
  // 碎石的點：固定的偽亂數，每次一樣
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let k = 0; k < w * h * 0.25; k++) {
    g.fillStyle = rnd() < 0.5 ? '#a0a6ad' : '#ced2d6';
    g.fillRect(Math.floor(rnd() * w), Math.floor(rnd() * h), 1, 1);
  }
  g.fillStyle = '#9a9ea3'; // 道床兩邊的水泥緣
  g.fillRect(0, 0, 1, h);
  g.fillRect(w - 1, 0, 1, h);
  const mid = w / 2;
  const gauge = Math.round(0.28 * PX);
  g.fillStyle = '#6b6f75'; // 枕木：每 4 像素一根、2 像素寬
  for (let y = 1; y < h; y += 4) g.fillRect(Math.round(mid - gauge - 2), y, gauge * 2 + 4, 2);
  for (const x of [Math.round(mid - gauge), Math.round(mid + gauge) - 1]) {
    g.fillStyle = '#4a5056';
    g.fillRect(x, 0, 1, h);
    g.fillStyle = '#c3c8cd';
    g.fillRect(x + 1, 0, 1, h);
  }
  return texture(c);
}

// 橋墩柱：直的一條，兩邊深、中間亮（像素的方柱），縱向每單位重複
function pillarTexture() {
  const { c, g } = canvas(6, PX);
  const cols = ['#5f656c', '#9aa0a7', '#b5bbc1', '#b5bbc1', '#8d939a', '#5f656c'];
  cols.forEach((color, x) => {
    g.fillStyle = color;
    g.fillRect(x, 0, 1, PX);
  });
  g.fillStyle = 'rgba(0,0,0,0.12)';
  for (let y = 0; y < PX; y += 8) g.fillRect(0, y, 6, 1); // 模板接縫
  return texture(c);
}

// ---------- 網格 ----------

function stripGeometry(pos: number[], uv: number[], segs: number[], groups?: (k: number) => number) {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  // 照材質分組：每段兩個三角形
  const byMat = new Map<number, number[]>();
  for (const k of segs) {
    const m = groups ? groups(k) : 0;
    const idx = byMat.get(m) ?? [];
    idx.push(2 * k, 2 * k + 1, 2 * k + 2, 2 * k + 1, 2 * k + 3, 2 * k + 2);
    byMat.set(m, idx);
  }
  const all: number[] = [];
  for (const [m, idx] of [...byMat].sort((a, b) => a[0] - b[0])) {
    geo.addGroup(all.length, idx.length, m);
    all.push(...idx);
  }
  geo.setIndex(all);
  return geo;
}

/** 2D 的高架與軌道（PixelView 擁有一份）：sync 照現在的高架、鐵路重建（內容沒變不重建），scene 由 CityScene.renderPixel 畫。 */
export class HighwayPixel {
  readonly scene = new THREE.Scene();
  get ready() { return this.scene.children.length > 0; }
  private previousHighway: Highway | null | undefined;
  private previousRails: Rail[] = [];
  private mats: THREE.MeshBasicMaterial[] = [];
  private textures: THREE.Texture[] = [];

  sync(hw: Highway | null, rails: Rail[], img: CanvasImageSource) {
    if (hw === this.previousHighway && rails.length === this.previousRails.length && rails.every((r, i) => r === this.previousRails[i])) return;
    this.previousHighway = hw;
    this.previousRails = [...rails];
    this.clear();
    if (!hw) return;
    const mat = (o: THREE.MeshBasicMaterialParameters) => {
      const m = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, ...o });
      m.userData.baseColor = m.color.clone();
      this.mats.push(m);
      return m;
    };
    const tex = (t: THREE.Texture) => (this.textures.push(t), t);
    const side = mat({ color: SIDE });
    const sideDark = mat({ color: SIDE_DARK });
    const pillar = tex(pillarTexture());
    const pillarMat = mat({ map: pillar });
    const looks = new Map<string, THREE.MeshBasicMaterial>();
    const road = (width: number, look: RoadLook, wall: boolean) => {
      const k = `${width}|${look}|${wall}`;
      if (!looks.has(k)) looks.set(k, mat({ map: tex(roadTexture(img, width, look, wall)) }));
      return looks.get(k)!;
    };
    // 環線橋面
    const ring = ringLine(hw.hx, hw.hz, CORNER, 0.5);
    const H = HIGHWAY_HEIGHT;
    this.strip(ring, ring.map(() => H), DECK_WIDTH, ROAD_PERIOD, [road(DECK_WIDTH, 'deck', true)]);
    this.fascia(ring, ring.map(() => H), DECK_WIDTH, DECK_T, side);
    for (const p of ringPillars(hw)) this.pillar(p, RING_PIER, H - DECK_T, pillarMat);
    // 帶狀路面：匝道、橫貫線（一個方向）、地面的交流道道路與穿越道（雙向）
    hw.ribbons.forEach((r, i) => {
      const lift = LIFT + i * 0.0003; // 每條差一點：橫貫線兩端在中間疊 0.5，同高時不深度打架
      const ys = r.ys.map((y) => y + lift);
      const ground = r.kind === 'cross' || r.kind === 'link';
      const look: RoadLook = ground ? 'two' : 'lane';
      const walled = (k: number) => (r.walls[k]?.[0] || r.walls[k]?.[1] ? 1 : 0);
      this.strip(r.pts, ys, r.width, ROAD_PERIOD, [road(r.width, look, false), road(r.width, look, true)], (k) => walled(k) & walled(k + 1));
      if (!ground) this.fascia(r.pts, ys, r.width, DECK_T, side, (k) => r.ys[k]! > 0.05);
    });
    for (const p of hw.pillars) this.pillar(p, p.city ? 0.2 : 0.3, p.y - DECK_T, pillarMat);
    // 環狀線與支線：道床、側面（低的那段底下填實）、橋墩與橫樑
    const bed = mat({ map: tex(railTexture()) });
    for (const r of rails) {
      const pts = [...r.pts, r.pts[0]!];
      const ys = pts.map((p) => p.y - 0.02); // 道床面略低於軌面（3D 的鋼軌高出道床一點）
      const spans = railSpans(r);
      this.strip(pts, ys, BED_W, RAIL_PERIOD, [bed], undefined, spans);
      const up = spans.filter((k) => pts[k]!.y > 0 && pts[k + 1]!.y > 0);
      // 側面：高架段是道床的厚度，低於 FILL_BELOW 的那段一路填到地面
      const depth = pts.map((p) => (p.y < FILL_BELOW ? p.y : BED_T));
      this.fascia(pts, ys, BED_W, depth, side, undefined, up);
      for (const p of r.pillars) {
        this.pillar({ x: p.cx, z: p.cz }, RAIL_PIER, p.y - BED_T, pillarMat);
        const reach = Math.hypot(p.cx - p.x, p.cz - p.z);
        if (reach > 0.01) this.strip([{ x: p.cx, z: p.cz }, { x: p.x, z: p.z }], [p.y - BED_T - 0.1, p.y - BED_T - 0.1], 0.3, 1, [sideDark]);
      }
    }
  }

  /** 夜色（同像素地面的 tone）。 */
  tint(tone: number) {
    for (const m of this.mats) {
      const base = m.userData.baseColor as THREE.Color | undefined;
      if (base) m.color.copy(base).multiply(new THREE.Color(tone, tone, Math.min(1, tone * 1.08)));
    }
  }

  // 路面帶子：mats 照 group(k) 挑；spans 沒給是全部的段
  private strip(pts: Point[], ys: number[], width: number, period: number, mats: THREE.Material[], group?: (k: number) => number, spans?: number[]) {
    const { pos, uv } = stripVerts(pts, ys, width, period);
    const segs = spans ?? Array.from({ length: pts.length - 1 }, (_, k) => k);
    if (!segs.length) return;
    this.scene.add(new THREE.Mesh(stripGeometry(pos, uv, segs, group), mats));
    // 高架往地面投下略向東南偏的影子，保留路線本身的高度與形狀。
    const elevated = segs.filter(k => Math.min(ys[k]!, ys[k + 1]!) > 0.35);
    if (elevated.length) {
      const shadowPoints = pts.map((p, k) => ({ x: p.x + ys[k]! * 0.18, z: p.z + ys[k]! * 0.28 }));
      const shadow = stripVerts(shadowPoints, pts.map(() => 0.025), width + 0.25, period);
      const material = new THREE.MeshBasicMaterial({ color: '#101822', side: THREE.DoubleSide, transparent: true, opacity: 0.28, depthWrite: false });
      material.userData.baseColor = material.color.clone();
      this.mats.push(material);
      this.scene.add(new THREE.Mesh(stripGeometry(shadow.pos, shadow.uv, elevated), material));
    }
  }

  // 兩側往下的側面（斜俯視看得到南面，像建築的牆）：從路面往下 depth（數字或每點一個）；keep 只畫兩端都要的段
  // 北邊那面在斜俯視裡落在路面底下，深度測試會蓋掉，所以兩邊都畫、不用分
  private fascia(pts: Point[], ys: number[], width: number, depth: number | number[], m: THREE.Material, keep?: (k: number) => boolean, spans?: number[]) {
    const w = width / 2;
    for (const sgn of [1, -1]) {
      const pos: number[] = [];
      const uv: number[] = [];
      pts.forEach((p, k) => {
        const n = ribbonNormal(pts, k);
        const x = p.x + sgn * n.x * w;
        const z = p.z + sgn * n.z * w;
        const d = typeof depth === 'number' ? depth : depth[k]!;
        pos.push(x, ys[k]!, z, x, Math.max(0, ys[k]! - d), z);
        uv.push(0, 0, 0, 1);
      });
      const segs = (spans ?? Array.from({ length: pts.length - 1 }, (_, k) => k)).filter((k) => !keep || (keep(k) && keep(k + 1)));
      if (!segs.length) continue;
      this.scene.add(new THREE.Mesh(stripGeometry(pos, uv, segs), m));
    }
  }

  // 橋墩：立著、面向南的一片（斜俯視看得到），寬 w、從地面到 top
  private pillar(p: Point, w: number, top: number, m: THREE.MeshBasicMaterial) {
    if (top <= 0.05) return;
    const geo = new THREE.PlaneGeometry(w, top);
    const uv = geo.getAttribute('uv') as THREE.BufferAttribute;
    for (let i = 0; i < uv.count; i++) uv.setY(i, uv.getY(i) * top);
    const mesh = new THREE.Mesh(geo, m);
    mesh.position.set(p.x, top / 2, p.z + w / 2);
    this.scene.add(mesh);
  }

  private clear() {
    for (const o of [...this.scene.children]) {
      o.removeFromParent();
      (o as THREE.Mesh).geometry?.dispose();
    }
    for (const m of this.mats) m.dispose();
    for (const t of this.textures) t.dispose();
    this.mats = [];
    this.textures = [];
  }

  dispose() {
    this.previousHighway = undefined;
    this.previousRails = [];
    this.clear();
  }
}

// ---------- 3D 那份：2D 時藏起來 ----------

const SWAP = 'pixelSwap';

/** 標記一個 3D 物件「2D 時由 HighwayPixel 畫」：renderPixel 期間藏起來。 */
export function markSwap<T extends THREE.Object3D | null>(o: T): T {
  if (o) o.userData[SWAP] = true;
  return o;
}

/** 藏起 root 底下（直接子物件）標了 markSwap 而且看得到的，回傳藏了哪些（畫完用 showSwapped 放回）。 */
export function hideSwapped(root: THREE.Object3D): THREE.Object3D[] {
  const list = root.children.filter((o) => o.userData[SWAP] && o.visible);
  for (const o of list) o.visible = false;
  return list;
}

export function showSwapped(list: THREE.Object3D[]) {
  for (const o of list) o.visible = true;
}

