import { describe, expect, it } from 'vitest';

import {
  checkZeroDollarExit,
  COSTCO_WALL_H,
  costcoAt,
  costcoBoxes,
  costcoDeckY,
  costcoDoorSpot,
  costcoLandingY,
  costcoLiftBoxes,
  costcoLiftSpot,
  costcoRoofBoxes,
  COSTCO_RAMP,
  COSTCO_RAMP_LAND,
  costcoStepBlocked,
  costcoWorld,
  COSTCO_LIFT,
  costcoPromptAt,
  createCostcoState,
  HOME_STORY,
  homeAt,
  homeBoxes,
  homeDoorSpot,
  homeFloorY,
  homeStepBlocked,
  inCostcoBuilding,
  interactCostco,
  MAX_STOCK,
  nearCostcoDoor,
  nearCostcoLift,
  nearHomeBed,
  nearHomeChair,
  nearHomeConsole,
  nearHomeDesk,
  nearHomeDoor,
  onCostco,
  onHome,
  RESTOCK_SECONDS,
  stepCostco,
  type LootBag,
  type OwnedLoot
} from './costco';
import { ROAD, type District } from './layout';
import { PLAYER_RADIUS } from './walk';

describe('好市多與電玩小屋（S160）', () => {
  const c = costcoAt((u, s) => ({ x: u, z: 50 + s }), 4);

  it('好市多兩倍大園區與 40 座多元層架結構：含 30 座重型層架／服飾桌、生鮮冷藏櫃、8 座副棧板、5 線道收銀台與 5 位收銀員，正門可走進', () => {
    expect(onCostco(c, c.door)).toBe(true);
    expect(inCostcoBuilding(c, c.pallets.ps5.center)).toBe(true);
    expect(inCostcoBuilding(c, c.gate)).toBe(false);
    expect(c.racks.length).toBeGreaterThanOrEqual(38);
    expect(c.checkout.lanes).toHaveLength(5);
    expect(c.checkout.cashiers).toHaveLength(5);

    const walk = costcoBoxes(c, PLAYER_RADIUS, 'walk');
    const drive = costcoBoxes(c, 0, 'drive');
    const cam = costcoBoxes(c, 0, 'camera');
    expect(drive).toHaveLength(1);
    expect(cam).toHaveLength(c.walls.length + 1);
    expect(walk.length).toBeGreaterThan(cam.length);

    // 正門關著，走路會被門扇擋住；按 E 的落點在門內、門外，都不卡在門裡
    const covers = (b: { minX: number; maxX: number; minZ: number; maxZ: number }, p: { x: number; z: number }) =>
      p.x >= b.minX && p.x <= b.maxX && p.z >= b.minZ && p.z <= b.maxZ;
    expect(walk.some((b) => covers(b, c.door))).toBe(true);
    expect(walk.some((b) => covers(b, costcoDoorSpot(c, 'in')))).toBe(false);
    expect(walk.some((b) => covers(b, costcoDoorSpot(c, 'out')))).toBe(false);
    expect(nearCostcoDoor(c, costcoDoorSpot(c, 'out'))).toBe('out');
    expect(nearCostcoDoor(c, costcoDoorSpot(c, 'in'))).toBe('in');

    const rampLow = costcoWorld(c, 28.5, 1.2);
    const rampHigh = costcoWorld(c, 28.5, 27);
    expect(costcoDeckY(c, rampLow, 0) ?? 0).toBeLessThan(0.4);
    expect(costcoDeckY(c, rampHigh, COSTCO_WALL_H)).toBeCloseTo(COSTCO_WALL_H, 1);
    expect(costcoStepBlocked(c, rampHigh, 0)).toBe(true);
    expect(costcoDeckY(c, c.center, 0)).toBeNull();
    expect(costcoDeckY(c, c.center, COSTCO_WALL_H)).toBe(COSTCO_WALL_H);
    // 俯瞰點車頂：高度要在屋頂，不能因為腳還在地面就落進賣場
    expect(costcoLandingY(c, c.center)).toBe(COSTCO_WALL_H);
    expect(costcoLandingY(c, costcoWorld(c, 0, -4))).toBeNull();
    expect(costcoLandingY(c, rampHigh)).toBeGreaterThan(2);

    const pad = costcoWorld(c, COSTCO_LIFT.u, COSTCO_LIFT.s + COSTCO_LIFT.halfS + 0.45);
    const cabin = costcoLiftSpot(c);
    expect(nearCostcoLift(c, pad, 0)).toBe('up');
    expect(nearCostcoLift(c, pad, COSTCO_WALL_H)).toBe('down');
    expect(nearCostcoLift(c, cabin, 0)).toBe('up');
    expect(nearCostcoLift(c, c.center, 0)).toBeNull();
    const liftWalls = costcoLiftBoxes(c, PLAYER_RADIUS);
    expect(liftWalls.some((b) => covers(b, cabin))).toBe(false);
    expect(walk.some((b) => covers(b, cabin))).toBe(false);
    expect(costcoDeckY(c, cabin, COSTCO_WALL_H)).toBe(COSTCO_WALL_H);

    // 車道頂端平台：外側與盡頭都有欄杆，屋頂上的車與人開不出去
    const roofWalls = costcoRoofBoxes(c, 0);
    expect(roofWalls.some((b) => covers(b, costcoWorld(c, COSTCO_RAMP.u1 - 0.08, 31)))).toBe(true);
    expect(roofWalls.some((b) => covers(b, costcoWorld(c, 28.5, COSTCO_RAMP_LAND - 0.08)))).toBe(true);
    expect(roofWalls.some((b) => covers(b, costcoWorld(c, 28.5, 31)))).toBe(false);
  });

  it('搶購棧板、NPC 正常排隊結帳（極少數才不付帳）、玩家從 NPC 手上搶走 ps5主機 / GTA 6、收銀結帳與零元購警報', () => {
    const state = createCostcoState(c);
    expect(state.shoppers).toHaveLength(10);
    let bag: LootBag = { ps5: false, gta6: false, unpaid: false };
    const owned: OwnedLoot = { ps5: false, gta6: false, method: null };

    // 1. 走到 PS5 棧板按 E 搶購
    const res1 = interactCostco(c, state, bag, owned, c.pallets.ps5.center);
    expect(res1.handled).toBe(true);
    expect(res1.bag.ps5).toBe(true);
    expect(res1.bag.unpaid).toBe(true);
    expect(state.ps5Stock).toBe(MAX_STOCK - 1);
    bag = res1.bag;

    // 2. 推進時間讓 NPC 去拿商品並排隊去收銀台（預設都是正常去 checkout，不會直接衝出門）
    for (let i = 0; i < 65; i++) stepCostco(state, c, 0.1);
    const carrier = state.shoppers.find((s) => s.carrying === 'gta6');
    expect(carrier).toBeDefined();
    expect(carrier!.phase).toBe('checkout');

    // 3. 玩家靠近抱著未結帳 GTA 6 的 NPC，按 E 直接從民眾手上搶過來（民眾被搶後轉去逛貨架，不會空手衝出門）
    const prompt = costcoPromptAt(c, state, bag, owned, { x: carrier!.x, z: carrier!.z });
    expect(prompt?.kind).toBe('snatch');
    const res2 = interactCostco(c, state, bag, owned, { x: carrier!.x, z: carrier!.z });
    expect(res2.handled).toBe(true);
    expect(res2.bag.gta6).toBe(true);
    expect(carrier!.carrying).toBeNull();
    expect(carrier!.phase).toBe('stunned');
    stepCostco(state, c, 2.0);
    expect(carrier!.phase).toBe('browse');
    bag = res2.bag;

    // 4. 去收銀櫃台按 E 結帳
    const res3 = interactCostco(c, state, bag, owned, c.checkout.center);
    expect(res3.handled).toBe(true);
    expect(res3.bag.unpaid).toBe(false);
    expect(res3.owned.ps5).toBe(true);
    expect(res3.owned.gta6).toBe(true);
    expect(res3.owned.method).toBe('paid');

    // 5. 店員補貨測試
    state.ps5Stock = 0;
    stepCostco(state, c, RESTOCK_SECONDS + 0.1);
    expect(state.ps5Stock).toBe(MAX_STOCK);

    // 6. 零元購測試：抱著未結帳商品走出賣場大門觸發警報
    const bagSteal: LootBag = { ps5: true, gta6: true, unpaid: true };
    const insidePt = { x: c.door.x, z: c.door.z + 1.0 };
    const outsidePt = { x: c.door.x, z: c.door.z - 1.0 };
    const zero = checkZeroDollarExit(c, state, insidePt, outsidePt, bagSteal, { ps5: false, gta6: false, method: null });
    expect(zero.triggered).toBe(true);
    expect(zero.owned.ps5).toBe(true);
    expect(zero.owned.gta6).toBe(true);
    expect(zero.owned.method).toBe('zero-dollar');
    expect(state.alarmTimer).toBeGreaterThan(0);
  });

  it('我的住家（電玩小屋）位於城市東南邊陲（外圍道路外側）、不佔用市政廣場或街區，屋內沙發可坐上去開 PS5/PS6', () => {
    const plaza: District = { key: 'civic', name: '市政廣場', status: null, x: -9, z: -7.5, width: 18, depth: 15, buildingCount: 0, civic: true };
    const home = homeAt([plaza]);
    expect(home).not.toBeNull();
    // 位於街區與外圍道路南側外緣（z > plaza.z + plaza.depth）
    expect(home!.box.minZ).toBeGreaterThan(plaza.z + plaza.depth + ROAD);
    const roadZ = plaza.z + plaza.depth + ROAD / 2;
    expect(onHome(home, { x: home!.center.x, z: roadZ })).toBe(false);
    expect(onHome(home, home!.door)).toBe(true);
    expect(nearHomeDoor(home, home!.door)).toBe('out');
    expect(nearHomeDoor(home, homeDoorSpot(home!, 'in'))).toBe('in');
    expect(homeBoxes(home, PLAYER_RADIUS, 'walk').some((b) => home!.door.x >= b.minX && home!.door.x <= b.maxX && home!.box.minZ >= b.minZ && home!.box.minZ <= b.maxZ)).toBe(true);
    expect(nearHomeConsole(home, home!.sofaSpot)).toBe(true);
    expect(nearHomeConsole(home, home!.sofaSpot, HOME_STORY)).toBe(false);
    expect(nearHomeConsole(home, { x: 0, z: 0 })).toBe(false);
    expect(homeFloorY(home, home!.sofaSpot, 0)).toBe(0);
    expect(homeFloorY(home, home!.bedSpot, HOME_STORY)).toBe(HOME_STORY);
    const stairMid = {
      x: home!.center.x + (home!.stair.x0 + home!.stair.x1) / 2,
      z: home!.center.z + (home!.stair.z0 + home!.stair.z1) / 2
    };
    expect(homeFloorY(home, stairMid, 0)).toBeGreaterThan(0.2);
    expect(homeStepBlocked(home, stairMid, 0)).toBe(true);
    expect(nearHomeBed(home, home!.bedSpot, HOME_STORY)).toBe(true);
    expect(nearHomeBed(home, home!.bedSpot, 0)).toBe(false);
    expect(nearHomeDesk(home, home!.deskSpot, 0)).toBe(true);
    expect(nearHomeChair(home, home!.chairSpot, 0)).toBe(true);
    expect(nearHomeChair(home, home!.chairSpot, HOME_STORY)).toBe(false);
    expect(nearHomeDesk(home, home!.chairSpot, 0)).toBe(false);
    expect(homeBoxes(home, PLAYER_RADIUS, 'walk').length).toBeGreaterThan(homeBoxes(home, 0, 'camera').length);
    expect(home!.renovationBarriers).toHaveLength(3);
    expect(home!.renovationBarriers.every((b) => b.minZ < home!.center.z && b.maxZ < home!.center.z)).toBe(true);
    expect(home!.props).toContain(home!.gameSimulator);
    expect(home!.gameSimulator.maxX).toBeLessThan(home!.center.x - 1.35);
    expect(home!.gameSimulator.minZ).toBeGreaterThan(home!.center.z - 1.45);
  });

  it('顧客沿著走道移動，人的中心不會留在貨架或桌子裡面', () => {
    const state = createCostcoState(c);
    const rack = c.racks.find((r) => r.kind === 'rack')!;
    const shopper = state.shoppers[2]!;
    shopper.phase = 'browse';
    shopper.x = rack.box.minX - 0.05;
    shopper.z = (rack.box.minZ + rack.box.maxZ) / 2;
    shopper.browseIdx = 0;
    for (let i = 0; i < 40; i++) stepCostco(state, c, 0.05);
    for (const s of state.shoppers) {
      const inside = c.racks.some((r) => s.x > r.box.minX && s.x < r.box.maxX && s.z > r.box.minZ && s.z < r.box.maxZ);
      expect(inside).toBe(false);
    }
  });
});

describe('住家後院（2026-11-20）', () => {
  it('平台架高、泳池池底是地面；躺椅有人就不能躺；貓只在空躺椅上', async () => {
    const { homeAt, homeYardY, inHomePool, nearHomeLounger, homeCatLounger, HOME_POOL, HOME_LOUNGERS, HOME_DECK_Y, HOME_POOL_FLOOR } = await import('./costco');
    const home = homeAt([{ key: 'a', x: 0, z: 0, width: 30, depth: 30 } as never])!;
    const c = home.center;
    const pool = { x: c.x + (HOME_POOL.x0 + HOME_POOL.x1) / 2, z: c.z + (HOME_POOL.z0 + HOME_POOL.z1) / 2 };
    expect(inHomePool(home, pool)).toBe(true);
    expect(homeYardY(home, pool)).toBe(HOME_POOL_FLOOR);
    const l = { x: c.x + HOME_LOUNGERS[0]!.x, z: c.z + HOME_LOUNGERS[0]!.z };
    expect(homeYardY(home, l)).toBe(HOME_DECK_Y);
    expect(nearHomeLounger(home, l)).not.toBeNull();
    expect(nearHomeLounger(home, l, HOME_LOUNGERS.map((q) => ({ x: c.x + q.x, z: c.z + q.z })))).toBeNull();
    for (let t = 0; t < 40; t++) {
      const cat = homeCatLounger(t * 90000, [0, 1]);
      expect(cat === null || cat === 2).toBe(true);
    }
    expect(homeCatLounger(0, [0, 1, 2])).toBeNull();
  });
});
