import { describe, expect, it } from 'vitest';
import { fuse, isLocked, packLockWarn, parseLockWarn, LOCK_ANGLE, LOCK_HOLD, LOCK_RANGE, LOCK_SECONDS, MISSILE_HIT, MISSILE_SPEED, MISSILE_TURN, NO_LOCK, pickTarget, steer, stepLock } from './lockOn';

const O = { x: 0, y: 0, z: 0 };
const FWD = { x: 0, y: 0, z: 1 };

describe('lockOn', () => {
  it('挑準心錐形內最近準心的，太偏、太遠、在後面的不算', () => {
    const list = [
      { key: 'far-off', at: { x: 10, y: 0, z: 20 } },
      { key: 'near', at: { x: 0.5, y: 0, z: 20 } },
      { key: 'center-but-far', at: { x: 0, y: 0, z: LOCK_RANGE + 1 } },
      { key: 'behind', at: { x: 0, y: 0, z: -20 } }
    ];
    expect(pickTarget(O, FWD, list)).toBe('near');
    expect(pickTarget(O, FWD, [list[0]!, list[2]!, list[3]!])).toBeNull();
  });

  it('附近就鎖得到；鎖著的偏到 LOCK_HOLD 內也不放、不換成更靠準心的', () => {
    const at = (a: number) => ({ x: Math.sin(a) * 50, y: 0, z: Math.cos(a) * 50 });
    expect(pickTarget(O, FWD, [{ key: 'a', at: at(LOCK_ANGLE * 0.9) }])).toBe('a');
    const list = [{ key: 'a', at: at((LOCK_ANGLE + LOCK_HOLD) / 2) }, { key: 'b', at: at(0.01) }];
    expect(pickTarget(O, FWD, list, 'a')).toBe('a');
    expect(pickTarget(O, FWD, list)).toBe('b');
    expect(pickTarget(O, FWD, [{ key: 'a', at: at(LOCK_HOLD * 1.1) }], 'a')).toBeNull();
  });

  it('超出 range 就鎖不到，鎖著的也會掉', () => {
    const list = [{ key: 'a', at: { x: 0, y: 0, z: 70 } }];
    expect(pickTarget(O, FWD, list)).toBe('a');
    expect(pickTarget(O, FWD, list, null, 60)).toBeNull();
    expect(pickTarget(O, FWD, list, 'a', 60)).toBeNull();
  });

  it('同一個目標對滿 LOCK_SECONDS 才鎖上，換目標或離開從頭算', () => {
    let l = stepLock(NO_LOCK, 'a', 0.1); // 第一格從 0 起算
    l = stepLock(l, 'a', LOCK_SECONDS - 0.01);
    expect(isLocked(l)).toBe(false);
    l = stepLock(l, 'a', 0.02);
    expect(l.t).toBeGreaterThanOrEqual(LOCK_SECONDS);
    expect(isLocked(l)).toBe(true);
    expect(isLocked(stepLock(l, 'b', 0.1))).toBe(false);
    expect(stepLock(l, null, 0.1)).toEqual(NO_LOCK);
  });

  it('飛彈每格最多轉 MISSILE_TURN × dt，轉得到就直接對準', () => {
    const d = steer(FWD, O, { x: 10, y: 0, z: 0 }, 0.1);
    expect(Math.acos(d.z)).toBeCloseTo(MISSILE_TURN * 0.1, 6);
    expect(Math.hypot(d.x, d.y, d.z)).toBeCloseTo(1, 9);
    expect(d.x).toBeGreaterThan(0);
    expect(steer(FWD, O, { x: 0.01, y: 0, z: 10 }, 0.1).x).toBeCloseTo(0.001, 6);
    const back = steer(FWD, O, { x: 0, y: 0, z: -10 }, 0.1); // 正後方也轉得過去
    expect(Math.acos(back.z)).toBeCloseTo(MISSILE_TURN * 0.1, 6);
  });

  it('近炸引信：這一步路上擦過目標就算，只看終點會漏', () => {
    const t = { x: 1, y: 0, z: 2 };
    expect(fuse(O, FWD, 4, t)).toBeCloseTo(2); // 終點 (0,0,4) 離目標 2.2，但路上最近只差 1
    expect(fuse(O, FWD, 1, t)).toBeNull(); // 還沒飛到
    expect(fuse(O, FWD, 4, { x: 3, y: 0, z: 2 })).toBeNull();
  });

  it('追得上照戰鬥機速度橫著飛過去的目標', () => {
    let pos = { ...O };
    let dir = { ...FWD };
    const jet = { x: -30, y: 20, z: 60 };
    let hit = false;
    for (let i = 0; i < 300 && !hit; i++) {
      jet.x += 26 * 0.02; // 電腦開的戰鬥機 26
      dir = steer(dir, pos, jet, 0.02);
      pos = { x: pos.x + dir.x * MISSILE_SPEED * 0.02, y: pos.y + dir.y * MISSILE_SPEED * 0.02, z: pos.z + dir.z * MISSILE_SPEED * 0.02 };
      hit = Math.hypot(pos.x - jet.x, pos.y - jet.y, pos.z - jet.z) < MISSILE_HIT;
    }
    expect(hit).toBe(true);
  });

  it('被鎖定警告：同一人取最高，只認打給自己的、等級對的', () => {
    const lw = packLockWarn([[5, 1], [5, 3], [7, 2]]);
    expect(lw).toEqual([[5, 3], [7, 2]]);
    expect(packLockWarn([])).toBeNull();
    expect(parseLockWarn({ lw }, 5)).toBe(3);
    expect(parseLockWarn({ lw }, 7)).toBe(2);
    expect(parseLockWarn({ lw }, 9)).toBe(0);
    expect(parseLockWarn({ lw: [[5, 9], ['5', 2], 'x'] }, 5)).toBe(0);
    expect(parseLockWarn({}, 5)).toBe(0);
  });
});
