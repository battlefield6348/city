import { describe, expect, it } from 'vitest';

import { AIR_GAP, stepAir, type Air } from './airborne';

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
});
