import { describe, expect, it } from 'vitest';

import { KILL_LABELS, packKill, parseKill } from './kills';

describe('擊殺通知', () => {
  it('打包再拆開一樣；沒有兇手的不帶 b', () => {
    expect(parseKill(JSON.parse(JSON.stringify(packKill({ by: 7, how: 'sniper' }))))).toEqual({ by: 7, how: 'sniper' });
    expect(packKill({ by: null, how: 'fall' })).toEqual({ kill: { w: 'fall' } });
    expect(parseKill(packKill({ by: null, how: 'car' }))).toEqual({ by: null, how: 'car' });
  });

  it('不是擊殺通知、或別人送來壞掉的不收', () => {
    for (const bad of [null, 5, { chat: 'hi' }, { kill: null }, { kill: { w: 'laser' } }, { kill: { w: 'toString' } }, { kill: { w: 'punch', b: -1 } }, { kill: { w: 'punch', b: 1.5 } }, { kill: { w: 'punch', b: '3' } }]) {
      expect(parseKill(bad)).toBeNull();
    }
  });

  it('每種死法都有名稱', () => {
    for (const w of ['punch', 'knife', 'pistol', 'rifle', 'sniper', 'rocket', 'grenade', 'car', 'fall', 'crash'] as const) expect(KILL_LABELS[w]).toBeTruthy();
  });
});
