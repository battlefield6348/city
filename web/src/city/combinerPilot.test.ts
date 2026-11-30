import { describe, expect, it } from 'vitest';
import { beamHitsRobot, NECK, BEAM_SECONDS, CHARGE_FULL, F_WINDOW, NO_INPUT, PUNCH_HIT, PUNCH_R, PUNCH_SECONDS, ROBOT_WALK, STOMP_COOLDOWN, STOMP_SECONDS, aimOf, newRobot, packInput, packRobot, parseInput, parseRobot, stepRobot, type PilotInput } from './combinerPilot';

const all = (i: Partial<PilotInput> = {}) => ({ head: { ...NO_INPUT, ...i }, arms: { ...NO_INPUT, ...i }, legs: { ...NO_INPUT, ...i } });
const run = (r: ReturnType<typeof newRobot>, inputs: ReturnType<typeof all> | Record<string, PilotInput | null>, secs: number) => {
  const ev = [];
  for (let t = 0; t < secs; t += 0.05) ev.push(...stepRobot(r, inputs as never, 0.05));
  return ev;
};

describe('stepRobot', () => {
  it('腳：W 往正前方走、A 往左轉；沒人駕駛腳就停住', () => {
    const r = newRobot(0, 0, 0);
    run(r, all({ fw: 1 }), 1);
    expect(r.z).toBeCloseTo(ROBOT_WALK, 0);
    expect(Math.abs(r.x)).toBeLessThan(1e-6);
    run(r, all({ st: 1 }), 1);
    expect(r.heading).toBeGreaterThan(0.5);
    const z = r.z;
    run(r, { head: NO_INPUT, arms: NO_INPUT, legs: null }, 1);
    expect(r.z).toBe(z);
  });

  it('手：出拳在 PUNCH_HIT 命中一次、打在瞄準方向前方；蓄滿是重拳、範圍大；冷卻中不能連出', () => {
    const r = newRobot(0, 0, 0);
    const ev = run(r, all({ punch: 1, side: -1, charge: CHARGE_FULL, yaw: 0.3 }), PUNCH_HIT + 0.1);
    const hits = ev.filter((e) => e.kind === 'punch');
    expect(hits).toHaveLength(1);
    const h = hits[0]!;
    expect(h.kind === 'punch' && h.heavy && h.r === PUNCH_R[1]).toBe(true);
    expect(h.kind === 'punch' && Math.atan2(h.x, h.z)).toBeCloseTo(0.3, 1);
    run(r, all({ punch: 1, side: -1, charge: CHARGE_FULL, yaw: 0.3 }), PUNCH_SECONDS);
    expect(r.punch).toBeNull();
    expect(run(r, all({ punch: 2, yaw: 0.3 }), 0.1).filter((e) => e.kind === 'punch')).toHaveLength(0); // 還在冷卻，那一拳丟掉
  });

  it('手砲：右鍵開一發（事件一次），冷卻內再按不算', () => {
    const r = newRobot(0, 0, 0);
    expect(run(r, all({ shot: 1 }), 0.2).filter((e) => e.kind === 'cannon')).toHaveLength(1);
    expect(run(r, all({ shot: 2 }), 0.2).filter((e) => e.kind === 'cannon')).toHaveLength(0);
    run(r, all({ shot: 2 }), 1.1); // 等冷卻
    expect(run(r, all({ shot: 3 }), 0.2).filter((e) => e.kind === 'cannon')).toHaveLength(1);
  });

  it('頭瞄得再偏，拳頭最多偏離正前方約 60 度', () => {
    expect(aimOf({ heading: 0, yaw: 2.5 })).toBeCloseTo(1.05);
  });

  it('頭只能往左右轉 NECK（相對身體），身體轉身頭跟著轉', () => {
    const r = newRobot(0, 0, 0);
    run(r, all({ yaw: 3 }), 0.1);
    expect(r.yaw).toBeCloseTo(NECK);
    run(r, { head: { ...NO_INPUT, yaw: 3 }, arms: NO_INPUT, legs: { ...NO_INPUT, st: 1 } }, 1);
    expect(r.yaw - r.heading).toBeCloseTo(NECK);
  });

  it('跺地：踩下那一刻一次震波，冷卻內再按不算', () => {
    const r = newRobot(0, 0, 0);
    expect(run(r, all({ stomp: 1 }), STOMP_SECONDS).filter((e) => e.kind === 'stomp')).toHaveLength(1);
    expect(run(r, all({ stomp: 2 }), STOMP_COOLDOWN - STOMP_SECONDS - 0.5).filter((e) => e.kind === 'stomp')).toHaveLength(0);
  });

  it('必殺技：能量滿而且有人駕駛的部位都在 2 秒內按 F 才發射；有人沒按就不發；發射後能量歸零', () => {
    const r = newRobot(0, 0, 0);
    r.energy = 1;
    expect(run(r, { head: { ...NO_INPUT, f: 1 }, arms: { ...NO_INPUT, f: 1 }, legs: NO_INPUT }, 0.5).some((e) => e.kind === 'beam')).toBe(false);
    run(r, { head: { ...NO_INPUT, f: 1 }, arms: { ...NO_INPUT, f: 1 }, legs: NO_INPUT }, F_WINDOW + 0.5);
    expect(run(r, { head: { ...NO_INPUT, f: 1 }, arms: { ...NO_INPUT, f: 1 }, legs: { ...NO_INPUT, f: 1 } }, 0.2).some((e) => e.kind === 'beam')).toBe(false); // 前兩人按太久了
    expect(run(r, { head: { ...NO_INPUT, f: 2 }, arms: { ...NO_INPUT, f: 2 }, legs: { ...NO_INPUT, f: 1 } }, 0.2).some((e) => e.kind === 'beam')).toBe(true);
    expect(r.energy).toBeLessThan(0.01);
    expect(r.beam).toBeGreaterThan(BEAM_SECONDS - 0.3);
  });

  it('沒人駕駛的部位不用按 F（離線的人）；能量不滿按了也不發', () => {
    const r = newRobot(0, 0, 0);
    expect(run(r, { head: { ...NO_INPUT, f: 1 }, arms: null, legs: null }, 0.2).some((e) => e.kind === 'beam')).toBe(false);
    r.energy = 1;
    expect(run(r, { head: { ...NO_INPUT, f: 2 }, arms: null, legs: null }, 0.2).some((e) => e.kind === 'beam')).toBe(true);
  });
});

describe('線上格式', () => {
  it('操作打包拆開一樣；壞資料不收', () => {
    const i: PilotInput = { fw: 1, st: -0.5, run: true, stomp: 3, punch: 7, shot: 2, side: -1, charge: 1.2, hold: 1, f: 2, yaw: 1.5, pitch: -0.3 };
    expect(parseInput(packInput('arms', i))).toEqual({ role: 'arms', input: i });
    expect(parseInput([9, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0])).toBeNull();
    expect(parseInput([0, 5, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0])).toBeNull();
    expect(parseInput([0, 0, 0, 0, -1, 0, 1, 0, 0, 0, 0, 0, 0])).toBeNull();
    expect(parseInput([0, 0, 0, 0, 0, 0, 1, 99, 0, 0, 0, 0, 0])).toBeNull();
    expect(parseInput('x')).toBeNull();
  });
  it('機器人狀態打包拆開位置、血、出拳一致；壞資料不收', () => {
    const r = newRobot(12, -8, 1);
    r.punch = { side: -1, t: 0.2, charge: 0.5 };
    r.fAt.arms = 0;
    const v = parseRobot(packRobot(r))!;
    expect([v.x, v.z, v.heading, v.punch?.side, v.f.arms, v.f.head]).toEqual([12, -8, 1, -1, true, false]);
    expect(parseRobot([...packRobot(r).slice(0, 17)])).toBeNull();
    const bad = packRobot(r);
    bad[5] = 99999;
    expect(parseRobot(bad)).toBeNull();
  });
});

describe('beamHitsRobot', () => {
  it('光束穿過機器人身體才算，從旁邊擦過不算', () => {
    expect(beamHitsRobot({ x: 0, z: 0 }, 0, { x: -30, y: 6, z: 0 }, { x: 30, y: 6, z: 0 })).toBe(true);
    expect(beamHitsRobot({ x: 0, z: 0 }, 0, { x: -30, y: 6, z: 8 }, { x: 30, y: 6, z: 8 })).toBe(false);
    expect(beamHitsRobot({ x: 0, z: 0 }, 0, { x: -30, y: 14, z: -10 }, { x: -2, y: 4, z: -1 })).toBe(true); // 終點打在腳邊
  });
});
