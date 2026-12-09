import { describe, expect, it } from 'vitest';
import { driveInput, isMoveKey, moveDir, moveInput } from './cityInput';

describe('城市移動輸入', () => {
  it('方向鍵和 WASD 使用同一組軸，別名可疊加，反方向可抵消', () => {
    expect(moveInput(new Set(['KeyW', 'ArrowUp', 'ArrowLeft', 'KeyD', 'Space']))).toEqual([2, 0]);
    expect(moveInput(new Set(['KeyW', 'ArrowDown']))).toEqual([0, 0]);
    expect(isMoveKey('Space')).toBe(false);
    expect(isMoveKey('ArrowLeft')).toBe(true);
  });

  it('步行以畫面提供的前方為準，斜走仍是單位向量', () => {
    expect(moveDir({ x: 0, z: -1 }, 1, 0)).toEqual({ x: 0, z: -1 });
    expect(moveDir({ x: 2, z: 0 }, 1, 0)).toEqual({ x: 1, z: 0 });
    const diagonal = moveDir({ x: 0, z: -1 }, 1, 1);
    expect(diagonal.x).toBeCloseTo(Math.SQRT1_2);
    expect(diagonal.z).toBeCloseTo(-Math.SQRT1_2);
    expect(moveDir({ x: 0, z: 0 }, 1, 0)).toEqual({ x: 0, z: 0 });
  });

  it('開車回傳左轉為正，地面與室內載具沿用同一規則', () => {
    expect(driveInput(new Set(['KeyW', 'ArrowLeft']))).toEqual({ throttle: 1, steer: 1 });
    expect(driveInput(new Set(['KeyS', 'KeyD']))).toEqual({ throttle: -1, steer: -1 });
    expect(driveInput(new Set(['ArrowLeft', 'KeyD']))).toEqual({ throttle: 0, steer: 0 });
  });
});
