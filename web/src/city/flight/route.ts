// 機場景點航線（S205，純函式）：乘客坐右側靠窗位，滑鼠可以轉頭，飛機照時間軸自己飛。
// 一趟約 5 分鐘、三段：A 出發機場起飛爬進雲（霧轉白）→ B 在雲裡接到富士山南邊，破雲爬到巡航高度、
// 直直往北飛過富士山西側（山在右手邊，正橫約 2 分鐘時），再下降進雲 → C 在雲裡接回機場進場、降落、滑行停住。
// 單位：公尺。世界 y 是高度；飛機 heading 0 朝 -z（北，同 three 的 rotation.y）。富士山頂在原點。

export interface FlightRoute {
  id: string;
  name: string; // 航線名稱（畫面上方「富士山航線」、「直接看富士山」用）
  title: string; // 選航線卡片上的大字（使用者指定）
  blurb: string;
}

export const ROUTES: FlightRoute[] = [{ id: 'fuji', name: '富士山', title: '凡事不承擔，上班就像富士山。', blurb: '約 5 分鐘：起飛、穿過雲層，從右窗看富士山從旁經過，再降落回機場' }];

export type FlightPhase = 'boarding' | 'takeoff' | 'climb' | 'cloud' | 'cruise' | 'fuji' | 'leaving' | 'descent' | 'approach' | 'landed';
export const PHASE_LABEL: Record<FlightPhase, string> = {
  boarding: '準備起飛',
  takeoff: '起飛中',
  climb: '爬升中',
  cloud: '穿越雲層',
  cruise: '巡航中 · 前往富士山',
  fuji: '富士山就在右手邊',
  leaving: '巡航中',
  descent: '開始下降',
  approach: '進場中',
  landed: '已降落 · 歡迎回到 IINI 機場'
};

export const FUJI = { x: 0, z: 0, peak: 3776 };
export const AIRPORT_Z = 90000; // 出發／降落跑道（富士山南方遠處，霧擋住看不到山）
export const CLOUD_A = { base: 1400, top: 2400 }; // 機場上空的雲層
export const CLOUD_B = { base: 2000, top: 3000 }; // 富士山周圍雲海（山頭冒出雲上）

// 時間軸（秒）
const T_ROLL = 4; // 跑道上等待
const T_LIFT = 16; // 離地
const T_CLOUD = 29.5; // 爬到 A 雲底
export const T_SWITCH = 34; // A → B（雲裡全白）
const T_CLEAR = 46.5; // B 破雲
const T_CRUISE = 80; // 爬到巡航高度
const T_DESCENT = 220;
export const T_SWITCH2 = 262; // B → C（雲裡全白）
const APPROACH = 28; // C 段進場到接地
const T_BREAK = T_SWITCH2 + 6; // C 段降到雲底
export const T_TOUCH = T_SWITCH2 + APPROACH;
const ROLLOUT = 10;
export const T_END = T_TOUCH + ROLLOUT + 4; // 停妥後幾秒自動下飛機
export const SKIP_TO = 115; // 「直接看富士山」：山在右前方約 16 度、已經在窗裡（使用者回報 70 秒時還要飛一段才看得到；窗只看得到正橫前後約 20 度）

export const PASS_X = -11000; // 航線在山西側多遠（山在右手邊，俯角約 21 度）
const CRUISE = 8000;
const SPEED = 258; // 巡航地速（公尺／秒）
const Z0 = 24000; // B 段起點（山南方），正橫在 t = T_SWITCH + Z0 / SPEED ≈ 127

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const smooth = (v: number) => { const c = clamp01(v); return c * c * (3 - 2 * c); };
const bZ = (t: number) => Z0 - (t - T_SWITCH) * SPEED;

export function phaseAt(t: number): FlightPhase {
  if (t < T_ROLL) return 'boarding';
  if (t < T_LIFT) return 'takeoff';
  if (t < T_CLOUD) return 'climb';
  if (t < T_CLEAR) return 'cloud';
  if (t < T_SWITCH2 - 10) {
    if (t >= T_DESCENT) return 'descent';
    const z = bZ(t);
    return Math.abs(z) < 16000 ? 'fuji' : z > 0 ? 'cruise' : 'leaving';
  }
  if (t < T_BREAK) return 'cloud';
  return t < T_TOUCH ? 'approach' : 'landed';
}

export interface Pose {
  x: number;
  y: number;
  z: number;
  heading: number;
  pitch: number; // 機頭上仰為正
  bank: number; // three rotation.z，負的是右翼往下
}

/** t 秒時飛機在哪、什麼姿態（y 是輪子底離地，跑道上是 3）。 */
export function poseAt(t: number): Pose {
  if (t < T_SWITCH) {
    // A：跑道沿 -z，滑跑等加速，離地後爬升（時間壓縮，看起來快一點）
    const groundRun = Math.min(Math.max(0, t - T_ROLL), T_LIFT - T_ROLL);
    const air = Math.max(0, t - T_LIFT);
    const dist = 0.5 * 7 * groundRun * groundRun + air * 300;
    return { x: 0, y: 3 + 90 * air + 2 * air * air, z: AIRPORT_Z - dist, heading: 0, pitch: 0.17 * smooth((t - (T_LIFT - 1.5)) / 1.5), bank: 0 };
  }
  if (t < T_SWITCH2) {
    // B：直線往北，先爬到巡航高度，最後下降進雲
    const up = smooth((t - T_SWITCH) / (T_CRUISE - T_SWITCH));
    const down = smooth((t - T_DESCENT) / (T_SWITCH2 - T_DESCENT));
    const y = 2200 + (CRUISE - 2200) * up - (CRUISE - 2400) * down;
    const sway = Math.sin(t * 0.21) * 0.012; // 巡航時機身微微晃
    return { x: PASS_X, y, z: bZ(t), heading: 0, pitch: 0.1 * (1 - up) - 0.07 * Math.sin(Math.PI * down), bank: sway };
  }
  // C：從跑道南方雲裡進場，速度 160 → 80 收到接地，接地後滑行減速停住
  if (t < T_TOUCH) {
    const left = (T_TOUCH - t) / APPROACH; // 1 → 0
    const d = APPROACH * left * (80 + 40 * left);
    const flare = smooth((t - (T_TOUCH - 3)) / 3);
    return { x: 0, y: 3 + 1900 * Math.pow(left, 1.3), z: AIRPORT_Z + d, heading: 0, pitch: -0.07 + 0.12 * flare, bank: 0 };
  }
  const r = Math.min(t - T_TOUCH, ROLLOUT);
  return { x: 0, y: 3, z: AIRPORT_Z - (80 * r - 4 * r * r), heading: 0, pitch: 0.05 * (1 - smooth(r / 2)), bank: 0 };
}

/** 霧多濃（0 晴、1 雲裡全白）：照高度跟那一段的雲層算，換段前後強制全白讓畫面不跳。 */
export function cloudiness(t: number, y: number): number {
  const c = t < T_SWITCH || t >= T_SWITCH2 ? CLOUD_A : CLOUD_B;
  const inside = smooth((y - c.base) / 250) * (1 - smooth((y - c.top) / 250));
  const near = Math.min(Math.abs(t - T_SWITCH), Math.abs(t - T_SWITCH2));
  return Math.max(inside, 1 - smooth(near / 3 - 0.3));
}

/** 這一段該畫出發／降落機場（A、C）還是富士山（B）。 */
export const atAirport = (t: number) => t < T_SWITCH || t >= T_SWITCH2;
