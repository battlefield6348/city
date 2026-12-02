import { describe, expect, it } from 'vitest';

import { drive, type DriveState } from './drive';
import { BOARD_RANGE, CORNER_RANGE, cornerRange, DISMOUNT, laneAim, lineClear, packPolice, parsePolice, parsePoliceHits, waypoint, chaseInput, copThink, cruisersFor, dismount, eliteSquad, stepDrop, ELITE_CREW, ELITE_HP, FIRE_EVERY, hitChance, REMOUNT, SHOOT_RANGE, spawnSpot, SPAWN_MAX, SPAWN_MIN, updateStuck, type Cop, type Cruiser } from './police';
import { spawnJet } from './policeJets';

const bounds = { minX: -200, maxX: 200, minZ: -200, maxZ: 200 };
const cruiser = (s: Partial<DriveState> = {}): Cruiser => ({ id: 1, state: { x: 0, z: 0, heading: 0, speed: 0, slip: 0, ...s }, stuck: 0, reverse: 0, burnt: false });
const cop = (o: Partial<Cop> = {}): Cop => ({ id: 2, car: 1, x: 0, z: 0, heading: 0, hp: 100, state: 'run', t: 0, ...o });

describe('警察', () => {
  it('幾顆星派幾台警車，最多兩台（城裡固定兩台）', () => {
    expect([0, 1, 2, 3, 4].map(cruisersFor)).toEqual([0, 1, 2, 2, 2]);
  });

  it('警車會轉向開到你那邊', () => {
    const c = cruiser({ heading: 0 });
    const target = { x: 30, z: 5 }; // 右前方：要往 +x 轉＝heading 變大＝steer 往左（+）
    for (let t = 0; t < 8; t += 1 / 30) {
      const input = chaseInput(c, target, false);
      c.state = drive(c.state, input, 1 / 30, [], bounds, []);
    }
    expect(Math.hypot(c.state.x - target.x, c.state.z - target.z)).toBeLessThan(6);
  });

  it('你在走路時開到附近會煞車停下來', () => {
    const c = cruiser({ speed: 7 });
    const target = { x: 0, z: 20 };
    for (let t = 0; t < 6; t += 1 / 30) c.state = drive(c.state, chaseInput(c, target, true), 1 / 30, [], bounds, []);
    expect(Math.abs(c.state.speed)).toBeLessThan(1);
    expect(Math.hypot(c.state.x - target.x, c.state.z - target.z)).toBeLessThan(16);
  });

  it('一律沿路網開：先到路線上的路口、同一段路才直接開過去', () => {
    // 口字形的路：(0,0)-(10,0)-(10,10)-(0,10)-(0,0)，中間是建築
    const roads = [
      { x1: 0, z1: 0, x2: 10, z2: 0 },
      { x1: 10, z1: 0, x2: 10, z2: 10 },
      { x1: 0, z1: 10, x2: 10, z2: 10 },
      { x1: 0, z1: 0, x2: 0, z2: 10 }
    ];
    // 不切過中間的街區
    expect(waypoint({ x: 1, z: 0 }, { x: 10, z: 9 }, roads).p).toEqual({ x: 10, z: 0 });
    // 到了路口就開往下一段上的目標
    expect(waypoint({ x: 9.5, z: 0 }, { x: 10, z: 9 }, roads).p).toEqual({ x: 10, z: 9 });
    // 同一段路上直接開過去；你站在路旁的人行道上：開到路上離你最近的點，不開上人行道
    expect(waypoint({ x: 10, z: 1 }, { x: 11, z: 5 }, roads)).toEqual({ p: { x: 10, z: 5 }, final: true });
    expect(waypoint({ x: 1, z: 0 }, { x: 10, z: 9 }, roads).final).toBe(false);
    // 走比較近的那一邊：(4,0) 到 (0,9) 往左繞
    expect(waypoint({ x: 4, z: 0 }, { x: 0, z: 9 }, roads).p).toEqual({ x: 0, z: 0 });
    expect(waypoint({ x: 0, z: 0 }, { x: 1, z: 1 }, []).p).toEqual({ x: 1, z: 1 });
    // 剛開過一個路口、離它超過 ARRIVE：不會叫你回頭（原本挑最近的路口當起點，車會在兩個路口間來回）
    const line = [{ x1: 0, z1: 0, x2: 12, z2: 0 }, { x1: 12, z1: 0, x2: 24, z2: 0 }, { x1: 24, z1: 0, x2: 36, z2: 0 }];
    expect(waypoint({ x: 9.5, z: 0 }, { x: 30, z: 0 }, line).p).toEqual({ x: 12, z: 0 });
    expect(waypoint({ x: 14.5, z: 0 }, { x: 30, z: 0 }, line).p).toEqual({ x: 24, z: 0 });
  });

  it('靠右開：瞄那段路右邊車道上的前方一點，沿路走時有 along', () => {
    // 往 −x 開（從 (12,3) 到 (0,3)）：右手邊是 −z
    const a = laneAim({ x: 8, z: 3 }, { x: 0, z: 3 }, { x: 12, z: 3 }, 0.75);
    expect(a.x).toBeCloseTo(6.8);
    expect(a.z).toBeCloseTo(2.25);
    // 不超過終點
    expect(laneAim({ x: 1, z: 3 }, { x: 0, z: 3 }, { x: 12, z: 3 }, 0.75).x).toBeCloseTo(0);
    const roads = [{ x1: 0, z1: 0, x2: 10, z2: 0 }, { x1: 10, z1: 0, x2: 10, z2: 10 }];
    expect(waypoint({ x: 3, z: 0 }, { x: 10, z: 9 }, roads)).toEqual({ p: { x: 10, z: 0 }, final: false, along: { x: 0, z: 0 } });
    expect(waypoint({ x: 9, z: 0 }, { x: 10, z: 9 }, roads).final).toBe(true);
    // 到過的路口：轉彎時離開 ARRIVE 也不回頭
    const w = waypoint({ x: 9, z: 0.75 }, { x: 10, z: 9 }, [...roads, { x1: 10, z1: 0, x2: 20, z2: 0 }]);
    expect(w.passed).toEqual({ x: 10, z: 0 });
    expect(waypoint({ x: 7.5, z: 0.75 }, { x: 10, z: 9 }, [...roads, { x1: 10, z1: 0, x2: 20, z2: 0 }], w.passed).final).toBe(true);
    expect(waypoint({ x: 7.5, z: 0.75 }, { x: 10, z: 9 }, [...roads, { x1: 10, z1: 0, x2: 20, z2: 0 }]).final).toBe(false);
  });

  it('直線上沒有東西才算空的（兩側留車寬）', () => {
    const tree = [{ minX: 4.9, maxX: 5.1, minZ: 0.9, maxZ: 1.1 }];
    expect(lineClear({ x: 0, z: 0 }, { x: 10, z: 0 }, tree, 0.4)).toBe(true);
    expect(lineClear({ x: 0, z: 0 }, { x: 10, z: 0 }, tree, 1)).toBe(false);
    expect(lineClear({ x: 0, z: 0 }, { x: 10, z: 2 }, tree, 0.2)).toBe(false);
    expect(lineClear({ x: 0, z: 0 }, { x: 4, z: 0.8 }, tree, 0.3)).toBe(true); // 還沒到
    expect(lineClear({ x: 5, z: -3 }, { x: 5, z: 3 }, tree, 0)).toBe(false); // 垂直線
  });

  it('你在走路時會開到 DISMOUNT 以內才停（不會停在減速區外面）', () => {
    const c = cruiser({ speed: 7 });
    const target = { x: 0, z: 25 };
    for (let t = 0; t < 12; t += 1 / 30) c.state = drive(c.state, chaseInput(c, target, true), 1 / 30, [], bounds, []);
    expect(Math.hypot(c.state.x - target.x, c.state.z - target.z)).toBeLessThan(DISMOUNT);
    expect(Math.abs(c.state.speed)).toBeLessThan(1.2);
  });

  it('卡住一陣子就倒車、方向盤反打', () => {
    const c = cruiser();
    const input = { throttle: 1, steer: 0.5 };
    for (let t = 0; t < 1; t += 0.1) Object.assign(c, updateStuck(c, input, 0, 0.1));
    expect(c.reverse).toBeGreaterThan(0);
    const back = chaseInput(c, { x: 10, z: 10 }, false);
    expect(back.throttle).toBe(-1);
    expect(Math.sign(back.steer)).toBe(-Math.sign(chaseInput({ ...c, reverse: 0 }, { x: 10, z: 10 }, false).steer));
    // 有在動就不算卡住
    expect(updateStuck(cruiser(), input, 0.2, 0.1).stuck).toBe(0);
  });

  it('越近越準', () => {
    expect(hitChance(1)).toBeGreaterThan(hitChance(SHOOT_RANGE));
    expect(hitChance(100)).toBeGreaterThan(0);
    expect(hitChance(0)).toBeLessThan(1);
  });

  it('看得到又在射程內就停下來，瞄一下後照節奏開槍', () => {
    const c = cop({ x: 0, z: 0 });
    const me = { x: 0, z: 5 };
    let shots = 0;
    for (let t = 0; t < FIRE_EVERY * 3 + 0.01; t += 0.05) {
      const r = copThink(c, me, true, { x: -3, z: 0 }, true, 0.05);
      expect(r.run).toBeNull();
      if (r.fire) shots++;
    }
    expect(shots).toBe(3);
    // 看不到就跑過去
    expect(copThink(cop(), me, true, { x: -3, z: 0 }, false, 0.05).run).not.toBeNull();
    // 太遠也跑過去
    expect(copThink(cop(), { x: 0, z: SHOOT_RANGE + 5 }, true, { x: -3, z: 0 }, true, 0.05).run!.z).toBeCloseTo(1);
  });

  it('你開車跑遠了就跑回車上，到了算上車', () => {
    const c = cop({ x: 0, z: 0 });
    const car = { x: 3, z: 0 };
    const r = copThink(c, { x: 0, z: REMOUNT + 5 }, false, car, true, 0.05);
    expect(c.state).toBe('return');
    expect(r.run!.x).toBeCloseTo(1);
    Object.assign(c, { x: car.x - BOARD_RANGE / 2 });
    copThink(c, { x: 0, z: REMOUNT + 5 }, false, car, true, 0.05);
    expect(c.state).toBe('aboard');
  });

  it('下車站在警車兩側', () => {
    const car = cruiser({ x: 5, z: 5 });
    const crew = [cop({ state: 'aboard' }), cop({ id: 3, state: 'aboard' })];
    dismount(crew, car);
    expect(crew.every((c) => c.state === 'run')).toBe(true);
    expect(Math.hypot(crew[0]!.x - crew[1]!.x, crew[0]!.z - crew[1]!.z)).toBeCloseTo(1.2);
  });

  it('新警車出現在離你一段距離的地方', () => {
    const pts = [{ x: 5, z: 0 }, { x: 35, z: 0 }, { x: 80, z: 0 }];
    const p = spawnSpot(pts, { x: 0, z: 0 }, () => 0.5)!;
    expect(p.x).toBeGreaterThanOrEqual(SPAWN_MIN);
    expect(p.x).toBeLessThanOrEqual(SPAWN_MAX);
    expect(spawnSpot([{ x: 1, z: 0 }, { x: 3, z: 0 }], { x: 0, z: 0 }, () => 0)).toEqual({ x: 3, z: 0 });
    expect(spawnSpot([{ x: SPAWN_MAX + 5, z: 0 }, { x: SPAWN_MAX + 50, z: 0 }], { x: 0, z: 0 }, () => 0)).toEqual({ x: SPAWN_MAX + 5, z: 0 });
    expect(spawnSpot([], { x: 0, z: 0 }, () => 0)).toBeNull();
  });
});

describe('警察同步（S56-4）', () => {
  it('打包拆開一樣：車上的警察不送，倒地、瞄準照送', () => {
    const cars = [cruiser({ x: 1.234, z: 2, heading: 0.5 })];
    const cops = [cop({ state: 'aboard' }), cop({ id: 3, x: 4, z: 5, state: 'aim' }), cop({ id: 4, state: 'down' })];
    const v = parsePolice(JSON.parse(JSON.stringify(packPolice(cars, cops, { x: 1, y: 9, z: 2, heading: 0.3, wreck: null }))))!;
    expect(v.cars).toEqual([{ id: cars[0]!.id, x: 1.23, z: 2, heading: 0.5, burnt: false }]);
    expect(v.cops.map((c) => c.id)).toEqual([3, 4]); // 別人打到時照編號送回來
    expect(v.cops.map((c) => c.pose)).toEqual(['aim', 'down']);
    expect(v.heli).toMatchObject({ y: 9, wreck: false });
    expect(parsePolice(packPolice([], [], null))!.heli).toBeNull();
  });

  it('超過上限的截掉（還在追的排前面），別人才不會整包不收', () => {
    const cars = Array.from({ length: 9 }, (_, i) => ({ ...cruiser({ x: i }), id: i, burnt: i < 5 }));
    const cops = Array.from({ length: 20 }, (_, i) => cop({ id: i, state: i < 15 ? 'down' : 'run' }));
    const v = parsePolice(JSON.parse(JSON.stringify(packPolice(cars, cops, null))))!;
    expect(v).not.toBeNull();
    expect(v.cars.filter((c) => !c.burnt)).toHaveLength(4);
    expect(v.cops.filter((c) => c.pose === 'run')).toHaveLength(5);
  });

  it('舊版沒送編號的照收，編號是 -1（打不到）', () => {
    const v = parsePolice({ c: [[1, 2, 0, 0]], p: [[3, 4, 0, 1]] })!;
    expect(v.cars[0]!.id).toBe(-1);
    expect(v.cops[0]).toMatchObject({ id: -1, pose: 'aim' });
  });

  it('打到別人的警察：只留打給自己的、格式對的', () => {
    const ph = [{ to: 5, k: 'cop', i: 3, w: 'pistol' }, { to: 5, k: 'car', i: 1, w: 'rocket' }, { to: 5, k: 'heli', i: 0, w: 'car' }, { to: 6, k: 'cop', i: 3, w: 'pistol' }, { to: 5, k: 'tank', i: 1, w: 'rocket' }, { to: 5, k: 'cop', i: 1.5, w: 'pistol' }, { to: 5, k: 'cop', i: 1, w: 'laser' }];
    expect(parsePoliceHits({ ph }, 5)).toEqual([{ k: 'cop', i: 3, w: 'pistol' }, { k: 'car', i: 1, w: 'rocket' }, { k: 'heli', i: 0, w: 'car' }]);
    expect(parsePoliceHits({ ph: [{ to: 5, k: 'army', i: 12, w: 'rocket' }] }, 5)).toEqual([{ k: 'army', i: 12, w: 'rocket' }]); // 打下變身的人軍隊裡的戰鬥機
    expect(parsePoliceHits({ ph: 'x' }, 5)).toEqual([]);
    expect(parsePoliceHits(null, 5)).toEqual([]);
  });

  it('壞資料整包不收', () => {
    for (const bad of [null, 'x', { c: [], p: 'x' }, { c: [[1, 2, 3]], p: [] }, { c: [[1, 2, NaN, 0]], p: [] }, { c: [], p: [], h: [1, 2, 3] }, { c: Array.from({ length: 7 }, () => [0, 0, 0, 0]), p: [] }, { c: [[1e9, 0, 0, 0]], p: [] }]) {
      expect(parsePolice(bad)).toBeNull();
    }
  });
});

describe('警車過路口前減速（2026-11-06 沒有極速後）', () => {
  it('越快越早開始煞，煞得到 CORNER_SPEED', () => {
    expect(cornerRange(3)).toBe(CORNER_RANGE);
    expect(cornerRange(15)).toBeGreaterThan(CORNER_RANGE + 6);
  });
});

describe('警方戰鬥機的線上格式（S179）', () => {
  it('戰鬥機打包進 po 的 j、拆開一樣；沒帶是空的、壞掉整包不收；打下戰鬥機的 ph 收得到', () => {
    const jet = { ...spawnJet(4, { x: 0, y: 20, z: 0 }, 0), wreck: null };
    const v = parsePolice(JSON.parse(JSON.stringify(packPolice([], [], null, [jet]))))!;
    expect(v.jets.map((j) => [j.id, j.wreck])).toEqual([[4, false]]);
    expect(parsePolice(packPolice([], [], null))!.jets).toEqual([]);
    expect(parsePolice({ c: [], p: [], j: [[1, 2]] })).toBeNull();
    expect(parsePoliceHits({ ph: [{ to: 5, k: 'jet', i: 4, w: 'rocket' }] }, 5)).toEqual([{ k: 'jet', i: 4, w: 'rocket' }]);
  });
});

describe('高級武裝警察（S225）', () => {
  it('一隊四個、從離地高度往下降、落地那格回 true，降落中的高度送得過去', () => {
    const squad = eliteSquad(10, 3, 4, 5);
    expect(squad).toHaveLength(ELITE_CREW);
    expect(new Set(squad.map((c) => c.id)).size).toBe(ELITE_CREW);
    expect(squad.every((c) => c.hp === ELITE_HP && c.drop === 5)).toBe(true);
    const c = squad[0]!;
    expect(stepDrop(c, 1)).toBe(false);
    expect(c.drop).toBeCloseTo(2);
    expect(stepDrop(c, 1)).toBe(true);
    expect(stepDrop(c, 1)).toBe(false);
    const v = parsePolice(JSON.parse(JSON.stringify(packPolice([], squad, null))))!;
    expect(v.cops.map((p) => p.drop)).toEqual([0, 5, 5, 5]);
  });
});
