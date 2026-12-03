// AI 城未來車系（S227）：原創程序化車身，零件照 CityScene 的車款規則命名——
// 輪胎與輪框名字含 wheel／rim（每輪一塊，改裝外傾角照每輪轉）、玻璃材質名含 glass、車燈 headlight、車身是面積最大的亮色塊（烤漆換它）。
// 車頭朝 +z、+x 是車的左邊；單位隨意，CityScene 的 fitVehicle 照車款長度縮放、最低點貼地。
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export interface VehiclePart {
  name: string;
  mat: string;
  geo: THREE.BufferGeometry;
  map: null;
  color: THREE.Color;
  opacity: number;
}

/** 車流與我的車會用到的車款 → 未來車系（CAR_MODELS 的名稱；city-bus 是我的車與展示用） */
export const FUTURE_VEHICLES: Record<string, { label: string; build: (v: VB) => void }> = {
  'hatchback-sports': { label: '微型城市通勤車', build: micro },
  supercar: { label: '復古未來跑車', build: retroSports },
  sedan: { label: '現代科技轎車', build: techSedan },
  taxi: { label: '無人計程車', build: robotaxi },
  suv: { label: '郊區越野車', build: offroad },
  van: { label: '智慧物流車', build: logistics },
  delivery: { label: '工業能源維修車', build: utility },
  police: { label: '未來巡邏車', build: patrol },
  'city-bus': { label: '科技公車', build: techBus }
};

type P = [number, number]; // 側面輪廓（z 往車頭, y 往上）

class VB {
  private list: VehiclePart[] = [];

  /** 側面輪廓沿 x 擠出成實心，邊緣有倒角 */
  side(mat: string, hex: string, pts: P[], width: number, x = 0, bevel = 0.05) {
    const s = new THREE.Shape();
    s.moveTo(...pts[0]!);
    for (const p of pts.slice(1)) s.lineTo(...p);
    s.closePath();
    const depth = Math.max(0.01, width - bevel * 2);
    const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: bevel > 0, bevelSize: bevel * 0.6, bevelThickness: bevel, bevelSegments: 2, curveSegments: 4 });
    g.translate(0, 0, -depth / 2).rotateY(-Math.PI / 2).translate(x, 0, 0);
    this.add(mat, hex, g);
  }

  box(mat: string, hex: string, w: number, h: number, d: number, x: number, y: number, z: number, rx = 0) {
    const g = new THREE.BoxGeometry(w, h, d);
    if (rx) g.rotateX(rx);
    this.add(mat, hex, g.translate(x, y, z));
  }

  cyl(mat: string, hex: string, r: number, h: number, x: number, y: number, z: number, seg = 12) {
    this.add(mat, hex, new THREE.CylinderGeometry(r, r, h, seg).translate(x, y + h / 2, z));
  }

  /** 四輪：輪胎深色、輪框亮色（未來車輪框做成封閉碟盤加一圈細環） */
  wheels(base: number, track: number, r: number, tw: number, rim = '#a9b8c3', front = base / 2, rear = -base / 2) {
    for (const [tag, x, z] of [['fl', track / 2, front], ['fr', -track / 2, front], ['rl', track / 2, rear], ['rr', -track / 2, rear]] as const) {
      const tire = new THREE.CylinderGeometry(r, r, tw, 18).rotateZ(Math.PI / 2).translate(x, r, z);
      this.add('tire', '#1b2027', tire, `wheel-${tag}`);
      const disc = new THREE.CylinderGeometry(r * 0.66, r * 0.7, tw + 0.02, 18).rotateZ(Math.PI / 2).translate(x, r, z);
      this.add('rim', rim, disc, `rim-${tag}`);
    }
  }

  private add(mat: string, hex: string, geo: THREE.BufferGeometry, name?: string) {
    const g = geo.index ? geo.toNonIndexed() : geo;
    if (g !== geo) geo.dispose();
    for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
    this.list.push({ name: name ?? mat, mat, geo: g, map: null, color: new THREE.Color(hex), opacity: 1 });
  }

  /** 同材質同色（輪子除外）合成一塊，每款車十來個零件 */
  done(): VehiclePart[] {
    const keep: VehiclePart[] = [];
    const groups = new Map<string, VehiclePart[]>();
    for (const p of this.list) {
      if (/wheel|rim/.test(p.name)) keep.push(p);
      else {
        const k = `${p.mat}|${p.color.getHexString()}`;
        (groups.get(k) ?? groups.set(k, []).get(k)!).push(p);
      }
    }
    const merged = [...groups.values()].map((list) => {
      if (list.length === 1) return list[0]!;
      const geo = mergeGeometries(list.map((p) => p.geo))!;
      list.forEach((p) => p.geo.dispose());
      return { ...list[0]!, geo };
    });
    return [...merged, ...keep];
  }
}

const GLASS = '#2a4a5c';
const TRIM = '#232c36';

// 微型城市通勤車：短車身、高頂泡泡座艙，前後一條燈帶
function micro(v: VB) {
  v.side('body', '#e4d3b8', [[-1.5, 0.28], [1.5, 0.28], [1.56, 0.56], [1.36, 0.86], [-1.45, 0.9], [-1.56, 0.56]], 1.55);
  v.side('window glass', GLASS, [[1.32, 0.86], [0.8, 1.45], [-1.0, 1.5], [-1.44, 1.18], [-1.44, 0.88]], 1.42);
  v.box('body', '#e4d3b8', 1.3, 0.05, 1.55, 0, 1.49, -0.15);
  v.box('trim', '#438e8a', 1.57, 0.06, 2.6, 0, 0.62, 0);
  v.box('headlight', '#e9fbff', 1.1, 0.05, 0.03, 0, 0.68, 1.55);
  v.box('taillight', '#ff5d54', 1.1, 0.05, 0.03, 0, 0.7, -1.57);
  v.wheels(2.0, 1.32, 0.29, 0.2, '#edf0e4');
}

// 復古未來跑車：低楔形、尖鼻、窄燈縫、雙支撐尾翼與後輪裙板
function retroSports(v: VB) {
  v.side('body', '#bc5367', [[-2.3, 0.22], [2.2, 0.22], [2.33, 0.4], [1.2, 0.7], [-1.9, 0.86], [-2.34, 0.82], [-2.36, 0.42]], 2.0);
  v.side('window glass', GLASS, [[0.95, 0.72], [0.1, 1.1], [-0.95, 1.1], [-1.75, 0.86]], 1.42);
  v.box('body', '#bc5367', 1.3, 0.04, 0.9, 0, 1.08, -0.4);
  v.box('trim', TRIM, 2.02, 0.1, 1.2, 0, 0.32, 0.9);
  v.box('trim', TRIM, 0.06, 0.16, 0.9, 0.99, 0.42, -1.0);
  v.box('trim', TRIM, 0.06, 0.16, 0.9, -0.99, 0.42, -1.0);
  for (const x of [-0.6, 0.6]) v.box('trim', TRIM, 0.06, 0.3, 0.1, x, 0.95, -2.05);
  v.box('body', '#bc5367', 1.9, 0.05, 0.34, 0, 1.22, -2.1, -0.12);
  v.box('headlight', '#dff9ff', 1.5, 0.03, 0.03, 0, 0.46, 2.27);
  v.box('taillight', '#ff3d4a', 1.8, 0.05, 0.03, 0, 0.74, -2.36);
  v.wheels(2.75, 1.72, 0.36, 0.3, '#2f3c46', 1.45, -1.3);
}

// 現代科技轎車：滑背車頂、全景玻璃車頂、前後通長燈帶
function techSedan(v: VB, color = '#dfe5e8') {
  v.side('body', color, [[-2.35, 0.3], [2.35, 0.3], [2.4, 0.6], [1.4, 0.83], [-1.85, 0.92], [-2.38, 0.86], [-2.42, 0.5]], 1.9);
  v.side('window glass', GLASS, [[1.38, 0.84], [0.45, 1.38], [-0.9, 1.38], [-2.05, 0.9]], 1.72);
  for (const x of [-0.86, 0.86]) v.box('body', color, 0.04, 0.05, 1.5, x, 1.35, -0.2);
  v.box('trim', '#61788c', 1.92, 0.05, 4.2, 0, 0.42, 0);
  v.box('headlight', '#eafcff', 1.7, 0.035, 0.03, 0, 0.66, 2.39);
  v.box('taillight', '#ff4d58', 1.75, 0.04, 0.03, 0, 0.8, -2.4);
  v.wheels(2.85, 1.64, 0.34, 0.24, '#a9b8c3');
}

// 無人計程車：高頂圓角膠囊、車頂光達、黃色頂燈牌、車身青綠飾條
function robotaxi(v: VB) {
  v.side('body', '#edf0e4', [[-2.1, 0.3], [2.1, 0.3], [2.16, 0.75], [1.9, 0.96], [-2.0, 0.98], [-2.16, 0.7]], 1.9);
  v.side('window glass', GLASS, [[1.88, 0.95], [1.45, 1.66], [-1.55, 1.7], [-1.98, 1.0]], 1.8);
  v.box('body', '#edf0e4', 1.72, 0.06, 2.9, 0, 1.68, -0.05);
  v.box('trim', '#438e8a', 1.92, 0.08, 3.9, 0, 0.6, 0);
  v.cyl('trim', TRIM, 0.2, 0.14, 0, 1.73, 0.2, 16);
  v.cyl('headlight', '#64cbd3', 0.21, 0.03, 0, 1.8, 0.2, 16);
  v.box('sign', '#f2c46d', 0.7, 0.16, 0.2, 0, 1.73, -0.6);
  for (const x of [-0.92, 0.92]) v.box('trim', TRIM, 0.05, 0.08, 0.08, x, 1.05, 1.8);
  v.box('headlight', '#eafcff', 1.5, 0.05, 0.03, 0, 0.82, 2.16);
  v.box('taillight', '#ff5d54', 1.5, 0.05, 0.03, 0, 0.82, -2.17);
  v.wheels(2.7, 1.66, 0.33, 0.24, '#c6c4b8');
}

// 郊區越野車：高底盤、直立座艙、車頂架與燈條、前保桿、輪拱外擴
function offroad(v: VB) {
  v.side('body', '#849b91', [[-2.2, 0.52], [2.2, 0.52], [2.28, 0.98], [2.0, 1.16], [-2.15, 1.2], [-2.28, 0.96]], 1.9);
  v.side('window glass', GLASS, [[1.78, 1.14], [1.3, 1.74], [-1.95, 1.78], [-2.1, 1.18]], 1.76);
  v.box('body', '#849b91', 1.74, 0.06, 3.2, 0, 1.76, -0.3);
  for (const x of [-0.78, 0.78]) v.box('trim', TRIM, 0.05, 0.08, 3.0, x, 1.86, -0.3);
  for (const z of [-1.5, -0.3, 0.9]) v.box('trim', TRIM, 1.6, 0.04, 0.05, 0, 1.9, z);
  v.box('headlight', '#fff1c8', 1.2, 0.07, 0.07, 0, 1.92, 1.0);
  v.box('trim', TRIM, 2.0, 0.12, 0.12, 0, 0.7, 2.32);
  v.box('trim', TRIM, 1.6, 0.06, 0.6, 0, 0.42, 1.9);
  for (const x of [-1.0, 1.0]) for (const z of [1.45, -1.45]) v.box('trim', '#3f4a52', 0.1, 0.12, 1.15, x, 1.06, z);
  v.box('headlight', '#fff3d2', 1.6, 0.08, 0.03, 0, 0.98, 2.29);
  v.box('taillight', '#ff5048', 1.6, 0.06, 0.03, 0, 1.0, -2.29);
  v.wheels(2.9, 1.86, 0.47, 0.34, '#526d62');
}

// 智慧物流車：車頭前置的廂型、側面置物格與識別帶、車頂收件口
function logistics(v: VB) {
  v.side('body', '#dfe5e8', [[-2.4, 0.3], [2.35, 0.3], [2.45, 0.9], [2.2, 1.95], [-2.4, 2.05], [-2.45, 0.5]], 1.95);
  v.side('window glass', GLASS, [[2.46, 1.0], [2.23, 1.88], [1.45, 1.92], [1.45, 1.0]], 1.97, 0, 0.02);
  for (const s of [-1, 1]) {
    for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) v.box('trim', '#a9b8c3', 0.02, 0.34, 0.52, s * 0.985, 0.62 + j * 0.42, -1.75 + i * 0.6);
    v.box('sign', '#438e8a', 0.02, 0.3, 1.6, s * 0.985, 1.55, -1.1);
  }
  v.box('trim', TRIM, 0.9, 0.08, 0.9, 0, 2.06, -1.0);
  v.box('headlight', '#eafcff', 1.6, 0.05, 0.03, 0, 0.82, 2.46);
  v.box('taillight', '#ff5d54', 1.7, 0.06, 0.03, 0, 1.6, -2.46);
  v.wheels(3.0, 1.66, 0.36, 0.26, '#61788c', 1.6, -1.4);
}

// 工業能源維修車：短駕駛室、平板上的電池模組與散熱鰭、斜吊臂、琥珀色旋轉燈、警示斜紋
function utility(v: VB) {
  v.side('body', '#d7a449', [[0.8, 0.38], [2.6, 0.38], [2.66, 0.96], [2.42, 1.9], [0.8, 1.96]], 2.0);
  v.side('window glass', GLASS, [[2.67, 1.02], [2.45, 1.82], [1.6, 1.86], [1.6, 1.02]], 2.02, 0, 0.02);
  v.box('trim', '#414d59', 1.8, 0.3, 3.5, 0, 0.42, -0.95);
  v.box('body', '#87939b', 1.9, 0.1, 3.4, 0, 0.75, -0.95);
  v.box('battery', '#c4cbcd', 1.5, 0.6, 1.4, 0, 0.8, -1.7);
  for (let i = 0; i < 6; i++) v.box('trim', '#414d59', 1.52, 0.02, 0.03, 0, 0.9 + i * 0.08, -1.0);
  v.box('sign', '#4cbbaa', 0.03, 0.18, 0.9, 0.765, 1.15, -1.7);
  v.cyl('trim', '#414d59', 0.22, 0.25, 0.4, 0.85, -0.3);
  v.box('body', '#d7a449', 0.22, 0.22, 2.4, 0.4, 1.6, -1.0, 0.32);
  v.cyl('headlight', '#ffb347', 0.08, 0.1, 0, 1.96, 1.7);
  for (let i = 0; i < 5; i++) v.box('trim', i % 2 ? '#d7a449' : '#232c36', 0.34, 0.12, 0.03, -0.68 + i * 0.34, 0.5, 2.62);
  v.box('headlight', '#fff3d2', 1.5, 0.06, 0.03, 0, 1.0, 2.67);
  v.box('taillight', '#ff5048', 1.7, 0.06, 0.03, 0, 0.6, -2.7);
  v.wheels(3.2, 1.72, 0.4, 0.3, '#414d59', 1.65, -1.55);
}

// 未來巡邏車：科技轎車車身、深藍車門面板與車頂燈條座（閃燈由場景另外畫）
function patrol(v: VB) {
  techSedan(v, '#edf0e4');
  for (const s of [-1, 1]) v.box('trim', '#23344a', 0.03, 0.34, 2.2, s * 0.96, 0.46, 0.1);
  v.box('trim', TRIM, 1.1, 0.08, 0.32, 0, 1.38, -0.3);
}

// 科技公車：圓角長車身、全長大窗帶、車頂電池艙、前方路線電子看板
function techBus(v: VB) {
  v.side('body', '#dfe5e8', [[-4.5, 0.36], [4.5, 0.36], [4.56, 1.0], [4.36, 2.94], [-4.4, 3.0], [-4.56, 1.0]], 2.5, 0, 0.1);
  v.side('window glass', GLASS, [[4.6, 1.1], [4.4, 2.72], [-4.45, 2.72], [-4.45, 1.3]], 2.52, 0, 0.02);
  v.box('trim', '#61788c', 1.8, 0.24, 5.5, 0, 3.0, -0.6);
  v.box('sign', '#64cbd3', 1.6, 0.22, 0.03, 0, 2.8, 4.43);
  v.box('trim', '#438e8a', 2.52, 0.12, 8.6, 0, 1.0, 0);
  for (const z of [2.6, -0.8]) v.box('trim', TRIM, 0.03, 1.7, 1.1, -1.26, 0.5, z);
  v.box('headlight', '#eafcff', 2.0, 0.06, 0.03, 0, 0.95, 4.56);
  v.box('taillight', '#ff5d54', 2.0, 0.08, 0.03, 0, 1.0, -4.57);
  v.wheels(6.0, 2.2, 0.48, 0.34, '#a9b8c3', 3.0, -3.0);
}

/** 一款未來車的零件；不是未來車系的回 null */
export function futureVehicle(name: string): VehiclePart[] | null {
  const spec = FUTURE_VEHICLES[name];
  if (!spec) return null;
  const v = new VB();
  spec.build(v);
  return v.done();
}

// ── 飛天車（S227）：只是背景，沿航道飛、不能駕駛。車頭 +z，長約 1；四種材質各一塊（頂點色），由 cyberpunkModel 照種類各開一組 InstancedMesh ──
export type FlyerFinish = 'solid' | 'glass' | 'glow' | 'holo';
export interface FlyerModel { label: string; parts: Record<FlyerFinish, THREE.BufferGeometry | null> }

class FB {
  private list: Record<FlyerFinish, THREE.BufferGeometry[]> = { solid: [], glass: [], glow: [], holo: [] };
  private c = new THREE.Color();
  add(f: FlyerFinish, hex: string, g: THREE.BufferGeometry, x = 0, y = 0, z = 0, rot?: THREE.Euler) {
    const geo = g.index ? g.toNonIndexed() : g;
    if (geo !== g) g.dispose();
    for (const k of Object.keys(geo.attributes)) if (k !== 'position' && k !== 'normal') geo.deleteAttribute(k);
    if (rot) geo.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(rot));
    geo.translate(x, y, z);
    this.c.set(hex);
    const n = geo.getAttribute('position').count;
    const cols = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) cols.set([this.c.r, this.c.g, this.c.b], i * 3);
    geo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
    this.list[f].push(geo);
  }
  /** 涵道風扇：外環、內圈光環、全息葉盤 */
  fan(x: number, y: number, z: number, r: number, ring: string) {
    this.add('solid', '#dfe5e8', new THREE.TorusGeometry(r, r * 0.18, 6, 20), x, y, z, new THREE.Euler(Math.PI / 2, 0, 0));
    this.add('glow', ring, new THREE.TorusGeometry(r * 0.86, r * 0.05, 4, 20), x, y - r * 0.08, z, new THREE.Euler(Math.PI / 2, 0, 0));
    this.add('holo', ring, new THREE.CylinderGeometry(r * 0.8, r * 0.8, 0.012, 20), x, y, z);
  }
  done(): FlyerModel['parts'] {
    const out = {} as FlyerModel['parts'];
    for (const k of ['solid', 'glass', 'glow', 'holo'] as FlyerFinish[]) {
      out[k] = this.list[k].length ? mergeGeometries(this.list[k]) : null;
      this.list[k].forEach((g) => g.dispose());
    }
    return out;
  }
}

/** 膠囊無人計程車：水滴車身、整片泡泡座艙、四角涵道風扇（青色光環）、腰線光條 */
function airTaxi(): FlyerModel {
  const b = new FB();
  const body = new THREE.SphereGeometry(0.5, 20, 12).scale(0.42, 0.26, 1);
  b.add('solid', '#dfe5e8', body);
  b.add('glass', '#274e66', new THREE.SphereGeometry(0.5, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2).scale(0.36, 0.34, 0.62), 0, 0.02, 0.05);
  b.add('glow', '#64cbd3', new THREE.TorusGeometry(0.5, 0.008, 4, 40).scale(0.425, 1, 1.01), 0, 0, 0, new THREE.Euler(Math.PI / 2, 0, 0));
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    b.add('solid', '#a9b8c3', new THREE.BoxGeometry(0.16, 0.025, 0.05), sx * 0.24, 0.0, sz * 0.3);
    b.fan(sx * 0.36, 0.0, sz * 0.32, 0.11, '#64cbd3');
  }
  b.add('glow', '#e8f6ff', new THREE.BoxGeometry(0.16, 0.02, 0.012), 0, 0.0, 0.5);
  b.add('glow', '#ff5d54', new THREE.BoxGeometry(0.2, 0.02, 0.012), 0, 0.02, -0.5);
  return { label: '膠囊無人計程車', parts: b.done() };
}

/** 四旋翼載客機：中央客艙、四支懸臂、全息旋翼盤（暖白光環）、機腹起落橇 */
function passengerDrone(): FlyerModel {
  const b = new FB();
  b.add('solid', '#e4d3b8', new THREE.CapsuleGeometry(0.17, 0.42, 4, 12), 0, 0, 0, new THREE.Euler(Math.PI / 2, 0, 0));
  b.add('glass', '#33566a', new THREE.SphereGeometry(0.16, 14, 8).scale(1, 0.9, 1.2), 0, 0.05, 0.22);
  b.add('glow', '#f2c46d', new THREE.BoxGeometry(0.008, 0.02, 0.4), 0.172, 0.0, 0);
  b.add('glow', '#f2c46d', new THREE.BoxGeometry(0.008, 0.02, 0.4), -0.172, 0.0, 0);
  for (const a of [Math.PI / 4, (3 * Math.PI) / 4, (5 * Math.PI) / 4, (7 * Math.PI) / 4]) {
    const x = Math.sin(a) * 0.46;
    const z = Math.cos(a) * 0.46;
    b.add('solid', '#61788c', new THREE.BoxGeometry(0.035, 0.03, 0.42), x / 2, 0.06, z / 2, new THREE.Euler(0, a, 0));
    b.add('solid', '#354653', new THREE.CylinderGeometry(0.03, 0.03, 0.06, 8), x, 0.06, z);
    b.add('holo', '#f2c46d', new THREE.CylinderGeometry(0.2, 0.2, 0.01, 24), x, 0.1, z);
    b.add('glow', '#f2c46d', new THREE.TorusGeometry(0.2, 0.006, 4, 24), x, 0.1, z, new THREE.Euler(Math.PI / 2, 0, 0));
  }
  for (const sx of [-1, 1]) b.add('solid', '#354653', new THREE.BoxGeometry(0.02, 0.02, 0.4), sx * 0.12, -0.2, 0);
  b.add('glow', '#ff5d54', new THREE.BoxGeometry(0.06, 0.02, 0.012), 0, 0.02, -0.38);
  return { label: '四旋翼載客機', parts: b.done() };
}

/** 貨運無人機：上方框架六顆小旋翼、下吊工業色貨艙、琥珀警示燈 */
function cargoDrone(): FlyerModel {
  const b = new FB();
  b.add('solid', '#414d59', new THREE.BoxGeometry(0.5, 0.04, 0.7), 0, 0.12, 0);
  b.add('solid', '#d7a449', new THREE.BoxGeometry(0.36, 0.22, 0.5), 0, -0.06, 0);
  b.add('solid', '#87939b', new THREE.BoxGeometry(0.37, 0.03, 0.51), 0, 0.05, 0);
  for (const sx of [-1, 1]) b.add('solid', '#87939b', new THREE.BoxGeometry(0.02, 0.1, 0.02), sx * 0.15, 0.08, 0);
  for (const sx of [-1, 1]) for (const z of [-0.3, 0, 0.3]) {
    b.add('solid', '#354653', new THREE.CylinderGeometry(0.025, 0.025, 0.04, 8), sx * 0.3, 0.15, z);
    b.add('holo', '#4cbbaa', new THREE.CylinderGeometry(0.11, 0.11, 0.008, 18), sx * 0.3, 0.18, z);
  }
  b.add('glow', '#d7a449', new THREE.BoxGeometry(0.04, 0.04, 0.04), 0.27, 0.12, 0.36);
  b.add('glow', '#d7a449', new THREE.BoxGeometry(0.04, 0.04, 0.04), -0.27, 0.12, 0.36);
  b.add('glow', '#4cbbaa', new THREE.BoxGeometry(0.3, 0.012, 0.012), 0, -0.05, 0.252);
  b.add('glow', '#ff5d54', new THREE.BoxGeometry(0.06, 0.03, 0.012), 0, 0.12, -0.36);
  return { label: '貨運無人機', parts: b.done() };
}

/** 三種飛天車，cyberpunkModel 照編號輪流用 */
export function flyerModels(): FlyerModel[] {
  return [airTaxi(), passengerDrone(), cargoDrone()];
}
