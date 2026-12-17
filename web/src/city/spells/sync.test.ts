import { expect, it } from 'vitest';
import { CityScene } from '../CityScene';
import { parsePeer } from '../peers';
import { parseRuins, ruinEpoch } from './ruin';

it('全城破壞失敗保留，分批補齊超過 500 棟的資料', () => {
  const now = Date.now() / 1000;
  const ruins = new Map(Array.from({length: 900}, (_, i) => ['城堡'.repeat(10) + i, {style:'fall', dir:0, at:now}]));
  const sc = Object.assign(Object.create(CityScene.prototype) as Pick<CityScene, 'flushRuins'>,
    { ruins, ruinMarks: [], ruinRound: ruinEpoch(now), ruinDelta: { ruins: new Map(), marks: [] } });
  sc.flushRuins(() => false, true);
  const seen = new Set<string>();
  for (let i = 0; i < 10; i++) sc.flushRuins(packet => {
    expect(new TextEncoder().encode(JSON.stringify(packet)).length).toBeLessThanOrEqual(30000);
    for (const [key] of parseRuins(packet, now, k => ruins.has(k))!.ruins) seen.add(key);
    return true;
  });
  expect(seen.size).toBe(ruins.size);
});

it('晚加入能還原披風、護盾和蓄力，忽略不合理的大小', () => {
  const wire = {m:'walk',x:1,z:2,h:0,cloud:1,mg:1,shieldRadius:0.75,charging:0.5};
  expect(parsePeer(wire, 1)).toMatchObject({cloud:true,magic:1,shieldRadius:0.75,charging:0.5});
  expect(parsePeer({...wire,shieldRadius:40}, 1)?.shieldRadius).toBeUndefined();
});
