import { describe, expect, it } from 'vitest';

import { parseGuild } from './presence';

describe('公會在線狀態的線上格式（S130-4）', () => {
  const p = (data: unknown) => parseGuild(data, 704, 512, 18);

  it('不是公會訊息、壞掉的整則不收；null 是離開', () => {
    expect(p({ chat: 'hi' })).toBeUndefined();
    expect(p(null)).toBeUndefined();
    expect(p({ guild: 'x' })).toBeUndefined();
    expect(p({ guild: { x: 'a', y: 1 } })).toBeUndefined();
    expect(p({ guild: { x: Infinity, y: 1 } })).toBeUndefined();
    expect(p({ guild: { x: 9999, y: 1 } })).toBeUndefined();
    expect(p({ guild: null })).toBeNull();
  });

  it('面向、椅子、角色不認得就用預設；通知只留整數', () => {
    expect(p({ guild: { x: 10, y: 20, d: 'north', s: 99, a: '<img>', n: [3, 'x', 1.5] } })).toEqual({ x: 10, y: 20, d: 'down', s: -1, a: null, n: [3] });
    expect(p({ guild: { x: 10, y: 20, d: 'left', s: 4, a: 'female-b' } })).toEqual({ x: 10, y: 20, d: 'left', s: 4, a: 'female-b' });
  });
});
