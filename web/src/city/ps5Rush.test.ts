import { describe, expect, it } from 'vitest';
import { costcoAt } from './costco';
import { applyRush, createRush, rushBoxes, GOAL, obstacleHit, packRush, packRushEvents, parseRush, parseRushEvents, pendulumAt, PEN, playerGrab, playerUse, rankOf, RUSH_CALL, RUSH_EVERY, RUSH_MAX, RUSH_NPCS, rushClock, rushPhase, stepRush, SWEEPER } from './ps5Rush';

const store = costcoAt((u, s) => ({ x: u, z: s }), 10);
const boxes = rushBoxes(store);

describe('ps5Rush', () => {
  it('每 10 分鐘一場，前一分鐘集合', () => {
    expect(rushClock(RUSH_EVERY * 3 - RUSH_CALL)).toEqual({ id: RUSH_EVERY * 3, t: -RUSH_CALL });
    expect(rushClock(RUSH_EVERY * 3 + 100)).toEqual({ id: RUSH_EVERY * 3, t: 100 });
    expect(rushClock(RUSH_EVERY * 4 - RUSH_CALL - 1).id).toBe(RUSH_EVERY * 3);
    expect(rushPhase(-5, null)).toBe('call');
    expect(rushPhase(10, null)).toBe('run');
    expect(rushPhase(20, 15)).toBe('done');
    expect(rushPhase(40, 15)).toBe('idle');
    expect(rushPhase(RUSH_MAX + 1, null)).toBe('done');
  });

  it('同一場建出來一樣，人都在起跑區裡', () => {
    const a = createRush(1234);
    const b = createRush(1234);
    expect(a.npcs).toHaveLength(RUSH_NPCS);
    expect(a.npcs.map((n) => [n.u, n.s])).toEqual(b.npcs.map((n) => [n.u, n.s]));
    for (const n of a.npcs) {
      expect(n.u).toBeGreaterThanOrEqual(PEN.u0 - 0.1);
      expect(n.u).toBeLessThanOrEqual(PEN.u1 + 0.1);
      expect(n.s).toBeGreaterThanOrEqual(PEN.s0);
      expect(n.s).toBeLessThanOrEqual(PEN.s1);
    }
  });

  it('跑起來會有 NPC 搶到 PS5，過程中沒有人卡進貨架或變成 NaN', () => {
    const st = createRush(42);
    let t = 0;
    while (st.winner === null && t < RUSH_MAX) {
      stepRush(st, t, 0.1, boxes, []);
      t += 0.1;
    }
    expect(st.winner).not.toBeNull();
    expect(st.winner!).toBeLessThan(0);
    expect(t).toBeGreaterThan(15); // 擺錘、人擠人：不會一下子就到
    for (const n of st.npcs) {
      expect(Number.isFinite(n.u) && Number.isFinite(n.s)).toBe(true);
      expect(boxes.some((b) => n.u > b.minX + 0.01 && n.u < b.maxX - 0.01 && n.s > b.minZ + 0.01 && n.s < b.maxZ - 0.01)).toBe(false);
    }
    const w = st.npcs[-st.winner! - 1]!;
    expect(Math.hypot(w.u - GOAL.u, w.s - GOAL.s)).toBeLessThan(1);
  });

  it('擺錘擺到底會把人打飛，掃桿轉過來會打到', () => {
    const p = pendulumAt(0);
    expect(p).toHaveLength(8);
    // 找一個錘子在最低點附近的時間
    let t = 0;
    while (pendulumAt(t)[0]!.y > 0.5) t += 0.01;
    const b = pendulumAt(t)[0]!;
    expect(obstacleHit(t, b.u + 0.05, b.s)).not.toBeNull();
    expect(obstacleHit(t, b.u + 1.5, b.s)).toBeNull();
    const a = 0; // 掃桿朝 +s
    expect(obstacleHit(a / SWEEPER.speed, SWEEPER.u, SWEEPER.s + 1.5)).not.toBeNull();
    expect(obstacleHit(a / SWEEPER.speed, SWEEPER.u + 1.5, SWEEPER.s)).toBeNull(); // 桿子轉到別處就過得去
  });

  it('玩家用道具要真的拿著；搶 PS5 要在展示台旁、只有第一個算', () => {
    const st = createRush(7);
    expect(playerUse(st, 5, 0, 10, 0, 1)).toBeNull();
    st.holders.set(5, 'tp');
    expect(playerUse(st, 5, 0, 10, 0, 1)).toBe('tp');
    expect(st.shots).toHaveLength(1);
    expect(st.holders.has(5)).toBe(false);
    expect(playerGrab(st, 5, 0, 10, 30)).toBe(false);
    expect(playerGrab(st, 5, GOAL.u, GOAL.s - 0.5, -1)).toBe(false);
    expect(playerGrab(st, 5, GOAL.u, GOAL.s - 0.5, 30)).toBe(true);
    expect(playerGrab(st, 6, GOAL.u, GOAL.s, 30.1)).toBe(false);
    expect(st.winner).toBe(5);
  });

  it('衛生紙打倒玩家時排一個撞倒事件給他', () => {
    const st = createRush(9);
    st.npcs.forEach((n) => (n.s = 1)); // 移開
    st.holders.set(1, 'tp');
    playerUse(st, 1, 0, 15, 0, 1);
    for (let i = 0; i < 5; i++) stepRush(st, 10 + i * 0.05, 0.05, boxes, [{ id: 2, u: 0, s: 16, down: false }]);
    expect(st.knocks.some((k) => k.to === 2)).toBe(true);
  });

  it('退貨單把前面最近的人送回起跑區：NPC 直接搬回去，玩家排一個送回起點的撞倒', () => {
    const st = createRush(5);
    st.npcs.forEach((n, i) => Object.assign(n, { u: -6 + (i % 10) * 0.1, s: 2 }));
    Object.assign(st.npcs[0]!, { u: 0, s: 20 });
    st.holders.set(1, 'warp');
    playerUse(st, 1, 0, 18, 0, 1);
    stepRush(st, 10, 0.05, boxes, [{ id: 1, u: 0, s: 18, down: false }]);
    expect(st.npcs[0]!.s).toBeLessThan(PEN.s1);
    st.holders.set(1, 'warp');
    playerUse(st, 1, 0, 18, 0, 1);
    stepRush(st, 10.1, 0.05, boxes, [{ id: 1, u: 0, s: 18, down: false }, { id: 2, u: 0.3, s: 19, down: false }]);
    const w = parseRush(JSON.parse(JSON.stringify(packRush(st))))!;
    expect(applyRush(createRush(5), w, 2, 0).map((k) => k.c)).toContain('warp'); // 原因跟著傳過去
  });

  it('店長廣播把第一名（離 PS5 最近、不是自己）送回起跑區', () => {
    const st = createRush(6);
    st.npcs.forEach((n, i) => Object.assign(n, { u: -6 + (i % 10) * 0.1, s: 2 }));
    Object.assign(st.npcs[3]!, { u: 0, s: 29 }); // 第一名
    Object.assign(st.npcs[4]!, { u: 0, s: 20 }); // 用的人前面最近的（退貨單會打他，店長廣播不會）
    st.holders.set(1, 'call');
    playerUse(st, 1, 0, 18, 0, 1);
    stepRush(st, 10, 0.05, boxes, [{ id: 1, u: 0, s: 18, down: false }]);
    expect(st.npcs[3]!.s).toBeLessThan(PEN.s1);
    expect(st.npcs[4]!.s).toBeGreaterThan(19);
  });

  it('線上格式打包拆開後一樣，壞資料整包不收', () => {
    const st = createRush(11);
    for (let i = 0; i < 30; i++) stepRush(st, i * 0.1, 0.1, boxes, []);
    st.holders.set(3, 'oil');
    const w = JSON.parse(JSON.stringify(packRush(st)));
    expect(JSON.stringify(w).length).toBeLessThan(12000);
    const got = parseRush(w)!;
    expect(got).not.toBeNull();
    const copy = createRush(11);
    applyRush(copy, got, 3, 0);
    copy.npcs.forEach((n, i) => {
      expect(Math.abs(n.u - st.npcs[i]!.u)).toBeLessThan(0.06);
      expect(Math.abs(n.s - st.npcs[i]!.s)).toBeLessThan(0.06);
    });
    expect(copy.holders.get(3)).toBe('oil');
    expect(parseRush({ ...w, n: w.n.slice(4) })).toBeNull();
    expect(parseRush({ ...w, it: w.it.map(() => 99) })).toBeNull();
    expect(parseRush({ ...w, n: w.n.map((v: number, i: number) => (i === 0 ? 1.5 : v)) })).toBeNull();
  });

  it('只收打給自己、沒看過的撞倒', () => {
    const st = createRush(1);
    st.knocks.push({ n: 1, to: 4, vu: 1, vs: 0, c: 'tp', at: 0 }, { n: 2, to: 5, vu: 1, vs: 0, c: 'tp', at: 0 }, { n: 3, to: 4, vu: 0, vs: 1, c: 'oil', at: 0 });
    const w = parseRush(packRush(st))!;
    expect(applyRush(createRush(1), w, 4, 1).map((k) => [k.n, k.c])).toEqual([[3, 'oil']]);
  });

  it('事件：場次不對不收、編號超出範圍不收', () => {
    const p = packRushEvents(600, [{ k: 'use', u: 1, s: 2, du: 0, ds: 1 }, { k: 'grab', u: 0, s: 31 }, { k: 'shove', npc: 3, du: 1, ds: 0 }]);
    expect(parseRushEvents(p, 600)).toHaveLength(3);
    expect(parseRushEvents(p, 1200)).toHaveLength(0);
    expect(parseRushEvents({ i: 600, e: [[2, RUSH_NPCS, 1, 0]] }, 600)).toHaveLength(0);
  });

  it('名次照離 PS5 多遠排', () => {
    const st = createRush(2);
    st.npcs.forEach((n) => (n.s = 10));
    expect(rankOf(st, { u: 0, s: 20 }, [], false).rank).toBe(1);
    expect(rankOf(st, { u: 0, s: 5 }, [{ u: 0, s: 6 }], false).rank).toBe(RUSH_NPCS + 2);
  });
});
