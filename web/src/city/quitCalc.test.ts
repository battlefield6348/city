import { describe, expect, it } from 'vitest';
import { QUIT_QUIPS, quitQuip, quitRoi, type QuitInput } from './quitCalc';

const base: QuitInput = { curSalary: 50000, newSalary: 60000, curBonus: 0, newBonus: 0, gapMonths: 0, cost: 0, commuteMinutes: 0 };

describe('quitRoi 離職投資報酬率（S223）', () => {
  it('空窗期收入是 0：一年淨收益 = 上班月數 × 新薪 − 12 × 舊薪 − 成本', () => {
    const r = quitRoi({ ...base, gapMonths: 2, cost: 10000 });
    expect(r.invest).toBe(10000 + 2 * 50000);
    expect(r.net1y).toBe(10 * 60000 - 12 * 50000 - 10000);
    expect(r.net3y).toBe(34 * 60000 - 36 * 50000 - 10000);
    expect(r.roi3y).toBeCloseTo(r.net3y / r.invest);
    // 投入 110000，每月多 10000，空窗 2 個月後再 11 個月回本
    expect(r.paybackMonths).toBeCloseTo(13);
  });

  it('新薪水比較低：報酬率是負的、永遠回不了本', () => {
    const r = quitRoi({ ...base, newSalary: 45000, gapMonths: 1, cost: 5000 });
    expect(r.net1y).toBeLessThan(0);
    expect(r.roi1y!).toBeLessThan(0);
    expect(r.roi3y!).toBeLessThan(0);
    expect(r.paybackMonths).toBeNull();
  });

  it('成本 0、沒有空窗：投入 0，回本 0 個月、報酬率算不出來（null）', () => {
    const r = quitRoi(base);
    expect(r.invest).toBe(0);
    expect(r.paybackMonths).toBe(0);
    expect(r.roi1y).toBeNull();
    expect(r.net1y).toBe(12 * 10000);
  });

  it('成本 0 但有空窗：回本 = 空窗 + 少領的舊薪 ÷ 每月多賺', () => {
    const r = quitRoi({ ...base, gapMonths: 1 });
    expect(r.paybackMonths).toBeCloseTo(1 + 50000 / 10000);
  });

  it('投入 0 但新薪水比較低：回不了本', () => {
    expect(quitRoi({ ...base, newSalary: 40000 }).paybackMonths).toBeNull();
  });

  it('年終月數平均攤進每月', () => {
    const r = quitRoi({ ...base, curBonus: 2, newBonus: 0 });
    expect(r.oldMonthly).toBeCloseTo((50000 * 14) / 12);
  });

  it('通勤變長照新工作時薪扣錢，變短加回來', () => {
    const longer = quitRoi({ ...base, commuteMinutes: 60 });
    expect(longer.commuteMonthly).toBeCloseTo((22 * 60000) / 176);
    expect(longer.newMonthly).toBeCloseTo(60000 - (22 * 60000) / 176);
    expect(quitRoi({ ...base, commuteMinutes: -30 }).newMonthly).toBeGreaterThan(60000);
  });

  it('負數或空白欄位當 0', () => {
    const r = quitRoi({ ...base, gapMonths: -3, cost: Number.NaN, curBonus: -1 });
    expect(r.invest).toBe(0);
    expect(r.oldMonthly).toBe(50000);
  });

  it('每句結語都是「僅供參考、快逃為上」', () => {
    for (const q of QUIT_QUIPS) expect(q).toMatch(/僅供參考.*快逃為上/);
    expect(QUIT_QUIPS).toContain(quitQuip(quitRoi({ ...base, cost: 123456 })));
  });
});
