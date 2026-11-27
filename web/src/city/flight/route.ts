// 機場景點航線（S205，純函式）：乘客坐靠窗位，滑鼠可以轉頭，飛機照時間軸自己飛。每條航線共用同一套時間軸，只換中段的地標與方向。
// 一趟約 5 分鐘、三段：A 從城市機場起飛、右轉繞城市爬進雲（霧轉白）→ B 在雲裡接到地標旁，破雲爬到巡航高度、
// 直直飛過地標（地標在右手邊，正橫約 2 分鐘時），再下降進雲 → C 在雲裡接回城市機場，右轉切入、降落、滑行停住。
// A、C 起降窗外畫的是我們的城市（CityScene.flightBackdrop）；中間靠雲裡全白換場。
// 單位：公尺。世界 y 是高度；heading 0 朝 -z（北，同 three 的 rotation.y），π/2 朝西。B 段地標山頂在原點。

export interface MapPoint { name: string; x: number; z: number } // 椅背地圖用，地標山頂為原點、x 東、z 南
export interface FlightRoute {
  id: string;
  name: string; // 地標名稱（畫面上方「富士山航線」、「直接看富士山」用）
  title: string; // 選航線卡片上的大字（使用者指定）
  blurb: string;
  elev: string; // 地圖上標的海拔
  heading: number; // B 段航向（地標一直在右手邊）
  from: MapPoint; // 椅背地圖的出發地、目的地（示意）
  to: MapPoint;
  cloud: { base: number; top: number }; // 地標周圍的雲海
  snow?: { line: number; radius: number }; // 照片季節沒雪時，在這個高度以上補雪（只補離山頂 radius 內）
  data: string; // public/flight/<data>/：photo.jpg、height.bin、meta.json（tools/fetch-flight-terrain.cjs 產生）
  credit: string; // 畫面右下角的圖資出典
  airports: [string, string]; // 城市畫不了（2D 模式）時，航線自己的機場招牌
}

export const ROUTES: FlightRoute[] = [
  {
    id: 'fuji',
    name: '富士山',
    title: '上班只為等下班，下班直奔富士山',
    blurb: '約 5 分鐘：起飛後往西飛，右窗看富士山從旁經過，穿過雲層降落',
    elev: '3,776 m',
    heading: Math.PI / 2, // 往西，山在北邊（同真實羽田往台灣的航班）
    from: { name: '東京（羽田）', x: 95000, z: -21000 },
    to: { name: '桃園', x: -1690000, z: 1143000 },
    cloud: { base: 2000, top: 3000 },
    snow: { line: 2750, radius: 9000 }, // 航照是夏末，只有山頂一點雪（使用者給的是冬季照片）
    data: 'fuji',
    credit: '地形・航空写真：国土地理院',
    airports: ['東京國際空港 HANEDA', '台灣桃園國際機場 TAOYUAN']
  },
  {
    id: 'yushan',
    name: '玉山',
    title: '公司死活我不管，明天就去爬玉山。',
    blurb: '約 5 分鐘：往北飛過中央山脈西側，右窗看玉山主峰冒出雲海',
    elev: '3,952 m',
    heading: 0, // 往北，玉山在東邊（航線在阿里山這一側）
    from: { name: '高雄', x: -62000, z: 99000 },
    to: { name: '台北', x: 60000, z: -177000 },
    cloud: { base: 1500, top: 2500 }, // 雲海在山腰，玉山群峰冒出來
    data: 'yushan',
    credit: '航空照片：內政部國土測繪中心 · 地形：USGS SRTM',
    airports: ['高雄國際機場 KAOHSIUNG', '臺北松山機場 SONGSHAN']
  }
];

export type FlightPhase = 'boarding' | 'takeoff' | 'climb' | 'cloud' | 'cruise' | 'sight' | 'leaving' | 'descent' | 'approach' | 'landed';
export function phaseLabel(r: FlightRoute, p: FlightPhase): string {
  return {
    boarding: '準備起飛 · IINI City',
    takeoff: '起飛中',
    climb: '爬升中',
    cloud: '穿越雲層',
    cruise: `巡航中 · 即將經過${r.name}`,
    sight: `${r.name}就在右手邊`,
    leaving: '巡航中',
    descent: '開始下降',
    approach: '進場中',
    landed: '已降落 · 歡迎回到 IINI City'
  }[p];
}

export const AIRPORT_Z = 90000; // A、C 機場場景的跑道位置（地標南方遠處，霧擋住看不到）
export const RUNWAY_START = AIRPORT_Z + 200; // 南端跑道頭：起飛從這裡往 -z 滑跑、降落在它後面 200 公尺接地
export const CLOUD_A = { base: 1400, top: 2400 }; // 機場上空的雲層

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
const CLIMB_V = 140, CLIMB_TURN = 0.12; // 起飛後繞城市爬升：速度（公尺／秒）、每秒右轉幾弧度（半徑約 1170 公尺，城市裡約 130 單位）
const APP_V = 90, FINAL = 10, APP_R = (APP_V * (APPROACH - FINAL)) / (Math.PI / 2); // 進場：速度、最後直線幾秒、轉彎半徑（剛好轉 90 度）
export const T_END = T_TOUCH + ROLLOUT + 4; // 停妥後幾秒自動下飛機
export const SKIP_TO = 115; // 「直接看地標」：地標在右前方約 16 度、已經在窗裡（使用者回報 70 秒時還要飛一段才看得到；窗只看得到正橫前後約 20 度）

export const PASS = 11000; // 航線離地標多遠（地標在右手邊，俯角約 21 度）
const CRUISE = 8000;
const SPEED = 258; // 巡航地速（公尺／秒）
const LEAD = 24000; // B 段起點離正橫多遠，正橫在 t = T_SWITCH + LEAD / SPEED ≈ 127

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const smooth = (v: number) => { const c = clamp01(v); return c * c * (3 - 2 * c); };
/** B 段沿航線走了多遠（正橫是 0，之前負的）。 */
const along = (t: number) => (t - T_SWITCH) * SPEED - LEAD;
/** B 段 t 秒時的水平位置：航線在地標左邊 PASS（地標在右手邊），沿航向走。 */
export function bPos(r: FlightRoute, t: number) {
  const fx = -Math.sin(r.heading), fz = -Math.cos(r.heading); // 前進
  const rx = Math.cos(r.heading), rz = -Math.sin(r.heading); // 右手邊
  const s = along(t);
  return { x: -rx * PASS + fx * s, z: -rz * PASS + fz * s };
}

export function phaseAt(t: number): FlightPhase {
  if (t < T_ROLL) return 'boarding';
  if (t < T_LIFT) return 'takeoff';
  if (t < T_CLOUD) return 'climb';
  if (t < T_CLEAR) return 'cloud';
  if (t < T_SWITCH2 - 10) {
    if (t >= T_DESCENT) return 'descent';
    const s = along(t);
    return Math.abs(s) < 16000 ? 'sight' : s < 0 ? 'cruise' : 'leaving';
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
export function poseAt(r: FlightRoute, t: number): Pose {
  if (t < T_SWITCH) {
    // A：跑道沿 -z 滑跑加速，離地後右轉繞著城市爬升（右翼下壓、右窗往下看得到城市；起降窗外畫的是我們的城市，使用者要求）
    const groundRun = Math.min(Math.max(0, t - T_ROLL), T_LIFT - T_ROLL);
    const air = Math.max(0, t - T_LIFT);
    const lift = AIRPORT_Z - 0.5 * 7 * groundRun * groundRun;
    const th = CLIMB_TURN * air; // 右轉：heading 往負的走
    return {
      x: (CLIMB_V / CLIMB_TURN) * (1 - Math.cos(th)),
      y: 3 + 90 * air + 2 * air * air,
      z: lift - (CLIMB_V / CLIMB_TURN) * Math.sin(th),
      heading: -th,
      pitch: 0.17 * smooth((t - (T_LIFT - 1.5)) / 1.5),
      bank: -0.35 * smooth((air - 1) / 3)
    };
  }
  if (t < T_SWITCH2) {
    // B：直線飛過地標，先爬到巡航高度，最後下降進雲
    const up = smooth((t - T_SWITCH) / (T_CRUISE - T_SWITCH));
    const down = smooth((t - T_DESCENT) / (T_SWITCH2 - T_DESCENT));
    const y = 2200 + (CRUISE - 2200) * up - (CRUISE - 2400) * down;
    const sway = Math.sin(t * 0.21) * 0.012; // 巡航時機身微微晃
    return { ...bPos(r, t), y, heading: r.heading, pitch: 0.1 * (1 - up) - 0.07 * Math.sin(Math.PI * down), bank: sway };
  }
  // C：雲裡出來先往右轉切入（繞著城市、右翼下壓），最後 FINAL 秒對正跑道直線下降、接地，滑行減速停住
  if (t < T_TOUCH) {
    const u = T_TOUCH - t; // 離接地還有幾秒
    const flare = smooth((t - (T_TOUCH - 3)) / 3);
    const y = 3 + 1900 * Math.pow(u / APPROACH, 1.3);
    if (u <= FINAL) return { x: 0, y, z: AIRPORT_Z + APP_V * u, heading: 0, pitch: -0.07 + 0.12 * flare, bank: -0.3 * (1 - smooth((FINAL - u) / 4)) };
    // 轉彎：圓心在最後進場起點東邊 APP_R，倒著時間往回繞（往前看就是向西飛、右轉接上往北的跑道方向）
    const a = Math.min(Math.PI / 2, ((u - FINAL) * APP_V) / APP_R), z0 = AIRPORT_Z + APP_V * FINAL;
    const extra = Math.max(0, (u - FINAL) * APP_V - (APP_R * Math.PI) / 2); // 轉彎以前直飛向西的那段
    return { x: APP_R - APP_R * Math.cos(a) + extra, y, z: z0 + APP_R * Math.sin(a), heading: a, pitch: -0.07, bank: -0.3 };
  }
  const k = Math.min(t - T_TOUCH, ROLLOUT);
  return { x: 0, y: 3, z: AIRPORT_Z - (APP_V * k - (APP_V / (2 * ROLLOUT)) * k * k), heading: 0, pitch: 0.05 * (1 - smooth(k / 2)), bank: 0 };
}

/** 霧多濃（0 晴、1 雲裡全白）：照高度跟那一段的雲層算，換段前後強制全白讓畫面不跳。 */
export function cloudiness(r: FlightRoute, t: number, y: number): number {
  const c = t < T_SWITCH || t >= T_SWITCH2 ? CLOUD_A : r.cloud;
  const inside = smooth((y - c.base) / 250) * (1 - smooth((y - c.top) / 250));
  const near = Math.min(Math.abs(t - T_SWITCH), Math.abs(t - T_SWITCH2));
  return Math.max(inside, 1 - smooth(near / 3 - 0.3));
}

/** 這一段畫哪裡：出發機場（A）、地標（B）、抵達機場（C）。 */
export const sceneAt = (t: number): 'from' | 'sight' | 'to' => (t < T_SWITCH ? 'from' : t < T_SWITCH2 ? 'sight' : 'to');
