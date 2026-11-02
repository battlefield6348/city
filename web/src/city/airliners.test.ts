import { describe, expect, it } from 'vitest';

import { airportAt, RUNWAY_LENGTH } from './airport';
import { AIRLINERS, airlinerAt, CYCLE } from './airliners';

const ap = airportAt('e', 60, 3);

describe('境外客機時間表（S40）', () => {
  const STEP = 0.05;
  const track = (i: number) => Array.from({ length: Math.round(CYCLE / STEP) }, (_, k) => airlinerAt(ap, i, k * STEP));

  it('一圈排得下：每圈都有一段在遠方（null），在畫面裡時位置連續、不會瞬移', () => {
    for (let i = 0; i < AIRLINERS; i++) {
      const tr = track(i);
      expect(tr.some((p) => p === null)).toBe(true);
      for (let k = 1; k < tr.length; k++) {
        const a = tr[k - 1];
        const b = tr[k];
        if (!a || !b) continue;
        expect(Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z), `第 ${i} 架 ${(k * STEP).toFixed(2)} 秒`).toBeLessThan(15 * STEP);
      }
    }
  });

  it('會落在跑道上、會在停機位停一陣子', () => {
    const [ga] = ap.gates;
    const tr = track(0);
    const parked = tr.filter((p) => p && p.y === 0 && Math.hypot(p.x - ga!.x, p.z - ga!.z) < 0.01).length * STEP;
    expect(parked).toBeGreaterThan(20);
    const onRunway = tr.filter((p) => p && p.y === 0 && Math.abs(p.x - ap.runway.a.x) < 0.01 && Math.abs(p.z) <= RUNWAY_LENGTH / 2 + 3 + 3);
    expect(onRunway.length).toBeGreaterThan(0);
  });

  it('兩架在地上時翅膀不會碰到（翼展 8；等著起飛的那架在跑道頭外面等另一架落地）', () => {
    const a = track(0);
    const b = track(1);
    a.forEach((p, k) => {
      const q = b[k];
      if (p && q && p.y < 1 && q.y < 1) expect(Math.hypot(p.x - q.x, p.z - q.z), `${(k * STEP).toFixed(2)} 秒`).toBeGreaterThan(8);
    });
  });

  it('同一個時間大家算出來一樣', () => {
    expect(airlinerAt(ap, 1, 12345.6)).toEqual(airlinerAt(ap, 1, 12345.6));
  });
});
