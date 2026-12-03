import { describe, expect, it } from 'vitest';
import { homeAt } from './costco';
import {
  createHomePigPen,
  feedHomePigPen,
  herdHomePigPen,
  homePigPenBoxes,
  homePigPenExcludeBox,
  nearHomePigPen,
  nearHomePigPenGate,
  petHomePigPen,
  PIG_PEN_HALF,
  pigsOutsideCount,
  stepHomePigPen,
  toggleHomePigPenGate,
} from './homePigPen';

const stubDistricts = [{ key: 'home', x: 10, z: 10, width: 20, depth: 20, color: '#fff', name: 'H', issues: [] }] as any;

describe('homePigPen（住家旁小空地豬圈、喝水槽、趕豬與圍欄碰撞）', () => {
  it('外面有豬時不可關柵欄門，按 G 趕豬回圈後即可關門，且支援吃飯、喝水與摸豬', () => {
    const home = homeAt(stubDistricts)!;
    const pen = createHomePigPen(home);
    expect(pen.pigs.length).toBe(6);
    expect(nearHomePigPen(pen, pen.center, 0)).toBe(true);
    expect(homePigPenExcludeBox(pen).length).toBe(1);
    expect(pen.pigs.some((p) => p.state === 'drink')).toBe(true);
    expect(pen.pigs.some((p) => p.state === 'eat')).toBe(true);

    // 一開始有小豬在外面，直接關門會被擋下並提醒先按 G 趕豬
    const gatePos = { x: pen.center.x, z: pen.center.z - PIG_PEN_HALF.z };
    expect(nearHomePigPenGate(pen, gatePos, 0)).toBe(true);
    expect(pigsOutsideCount(pen)).toBeGreaterThan(0);
    const blocked = toggleHomePigPenGate(pen);
    expect(blocked.ok).toBe(false);
    expect(blocked.message).toContain('趕回');
    expect(pen.gateOpen).toBe(true);

    // 按 G 趕豬，等全部小豬跑回豬圈內後就能順利關門
    expect(herdHomePigPen(pen)).toContain('趕豬');
    for (let i = 0; i < 80; i++) stepHomePigPen(pen, 0.1, false, () => 0.4);
    expect(pigsOutsideCount(pen)).toBe(0);

    const closed = toggleHomePigPenGate(pen);
    expect(closed.ok).toBe(true);
    expect(homePigPenBoxes(pen).length).toBe(6);
    const opened = toggleHomePigPenGate(pen);
    expect(opened.ok).toBe(true);
    expect(homePigPenBoxes(pen).length).toBe(5);

    // 倒飼料與摸小豬
    expect(feedHomePigPen(pen)).toContain('飼料');
    for (let i = 0; i < 80; i++) stepHomePigPen(pen, 0.1, false, () => 0.4);
    expect(pen.pigs.some((p) => p.state === 'eat')).toBe(true);
    expect(petHomePigPen(pen, pen.center)).toContain('摸了摸');
  });
});
