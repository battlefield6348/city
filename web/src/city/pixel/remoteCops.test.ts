import { expect, it } from 'vitest';
import type { PoliceView } from '../police';
import { remoteCops } from './remoteCops';
it('不同玩家相同編號不碰號、舊版無編號仍畫、倒地移除，順序改變不換身份', () => {
  const view = (id: number): { view: PoliceView } => ({ view: { cars: [], heli: null, jets: [], cops: [
    { id, x: 2, z: 3, heading: 1, pose: 'aim' },
    { id: -1, x: 4, z: 5, heading: 2, pose: 'run' },
    { id: 9, x: 0, z: 0, heading: 0, pose: 'down' }
  ] } });
  const peers = new Map([[1, view(7)], [2, view(7)]]);
  const chars = remoteCops(peers);
  expect(chars).toHaveLength(4);
  expect(new Set(chars.map(c => c.id)).size).toBe(4);
  expect(chars[0]).toMatchObject({ id: 'cop:1:7', x: 2, z: 3, heading: 1 });
  expect(chars[1]!.id).toBe('cop:1:legacy-1');
  expect(remoteCops([...peers].reverse()).map(c => c.id).sort()).toEqual(chars.map(c => c.id).sort());
  expect(remoteCops([])).toEqual([]);
});
