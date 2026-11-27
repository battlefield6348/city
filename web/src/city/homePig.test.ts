import { describe, expect, it } from 'vitest';
import { homeAt } from './costco';
import { createHomePig, letPigOut, nearHomePig, petHomePig, PIG_ANGRY_THRESHOLD, PIG_MUD, PIG_PET_WINDOW, pigOutside, sprayPig, stepHomePig, washStage } from './homePig';
import type { District } from './layout';

const stubDistricts: District[] = [{ key: 'A', name: 'A', status: null, x: 0, z: 0, width: 10, depth: 10, buildingCount: 1 }];

describe('homePig (S198 Zark)', () => {
  it('spawns Zark on 1F and walks toward the TV cushion when TV is watching', () => {
    const home = homeAt(stubDistricts)!;
    const pig = createHomePig(home);
    expect(pig.name).toBe('Zark');

    for (let i = 0; i < 60; i++) stepHomePig(pig, 0.2, { tvWatching: true });
    expect(pig.state).toBe('watch_tv');
    expect(pig.moving).toBe(false);
    expect(Math.hypot(pig.x - pig.tvSpot.x, pig.z - pig.tvSpot.z)).toBeLessThan(0.06);
  });

  it('autonomously eats at the food bowl, sleeps, and plays', () => {
    const home = homeAt(stubDistricts)!;
    const pig = createHomePig(home);

    // Force eat (roll < 0.22)
    pig.timer = 0.05;
    stepHomePig(pig, 0.1, { tvWatching: false, rng: () => 0.1 });
    expect(pig.state).toBe('eat');

    // Walk all the way to the bowl
    for (let i = 0; i < 80; i++) stepHomePig(pig, 0.2, { tvWatching: false, rng: () => 0.3 });
    expect(Math.hypot(pig.x - pig.bowlSpot.x, pig.z - pig.bowlSpot.z)).toBeLessThan(0.06);
    expect(pig.state).toBe('sleep');
  });

  it('reacts happily to pets, gets angry when bothered too often, and calms down later', () => {
    const home = homeAt(stubDistricts)!;
    const pig = createHomePig(home);
    const player = { x: pig.x + 0.3, z: pig.z + 0.3 };

    for (let i = 1; i < PIG_ANGRY_THRESHOLD; i++) {
      const r = petHomePig(pig, player);
      expect(r.reaction).toBe('happy');
      expect(pig.state).toBe('happy');
      stepHomePig(pig, 0.5, { tvWatching: false });
    }

    // 4th pet inside window triggers angry state
    const angry = petHomePig(pig, player);
    expect(angry.reaction).toBe('angry');
    expect(pig.state).toBe('angry');
    expect(pig.bubble).toBe('💢');
    expect(angry.message).toContain('生氣');

    // Wait out angry timer & pet window
    for (let i = 0; i < 80; i++) stepHomePig(pig, 0.2, { tvWatching: false, rng: () => 0.8 });
    expect(pig.state).not.toBe('angry');
    expect(pig.clock).toBeGreaterThan(PIG_PET_WINDOW);

    const calmAgain = petHomePig(pig, player);
    expect(calmAgain.reaction).toBe('happy');
  });

  it('detects nearHomePig only on 1F', () => {
    const home = homeAt(stubDistricts)!;
    const pig = createHomePig(home);
    const nearPos = { x: home.center.x + pig.x + 0.2, z: home.center.z + pig.z };
    expect(nearHomePig(home, pig, nearPos, 0)).toBe(true);
    expect(nearHomePig(home, pig, nearPos, 0.88)).toBe(false);
  });
});

describe('homePig 後院洗澡（S202）', () => {
  const always = (v: number) => () => v;
  const run = (pig: ReturnType<typeof createHomePig>, seconds: number, rng = always(0.5), tvWatching = false) => {
    for (let t = 0; t < seconds; t += 0.1) stepHomePig(pig, 0.1, { tvWatching, rng });
  };
  it('想出門時開落地窗才出去，走到泥巴池打滾變髒，之後在後院等人洗、不跑去看電視', () => {
    const pig = createHomePig(homeAt(stubDistricts)!);
    pig.timer = 0;
    stepHomePig(pig, 0.1, { tvWatching: false, rng: always(0.55) }); // 隨機事件：跑到落地窗前想出門
    expect(pig.state).toBe('wantout');
    run(pig, 10); // 門沒開不會出去
    expect(pig.state).toBe('wantout');
    stepHomePig(pig, 0.1, { tvWatching: false, doorOpen: true }); // 玩家打開落地窗
    expect(pig.state).toBe('outing');
    expect(pig.state).toBe('outing');
    expect(letPigOut(pig)).toBe(false); // 已經在外面
    run(pig, 30);
    expect(['mud', 'yard']).toContain(pig.state);
    run(pig, 6, always(0.5), true);
    expect(pig.state).toBe('yard');
    expect(pig.mud).toBe(1);
    expect(pigOutside(pig)).toBe(true);
  });
  it('沖水 → 抹肥皂 → 再沖，用錯東西不算；洗完說謝謝再自己回屋裡', () => {
    const pig = createHomePig(homeAt(stubDistricts)!);
    Object.assign(pig, { state: 'yard', mud: 1, x: PIG_MUD.x, z: PIG_MUD.z });
    expect(washStage(pig)).toBe('mud');
    expect(sprayPig(pig, 'soap', 1)).toBe(false);
    for (let i = 0; i < 40 && washStage(pig) === 'mud'; i++) sprayPig(pig, 'water', 0.1);
    expect(washStage(pig)).toBe('soap');
    expect(sprayPig(pig, 'water', 1)).toBe(false);
    for (let i = 0; i < 40 && washStage(pig) === 'soap'; i++) sprayPig(pig, 'soap', 0.1);
    expect(washStage(pig)).toBe('rinse');
    expect(pig.foam).toBe(1);
    for (let i = 0; i < 40 && pig.state === 'yard'; i++) sprayPig(pig, 'water', 0.1);
    expect(pig.state).toBe('washed');
    expect(pig.bubble).toBe('Zark 開心地甩乾身體，蹭了蹭你的腳！💕');
    expect(washStage(pig)).toBe('none');
    run(pig, 30);
    expect(pigOutside(pig)).toBe(false);
  });
});

describe('homePig 曬太陽（2026-11-27）', () => {
  it('有光斑時會走過去趴著，太陽下山就起來', () => {
    const pig = createHomePig(homeAt(stubDistricts)!);
    pig.sunSpot = { x: 0.5, z: 1.2 };
    pig.timer = 0;
    stepHomePig(pig, 0.1, { tvWatching: false, rng: () => 0.7 });
    expect(pig.state).toBe('sunbathe');
    for (let i = 0; i < 80; i++) stepHomePig(pig, 0.1, { tvWatching: false, rng: () => 0.7 });
    expect(pig.state).toBe('sunbathe');
    expect(pig.moving).toBe(false);
    expect(Math.hypot(pig.x - 0.5, pig.z - 1.2)).toBeLessThan(0.06);
    pig.sunSpot = null;
    stepHomePig(pig, 0.1, { tvWatching: false, rng: () => 0.9 });
    expect(pig.state).not.toBe('sunbathe');
  });
  it('沒光斑時不會去曬太陽', () => {
    const pig = createHomePig(homeAt(stubDistricts)!);
    pig.timer = 0;
    stepHomePig(pig, 0.1, { tvWatching: false, rng: () => 0.7 });
    expect(pig.state).not.toBe('sunbathe');
  });
});
