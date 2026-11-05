import { describe, expect, it } from 'vitest';

import { AIR_GAP, MAX_RISE_VY, stepAir, type Air } from './airborne';

const run = (surf: (t: number) => number, seconds: number, dt = 1 / 60) => {
  let a: Air | null = null;
  const out: { t: number; air: Air; landed: number }[] = [];
  for (let t = 0; t <= seconds; t += dt) {
    const r = stepAir(a, surf(t), dt);
    a = r.air;
    out.push({ t, ...r });
  }
  return out;
};

describe('車子離開路面', () => {
  it('平路、緩坡一直貼著路面', () => {
    expect(run(() => 0, 2).every((s) => !s.air.air)).toBe(true);
    expect(run((t) => t * 0.3, 2).every((s) => !s.air.air)).toBe(true); // 等速上坡
  });

  it('衝上陡坡頂、後面突然變平：飛起來，之後落地並回報落地速度', () => {
    const steps = run((t) => (t < 1 ? t * 1.5 : 1.5), 3); // 每秒往上 1.5 的坡，1 秒後變平
    const airborne = steps.filter((s) => s.air.air);
    expect(airborne.length).toBeGreaterThan(0);
    expect(Math.max(...airborne.map((s) => s.air.y))).toBeGreaterThan(1.5 + AIR_GAP);
    const land = steps.find((s) => s.landed > 0);
    expect(land).toBeDefined();
    expect(steps[steps.length - 1]!.air.air).toBe(false);
    expect(steps[steps.length - 1]!.air.y).toBeCloseTo(1.5);
  });

  it('在空中不會穿到路面以下', () => {
    const steps = run((t) => (t < 1 ? t * 2 : Math.max(0, 2 - (t - 1) * 3)), 3);
    const surf = (t: number) => (t < 1 ? t * 2 : Math.max(0, 2 - (t - 1) * 3));
    for (const s of steps) expect(s.air.y).toBeGreaterThanOrEqual(surf(s.t) - 1e-9);
  });

  it('開上路緣（一格升 0.05）有給 step 就不會被拋起來；沒給才會（原本的 bug）', () => {
    const climb = (step: number) => {
      let a = stepAir(null, 0, 1 / 60).air;
      a = stepAir(a, 0.05, 1 / 60, step).air;
      let peak = a.y;
      for (let i = 0; i < 60; i++) {
        a = stepAir(a, 0.05, 1 / 60).air;
        peak = Math.max(peak, a.y);
      }
      return peak;
    };
    expect(climb(0.05)).toBeCloseTo(0.05);
    expect(climb(0)).toBeGreaterThan(0.5);
  });
});

describe('一格被墊高很多', () => {
  it('往上的速度有上限，不會被拋到半空中好幾十秒', () => {
    const r = stepAir({ y: 0, vy: 0, air: false }, 3, 1 / 60);
    expect(r.air.y).toBe(3);
    expect(r.air.vy).toBe(MAX_RISE_VY);
  });
});
