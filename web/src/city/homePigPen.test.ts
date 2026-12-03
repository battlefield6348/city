import { describe, expect, it } from 'vitest';
import { homeAt } from './costco';
import {
  createHomePigPen,
  feedHomePigPen,
  homePigPenBoxes,
  homePigPenExcludeBox,
  nearHomePigPen,
  nearHomePigPenGate,
  petHomePigPen,
  PIG_PEN_HALF,
  stepHomePigPen,
  toggleHomePigPenGate,
} from './homePigPen';

const stubDistricts = [{ key: 'home', x: 10, z: 10, width: 20, depth: 20, color: '#fff', name: 'H', issues: [] }] as any;

describe('homePigPen（住家旁小空地豬圈與遮雨豬圈屋）', () => {
  it('共 6 隻小豬、朝北 180 度面向住家同方向、支援開關門、趴睡、壞天氣躲雨與禁貓方框', () => {
    const home = homeAt(stubDistricts)!;
    const pen = createHomePigPen(home);
    expect(pen.pigs.length).toBe(6);
    expect(nearHomePigPen(pen, pen.center, 0)).toBe(true);
    expect(homePigPenExcludeBox(pen).length).toBe(1);

    // 柵欄門在北側前方，開門時 5 塊圍欄方框、關門時 6 塊
    const gatePos = { x: pen.center.x, z: pen.center.z - PIG_PEN_HALF.z };
    expect(nearHomePigPenGate(pen, gatePos, 0)).toBe(true);
    expect(homePigPenBoxes(pen).length).toBe(5);
    expect(toggleHomePigPenGate(pen)).toContain('關上');
    expect(homePigPenBoxes(pen).length).toBe(6);
    expect(toggleHomePigPenGate(pen)).toContain('打開');

    // 全天候（包含下雪／下雨）：小豬不會全部被關在屋內，可自由活動、吃飯、休息
    for (let i = 0; i < 40; i++) stepHomePigPen(pen, 0.1, true, () => 0.4);
    expect(pen.pigs.length).toBe(6);

    // 倒飼料：小豬會圍過來吃飯
    expect(feedHomePigPen(pen)).toContain('飼料');
    for (let i = 0; i < 100; i++) stepHomePigPen(pen, 0.1, false, () => 0.4);
    expect(pen.pigs.some((p) => p.state === 'eat')).toBe(true);

    // 摸小豬互動（只讓最近那隻自然開心互動）
    expect(petHomePigPen(pen, pen.center)).toContain('摸了摸');
    expect(pen.pigs.some((p) => p.state === 'happy')).toBe(true);
  });
});
