import { describe, expect, it } from 'vitest';
import { ATTACK_SECONDS, RUN, STAR_COOLDOWN, viewX, COMBO_WINDOW, DEPTH, frontBox, inBox, makeFighter, SEG, spawnEnemies, stepEnemies, stepFighter, stepShots, VIEW_W, WALK, type Input, type Shot } from './sim';

const none: Input = { dx: 0, dy: 0, atk: false, jump: false, run: false, tap: 0, shoot: false, special: false };
const run = (f: ReturnType<typeof makeFighter>, inp: Partial<Input>, secs: number, min = 0, max = 1000) => {
  const evs = [];
  for (let t = 0; t < secs; t += 1 / 60) evs.push(stepFighter(f, { ...none, ...inp }, 1, 1 / 60, min, max));
  return evs;
};

describe('brawl sim', () => {
  it('走路夾在畫面與深度裡', () => {
    const f = makeFighter(50, 30);
    run(f, { dx: -1, dy: 1 }, 3, 40, 360);
    expect(f.x).toBe(40);
    expect(f.y).toBe(DEPTH);
    expect(f.face).toBe(-1);
  });

  it('連按兩下持續跑、放開也繼續，按反方向才停', () => {
    const f = makeFighter(0, 30);
    stepFighter(f, { ...none, run: true, tap: 1 }, 1, 1 / 60, 0, 9999); // 按下放開在同一格，dx 是 0
    run(f, {}, 1, 0, 9999);
    expect(f.x).toBeCloseTo(WALK * RUN, -1);
    stepFighter(f, { ...none, tap: -1 }, 1, 1 / 60, 0, 9999);
    const stopped = f.x;
    run(f, {}, 0.5, 0, 9999);
    expect(f.x).toBe(stopped);
    expect(f.face).toBe(1);
  });

  it('跑步中被打就停', () => {
    const f = makeFighter(0, 30);
    stepFighter(f, { ...none, run: true, tap: 1 }, 1, 1 / 60, 0, 9999);
    f.act = 'hurt'; f.actT = 0;
    run(f, {}, 1, 0, 9999);
    expect(f.run).toBe(0);
  });

  it('跳起來會落地', () => {
    const f = makeFighter(50, 30);
    stepFighter(f, { ...none, jump: true }, 1, 1 / 60, 0, 999);
    run(f, {}, 0.3);
    expect(f.z).toBeGreaterThan(0);
    run(f, {}, 1);
    expect(f.z).toBe(0);
    expect(f.act).toBe('idle');
  });

  it('連按 Z 接三段，隔太久重來', () => {
    const f = makeFighter(50, 30);
    const acts: string[] = [];
    for (let i = 0; i < 4; i++) {
      stepFighter(f, { ...none, atk: true }, 1, 1 / 60, 0, 999);
      acts.push(f.act);
      run(f, {}, ATTACK_SECONDS + 0.02);
    }
    expect(acts).toEqual(['atk1', 'atk2', 'atk3', 'atk1']);
    run(f, {}, COMBO_WINDOW + 0.1);
    stepFighter(f, { ...none, atk: true }, 1, 1 / 60, 0, 999);
    expect(f.act).toBe('atk1');
  });

  it('出手只判定一次、拿著東西變成丟', () => {
    const f = makeFighter(50, 30);
    stepFighter(f, { ...none, atk: true }, 1, 1 / 60, 0, 999);
    expect(run(f, {}, ATTACK_SECONDS).filter((e) => e.melee)).toHaveLength(1);
    f.held = 'crate';
    run(f, {}, 0.5);
    stepFighter(f, { ...none, atk: true }, 1, 1 / 60, 0, 999);
    expect(run(f, {}, ATTACK_SECONDS + 0.05).filter((e) => e.thrown === 'crate')).toHaveLength(1);
    expect(f.held).toBeNull();
  });

  it('A 丟飛鏢：有冷卻；拿著東西時是丟那個東西', () => {
    const f = makeFighter(50, 30);
    stepFighter(f, { ...none, shoot: true }, 1, 1 / 60, 0, 999);
    expect(run(f, {}, ATTACK_SECONDS).filter((e) => e.thrown === 'star')).toHaveLength(1);
    stepFighter(f, { ...none, shoot: true }, 1, 1 / 60, 0, 999);
    expect(f.act).not.toBe('throw'); // 冷卻中
    run(f, {}, STAR_COOLDOWN);
    f.held = 'crate';
    stepFighter(f, { ...none, shoot: true }, 1, 1 / 60, 0, 999);
    expect(run(f, {}, ATTACK_SECONDS + 0.05).filter((e) => e.thrown === 'crate')).toHaveLength(1);
  });

  it('攻擊框：面前才中、高度差太大不中', () => {
    const f = makeFighter(100, 30);
    const box = frontBox(f);
    expect(inBox(box, { x: 110, y: 32, z: 0 })).toBe(true);
    expect(inBox(box, { x: 90, y: 30, z: 0 })).toBe(false);
    expect(inBox(box, { x: 110, y: 30, z: 40 })).toBe(false);
  });

  it('倒地不能動、幽靈兩倍速且不能出手', () => {
    const down = makeFighter(50, 30);
    down.life = 'down';
    run(down, { dx: 1, atk: true }, 1);
    expect(down.x).toBe(50);
    const g = makeFighter(0, 30);
    g.life = 'ghost';
    const evs = run(g, { dx: 1, atk: true }, 1);
    expect(g.x).toBeCloseTo(WALK * 2, -1);
    expect(evs.some((e) => e.melee)).toBe(false);
  });

  it('敵人走向最近站著的人，不理倒地與幽靈，貼近後出手', () => {
    const es = spawnEnemies([{ kind: 'grunt', hp: 30, dmg: 8, speed: 38 }], 0, 1, () => 0.1);
    es[0]!.x = 200; es[0]!.y = 30;
    const targets = [
      { id: 1, x: 190, y: 30, z: 0, life: 'down' as const },
      { id: 2, x: 100, y: 30, z: 0, life: 'up' as const },
      { id: 3, x: 205, y: 30, z: 0, life: 'ghost' as const },
    ];
    const shots: Shot[] = [];
    const hits = [];
    for (let t = 0; t < 6; t += 1 / 60) hits.push(...stepEnemies(es, targets, shots, 1 / 60, 0, VIEW_W));
    expect(es[0]!.x).toBeLessThan(130);
    expect(hits.length).toBeGreaterThan(0);
    expect(hits.every((h) => h.to === 2)).toBe(true);
  });

  it('投射物打中就消失、飛出畫面也消失', () => {
    const shots: Shot[] = [{ x: 0, y: 30, z: 8, vx: 200, dmg: 5, kind: 'rock', owner: -1 }, { x: 0, y: 0, z: 8, vx: -200, dmg: 5, kind: 'rock', owner: -1 }];
    const target = { x: 20, y: 30, z: 0 };
    const got = [];
    for (let t = 0; t < 1; t += 1 / 60) got.push(...stepShots(shots, 1 / 60, 0, VIEW_W, [target], () => true));
    expect(got).toHaveLength(1);
    expect(shots).toHaveLength(0);
  });

  it('鏡頭：各自跟著自己、夾在能走的範圍裡', () => {
    expect(viewX(SEG + 300, SEG, SEG + 640)).toBe(SEG + 300 - VIEW_W / 2);
    expect(viewX(SEG + 10, SEG, SEG + 640)).toBe(SEG);
    expect(viewX(SEG + 630, SEG, SEG + 640)).toBe(SEG + 640 - VIEW_W);
  });
  it('絕招分支：拿著卷軸按 S 換招，放的時候帶著選的招；沒卷軸按 S 沒反應', () => {
    const f = makeFighter(100, 30);
    stepFighter(f, { ...none, swap: true }, 1, 1 / 60, 0, 999);
    expect(f.variant).toBe(0);
    f.special = 'thunder';
    stepFighter(f, { ...none, swap: true }, 1, 1 / 60, 0, 999);
    expect(f.variant).toBe(1);
    const ev = stepFighter(f, { ...none, special: true }, 1, 1 / 60, 0, 999);
    expect(ev).toMatchObject({ cast: 'thunder', variant: 1 });
  });
  it('豪火球：碰到人就回報那個人；沒碰到飛到最遠回報 null（原地爆）', () => {
    const ball = (): Shot => ({ x: 0, y: 30, z: 10, vx: 200, dmg: 40, kind: 'fireball', owner: 1, left: 100, area: 48 });
    const near = [{ x: 30, y: 30, z: 0 }];
    const a = [ball()];
    const got: unknown[] = [];
    for (let t = 0; t < 1; t += 1 / 60) got.push(...stepShots(a, 1 / 60, 0, 999, near, () => true).map((r) => r.target));
    expect(got).toEqual([near[0]]);
    const b = [ball()];
    const far: unknown[] = [];
    for (let t = 0; t < 1; t += 1 / 60) far.push(...stepShots(b, 1 / 60, 0, 999, [{ x: 500, y: 30, z: 0 }], () => true).map((r) => r.target));
    expect(far).toEqual([null]);
    expect(b).toHaveLength(0);
  });
});
