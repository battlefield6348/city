import { describe, expect, it } from 'vitest';
import {
  ANIMAL_SPECIES,
  createWildlifeWorld,
  feedAnimal,
  findBirdHit,
  removeBird,
  type CityAnimal,
  FOLLOW_SECONDS,
  isBirdSpecies,
  packWildlife,
  parseWildlife,
  stepWildlife,
} from './cityWildlife';

describe('cityWildlife（街頭貓狗、小巷老鼠、屋頂／空地／高空鳥類與住家稀有串門子）', () => {
  it('依地面高度找遮擋前最近的鳥，移除命中者並保留其他動物', () => {
    const world = createWildlifeWorld();
    const bird: CityAnimal = {
      id: 1, species: 'bird_crow', x: 4, y: 1, z: 0, state: 'sit', heading: 0,
      target: { x: 4, z: 0 }, targetY: 1, perchOrigin: null,
      age: 0, life: 30, stateTimer: 0, followConn: null, followLeft: 0,
    };
    world.animals.push({ ...bird, id: 2, x: 8 }, { ...bird, id: 3, species: 'mouse', x: 2 }, bird);
    const hit = (limit: number) => findBirdHit(world.animals, { x: 0, y: 4.1, z: 0 }, { x: 1, y: 0, z: 0 }, limit, () => 3);
    expect(hit(4)).toBeNull();
    expect(hit(10)).toEqual({ id: 1, dist: 4 });
    expect(removeBird(world, 3)).toBe(false);
    expect(removeBird(world, 1)).toBe(true);
    expect(removeBird(world, 1)).toBe(false);
    expect(hit(10)).toEqual({ id: 2, dist: 8 });
    expect(world.animals.map((animal) => animal.id)).toEqual([2, 3]);
  });

  it('不含兔子，鳥類只生成在屋頂／空地／高空、老鼠可生成在小巷子，且餵食後會跟隨並完整打包同步', () => {
    expect((ANIMAL_SPECIES as readonly string[]).includes('rabbit')).toBe(false);
    expect(ANIMAL_SPECIES).toContain('bird_crow');
    expect(ANIMAL_SPECIES).toContain('bird_raven');
    expect(ANIMAL_SPECIES).toContain('bird_crow_fly');
    expect(ANIMAL_SPECIES).toContain('bird_seagull');
    expect(ANIMAL_SPECIES).toContain('bird_seagull_fly');
    expect(ANIMAL_SPECIES).toContain('mouse');

    const w = createWildlifeWorld(() => 0.5);
    w.spawnTimer = 0;
    const collide = {
      boxes: [],
      area: { minX: -50, maxX: 50, minZ: -50, maxZ: 50 },
      npcs: [],
      birdRoofs: [{ x: 10, z: 10, y: 2.5 }],
      birdOpenSpots: [{ x: 15, z: 15 }],
      alleySpots: [{ x: 3, z: 4 }],
    };

    // 觸發屋頂烏鴉（nearHome=true 且 rng=0.1 → bird_crow，選用屋頂）
    stepWildlife(w, 0.1, [{ id: -1, x: 5, z: 5 }], { x: 8, z: 8 }, true, () => 0.1, null, collide);
    expect(w.animals.length).toBeGreaterThan(0);
    const first = w.animals[0]!;
    expect(isBirdSpecies(first.species)).toBe(true);
    expect(first.y).toBeGreaterThanOrEqual(2.5);

    // 觸發小巷老鼠（離住家遠，rng=0.12 < 0.18 → mouse，落點在 alleySpots）
    w.spawnTimer = 0;
    stepWildlife(w, 0.1, [{ id: -1, x: 0, z: 0 }], { x: 100, z: 100 }, true, () => 0.12, null, collide);
    const mouse = w.animals.find((a) => a.species === 'mouse');
    expect(mouse).toBeDefined();
    expect(Math.hypot(mouse!.x - 3, mouse!.z - 4)).toBeLessThan(0.25);

    // 餵食老鼠開啟 25 秒跟隨
    feedAnimal(mouse!, -1);
    expect(mouse!.state).toBe('follow');
    expect(mouse!.followLeft).toBe(FOLLOW_SECONDS);

    // 打包與解析多人同步資料
    const wire = packWildlife(w);
    const parsed = parseWildlife(wire);
    expect(parsed).not.toBeNull();
    expect(parsed!.animals.length).toBe(w.animals.length);
    expect(parsed!.animals[0]!.species).toBe(first.species);
  });

  it('冷卻歸零時會出現住家稀有串門子訪客，時間到會離開', () => {
    const w = createWildlifeWorld(() => 0.2);
    w.visitorCooldown = 0.05;
    const ev = stepWildlife(w, 0.1, [{ id: -1, x: 0, z: 0 }], { x: 20, z: 20 }, true, () => 0.2);
    expect(ev.visitorArrived).toBeDefined();
    expect(w.visitor).not.toBeNull();

    // 快轉至訪客停留時間結束
    w.visitor!.age = w.visitor!.life + 1;
    const ev2 = stepWildlife(w, 0.1, [{ id: -1, x: 0, z: 0 }], { x: 20, z: 20 }, true, () => 0.2);
    expect(ev2.visitorLeft).toBeDefined();
    expect(w.visitor).toBeNull();
  });

  it('停駐鳥類受驚起飛會避開建築物方向，且飛行中不會穿入牆體', () => {
    const w = createWildlifeWorld(() => 0.5);
    w.spawnTimer = 999;
    w.animals.push({
      id: 1,
      species: 'bird_crow',
      x: 0,
      y: 0,
      z: -3.5,
      heading: 0,
      state: 'sit',
      target: { x: 0, z: -3.5 },
      targetY: 0,
      perchOrigin: { x: 0, z: -3.5 },
      age: 0,
      life: 120,
      stateTimer: 10,
      followConn: null,
      followLeft: 0,
    });
    const house = { minX: -4, maxX: 4, minZ: -2.2, maxZ: 2.2, topY: 4.0 };
    const collide = {
      boxes: [],
      area: { minX: -50, maxX: 50, minZ: -50, maxZ: 50 },
      npcs: [],
      birdRoofs: [],
      // 一個在房子正後方（穿屋）、一個在前方開闊處（不穿屋）
      birdOpenSpots: [
        { x: 0, z: 6 },
        { x: 0, z: -10 },
      ],
      flightObstacles: [house],
    };

    // 變成豬的玩家走近不會嚇跑鳥
    stepWildlife(w, 0.1, [{ id: -1, x: 0, z: -2.6, pig: true }], { x: 0, z: 0 }, true, () => 0.01, null, collide);
    expect(w.animals[0]!.state).toBe('sit');

    // 人類玩家走近會驚嚇鳥類起飛
    stepWildlife(w, 0.1, [{ id: -1, x: 0, z: -2.6 }], { x: 0, z: 0 }, true, () => 0.01, null, collide);
    const bird = w.animals[0]!;
    expect(bird.state).toBe('fly');
    // 應自動避開穿過房子的 {x:0, z:6}，改選開闊處 {x:0, z:-10}
    expect(bird.target.z).toBeLessThan(-4);

    // 即使強制將目標設在房子對面，飛行過程也絕不能在屋頂高度以下穿入屋內
    bird.target = { x: 0, z: 6 };
    bird.targetY = 0;
    for (let i = 0; i < 60; i++) {
      stepWildlife(w, 0.1, [{ id: -1, x: 30, z: 30 }], { x: 0, z: 0 }, true, () => 0.5, null, collide);
      const insideHouse =
        bird.y < house.topY - 0.1 &&
        bird.x > house.minX &&
        bird.x < house.maxX &&
        bird.z > house.minZ &&
        bird.z < house.maxZ;
      expect(insideHouse).toBe(false);
    }
  });
});
