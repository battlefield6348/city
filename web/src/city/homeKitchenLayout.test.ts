import { expect, it } from 'vitest';
import { homeAt, homeBoxes, homeLevelBoxes } from './costco';
import { COOKING_START, COOKING_STATIONS, HomeCooking } from './homeCooking';
import { PLAYER_RADIUS } from './walk';

it('住家料理的起點和工作站可在角色碰撞半徑外站立', () => {
  const home = homeAt([{ x: 0, z: 0, width: 30, depth: 30 } as never])!;
  const boxes = [...homeBoxes(home, PLAYER_RADIUS), ...homeLevelBoxes(home, 0, PLAYER_RADIUS)];
  const cooking = new HomeCooking();
  for (const p of [COOKING_START, ...COOKING_STATIONS]) {
    const x = p.x + home.center.x;
    const z = p.z + home.center.z;
    expect(boxes.some(b => x >= b.minX && x <= b.maxX && z >= b.minZ && z <= b.maxZ), JSON.stringify(p)).toBe(false);
    if ('id' in p) expect(cooking.station(p)?.id).toBe(p.id);
  }
});

it('暫放左格後可單獨取右格', () => {
  const cooking = new HomeCooking();
  const game = cooking.game;
  game.take('tomato');
  game.stagingAction(0);
  game.take('lettuce');
  game.stagingAction(1);
  game.stagingAction(1);
  expect(game.staging.map(item => item?.kind)).toEqual(['tomato', undefined]);
  expect(game.hand?.kind).toBe('lettuce');
});

it('S186 八個食材籃前站得到人，站哪一籃就拿哪一種', async () => {
  const { KITCHEN_BINS } = await import('./homeKitchenLayout');
  const home = homeAt([{ x: 0, z: 0, width: 30, depth: 30 } as never])!;
  const boxes = [...homeBoxes(home, PLAYER_RADIUS), ...homeLevelBoxes(home, 0, PLAYER_RADIUS)];
  const cooking = new HomeCooking();
  for (const bin of KITCHEN_BINS) {
    const x = bin.front.x + home.center.x;
    const z = bin.front.z + home.center.z;
    expect(boxes.some(b => x >= b.minX && x <= b.maxX && z >= b.minZ && z <= b.maxZ), bin.kind).toBe(false);
    expect(cooking.station(bin.front)?.id).toBe('supply');
    cooking.use('supply');
    expect(cooking.game.hand?.kind).toBe(bin.kind);
    cooking.game.discard();
  }
});
