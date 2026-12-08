// S229 鏡頭手勢：把 MediaPipe HandLandmarker 每幀的 21 個關節點變成「食指在空中畫的一筆」。
// 純函式：不碰鏡頭、不碰畫面，頁面每幀把關節點丟進 stepTrail，拿回新的狀態與事件（開始一筆／結束一筆）。
// 規則（設計文件 S229「伸食指開始、握拳結束」）：
// - 只有食指伸直（中指、無名指、小指彎起來，大拇指不看）＝畫筆落下，記食指尖
// - 四指都彎＝握拳，結束這一筆
// - 其他手勢（張開手掌、比 YA…）或握拳過渡中：畫筆暫時抬起、不記點，但這一筆還沒結束
// - 連續好幾幀看不到手：當作結束（點太少就直接丟掉）
// 輸出座標是「使用者視角」：鏡頭畫面左右翻轉（像照鏡子），而且 x 乘上畫面寬高比，圓畫起來才是圓。
// 單位是畫面高度（y 0～1 從上到下），畫到畫布上時兩軸都乘畫布高度即可。

export interface Landmark {
  x: number;
  y: number;
  z?: number;
}

export interface TrailPoint {
  x: number;
  y: number;
  /** 毫秒時間戳（呼叫端給的） */
  t: number;
}

/** 這一幀的手勢 */
export type HandPose = 'point' | 'fist' | 'other' | 'none';

export interface TrailOptions {
  /** 鏡頭畫面寬／高，預設 4:3 */
  aspect: number;
  /** 平滑係數（指數移動平均，0～1，越小越平滑、越拖） */
  smoothing: number;
  /** 兩點至少相隔多遠才記（畫面高度的比例），擋掉手抖 */
  minStep: number;
  /** 同一手勢要連續幾幀才算數（防止一兩幀誤判就落筆或結束） */
  confirmFrames: number;
  /** 連續幾幀看不到手就結束這一筆 */
  lostFrames: number;
  /** 少於幾個點的一筆直接丟掉 */
  minPoints: number;
}

export const DEFAULT_TRAIL_OPTIONS: TrailOptions = {
  aspect: 4 / 3,
  smoothing: 0.5,
  minStep: 0.004,
  confirmFrames: 2,
  lostFrames: 8,
  minPoints: 2
};

export interface TrailState {
  /** 已確認的手勢（連續 confirmFrames 幀） */
  pose: HandPose;
  /** 正在判斷的候選手勢與已連續幾幀 */
  candidate: HandPose;
  candidateFrames: number;
  /** 這一筆開始了沒（握拳或看不到手才結束） */
  stroking: boolean;
  /** 畫筆現在是不是落下（stroking 中、而且手勢是伸食指） */
  penDown: boolean;
  points: TrailPoint[];
  /** 平滑後的食指尖（筆抬起時清掉，再落筆從新位置開始，不拉一條線過去） */
  smooth: { x: number; y: number } | null;
  /** 目前食指尖（未平滑，畫游標用；看不到手是 null） */
  tip: { x: number; y: number } | null;
  /** 連續幾幀看不到手 */
  missing: number;
}

export type TrailEvent =
  | { type: 'start' }
  | { type: 'end'; reason: 'fist' | 'lost'; points: TrailPoint[] }
  | { type: 'discard'; reason: 'fist' | 'lost' };

export function initialTrailState(): TrailState {
  return { pose: 'none', candidate: 'none', candidateFrames: 0, stroking: false, penDown: false, points: [], smooth: null, tip: null, missing: 0 };
}

// 關節編號（MediaPipe Hands）：0 手腕；每根手指 MCP、PIP、DIP、TIP
const WRIST = 0;
const FINGERS = {
  index: { pip: 6, tip: 8 },
  middle: { pip: 10, tip: 12 },
  ring: { pip: 14, tip: 16 },
  pinky: { pip: 18, tip: 20 }
} as const;
export const INDEX_TIP = 8;

function dist(a: Landmark, b: Landmark): number {
  return Math.hypot(a.x - b.x, a.y - b.y, (a.z ?? 0) - (b.z ?? 0));
}

/**
 * 一根手指伸直或彎起：比指尖與第二指節（PIP）離手腕多遠。
 * 伸直時指尖明顯比 PIP 遠；彎起來指尖會縮回掌心，比 PIP 還近。用比例所以跟手離鏡頭遠近、手轉什麼方向無關。
 * 中間的灰色地帶回傳 'unsure'。
 */
export function fingerState(lm: Landmark[], finger: keyof typeof FINGERS): 'extended' | 'curled' | 'unsure' {
  const { pip, tip } = FINGERS[finger];
  const ratio = dist(lm[WRIST]!, lm[tip]!) / Math.max(dist(lm[WRIST]!, lm[pip]!), 1e-6);
  if (ratio > 1.15) return 'extended';
  if (ratio < 1.0) return 'curled';
  return 'unsure';
}

/** 判斷這一幀的手勢；沒有手（null 或點不足 21 個）是 'none' */
export function classifyPose(lm: Landmark[] | null | undefined): HandPose {
  if (!lm || lm.length < 21) return 'none';
  const index = fingerState(lm, 'index');
  const others = (['middle', 'ring', 'pinky'] as const).map((f) => fingerState(lm, f));
  const othersCurled = others.every((s) => s === 'curled');
  if (index === 'extended' && othersCurled) return 'point';
  if (index === 'curled' && othersCurled) return 'fist';
  return 'other';
}

/** 鏡頭座標（0～1、鏡頭視角）→ 使用者視角（左右翻轉、x 乘寬高比） */
export function toUserView(p: Landmark, aspect: number): { x: number; y: number } {
  return { x: (1 - p.x) * aspect, y: p.y };
}

/**
 * 吃一幀：landmarks 是這一幀第一隻手的 21 點（沒手給 null），t 是毫秒時間戳。
 * 回傳新狀態與這一幀發生的事件（開始一筆、結束一筆、太短丟掉）；不改傳進來的 state。
 */
export function stepTrail(
  state: TrailState,
  landmarks: Landmark[] | null | undefined,
  t: number,
  opts: Partial<TrailOptions> = {}
): { state: TrailState; event: TrailEvent | null } {
  const o = { ...DEFAULT_TRAIL_OPTIONS, ...opts };
  const raw = classifyPose(landmarks);
  const s: TrailState = { ...state, points: state.points };
  s.tip = raw === 'none' ? null : toUserView(landmarks![INDEX_TIP]!, o.aspect);
  s.missing = raw === 'none' ? state.missing + 1 : 0;

  // 手勢要連續幾幀一樣才確認；'none' 另外用 missing 計，不走確認（短暫丟失不要改變筆的狀態）
  if (raw !== 'none') {
    s.candidateFrames = raw === state.candidate ? state.candidateFrames + 1 : 1;
    s.candidate = raw;
    if (s.candidateFrames >= o.confirmFrames) s.pose = raw;
  }
  if (s.missing >= o.lostFrames) s.pose = 'none';

  let event: TrailEvent | null = null;
  const finish = (reason: 'fist' | 'lost') => {
    const ok = s.points.length >= o.minPoints;
    event = ok ? { type: 'end', reason, points: s.points } : { type: 'discard', reason };
    s.stroking = false;
    s.penDown = false;
    s.points = [];
    s.smooth = null;
  };

  if (s.stroking && s.pose === 'fist') finish('fist');
  else if (s.stroking && s.missing >= o.lostFrames) finish('lost');
  else if (!s.stroking && s.pose === 'point' && raw === 'point') {
    s.stroking = true;
    s.points = [];
    s.smooth = null;
    event = { type: 'start' };
  }

  // 落筆：已確認伸食指、而且這一幀也是伸食指（握拳過渡中那幾幀指尖往下縮，不記）
  s.penDown = s.stroking && s.pose === 'point' && raw === 'point';
  if (s.penDown && s.tip) {
    const prev = s.smooth;
    const next = prev ? { x: prev.x + (s.tip.x - prev.x) * o.smoothing, y: prev.y + (s.tip.y - prev.y) * o.smoothing } : { ...s.tip };
    s.smooth = next;
    const last = s.points[s.points.length - 1];
    if (!last || Math.hypot(next.x - last.x, next.y - last.y) >= o.minStep) s.points = [...s.points, { x: next.x, y: next.y, t }];
  } else if (s.stroking) {
    // 筆暫時抬起：下次落筆從新位置開始平滑，不從舊位置拖過去
    s.smooth = null;
  }

  return { state: s, event };
}
