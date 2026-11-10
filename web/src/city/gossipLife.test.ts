import { describe, expect, it } from 'vitest';
import { GossipLife } from './gossipLife';
import { DOWN_SECONDS, RESPAWN_SECONDS } from './residents';
describe('八卦山群眾重生', () => {
  it('倒地後消失，再於原編號重生；倒地時不會重複受擊延長', () => {
    const life = new GossipLife();
    expect(life.hit(-1, 1000)).toBe(true);
    expect(life.hit(-1, 2000)).toBe(false);
    expect(life.phase(-1, 3000)).toBe('down');
    expect(life.phase(-1, 1000 + DOWN_SECONDS * 1000)).toBe('hidden');
    expect(life.phase(-1, 1000 + (DOWN_SECONDS + RESPAWN_SECONDS) * 1000)).toBe('alive');
  });
  it('同步絕對重生時間，重複封包不會持續延長；忽略過期與錯誤資料', () => {
    const a = new GossipLife(), b = new GossipLife();
    a.hit(-2, 1000); b.apply(a.snapshot(2000), 2000); b.apply(a.snapshot(3000), 3000);
    expect(b.phase(-2, 31000)).toBe('alive');
    b.apply([[-11, 32000], [0, 32000], [-1, Infinity], [-3, 99999999]], 3000);
    expect(b.snapshot(3000)).toEqual([]);
  });
});
