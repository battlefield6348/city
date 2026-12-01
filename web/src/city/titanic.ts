// 冰山與郵輪沉船（2026-12-01 使用者：郵輪撞冰山後照鐵達尼號的沉法；純函式）。
// 照史實的順序壓縮成 TITANIC_END 秒：擦撞後引擎停、船頭慢慢進水下沉、微微左傾，後段越沉越快、船尾翹出水面，
// 在第三、四根煙囪之間（船身後段約 BREAK_FRAC 處）斷成兩截：船頭那截斜斜栽下去，船尾那截先落回接近水平，
// 接著斷口進水、船尾直直豎起來，停一下再垂直沉下去。
import type { SeaLayout } from './seaLayout';
import type { Point } from './walk';

export const ICEBERG_R = 3.2; // 冰山擋船的半徑（水線那圈）
export const ICEBERG_OUT = 45; // 從碼頭尖端再往海多遠
export const ICEBERG_SIDE = 30; // 沿岸往基地反方向偏多少（不擋碼頭出港的航線）
export const HIT_SPEED = 1; // 郵輪撞上去的速度超過這個才算撞沉（慢慢靠上去只是擋住）

export const BREAK_AT = 125; // 第幾秒斷成兩截
export const TITANIC_END = 172; // 兩截都沉到底
export const LIGHTS_OUT = 118; // 船上的燈熄掉（斷裂前幾秒）
export const BREAK_FRAC = 0.3; // 斷點：從船尾往前船長的幾成（第三、四根煙囪之間）
export const STOP_SECONDS = 12; // 撞上後幾秒停下來（引擎停了照慣性滑）
export const TITANIC_RATE = (BREAK_AT + 31) / 60; // 劇本時間的播放倍速（2026-12-01 使用者：撞冰山到船尾沉下、船上的人陣亡〔SUNK_AT＝BREAK_AT + 31〕實際 60 秒；兩截沉完約 66 秒）

/** 冰山位置：碼頭尖端往海 ICEBERG_OUT、沿岸往遠離基地那邊 ICEBERG_SIDE。 */
export function icebergAt(lay: SeaLayout): Point {
  const { tip } = lay.pier;
  const out = lay.beach.out;
  const side = -lay.toBase * ICEBERG_SIDE;
  return { x: tip.x + out.x * ICEBERG_OUT + lay.lat.x * side, z: tip.z + out.z * ICEBERG_OUT + lay.lat.z * side };
}

type Key = [t: number, y: number, tilt: number];

const ease = (k: number) => k * k * (3 - 2 * k);

// 關鍵格之間 smoothstep 內插；超出頭尾就停在頭尾
function track(keys: Key[], t: number): { y: number; tilt: number } {
  if (t <= keys[0]![0]) return { y: keys[0]![1], tilt: keys[0]![2] };
  for (let i = 1; i < keys.length; i++) {
    const [t1, y1, a1] = keys[i]!;
    if (t <= t1) {
      const [t0, y0, a0] = keys[i - 1]!;
      const k = ease((t - t0) / (t1 - t0));
      return { y: y0 + (y1 - y0) * k, tilt: a0 + (a1 - a0) * k };
    }
  }
  const last = keys[keys.length - 1]!;
  return { y: last[1], tilt: last[2] };
}

// 整艘船（斷裂前）：船中心往下沉多少、船頭往下多少弧度。前面一百秒慢慢沉，最後二十多秒加速、船尾翹到約 17 度
const WHOLE: Key[] = [
  [0, 0, 0],
  [10, 0.05, 0.01],
  [60, 0.25, 0.04],
  [100, 0.6, 0.1],
  [118, 0.75, 0.24],
  [BREAK_AT, 0.9, 0.32]
];

/** 一截船身：中心離正常吃水往下多少（y）、往船頭方向挪多少（along，沿水平）、船頭往下的角度（tilt，弧度）。 */
export interface PiecePose {
  y: number;
  along: number;
  tilt: number;
  gone: boolean; // 整截沉到看不見
}

export interface SinkPose {
  bow: PiecePose; // 船頭那截（斷點往前）
  stern: PiecePose; // 船尾那截
  broken: boolean;
  roll: number; // 左傾（往左為正）
  speed: number; // 撞上那刻速度的幾成（引擎停了照慣性滑）
  lightsOn: boolean;
}

/** 斷點與兩截的中心（船身座標 z，船頭 +z，船長 2·half）。 */
export function pieces(half: number) {
  const cut = -half + 2 * half * BREAK_FRAC;
  return { cut, bowC: (cut + half) / 2, sternC: (-half + cut) / 2 };
}

// 整艘船上 z 那一點在 t 秒的姿態（斷裂前兩截一起轉，繞船中心）
function rigid(z: number, t: number): PiecePose {
  const w = track(WHOLE, t);
  return { y: w.y + z * Math.sin(w.tilt), along: z * Math.cos(w.tilt), tilt: w.tilt, gone: false };
}

/** 撞上冰山後 t 秒的沉船姿態；half 是郵輪半長。y 往下為正（畫的時候用海面高減掉）。 */
export function titanicPose(t: number, half: number): SinkPose {
  const { bowC, sternC } = pieces(half);
  const roll = 0.06 * ease(Math.min(1, t / BREAK_AT));
  const speed = Math.max(0, 1 - t / STOP_SECONDS);
  const lightsOn = t < LIGHTS_OUT || (t < LIGHTS_OUT + 2 && Math.sin(t * 40) > 0); // 熄燈前閃兩下
  if (t < BREAK_AT) return { bow: rigid(bowC, t), stern: rigid(sternC, t), broken: false, roll, speed, lightsOn };
  const b0 = rigid(bowC, BREAK_AT);
  const s0 = rigid(sternC, BREAK_AT);
  // 船頭那截：斷了以後一路斜栽下去
  const bow = track([[BREAK_AT, b0.y, b0.tilt], [131, b0.y + 1.8, 0.65], [142, b0.y + 9, 1.15]], t);
  // 船尾那截：先落回接近水平，斷口那頭進水豎到接近垂直，停一下再垂直沉下去
  const sh = half * BREAK_FRAC; // 船尾那截半長
  const stern = track(
    [
      [BREAK_AT, s0.y, s0.tilt],
      [131, 0.35, 0.05],
      [137, 0.3, 0.5],
      [148, -sh * 0.55, 1.45], // 豎直時船尾一大截露出水面
      [156, -sh * 0.4, 1.5],
      [TITANIC_END, sh * 2 + 2, 1.5]
    ],
    t
  );
  return {
    bow: { y: bow.y, along: b0.along + (bow.y - b0.y) * 0.15, tilt: bow.tilt, gone: t >= 142 },
    stern: { y: stern.y, along: s0.along, tilt: stern.tilt, gone: t >= TITANIC_END },
    broken: true,
    roll: roll * (1 - Math.min(1, (t - BREAK_AT) / 6)), // 斷了以後船尾那截扶正
    speed: 0,
    lightsOn
  };
}
