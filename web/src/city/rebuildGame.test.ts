import { describe, expect, it } from 'vitest';
import { DROP_SECONDS, FALL_SECONDS, release, startGame, stepGame, type GameEvent } from './rebuildGame';

const run = (g: ReturnType<typeof startGame>, secs: number) => {
  const evs: GameEvent[] = [];
  for (let t = 0; t < secs; t += 0.05) {
    const e = stepGame(g, 0.05);
    if (e) evs.push(e);
  }
  return evs;
};

describe('rebuildGame', () => {
  it('在中間放下是完美、一層層蓋完', () => {
    const g = startGame(2, [1, 0]);
    expect(stepGame(g, 0)).toBeNull(); // t = 0 擺在正中間
    release(g);
    expect(run(g, DROP_SECONDS + 0.1)).toEqual(['perfect']);
    expect(g.placed).toEqual([[0, 0]]);
    release(g);
    expect(run(g, DROP_SECONDS + 0.1)).toEqual(['done']);
  });
  it('擺到最邊太歪就掉下去、再吊同一層', () => {
    const g = startGame(3, [1, 0]);
    // 第 0 層擺幅 0.25、頻率 0.35：四分之一週期擺到最右
    stepGame(g, 1 / (0.35 * 4));
    expect(g.at[0]).toBeCloseTo(0.25);
    release(g);
    expect(run(g, DROP_SECONDS + 0.1)).toEqual(['placed']);
    // 第 1 層從 0.25 再往右擺 0.28 → 單層 0.28 可以、累積 0.53 太歪
    stepGame(g, 1 / (0.4 * 4) - 0.05);
    release(g);
    expect(run(g, DROP_SECONDS + 0.1)).toContain('miss');
    expect(g.phase).toBe('fall');
    run(g, FALL_SECONDS);
    expect(g.phase).toBe('swing');
    expect(g.placed.length).toBe(1);
  });
  it('擺盪中以外不能鬆鉤', () => {
    const g = startGame(1, [0, 1]);
    expect(release(g)).toBe(true);
    expect(release(g)).toBe(false);
  });
});
