import { describe, expect, it } from 'vitest';
import { packWorld, parseLobby, parseMsg, type Msg, type WorldWire } from './wire';

const player = { x: 10.5, y: 20, z: 0, f: 1, a: 'atk2', hp: 80, mh: 100, l: 'up', av: 'male-c', sp: 'fire', held: 0 } as const;
const world: WorldWire = {
  s: 3, ph: 'fight', cam: 800, seed: 42, t: 0,
  e: [[1, 0, 900.123, 30, 0, 20, 30, 1, 0]], sh: [[850, 20, 8]], pr: [[1, 0, 820, 10]], d: [[5, 4, 830, 12, -1]],
  hit: [[3, 8, 900]], kc: [[3, 4]],
};

describe('brawl wire', () => {
  it('合法的來回', () => {
    const msg: Msg = { p: { ...player }, w: packWorld(world), hits: [[1, 10, 6]], ff: [[4, 3]], take: [5], pick: 3, room: { members: [3, 4], open: false } };
    const got = parseMsg(JSON.parse(JSON.stringify(msg)));
    expect(got?.p?.a).toBe('atk2');
    expect(got?.w?.e[0]![2]).toBe(900.1);
    expect(got?.ff).toEqual([[4, 3]]);
    expect(got?.room?.members).toEqual([3, 4]);
  });

  it('不認得的角色換成 null、碎嘴只收整數', () => {
    expect(parseMsg({ p: { ...player, av: '<img>' } })?.p?.av).toBeNull();
    expect(parseMsg({ p: { ...player, c: 1.5 } })).toBeUndefined();
  });

  it('暖身區（第 0 段、wait）收得進來', () => {
    expect(parseMsg({ w: { ...world, s: 0, ph: 'wait', cam: 0 } })?.w?.ph).toBe('wait');
    expect(parseMsg({ w: { ...world, s: -1 } })).toBeUndefined();
  });

  it('拋出的舊卷軸：種類、落點要合理', () => {
    expect(parseMsg({ toss: [1, 300, 20] })?.toss).toEqual([1, 300, 20]);
    expect(parseMsg({ toss: [9, 300, 20] })).toBeUndefined();
    expect(parseMsg({ toss: [1, 300, 999] })).toBeUndefined();
  });

  it('打字說話：字串、長度有上限', () => {
    expect(parseMsg({ say: '衝啊' })?.say).toBe('衝啊');
    expect(parseMsg({ say: 'x'.repeat(31) })).toBeUndefined();
    expect(parseMsg({ say: 5 })).toBeUndefined();
  });

  it('壞資料整則丟掉', () => {
    expect(parseMsg({ p: { ...player, a: 'fly' } })).toBeUndefined();
    expect(parseMsg({ p: { ...player, x: NaN } })).toBeUndefined();
    expect(parseMsg({ p: { ...player, l: 'zombie' } })).toBeUndefined();
    expect(parseMsg({ w: { ...world, ph: 'boss' } })).toBeUndefined();
    expect(parseMsg({ w: { ...world, e: [[1, 9, 0, 0, 0, 1, 1, 1, 0]] } })).toBeUndefined();
    expect(parseMsg({ hits: Array.from({ length: 41 }, () => [1, 1, 1]) })).toBeUndefined();
    expect(parseMsg({ room: { members: [1, 2, 3, 4, 5], open: true } })).toBeUndefined();
    expect(parseMsg({ take: [-1] })).toBeUndefined();
    expect(parseMsg({ take: 5 })).toBeUndefined();
    expect(parseMsg('x')).toBeUndefined();
  });

  it('房間清單', () => {
    expect(parseLobby({ brawlLobby: { room: 2, host: 3, open: true, n: 2 } })).toEqual({ room: 2, host: 3, open: true, n: 2 });
    expect(parseLobby({ brawlLobby: { host: 3, open: true, n: 2 } })).toBeUndefined();
    expect(parseLobby({ brawlLobby: null })).toBeNull();
    expect(parseLobby({ brawlLobby: { room: 3, host: 3, open: true, n: 9 } })).toBeUndefined();
    expect(parseLobby({ guild: {} })).toBeUndefined();
  });

  it('滿載的世界小於 8KB', () => {
    const full = packWorld({
      ...world,
      e: Array.from({ length: 60 }, (_, i) => [i, 1, 1234.567, 33.33, 12.5, 123.4, 200, -1, 1]),
      pr: Array.from({ length: 40 }, (_, i) => [i, 2, 1234.56, 33.3]),
      d: Array.from({ length: 40 }, (_, i) => [i, 3, 1234.56, 33.3, 12]),
      sh: Array.from({ length: 30 }, () => [1234.5, 33.3, 8]),
    });
    expect(JSON.stringify({ w: full }).length).toBeLessThan(8000);
  });
});
