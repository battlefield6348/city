import { describe, expect, it } from 'vitest';
import {
  abortInmateSentence,
  clampInsideLaborFactory,
  createLaborFactory,
  FORCE_DOOR_KILL_LIMIT,
  hitLaborGuardAt,
  IDLE_BEAT_SEC,
  IDLE_WARN_SEC,
  insideLaborFactory,
  LABOR_QUOTA,
  laborFactoryBoxes,
  laborSpawnPoint,
  MINE_COOLDOWN_SEC,
  mineOreOnce,
  nearLaborToolbox,
  ORE_DEPLETE_SEC,
  provokeLaborGuards,
  refillPickaxe,
  startInmateSentence,
  stepLaborFactory,
  toggleLaborDoor,
  TOOLBOX_LOCAL,
  VAULT_UNLOCK_SEC,
} from './laborFactory';

describe('laborFactory（AI 城血汗勞改集中營完全版）', () => {
  it('0.5 秒敲礦冷卻、礦脈枯竭 12 秒、驗貨退貨最多一次、交滿 1 秒開鎖與離開自動關門', () => {
    const f = createLaborFactory({ minX: -20, maxX: 20, minZ: -20, maxZ: 20 });
    startInmateSentence(f, false, () => 0.5);
    const sp = laborSpawnPoint(f);
    expect(insideLaborFactory(f, sp)).toBe(true);
    expect(f.doorOpen).toBe(false);
    expect(laborFactoryBoxes(f, 0.2).length).toBe(13);

    // 第一次敲礦抽 0% 廢礦空揮，且立即進入 0.5 秒冷卻
    const missZero = mineOreOnce(f, 0, () => 0.05);
    expect(missZero.gotOre).toBe(false);
    expect(missZero.chancePct).toBe(0);
    expect(f.mineCooldown).toBe(MINE_COOLDOWN_SEC);

    // 冷卻未結束前連按會被擋
    const tooFast = mineOreOnce(f, 0, () => 0.5);
    expect(tooFast.blocked).toBe('cooldown');

    // 等過 0.5 秒後，依序在礦石堆挖滿 LABOR_QUOTA（10）顆，挖完該座立即枯竭 12 秒
    const seq = [0.5, 0.9, 0.01];
    let idx = 0;
    const hitRng = () => seq[idx++ % seq.length]!;
    for (let i = 0; i < LABOR_QUOTA; i++) {
      const nodeId = i % 6;
      f.oreCooldowns[nodeId] = 0;
      f.mineCooldown = 0;
      f.pickaxeDurability = 10;
      const r = mineOreOnce(f, nodeId, hitRng);
      expect(r.gotOre).toBe(true);
      expect(f.oreCooldowns[nodeId]).toBe(ORE_DEPLETE_SEC);
      // 同一座礦立刻再敲會被枯竭擋下
      f.mineCooldown = 0;
      expect(mineOreOnce(f, nodeId, hitRng).blocked).toBe('depleted');
    }
    expect(f.mined).toBe(LABOR_QUOTA);

    // 交礦時抽到 30% 驗貨退貨：退回 1 顆且本輪不會再退第二次
    const rej = toggleLaborDoor(f, () => 0.1);
    expect(rej.action).toBe('rejected');
    expect(f.rejectedOnce).toBe(true);
    expect(f.mined).toBe(LABOR_QUOTA - 1);

    // 補挖 1 顆（先讓第 0 座礦冷卻完畢）
    f.oreCooldowns[0] = 0;
    f.mineCooldown = 0;
    expect(mineOreOnce(f, 0, hitRng).gotOre).toBe(true);
    expect(f.mined).toBe(LABOR_QUOTA);

    // 第二次交礦必然驗貨通過並啟動 1 秒金庫解鎖動畫
    const openRes = toggleLaborDoor(f, () => 0.1);
    expect(openRes.action).toBe('unlocking');
    expect(f.doorUnlocking).toBe(true);
    expect(f.doorOpen).toBe(false);

    const mid = stepLaborFactory(f, VAULT_UNLOCK_SEC * 0.5, sp, true, true);
    expect(mid.doorChanged).toBe(false);
    expect(f.doorOpen).toBe(false);

    const done = stepLaborFactory(f, VAULT_UNLOCK_SEC * 0.6, sp, true, true);
    expect(done.doorChanged).toBe(true);
    expect(f.doorOpen).toBe(true);
    expect(laborFactoryBoxes(f, 0.2).length).toBe(12);

    // 走出金庫大門離開廠房：大門自動關上並恢復門碰撞箱
    const outside = { x: f.center.x, z: f.center.z - 4.2 };
    const leftRes = stepLaborFactory(f, 0.1, outside, true, true);
    expect(leftRes.leftAfterRelease).toBe(true);
    expect(leftRes.doorChanged).toBe(true);
    expect(f.doorOpen).toBe(false);
    expect(laborFactoryBoxes(f, 0.2).length).toBe(13);
  });

  it('違規強開門加刑 +1 顆、第 3 次處決；十字鎬斷柄與工具箱領新鎬；探照燈減半成功率', () => {
    const f = createLaborFactory({ minX: -20, maxX: 20, minZ: -20, maxZ: 20 });
    const sp = laborSpawnPoint(f);

    // 一踏入室內立刻關門上鎖
    expect(stepLaborFactory(f, 0.05, sp, true, true).lockedOnEntry).toBe(true);
    expect(f.quota).toBe(LABOR_QUOTA);

    // 強開門第 1、2 次加刑（6 -> 7 -> 8），第 3 次處決
    const w1 = toggleLaborDoor(f);
    expect(w1.action).toBe('warn');
    expect(f.quota).toBe(LABOR_QUOTA + 1);
    const w2 = toggleLaborDoor(f);
    expect(w2.action).toBe('warn');
    expect(f.quota).toBe(LABOR_QUOTA + 2);
    const kill = toggleLaborDoor(f);
    expect(kill.action).toBe('execute');
    if (kill.action === 'execute') expect(kill.strikes).toBe(FORCE_DOOR_KILL_LIMIT);

    // 十字鎬耐久歸零時無法挖礦，需去牆角工具箱領新鎬
    f.pickaxeDurability = 0;
    expect(mineOreOnce(f, 0).blocked).toBe('broken');
    expect(nearLaborToolbox(f, { x: f.center.x + TOOLBOX_LOCAL.x, z: f.center.z + TOOLBOX_LOCAL.z }, 0)).toBe(true);
    refillPickaxe(f, () => 0.5);
    expect(f.pickaxeDurability).toBeGreaterThanOrEqual(10);

    // 探照燈下挖礦機率減半
    f.underSpotlight = true;
    f.mineCooldown = 0;
    const under = mineOreOnce(f, 0, () => 0.5); // raw 0.325 * 0.5 = 16%
    expect(under.chancePct).toBeLessThanOrEqual(28);
  });

  it('突擊點名 123 木頭人偷動沒收礦石＋扣血；發呆 10/20 秒懲罰；攻擊警衛追殺與 Q 鍵中離', () => {
    const f = createLaborFactory({ minX: -20, maxX: 20, minZ: -20, maxZ: 20 });
    startInmateSentence(f);
    const sp = laborSpawnPoint(f);
    f.mined = 3;

    // 觸發突擊點名 prep -> freeze，freeze 期間移動會被抓包沒收 1 顆並扣血
    f.rollCallTimer = 0.05;
    const prep = stepLaborFactory(f, 0.1, sp, false, true);
    expect(f.rollCallPhase).toBe('prep');
    expect(prep.broadcastText).toContain('木頭人');

    stepLaborFactory(f, 1.3, sp, false, true);
    expect(f.rollCallPhase).toBe('freeze');
    const busted = stepLaborFactory(f, 0.1, sp, true, true);
    expect(busted.batonReason).toBe('rollcall');
    expect(busted.batonDamage).toBeGreaterThan(0);
    expect(f.mined).toBe(2);

    // 結束點名後測試發呆 10 秒斥責與 20 秒警衛揮棍
    f.rollCallPhase = 'none';
    f.rollCallTimer = 99;
    const warnStep = stepLaborFactory(f, IDLE_WARN_SEC + 0.1, sp, false, true);
    expect(warnStep.idleAlert).toBe(true);

    let idleHitDmg = 0;
    for (let i = 0; i < 40; i++) {
      const s = stepLaborFactory(f, 0.5, sp, false, true);
      if (s.batonDamage > 0 && s.batonReason === 'idle') {
        idleHitDmg = s.batonDamage;
        break;
      }
    }
    expect(f.idleSec).toBeGreaterThanOrEqual(IDLE_BEAT_SEC);
    expect(idleHitDmg).toBeGreaterThan(0);

    // 攻擊門口警衛觸發追殺
    const g0 = f.guards[0]!;
    expect(hitLaborGuardAt(f, f.center.x + g0.x, 0.4, f.center.z + g0.z)).toBe(true);
    provokeLaborGuards(f);
    expect(f.guardAggro).toBe(true);

    expect(insideLaborFactory(f, clampInsideLaborFactory(f, { x: f.center.x + 15, z: f.center.z + 15 }))).toBe(true);
    abortInmateSentence(f);
    expect(f.inmateMode).toBe(false);
    expect(f.guardAggro).toBe(false);
  });
});
