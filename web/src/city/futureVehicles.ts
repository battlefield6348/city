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

  /** 兩輪：輪胎加一圈發光無輻輪框（機車用；bakeByMaterial 會整台合成一塊，名字不用分輪） */
  wheel2(z: number, r: number, tw: number, rim: string) {
    this.add('tire', '#1b2027', new THREE.CylinderGeometry(r, r, tw, 20).rotateZ(Math.PI / 2).translate(0, r, z));
    this.add('rim', rim, new THREE.TorusGeometry(r * 0.72, r * 0.07, 6, 24).rotateY(Math.PI / 2).translate(0, r, z));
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

// ── 私人載具的賽博龐克樣貌（S225，2026-12-03 使用者：私人載具也全部換成賽博龐克特有的樣貌）──
// 我的車、展廳、AE86、台灣車款、三台機車在 AI 城換成原創造型（不仿任何遊戲或品牌）：2077 招牌黃／青／警示紅點綴、裝甲板、外露管線、底盤霓虹條、百葉後窗。
// 車身（mat 'body'）要是面積最大的亮色塊、亮度不能太暗（carMod.bodyParts 跳過暗色），烤漆才換得到；機車照材質分區（PRIVATE_BIKE_ZONES）
const NEON_Y = '#fcee0a';
const NEON_C = '#00f0ff';
const NEON_R = '#ff003c';
const ARMOR = '#3a424c';
const CHROME = '#9aa7b0';

/** 底盤霓虹條（兩側＋車頭），車身底下一圈 */
function underglow(v: VB, len: number, w: number, hex: string, y = 0.26) {
  for (const x of [-w / 2, w / 2]) v.box('neon', hex, 0.03, 0.03, len * 0.8, x, y, 0);
}
/** 百葉後窗：一排橫條 */
function louvers(v: VB, w: number, y0: number, y1: number, z0: number, z1: number, n = 5) {
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n;
    v.box('trim', TRIM, w, 0.035, 0.05, 0, y0 + (y1 - y0) * t, z0 + (z1 - z0) * t);
  }
}

// 街頭漂移掀背（AE86 那格）：方正 80 年代掀背、上白下黑雙色、掀蓋式頭燈、側面霓虹紅條、百葉後窗
function driftHatch(v: VB) {
  v.side('body', '#eeeade', [[-2.0, 0.55], [2.0, 0.55], [2.08, 0.8], [1.15, 0.92], [-1.95, 0.98], [-2.08, 0.75]], 1.66);
  v.side('trim', '#272d31', [[-2.06, 0.26], [2.06, 0.26], [2.1, 0.56], [-2.1, 0.56]], 1.68);
  v.side('window glass', GLASS, [[1.1, 0.93], [0.45, 1.4], [-1.25, 1.42], [-1.9, 0.98]], 1.5);
  v.box('body', '#eeeade', 1.4, 0.05, 1.6, 0, 1.42, -0.4);
  louvers(v, 1.36, 1.0, 1.36, -1.85, -1.35);
  for (const x of [-0.55, 0.55]) v.box('trim', '#272d31', 0.42, 0.1, 0.32, x, 0.98, 1.75);
  for (const s of [-1, 1]) v.box('neon', NEON_R, 0.02, 0.05, 3.4, s * 0.845, 0.6, 0);
  v.box('headlight', '#fff6d8', 1.2, 0.06, 0.03, 0, 0.7, 2.09);
  v.box('taillight', NEON_R, 1.5, 0.08, 0.03, 0, 0.8, -2.09);
  underglow(v, 4, 1.5, NEON_C);
  v.wheels(2.45, 1.46, 0.3, 0.24, CHROME);
}

// 楔形超跑（展廳經典超跑）：刀鋒楔形、剪刀門線、側面進氣格柵、尾部全寬燈條、黃色車身
function wedgeSuper(v: VB) {
  v.side('body', NEON_Y, [[-2.3, 0.2], [2.3, 0.2], [2.4, 0.32], [0.9, 0.7], [-1.6, 0.78], [-2.32, 0.7], [-2.36, 0.36]], 2.0);
  v.side('window glass', GLASS, [[0.85, 0.71], [0.15, 1.0], [-1.0, 0.98], [-1.55, 0.78]], 1.4);
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) v.box('trim', TRIM, 0.03, 0.04, 0.6, s * 1.0, 0.42 + i * 0.07, -0.7);
  v.box('trim', ARMOR, 2.02, 0.08, 4.4, 0, 0.24, 0);
  v.box('headlight', '#eafcff', 1.6, 0.025, 0.03, 0, 0.36, 2.35);
  v.box('taillight', NEON_R, 1.96, 0.04, 0.03, 0, 0.62, -2.34);
  underglow(v, 4.4, 1.9, NEON_Y, 0.2);
  v.wheels(2.75, 1.74, 0.34, 0.3, '#2f3c46', 1.45, -1.3);
}

// 裝甲肌肉車（展廳美式肌肉車）：長車頭、螺栓裝甲板、車頂防滾架、前保桿撞角
function armoredMuscle(v: VB) {
  v.side('body', '#8a2a35', [[-2.4, 0.3], [2.4, 0.3], [2.48, 0.72], [0.6, 0.86], [-2.0, 0.92], [-2.46, 0.76]], 1.95);
  v.side('window glass', GLASS, [[0.55, 0.86], [0.05, 1.3], [-1.2, 1.3], [-1.85, 0.92]], 1.6);
  v.box('body', '#8a2a35', 1.5, 0.05, 1.2, 0, 1.3, -0.55);
  for (const s of [-1, 1]) {
    v.box('armor', ARMOR, 0.04, 0.3, 3.2, s * 0.98, 0.55, 0);
    for (let i = 0; i < 6; i++) v.box('trim', CHROME, 0.05, 0.04, 0.04, s * 1.0, 0.66, -1.4 + i * 0.56);
  }
  for (const x of [-0.72, 0.72]) v.box('trim', TRIM, 0.06, 0.4, 0.06, x, 1.32, -1.15);
  v.box('trim', TRIM, 1.5, 0.06, 0.06, 0, 1.7, -1.15);
  v.box('trim', ARMOR, 2.1, 0.22, 0.18, 0, 0.45, 2.5);
  v.box('headlight', '#fff3d2', 1.6, 0.05, 0.03, 0, 0.66, 2.49);
  v.box('taillight', NEON_R, 1.8, 0.06, 0.03, 0, 0.76, -2.47);
  underglow(v, 4.4, 1.85, NEON_R);
  v.wheels(2.95, 1.76, 0.38, 0.34, '#414d59');
}

// 老派改裝肌肉車（展廳老派肌肉車）：長車頭頂出增壓器與進氣口、外露排氣管、尾鰭、鍍鉻保桿
function blownMuscle(v: VB) {
  v.side('body', '#2f7d8c', [[-2.5, 0.32], [2.5, 0.32], [2.55, 0.7], [0.5, 0.82], [-1.7, 0.86], [-2.55, 0.8]], 1.95);
  v.side('window glass', GLASS, [[0.45, 0.82], [0.0, 1.25], [-1.1, 1.25], [-1.6, 0.86]], 1.6);
  v.box('body', '#2f7d8c', 1.45, 0.05, 1.1, 0, 1.25, -0.55);
  v.box('trim', CHROME, 0.5, 0.22, 0.6, 0, 0.92, 1.4);
  v.box('trim', TRIM, 0.4, 0.16, 0.15, 0, 1.08, 1.6);
  for (const s of [-1, 1]) {
    v.box('trim', CHROME, 0.09, 0.09, 1.5, s * 1.03, 0.4, -1.6);
    v.box('body', '#2f7d8c', 0.05, 0.22, 0.7, s * 0.9, 0.98, -2.1);
  }
  for (const z of [2.56, -2.56]) v.box('trim', CHROME, 2.0, 0.1, 0.08, 0, 0.42, z);
  v.box('headlight', '#fff3d2', 1.5, 0.08, 0.03, 0, 0.62, 2.56);
  v.box('taillight', NEON_R, 1.7, 0.06, 0.03, 0, 0.74, -2.56);
  underglow(v, 4.4, 1.85, NEON_C);
  v.wheels(3.0, 1.74, 0.38, 0.32, CHROME);
}

// 寬體 GT（展廳日系 GT）：外擴輪拱、前保桿風刀、大型雙層尾翼、側面青色條紋
function widebodyGT(v: VB) {
  v.side('body', '#d8dde2', [[-2.3, 0.26], [2.3, 0.26], [2.38, 0.56], [1.25, 0.78], [-1.85, 0.86], [-2.36, 0.78], [-2.4, 0.4]], 1.9);
  v.side('window glass', GLASS, [[1.2, 0.79], [0.35, 1.22], [-1.0, 1.22], [-1.75, 0.86]], 1.5);
  v.box('body', '#d8dde2', 1.35, 0.05, 1.2, 0, 1.22, -0.3);
  for (const s of [-1, 1]) for (const z of [1.45, -1.35]) v.box('body', '#d8dde2', 0.14, 0.18, 1.1, s * 1.0, 0.68, z);
  for (const s of [-1, 1]) v.box('neon', NEON_C, 0.02, 0.06, 3.0, s * 0.96, 0.5, 0);
  v.box('trim', TRIM, 2.1, 0.04, 0.3, 0, 0.3, 2.35);
  for (const x of [-0.7, 0.7]) v.box('trim', TRIM, 0.06, 0.35, 0.12, x, 1.0, -2.1);
  v.box('trim', TRIM, 2.1, 0.05, 0.4, 0, 1.2, -2.15);
  v.box('trim', NEON_R, 2.1, 0.02, 0.05, 0, 1.24, -2.35);
  v.box('headlight', '#eafcff', 1.6, 0.04, 0.03, 0, 0.5, 2.37);
  v.box('taillight', NEON_R, 1.8, 0.05, 0.03, 0, 0.72, -2.4);
  underglow(v, 4.2, 1.95, NEON_C);
  v.wheels(2.8, 1.86, 0.36, 0.34, '#2f3c46', 1.45, -1.35);
}

// 轉子跑車（展廳轉子跑車）：短而低的流線車身、掀蓋頭燈、鴨尾、全寬紅色燈帶、洋紅點綴
function rotaryCoupe(v: VB) {
  v.side('body', '#b83a6a', [[-2.05, 0.24], [2.05, 0.24], [2.12, 0.46], [1.0, 0.72], [-1.7, 0.8], [-2.08, 0.86], [-2.12, 0.4]], 1.78);
  v.side('window glass', GLASS, [[0.95, 0.73], [0.2, 1.1], [-0.9, 1.1], [-1.6, 0.8]], 1.4);
  v.box('body', '#b83a6a', 1.25, 0.04, 1.0, 0, 1.1, -0.35);
  for (const x of [-0.55, 0.55]) v.box('trim', TRIM, 0.4, 0.08, 0.3, x, 0.66, 1.65);
  v.box('body', '#b83a6a', 1.7, 0.05, 0.25, 0, 0.9, -2.0, -0.2);
  v.box('headlight', '#eafcff', 1.2, 0.03, 0.03, 0, 0.42, 2.11);
  v.box('taillight', NEON_R, 1.7, 0.06, 0.03, 0, 0.72, -2.12);
  underglow(v, 3.8, 1.7, '#ff2bd6');
  v.wheels(2.45, 1.58, 0.32, 0.26, CHROME, 1.25, -1.2);
}

// 企業高管房車（展廳頂級房車）：加長、厚重、隱私黑玻璃、鍍鉻格柵與腰線、車尾企業識別燈
function execLimo(v: VB) {
  v.side('body', '#5d6b7a', [[-2.7, 0.32], [2.7, 0.32], [2.76, 0.78], [1.6, 0.92], [-2.3, 0.98], [-2.76, 0.84]], 2.0);
  v.side('window glass', '#121a22', [[1.55, 0.93], [0.9, 1.5], [-1.9, 1.5], [-2.3, 0.98]], 1.8);
  v.box('body', '#5d6b7a', 1.75, 0.05, 2.7, 0, 1.5, -0.5);
  for (const s of [-1, 1]) v.box('trim', CHROME, 0.02, 0.03, 4.8, s * 1.0, 0.86, 0);
  for (let i = 0; i < 6; i++) v.box('trim', CHROME, 1.0, 0.025, 0.03, 0, 0.5 + i * 0.05, 2.77);
  v.box('headlight', '#eafcff', 1.8, 0.03, 0.03, 0, 0.82, 2.77);
  v.box('taillight', NEON_C, 1.9, 0.04, 0.03, 0, 0.88, -2.77);
  underglow(v, 5, 1.95, NEON_C);
  v.wheels(3.4, 1.8, 0.38, 0.28, CHROME);
}

// 迷你電動發財車：車頭前置的小駕駛艙、後斗堆貨櫃與霓虹小招牌、車頂天線
function keiVan(v: VB) {
  v.side('body', '#4cbbaa', [[0.6, 0.35], [2.0, 0.35], [2.05, 0.9], [1.9, 1.6], [0.6, 1.62]], 1.6);
  v.side('window glass', GLASS, [[2.06, 0.95], [1.92, 1.52], [1.3, 1.54], [1.3, 0.95]], 1.62, 0, 0.02);
  v.box('trim', ARMOR, 1.62, 0.12, 2.6, 0, 0.55, -0.7);
  for (const s of [-1, 1]) v.box('trim', ARMOR, 0.04, 0.32, 2.6, s * 0.8, 0.75, -0.7);
  v.box('crate', '#d7a449', 0.7, 0.45, 0.8, -0.35, 0.83, -0.4);
  v.box('crate', '#61788c', 0.65, 0.55, 0.7, 0.35, 0.83, -1.3);
  v.box('sign', '#ff2bd6', 0.03, 0.22, 0.9, 0.82, 1.15, -0.7);
  v.cyl('trim', TRIM, 0.015, 0.5, 0.6, 1.62, 1.0, 6);
  v.box('headlight', '#fff3d2', 1.2, 0.06, 0.03, 0, 0.85, 2.06);
  v.box('taillight', NEON_R, 1.3, 0.06, 0.03, 0, 0.7, -2.0);
  underglow(v, 3.6, 1.5, NEON_Y);
  v.wheels(2.6, 1.42, 0.28, 0.22, '#a9b8c3', 1.45, -1.15);
}

// 城市貨卡（一噸半）：方正駕駛室、帶 LED 跑馬燈的貨廂、側面警示斜紋
function cityTruck(v: VB) {
  v.side('body', '#c4cbcd', [[1.2, 0.4], [2.8, 0.4], [2.86, 1.0], [2.65, 1.95], [1.2, 2.0]], 1.95);
  v.side('window glass', GLASS, [[2.87, 1.05], [2.68, 1.85], [2.0, 1.88], [2.0, 1.05]], 1.97, 0, 0.02);
  v.box('cargo', ARMOR, 1.95, 1.7, 3.8, 0, 1.3, -0.85);
  for (const s of [-1, 1]) {
    v.box('sign', NEON_Y, 0.02, 0.18, 3.4, s * 0.985, 2.0, -0.85);
    for (let i = 0; i < 6; i++) v.box('trim', i % 2 ? NEON_Y : TRIM, 0.02, 0.14, 0.5, s * 0.985, 0.55, -2.4 + i * 0.6);
  }
  v.box('headlight', '#fff3d2', 1.6, 0.07, 0.03, 0, 1.0, 2.87);
  v.box('taillight', NEON_R, 1.8, 0.08, 0.03, 0, 0.7, -2.76);
  v.wheels(3.6, 1.8, 0.42, 0.32, '#414d59', 2.0, -1.6);
}

// 膠囊小車（國民車）：短泡泡車身、一體圓頂玻璃、車頭一條青色燈眉
function bubbleCar(v: VB) {
  v.side('body', '#e8c58e', [[-1.4, 0.28], [1.4, 0.28], [1.5, 0.6], [1.2, 0.95], [-1.3, 0.98], [-1.48, 0.6]], 1.5);
  v.side('window glass', GLASS, [[1.15, 0.94], [0.55, 1.5], [-0.8, 1.52], [-1.3, 1.0]], 1.38);
  v.box('neon', NEON_C, 1.2, 0.04, 0.03, 0, 0.92, 1.42);
  v.box('trim', ARMOR, 1.52, 0.08, 2.7, 0, 0.36, 0);
  v.box('taillight', NEON_R, 1.1, 0.05, 0.03, 0, 0.75, -1.48);
  underglow(v, 2.4, 1.4, NEON_C);
  v.wheels(1.9, 1.3, 0.27, 0.2, '#edf0e4');
}

// 霓虹小黃：黃色斜背車身、黑色格紋腰帶、車頂全息計程燈牌
function neonCab(v: VB) {
  techSedan(v, NEON_Y);
  for (const s of [-1, 1]) for (let i = 0; i < 10; i++) v.box('trim', i % 2 ? TRIM : NEON_Y, 0.02, 0.1, 0.4, s * 0.965, 0.62, -2.0 + i * 0.4);
  v.box('trim', TRIM, 0.8, 0.06, 0.3, 0, 1.4, -0.2);
  v.box('neon', NEON_C, 0.7, 0.22, 0.04, 0, 1.55, -0.2);
  underglow(v, 4.2, 1.85, NEON_C);
}

// 回收清運車：駕駛室加壓縮貨廂、後方傾斜機構、側面黃黑警示斜紋與琥珀旋轉燈
function compactor(v: VB) {
  v.side('body', '#87939b', [[2.0, 0.42], [3.6, 0.42], [3.66, 1.05], [3.45, 2.05], [2.0, 2.1]], 2.0);
  v.side('window glass', GLASS, [[3.67, 1.1], [3.48, 1.95], [2.75, 1.98], [2.75, 1.1]], 2.02, 0, 0.02);
  v.side('cargo', '#4f6a5c', [[-3.6, 0.5], [1.9, 0.5], [1.9, 2.4], [-3.0, 2.5], [-3.65, 1.6]], 2.0);
  for (const s of [-1, 1]) for (let i = 0; i < 10; i++) v.box('trim', i % 2 ? NEON_Y : TRIM, 0.02, 0.2, 0.5, s * 1.0, 0.65, -3.2 + i * 0.5);
  v.box('trim', ARMOR, 1.9, 1.2, 0.2, 0, 1.0, -3.65);
  for (const x of [-0.6, 0.6]) v.cyl('headlight', '#ffb347', 0.08, 0.1, x, 2.1, 3.0);
  v.box('headlight', '#fff3d2', 1.6, 0.07, 0.03, 0, 1.05, 3.67);
  v.box('taillight', NEON_R, 1.8, 0.08, 0.03, 0, 0.7, -3.76);
  v.wheels(5.0, 1.86, 0.46, 0.34, '#414d59', 2.6, -2.4);
}

// ── 機車：mat 照 PRIVATE_BIKE_ZONES 分區（body 車殼烤漆、seat 座墊、frame 車架） ──
// 光速重機（摩托車）：長而低的前傾整流罩、一體式車殼、外露散熱鰭、發光無輻輪
function hyperBike(v: VB) {
  v.wheel2(1.25, 0.36, 0.2, NEON_R);
  v.wheel2(-1.2, 0.38, 0.26, NEON_R);
  v.side('body', '#c8283c', [[-1.6, 0.55], [-0.6, 0.62], [0.9, 0.62], [1.55, 0.8], [1.2, 1.2], [0.3, 1.0], [-0.9, 0.98], [-1.55, 0.86]], 0.46);
  v.side('frame', '#5c6670', [[-1.2, 0.36], [1.25, 0.36], [1.2, 0.6], [-1.15, 0.6]], 0.26);
  v.side('seat', '#2a2a30', [[-1.05, 0.96], [0.1, 0.98], [0.1, 1.06], [-1.0, 1.08]], 0.34);
  for (let i = 0; i < 4; i++) v.box('trim', TRIM, 0.48, 0.03, 0.06, 0, 0.66 + i * 0.07, 0.3);
  v.box('window glass', GLASS, 0.32, 0.03, 0.4, 0, 1.18, 1.15, 0.6);
  v.box('headlight', '#eafcff', 0.3, 0.04, 0.03, 0, 0.95, 1.6);
  v.box('taillight', NEON_R, 0.3, 0.04, 0.03, 0, 0.92, -1.58);
}

// 賽道仿賽（NSR）：全包整流罩、高尾、雙頭燈、黃青雙色
function trackBike(v: VB) {
  v.wheel2(1.1, 0.32, 0.16, NEON_C);
  v.wheel2(-1.05, 0.33, 0.2, NEON_C);
  v.side('body', NEON_Y, [[-1.35, 0.95], [-0.5, 0.7], [0.6, 0.5], [1.4, 0.75], [1.25, 1.15], [0.6, 1.08], [-0.2, 1.02], [-1.3, 1.15]], 0.44);
  v.side('frame', '#5c6670', [[-1.05, 0.33], [1.1, 0.33], [1.0, 0.55], [-1.0, 0.55]], 0.22);
  v.side('seat', '#2a2a30', [[-0.9, 1.02], [-0.1, 1.0], [-0.1, 1.07], [-0.85, 1.1]], 0.3);
  v.box('trim', NEON_C, 0.46, 0.04, 1.6, 0, 0.82, 0.2);
  v.box('window glass', GLASS, 0.3, 0.03, 0.34, 0, 1.18, 1.1, 0.7);
  for (const x of [-0.09, 0.09]) v.box('headlight', '#eafcff', 0.1, 0.05, 0.03, x, 0.98, 1.42);
  v.box('taillight', NEON_R, 0.26, 0.04, 0.03, 0, 1.12, -1.36);
}

// 城市電動速克達（小綿羊）：踏板式車身、前方盾板一條燈眉、後方置物箱、座墊下發光電池
function eScooter(v: VB) {
  v.wheel2(0.95, 0.24, 0.12, NEON_C);
  v.wheel2(-0.9, 0.24, 0.14, NEON_C);
  v.side('body', '#4cbbaa', [[-1.1, 0.45], [-0.35, 0.35], [0.55, 0.35], [0.8, 0.5], [0.95, 1.25], [0.75, 1.3], [0.55, 0.55], [-0.2, 0.55], [-0.4, 0.85], [-1.15, 0.85]], 0.42);
  v.side('frame', '#5c6670', [[0.85, 0.24], [0.98, 0.24], [0.98, 1.4], [0.85, 1.4]], 0.08);
  v.side('seat', '#2a2a30', [[-1.0, 0.86], [-0.3, 0.86], [-0.3, 0.95], [-0.95, 0.98]], 0.34);
  v.box('trim', '#5c6670', 0.6, 0.05, 0.05, 0, 1.4, 0.92);
  v.box('neon', NEON_Y, 0.36, 0.04, 0.03, 0, 1.1, 0.98);
  v.box('neon', NEON_C, 0.3, 0.05, 0.5, 0, 0.62, -0.6);
  v.box('taillight', NEON_R, 0.28, 0.05, 0.03, 0, 0.8, -1.16);
}

/** 私人載具 → 賽博龐克造型（VEHICLES 的名稱）；機車三款另外照 PRIVATE_BIKE_ZONES 合成一塊 */
export const PRIVATE_VEHICLES: Record<string, { label: string; build: (v: VB) => void }> = {
  ae86: { label: '街頭漂移掀背', build: driftHatch },
  'classic-super': { label: '楔形超跑', build: wedgeSuper },
  'muscle-modern': { label: '裝甲肌肉車', build: armoredMuscle },
  'muscle-classic': { label: '增壓肌肉車', build: blownMuscle },
  'jdm-gt': { label: '寬體 GT', build: widebodyGT },
  'jdm-rotary': { label: '轉子跑車', build: rotaryCoupe },
  'luxury-sedan': { label: '企業高管房車', build: execLimo },
  'kei-truck': { label: '迷你電動發財車', build: keiVan },
  'one-ton': { label: '城市貨卡', build: cityTruck },
  'city-car': { label: '膠囊小車', build: bubbleCar },
  'taxi-tw': { label: '霓虹小黃', build: neonCab },
  'garbage-truck': { label: '回收清運車', build: compactor },
  motorcycle: { label: '光速重機', build: hyperBike },
  nsr250r: { label: '賽道仿賽', build: trackBike },
  scooter125: { label: '城市電動速克達', build: eScooter }
};
/** 機車材質 → paintMask（同 mountainVehicles 的 bakeByMaterial：1 車殼、2 座墊、3 車架輪框） */
export const PRIVATE_BIKE_ZONES: Record<string, number> = { body: 1, seat: 2, frame: 3, rim: 3 };

/** 一款未來車的零件；不是未來車系的回 null */
export function futureVehicle(name: string): VehiclePart[] | null {
  const spec = FUTURE_VEHICLES[name] ?? PRIVATE_VEHICLES[name];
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
