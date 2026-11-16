import { describe, expect, it } from 'vitest';

import { commit, EVADE_SECONDS, FIND_SECONDS, evading, MAX_STARS, shareStars, tickWanted, WANTED_NONE, type Wanted } from './wanted';

describe('通緝等級', () => {
  it('開槍、搶車沒星時變 1 星，已經有星不變', () => {
    expect(commit(WANTED_NONE, 'gunfire').stars).toBe(1);
    expect(commit(WANTED_NONE, 'carjack').stars).toBe(1);
    expect(commit({ stars: 2, hidden: 3, spotted: true }, 'gunfire')).toEqual({ stars: 2, hidden: 0, spotted: true });
  });

  it('打倒居民每次加 1、打倒玩家至少 2、攻擊警察至少 2 再加 1，最多三顆', () => {
    let w = WANTED_NONE;
    w = commit(w, 'resident');
    expect(w.stars).toBe(1);
    w = commit(w, 'resident');
    expect(w.stars).toBe(2);
    expect(commit(WANTED_NONE, 'player').stars).toBe(2);
    expect(commit(WANTED_NONE, 'police').stars).toBe(2);
    // 打中警察只到 2 星，打倒才再加（連發不會瞬間 3 星）
    expect(commit(commit(commit(WANTED_NONE, 'copHit'), 'copHit'), 'copHit').stars).toBe(2);
    expect(commit({ stars: 2, hidden: 0, spotted: false }, 'police').stars).toBe(3);
    expect(commit({ stars: 3, hidden: 0, spotted: false }, 'resident').stars).toBe(MAX_STARS);
  });

  it('警察看不到夠久才消，看到就重算；看不到時星星閃', () => {
    let w: Wanted = { stars: 2, hidden: 0, spotted: true };
    w = tickWanted(w, EVADE_SECONDS[2]! - 1, false);
    expect(w.stars).toBe(2);
    expect(evading(w)).toBe(true);
    w = tickWanted(w, 0.1, true);
    expect(w.hidden).toBe(0);
    expect(evading(w)).toBe(false);
    w = tickWanted(w, EVADE_SECONDS[2]! - 1, false);
    w = tickWanted(w, 2, false);
    expect(w).toEqual(WANTED_NONE);
  });

  it('星越多要躲越久', () => {
    expect(EVADE_SECONDS[1]!).toBeLessThan(EVADE_SECONDS[2]!);
    expect(EVADE_SECONDS[2]!).toBeLessThan(EVADE_SECONDS[3]!);
    expect(tickWanted({ stars: 3, hidden: 0, spotted: true }, EVADE_SECONDS[2]! + 1, false).stars).toBe(3);
  });

  it('警察還沒找到你之前不算躲（星星不閃），找到後才開始算；一直沒找到 FIND_SECONDS 才放棄', () => {
    let w = commit(WANTED_NONE, 'gunfire');
    w = tickWanted(w, EVADE_SECONDS[1]! + 5, false);
    expect(w.stars).toBe(1);
    expect(evading(w)).toBe(false);
    w = tickWanted(w, 0.1, true);
    expect(w).toEqual({ stars: 1, hidden: 0, spotted: true });
    expect(tickWanted(w, EVADE_SECONDS[1]! + 0.1, false)).toEqual(WANTED_NONE);
    expect(tickWanted(commit(WANTED_NONE, 'gunfire'), FIND_SECONDS, false)).toEqual(WANTED_NONE);
  });
});

describe('shareStars', () => {
  const two: Wanted = { stars: 2, hidden: 3, spotted: true };
  it('剛同車：跟著通緝犯的星星', () => {
    const seen = new Map<number, number>();
    expect(shareStars(WANTED_NONE, new Map([[7, 2]]), seen).stars).toBe(2);
    expect(seen.get(7)).toBe(2);
  });
  it('對方慢慢消星不跟，又加星才跟', () => {
    const seen = new Map([[7, 2]]);
    const me = { stars: 0, hidden: 0, spotted: false };
    expect(shareStars(me, new Map([[7, 1]]), seen)).toBe(me);
    expect(shareStars(me, new Map([[7, 3]]), seen).stars).toBe(3);
  });
  it('自己比較多不變；下車的人清掉，再上車重新算', () => {
    const seen = new Map([[7, 1]]);
    expect(shareStars(two, new Map([[7, 1]]), seen)).toBe(two);
    shareStars(WANTED_NONE, new Map(), seen);
    expect(seen.size).toBe(0);
    expect(shareStars(WANTED_NONE, new Map([[7, 1]]), seen).stars).toBe(1);
  });
});


it('海上攻擊與城市共用星數，撞軍方船隻至少兩星並逐次增加', () => {
  const atSea = commit(WANTED_NONE, 'seaAttack');
  expect(atSea.stars).toBe(1);
  expect(commit(atSea, 'navalCollision').stars).toBe(2);
  expect(commit(commit(atSea, 'navalCollision'), 'seaAttack').stars).toBe(3);
  expect(commit(WANTED_NONE, 'navalCollision').stars).toBe(2);
});
