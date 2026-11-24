import { describe, expect, it } from 'vitest';
import { costcoAt } from './costco';
import { stagePendulums, PENDULUMS, allied, CHASER_SPEED, HOLDER_SPEED, phaseSpeed, playerShove, HOLD_TO_WIN, HOLDER_HP, playerHitHolder, playerZap, applyRush, createRush, rushBoxes, GOAL, obstacleHit, packRush, packRushEvents, parseRush, parseRushEvents, pendulumAt, PEN, playerGrab, playerUse, rankOf, RUSH_CALL, RUSH_EVERY, RUSH_MAX, RUSH_NPCS, rushClock, rushPhase, stepRush, SWEEPER } from './ps5Rush';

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

  it('跑起來會有 NPC 搶到 PS5 變成持有者，之後生存模式分出勝負；過程中沒有人卡進貨架或變成 NaN', () => {
    const st = createRush(42);
    let t = 0;
    let grabbed: number | null = null;
    while (st.winner === null && t < RUSH_MAX + 1) {
      stepRush(st, t, 0.1, boxes, []);
      if (grabbed === null && st.holder !== null) {
        grabbed = t;
        const h = st.npcs[-st.holder - 1]!;
        expect(Math.hypot(h.u - GOAL.u, h.s - GOAL.s)).toBeLessThan(1);
      }
      t += 0.1;
    }
    expect(grabbed).not.toBeNull();
    expect(grabbed!).toBeGreaterThan(15); // 擺錘、人擠人：不會一下子就到
    expect(st.winner).not.toBeNull();
    expect(st.winner!).toBeLessThan(0);
    for (const n of st.npcs) {
      expect(Number.isFinite(n.u) && Number.isFinite(n.s)).toBe(true);
      expect(boxes.some((b) => n.u > b.minX + 0.01 && n.u < b.maxX - 0.01 && n.s > b.minZ + 0.01 && n.s < b.maxZ - 0.01)).toBe(false);
    }
  });

  it('生存模式：持有者被打死換打死他的人拿，撐滿 60 秒才贏', () => {
    const st = createRush(8);
    st.npcs.forEach((n, i) => Object.assign(n, { u: -6 + (i % 10) * 0.1, s: 1.5 + Math.floor(i / 10) * 0.3, aggro: 0, speed: 0 })); // NPC 不動，才撐得滿
    expect(playerGrab(st, 7, GOAL.u, GOAL.s, 30)).toBe(true);
    expect(st.holder).toBe(7);
    expect(st.winner).toBeNull();
    // 剛接手打不動
    playerHitHolder(st, 9, 30.5);
    expect(st.holderHp).toBe(HOLDER_HP);
    for (let k = 0; k < HOLDER_HP - 1; k++) playerHitHolder(st, 9, 33 + k * 0.1);
    expect(st.holder).toBe(7);
    playerHitHolder(st, 9, 35);
    expect(st.holder).toBe(9); // 打死他的人接手
    expect(st.knocks.some((k) => k.to === 7)).toBe(true); // 原本的回起點
    // 只有持有者開槍打 NPC 才算
    playerZap(st, 7, 3);
    expect(st.npcs[3]!.st).toBe(0);
    playerZap(st, 9, 3);
    expect(st.npcs[3]!.st).toBe(1);
    let t = 35;
    while (st.winner === null && t < 35 + HOLD_TO_WIN + 1) {
      stepRush(st, t, 0.1, boxes, [{ id: 9, u: 0, s: 31, down: false }]);
      t += 0.1;
    }
    expect(st.winner).toBe(9);
    expect(t - 35).toBeGreaterThan(HOLD_TO_WIN - 0.5);
    const w = parseRush(JSON.parse(JSON.stringify(packRush(st))))!;
    expect(w.w).toBe(9);
  });

  it('第二階段：持有者慢一成、其他人快一成；其他人互為盟友，衛生紙、退貨單、推人都打不到盟友，打持有者照樣算', () => {
    const st = createRush(11);
    st.npcs.forEach((n) => Object.assign(n, { s: 1, aggro: 0, speed: 0 })); // 移開、不動
    expect(phaseSpeed(st, 1)).toBe(1); // 第一階段不變
    expect(playerGrab(st, 7, GOAL.u, GOAL.s, 30)).toBe(true);
    expect(phaseSpeed(st, 7)).toBe(HOLDER_SPEED);
    expect(phaseSpeed(st, 1)).toBe(CHASER_SPEED);
    expect(phaseSpeed(st, -3)).toBe(CHASER_SPEED);
    expect(allied(st, 1, 2)).toBe(true);
    expect(allied(st, 1, -3)).toBe(true);
    expect(allied(st, 1, 7)).toBe(false); // 打持有者不算打盟友
    expect(allied(st, 7, 1)).toBe(false);
    expect(allied(st, null, 1)).toBe(false); // 擺錘、掃桿照樣打
    // 衛生紙穿過盟友玩家
    st.holders.set(1, 'tp');
    playerUse(st, 1, 0, 15, 0, 1);
    for (let i = 0; i < 5; i++) stepRush(st, 40 + i * 0.05, 0.05, boxes, [{ id: 2, u: 0, s: 16, down: false }, { id: 7, u: 0, s: 31, down: false }]);
    expect(st.knocks.some((k) => k.to === 2)).toBe(false);
    // 推盟友 NPC 推不倒
    Object.assign(st.npcs[0]!, { u: 0, s: 20 });
    playerShove(st, 0, 0, 1, 1, 41);
    expect(st.npcs[0]!.st).toBe(0);
    // 退貨單不會送盟友回起點
    st.holders.set(1, 'warp');
    playerUse(st, 1, 0, 18, 0, 1);
    stepRush(st, 41.1, 0.05, boxes, [{ id: 1, u: 0, s: 18, down: false }, { id: 7, u: 0, s: 31, down: false }]);
    expect(st.npcs[0]!.s).toBeGreaterThan(PEN.s1);
    // 打持有者照樣扣血
    const hp = st.holderHp;
    playerHitHolder(st, 1, 45);
    expect(st.holderHp).toBe(hp - 1);
  });

  it('進入第二階段：道具全部收掉、不再補，擺錘拿掉（掃桿照舊）', () => {
    const st = createRush(12);
    st.npcs.forEach((n) => Object.assign(n, { s: 1, aggro: 0, speed: 0 }));
    st.holders.set(1, 'tp');
    st.npcs[0]!.item = 'oil';
    playerUse(st, 1, 0, 15, 0, 1); // 一發衛生紙還在飛
    st.holders.set(1, 'cart');
    expect(st.spots.some((k) => k !== null)).toBe(true);
    expect(stagePendulums(st, 10)).toHaveLength(PENDULUMS.length);
    expect(playerGrab(st, 7, GOAL.u, GOAL.s, 30)).toBe(true);
    expect(st.spots.every((k) => k === null)).toBe(true);
    expect(st.holders.size).toBe(0);
    expect(st.npcs[0]!.item).toBeNull();
    expect(st.shots).toHaveLength(0);
    for (let i = 0; i < 200; i++) stepRush(st, 30 + i * 0.1, 0.1, boxes, [{ id: 7, u: 0, s: 31, down: false }]);
    expect(st.spots.every((k) => k === null)).toBe(true); // 第二階段不補
    expect(stagePendulums(st, 40)).toHaveLength(0);
    const p = PENDULUMS[0]!;
    expect(obstacleHit(40, p.u, p.s, stagePendulums(st, 40))?.c).not.toBe('pendulum');
  });

  it('第二階段持有者躲進兩側貨架走道，NPC 會繞過貨架追進去（2026-11-24 使用者截圖：全部卡在中央走道邊上）', () => {
    const inBox = (u: number, s: number) => boxes.some((b) => u > b.minX && u < b.maxX && s > b.minZ && s < b.maxZ);
    // 中央走道外（|u| > LANE_HW）、兩側走道裡一個空的位置
    let spot: { u: number; s: number } | null = null;
    for (let u = -12; u >= -22 && !spot; u -= 0.5) for (let s = 12; s <= 26 && !spot; s += 0.5) if (!inBox(u, s) && !inBox(u - 0.5, s) && !inBox(u + 0.5, s)) spot = { u, s };
    expect(spot).not.toBeNull();
    const st = createRush(13);
    expect(playerGrab(st, 7, GOAL.u, GOAL.s, 30)).toBe(true);
    let closest = Infinity;
    for (let t = 30; t < 70 && st.winner === null; t += 0.1) {
      stepRush(st, t, 0.1, boxes, [{ id: 7, ...spot!, down: false }]);
      if (st.holder !== 7) break; // 被打死換人也算追到
      for (const n of st.npcs) closest = Math.min(closest, Math.hypot(n.u - spot!.u, n.s - spot!.s));
    }
    expect(st.holder !== 7 || closest < 0.6).toBe(true);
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
    expect(st.holder).toBe(5); // 搶到先變持有者（生存模式），撐滿才贏
    const w = parseRush(JSON.parse(JSON.stringify(packRush(st))))!;
    const copy = createRush(7);
    applyRush(copy, w, 1, 0);
    expect([copy.holder, copy.holderHp]).toEqual([5, HOLDER_HP]);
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
    const p = packRushEvents(600, [{ k: 'use', u: 1, s: 2, du: 0, ds: 1 }, { k: 'grab', u: 0, s: 31 }, { k: 'shove', npc: 3, du: 1, ds: 0 }, { k: 'zap', npc: 4 }, { k: 'hitHolder' }]);
    expect(parseRushEvents(p, 600).map((e) => e.k)).toEqual(['use', 'grab', 'shove', 'zap', 'hitHolder']);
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
