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
  mineOreOnce,
  provokeLaborGuards,
  startInmateSentence,
  stepLaborFactory,
  toggleLaborDoor,
  VAULT_UNLOCK_SEC,
} from './laborFactory';

describe('laborFactory（AI 城金庫勞改集中營）', () => {
  it('浮動機率敲礦（含 0% 空揮）、交出 6 顆礦石才啟動 1 秒金庫解鎖動畫', () => {
    const f = createLaborFactory({ minX: -20, maxX: 20, minZ: -20, maxZ: 20 });
    startInmateSentence(f);
    expect(insideLaborFactory(f, laborSpawnPoint(f))).toBe(true);
    expect(f.doorOpen).toBe(false);
    expect(laborFactoryBoxes(f, 0.2).length).toBe(13); // 5 牆 + 1 門 + 1 輸送帶 + 6 礦石堆

    // 抽到 0% 廢礦空揮：不會出礦
    const missZero = mineOreOnce(f, 0, () => 0.05);
    expect(missZero.gotOre).toBe(false);
    expect(missZero.chancePct).toBe(0);
    expect(f.mined).toBe(0);

    // 連續挖滿 6 顆礦石（強制高成功率命中）
    const seq = [0.5, 0.9, 0.01]; // zeroRoll>=0.2 -> rawChance ~0.505 -> hit!
    let idx = 0;
    const hitRng = () => seq[idx++ % seq.length]!;
    for (let i = 0; i < LABOR_QUOTA; i++) {
      const r = mineOreOnce(f, 0, hitRng);
      expect(r.gotOre).toBe(true);
    }
    expect(f.mined).toBe(LABOR_QUOTA);

    // 找門口星際衛兵交出 6 顆礦石：啟動 1 秒解鎖動畫
    const openRes = toggleLaborDoor(f);
    expect(openRes.action).toBe('unlocking');
    expect(f.mined).toBe(0);
    expect(f.doorUnlocking).toBe(true);
    expect(f.doorOpen).toBe(false);

    // 經過 0.5 秒：門還在解鎖中未開
    const sp = laborSpawnPoint(f);
    const mid = stepLaborFactory(f, VAULT_UNLOCK_SEC * 0.5, sp, true, true);
    expect(mid.doorChanged).toBe(false);
    expect(f.doorOpen).toBe(false);
    expect(f.doorAnim).toBeGreaterThan(0.4);

    // 再過 0.6 秒：完成 1 秒解鎖動畫，大門敞開
    const done = stepLaborFactory(f, VAULT_UNLOCK_SEC * 0.6, sp, true, true);
    expect(done.doorChanged).toBe(true);
    expect(f.doorOpen).toBe(true);
    expect(laborFactoryBoxes(f, 0.2).length).toBe(12); // 開門後移除門碰撞箱，保留牆、輸送帶與礦石堆

    // 走出金庫大門離開廠房：大門自動關上並恢復門碰撞箱
    const outside = { x: f.center.x, z: f.center.z - 4.2 };
    const leftRes = stepLaborFactory(f, 0.1, outside, true, true);
    expect(leftRes.leftAfterRelease).toBe(true);
    expect(leftRes.doorChanged).toBe(true);
    expect(f.doorOpen).toBe(false);
    expect(laborFactoryBoxes(f, 0.2).length).toBe(13);
  });

  it('未交礦強開門 3 次被衛兵處決；一進門自動關門鎖死', () => {
    const f = createLaborFactory({ minX: -20, maxX: 20, minZ: -20, maxZ: 20 });
    const sp = laborSpawnPoint(f);

    // 路人一踏入室內：立刻關門上鎖進入服刑
    const entry = stepLaborFactory(f, 0.05, sp, true, true);
    expect(entry.lockedOnEntry).toBe(true);
    expect(f.inmateMode).toBe(true);
    expect(f.doorOpen).toBe(false);

    // 強開門第 1、2 次警告，第 3 次處決
    expect(toggleLaborDoor(f).action).toBe('warn');
    expect(toggleLaborDoor(f).action).toBe('warn');
    const kill = toggleLaborDoor(f);
    expect(kill.action).toBe('execute');
    if (kill.action === 'execute') expect(kill.strikes).toBe(FORCE_DOOR_KILL_LIMIT);
  });

  it('發呆超過 10 秒觸發 RPG 斥責，超過 20 秒衛兵過來揮棍扣血；攻擊衛兵被追殺；Q 鍵中離解除', () => {
    const f = createLaborFactory({ minX: -20, maxX: 20, minZ: -20, maxZ: 20 });
    startInmateSentence(f);
    const sp = laborSpawnPoint(f);

    // 站著發呆 10.1 秒：觸發 RPG 斥責
    const warnStep = stepLaborFactory(f, IDLE_WARN_SEC + 0.1, sp, false, true);
    expect(warnStep.idleAlert).toBe(true);

    // 繼續發呆到 20+ 秒並讓衛兵走到身邊揮棍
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

    // 攻擊門口衛兵：判定命中並觸發追殺
    const g0 = f.guards[0]!;
    expect(hitLaborGuardAt(f, f.center.x + g0.x, 0.4, f.center.z + g0.z)).toBe(true);
    provokeLaborGuards(f);
    expect(f.guardAggro).toBe(true);

    let aggroDmg = 0;
    for (let i = 0; i < 20; i++) {
      const s = stepLaborFactory(f, 0.25, sp, true, true);
      if (s.batonReason === 'aggro') {
        aggroDmg = s.batonDamage;
        break;
      }
    }
    expect(aggroDmg).toBeGreaterThan(idleHitDmg);

    // 邊界夾回室內 + Q 鍵中離解除
    expect(insideLaborFactory(f, clampInsideLaborFactory(f, { x: f.center.x + 15, z: f.center.z + 15 }))).toBe(true);
    abortInmateSentence(f);
    expect(f.inmateMode).toBe(false);
    expect(f.guardAggro).toBe(false);
  });
});
