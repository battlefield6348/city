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

it('S186 投擲照面向瞄準（v2.18 throwHeld）：面向煎鍋丟進鍋、面向沒目標的方向掉在前方地上', async () => {
  const { throwTarget } = await import('./homeCooking');
  const { KITCHEN_PAN, KITCHEN_STOVE_SPOT } = await import('./homeKitchenLayout');
  const c = new HomeCooking();
  const p = { x: KITCHEN_STOVE_SPOT.x - 0.4, z: KITCHEN_STOVE_SPOT.z };
  const toPan = { x: KITCHEN_PAN.x - p.x, z: KITCHEN_PAN.z - p.z };
  const len = Math.hypot(toPan.x, toPan.z);
  expect(throwTarget(c, p, { x: toPan.x / len, z: toPan.z / len }).kind).toBe('pan');
  expect(throwTarget(c, p, { x: 0, z: 1 }).kind).toBe('ground'); // 面向南邊餐桌那側沒有投擲目標
});


it('食材籃感應加大，重疊區選最近的籃子', async () => {
  const { KITCHEN_BINS, FOOD_BIN_REACH } = await import('./homeKitchenLayout');
  const { ingredients } = await import('./homeCookingRules');
  const c = new HomeCooking();
  for (const bin of KITCHEN_BINS) {
    expect(c.station({ x: bin.front.x, z: bin.front.z + FOOD_BIN_REACH - 0.01 })?.name).toBe(ingredients[bin.kind].name);
  }
  const a = KITCHEN_BINS[0]!, b = KITCHEN_BINS[1]!;
  c.station({ x: a.front.x * 0.4 + b.front.x * 0.6, z: a.front.z });
  c.use('supply');
  expect(c.game.hand?.kind).toBe(b.kind);
});

it('工作站旁落地食材可優先撿回，再次投擲', async () => {
  const { groundNear, cookingHud } = await import('./homeCooking');
  const c = new HomeCooking();
  c.active = true;
  const p = { ...COOKING_STATIONS[0] };
  c.game.take('tomato');
  expect(c.game.throwGround().ok).toBe(true);
  c.ground = p;
  expect(groundNear(c, p)).toBe(true);
  expect(cookingHud(c, p).action).toEqual({ key: 'E', label: '撿起食材' });
  expect(c.game.retrieveGround().ok).toBe(true);
  c.ground = null;
  expect(c.game.throwGround().ok).toBe(true);
  c.game.plateHeld = true;
  c.ground = p;
  expect(groundNear(c, p)).toBe(false);
});


it('可連續投擲十份食材，按距離撿取任一份後繼續投擲', async () => {
  const { groundIndexNear } = await import('./homeCooking');
  const c = new HomeCooking();
  for (let i = 0; i < 10; i++) {
    c.game.take(i % 2 ? 'lettuce' : 'tomato');
    expect(c.game.throwGround().ok).toBe(true);
    Object.assign(c.game.groundItems[i]!, { x: i, z: 0 });
  }
  c.game.take('egg');
  expect(c.game.throwGround().ok).toBe(false);
  expect(c.game.hand?.kind).toBe('egg');
  c.game.discard();
  const index = groundIndexNear(c, { x: 7.05, z: 0 });
  expect(index).toBe(7);
  expect(c.game.retrieveGround(index).ok).toBe(true);
  expect(c.game.hand?.kind).toBe('lettuce');
  expect(c.game.groundItems).toHaveLength(9);
  expect(c.game.throwGround().ok).toBe(true);
  c.game.startRound('casual');
  expect(c.game.groundItems).toHaveLength(0);
});


it('站在圈心到籃子之間、貼近籃緣仍可取材，鄰籃選擇不變', async () => {
  const { KITCHEN_BINS } = await import('./homeKitchenLayout');
  const { ingredients } = await import('./homeCookingRules');
  const c = new HomeCooking();
  for (const bin of KITCHEN_BINS) {
    for (const dz of [0, -0.12, -0.2, -0.29]) {
      expect(c.station({ x: bin.front.x, z: bin.front.z + dz })?.name).toBe(ingredients[bin.kind].name);
    }
    expect(c.station({ x: bin.front.x, z: bin.front.z - 0.4 })?.id).not.toBe('supply');
  }
});
