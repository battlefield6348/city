import { describe, expect, it } from 'vitest';

import { classifyPose, initialTrailState, stepTrail, toUserView, type Landmark, type TrailEvent, type TrailState } from './handTrail';

/**
 * 手造一隻手（鏡頭座標 0～1）：手腕在 (wx, wy)，手指朝上。
 * 伸直的手指：PIP 在手腕上方 0.2、指尖 0.35；彎起來：PIP 一樣、指尖縮回 0.12（比 PIP 近手腕）。
 * tip 給了就把食指尖放在那裡（模擬手指移動），PIP 跟著平移。
 */
function hand(fingers: { index: boolean; middle: boolean; ring: boolean; pinky: boolean }, tip?: { x: number; y: number }): Landmark[] {
  const wx = 0.5;
  const wy = 0.8;
  const lm: Landmark[] = Array.from({ length: 21 }, () => ({ x: wx, y: wy, z: 0 }));
  const cols = { index: -0.06, middle: -0.02, ring: 0.02, pinky: 0.06 } as const;
  const base = { index: 5, middle: 9, ring: 13, pinky: 17 } as const;
  for (const f of ['index', 'middle', 'ring', 'pinky'] as const) {
    const x = wx + cols[f];
    const b = base[f];
    lm[b] = { x, y: wy - 0.12, z: 0 }; // MCP
    lm[b + 1] = { x, y: wy - 0.2, z: 0 }; // PIP
    lm[b + 2] = { x, y: wy - (fingers[f] ? 0.28 : 0.16), z: 0 }; // DIP
    lm[b + 3] = { x, y: wy - (fingers[f] ? 0.35 : 0.12), z: 0 }; // TIP
  }
  if (tip) {
    // 整隻手平移到食指尖在指定位置（比例不變，判斷結果不變）
    const dx = tip.x - lm[8]!.x;
    const dy = tip.y - lm[8]!.y;
    return lm.map((p) => ({ x: p.x + dx, y: p.y + dy, z: 0 }));
  }
  return lm;
}

const POINT = { index: true, middle: false, ring: false, pinky: false };
const FIST = { index: false, middle: false, ring: false, pinky: false };
const OPEN = { index: true, middle: true, ring: true, pinky: true };
const PEACE = { index: true, middle: true, ring: false, pinky: false };

/** 依序餵幀，收集事件 */
function run(frames: (Landmark[] | null)[], opts = {}): { state: TrailState; events: TrailEvent[] } {
  let state = initialTrailState();
  const events: TrailEvent[] = [];
  frames.forEach((f, i) => {
    const r = stepTrail(state, f, i * 33, opts);
    state = r.state;
    if (r.event) events.push(r.event);
  });
  return { state, events };
}

/** 食指沿水平線從左往右（鏡頭座標）移動的伸食指幀 */
const sweep = (n: number) => Array.from({ length: n }, (_, i) => hand(POINT, { x: 0.3 + (i * 0.4) / (n - 1), y: 0.4 }));

describe('classifyPose', () => {
  it('只有食指伸直是 point', () => expect(classifyPose(hand(POINT))).toBe('point'));
  it('四指都彎是 fist', () => expect(classifyPose(hand(FIST))).toBe('fist'));
  it('張開手掌、比 YA 是 other', () => {
    expect(classifyPose(hand(OPEN))).toBe('other');
    expect(classifyPose(hand(PEACE))).toBe('other');
  });
  it('沒有手或點不夠是 none', () => {
    expect(classifyPose(null)).toBe('none');
    expect(classifyPose(hand(POINT).slice(0, 10))).toBe('none');
  });
  it('手倒過來（指頭朝下）照樣認得', () => {
    const flipped = hand(POINT).map((p) => ({ x: p.x, y: 1 - p.y, z: 0 }));
    expect(classifyPose(flipped)).toBe('point');
  });
});

describe('toUserView', () => {
  it('左右翻轉並乘寬高比', () => {
    expect(toUserView({ x: 0.25, y: 0.5 }, 4 / 3)).toEqual({ x: 1, y: 0.5 });
  });
});

describe('stepTrail', () => {
  it('伸食指連續兩幀才落筆，畫一段後握拳結束，軌跡是使用者視角', () => {
    const { events, state } = run([...sweep(10), hand(FIST), hand(FIST)]);
    expect(events.map((e) => e.type)).toEqual(['start', 'end']);
    const end = events[1] as Extract<TrailEvent, { type: 'end' }>;
    expect(end.reason).toBe('fist');
    // 鏡頭裡從左往右 → 使用者看到從右往左：x 遞減
    const xs = end.points.map((p) => p.x);
    expect(xs.length).toBeGreaterThan(5);
    for (let i = 1; i < xs.length; i++) expect(xs[i]!).toBeLessThan(xs[i - 1]!);
    expect(state.stroking).toBe(false);
    expect(state.points).toEqual([]);
  });

  it('只有一幀伸食指不落筆（防誤判）', () => {
    const { events } = run([hand(OPEN), hand(POINT), hand(OPEN), hand(OPEN)]);
    expect(events).toEqual([]);
  });

  it('握拳只有一幀不結束；中途張開手掌筆抬起不記點但這筆還在', () => {
    const frames = [...sweep(6), hand(FIST), hand(OPEN, { x: 0.9, y: 0.9 }), hand(OPEN, { x: 0.9, y: 0.9 }), ...sweep(4)];
    const { events, state } = run(frames);
    expect(events.map((e) => e.type)).toEqual(['start']);
    expect(state.stroking).toBe(true);
    // 張開手掌那兩幀的位置 (0.9, 0.9) 沒被記進去
    expect(state.points.every((p) => p.y < 0.5)).toBe(true);
  });

  it('平滑：手抖一下只移動一半，太近的點不記', () => {
    const still = Array.from({ length: 4 }, () => hand(POINT, { x: 0.5, y: 0.4 }));
    const jump = hand(POINT, { x: 0.5, y: 0.5 });
    const { state } = run([...still, jump], { smoothing: 0.5 });
    // 靜止那幾幀只留一點，跳一下後平滑到一半
    expect(state.points.length).toBe(2);
    expect(state.points[1]!.y).toBeCloseTo(0.45, 5);
  });

  it('看不到手太久就結束；點太少就丟掉', () => {
    const lost = Array.from({ length: 8 }, () => null);
    expect(run([...sweep(6), ...lost]).events.map((e) => e.type)).toEqual(['start', 'end']);
    const short = run([hand(POINT), hand(POINT), ...lost]);
    expect(short.events.map((e) => e.type)).toEqual(['start', 'discard']);
  });

  it('短暫看不到手不中斷', () => {
    const { events, state } = run([...sweep(5), null, null, ...sweep(5)]);
    expect(events.map((e) => e.type)).toEqual(['start']);
    expect(state.stroking).toBe(true);
  });

  it('不改傳進來的狀態', () => {
    const s0 = initialTrailState();
    const r1 = stepTrail(s0, hand(POINT), 0);
    const r2 = stepTrail(r1.state, hand(POINT), 33);
    const before = JSON.stringify(r2.state);
    stepTrail(r2.state, hand(POINT, { x: 0.1, y: 0.1 }), 66);
    expect(JSON.stringify(r2.state)).toBe(before);
    expect(JSON.stringify(s0)).toBe(JSON.stringify(initialTrailState()));
  });
});
