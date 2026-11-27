// 機場景點航線（S205，純函式）：乘客坐靠窗位，視角固定在右側機窗（照使用者給的照片），只有窗外在動。
// 一趟分兩段：A 段在出發機場跑道起飛、爬進雲層（霧轉白）；B 段在雲裡接到富士山旁，邊爬升邊繞山破雲而出，之後一直繞圈看山（山在右手邊）。
// 單位：公尺。世界 y 是高度；飛機 heading 0 朝 -z（同 three 的 rotation.y）。

export interface FlightRoute {
  id: string;
  name: string;
  blurb: string;
}

export const ROUTES: FlightRoute[] = [{ id: 'fuji', name: '富士山', blurb: '起飛、穿過雲層，從機窗俯瞰白頭富士山' }];

export type FlightPhase = 'boarding' | 'takeoff' | 'climb' | 'cloud' | 'arrive' | 'view';
export const PHASE_LABEL: Record<FlightPhase, string> = {
  boarding: '準備起飛',
  takeoff: '起飛中',
  climb: '爬升中',
  cloud: '穿越雲層',
  arrive: '抵達富士山上空',
  view: '富士山上空'
};

// 時間軸（秒）
const T_ROLL = 4; // 跑道上等待
const T_LIFT = 16; // 離地
const T_CLOUD = 29.5; // 爬到雲底（CLOUD_A.base）
export const T_SWITCH = 34; // A 段雲裡全白時換到 B 段
const T_CLEAR = 41; // B 段破雲
const T_VIEW = 56;
export const SKIP_TO = T_SWITCH + 2; // 「直接看富士山」：從 B 段雲裡開始，還看得到破雲

export const FUJI = { x: 0, z: 0, peak: 3776, radius: 13000 }; // 山腳比真的窄，從高空看才陡得像照片
export const ORBIT_R = 11000; // 繞山半徑（山頂在右窗下方約 28 度，同機窗視線）
const CRUISE = 9500;
export const AIRPORT_Z = 90000; // 出發跑道在山南方遠處
export const CLOUD_A = { base: 1400, top: 2400 }; // 出發地雲層
export const CLOUD_B = { base: 2000, top: 3000 }; // 富士山周圍雲海（山頭冒出雲上）

export function phaseAt(t: number): FlightPhase {
  if (t < T_ROLL) return 'boarding';
  if (t < T_LIFT) return 'takeoff';
  if (t < T_CLOUD) return 'climb';
  if (t < T_CLEAR) return 'cloud';
  if (t < T_VIEW) return 'arrive';
  return 'view';
}

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const smooth = (v: number) => { const c = clamp01(v); return c * c * (3 - 2 * c); };

export interface Pose {
  x: number;
  y: number;
  z: number;
  heading: number;
  pitch: number; // 機頭上仰為正
  bank: number; // 繞機身前後軸（three rotation.z），負的是右翼往下
}

/** t 秒時飛機在哪、什麼姿態。 */
export function poseAt(t: number): Pose {
  if (t < T_SWITCH) {
    // A 段：跑道沿 -z。滑跑等加速，離地後爬升（時間壓縮，看起來快一點）
    const groundRun = Math.min(Math.max(0, t - T_ROLL), T_LIFT - T_ROLL);
    const air = Math.max(0, t - T_LIFT);
    const dist = 0.5 * 7 * groundRun * groundRun + air * 300;
    const pitch = 0.17 * smooth((t - (T_LIFT - 1.5)) / 1.5);
    return { x: 0, y: 3 + 90 * air + 2 * air * air, z: AIRPORT_Z - dist, heading: 0, pitch, bank: 0 };
  }
  // B 段：繞山（山一直在右手邊），從雲裡爬到巡航高度。heading −th 時前進 (sin th, −cos th)、右手邊 (cos th, sin th) 指向山
  const k = smooth((t - T_SWITCH) / (T_VIEW - T_SWITCH));
  const th = (t - T_SWITCH) * 0.018;
  return {
    x: FUJI.x - ORBIT_R * Math.cos(th),
    y: 2200 + (CRUISE - 2200) * k,
    z: FUJI.z - ORBIT_R * Math.sin(th),
    heading: -th,
    pitch: 0.12 * (1 - k),
    bank: -0.12
  };
}

/** 霧多濃（0 晴、1 雲裡全白）：照高度跟那一段的雲層算。 */
export function cloudiness(t: number, y: number): number {
  const c = t < T_SWITCH ? CLOUD_A : CLOUD_B;
  const inside = smooth((y - c.base) / 250) * (1 - smooth((y - c.top) / 250));
  const hold = 1 - smooth(Math.abs(t - T_SWITCH) / 3 - 0.3); // 換段前後強制全白，畫面不會跳
  return Math.max(inside, hold);
}

/** 富士山高度：凹形山坡、頂上火口凹下去。 */
export function fujiHeight(r: number): number {
  if (r >= FUJI.radius) return 0;
  const h = FUJI.peak * Math.pow(1 - r / FUJI.radius, 1.5);
  return r < 350 ? h - 180 * (1 - r / 350) : h;
}
