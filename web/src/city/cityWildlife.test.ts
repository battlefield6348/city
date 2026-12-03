import { describe, expect, it } from 'vitest';
import {
  ANIMAL_SPECIES,
  createWildlifeWorld,
  feedAnimal,
  FOLLOW_SECONDS,
  isBirdSpecies,
  packWildlife,
  parseWildlife,
  stepWildlife,
} from './cityWildlife';

describe('cityWildlife（街頭貓狗、小巷老鼠、屋頂／空地／高空鳥類與住家稀有串門子）', () => {
  it('不含兔子，鳥類只生成在屋頂／空地／高空、老鼠可生成在小巷子，且餵食後會跟隨並完整打包同步', () => {
    expect((ANIMAL_SPECIES as readonly string[]).includes('rabbit')).toBe(false);
    expect(ANIMAL_SPECIES).toContain('bird_crow');
    expect(ANIMAL_SPECIES).toContain('bird_raven');
    expect(ANIMAL_SPECIES).toContain('bird_crow_fly');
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
});
