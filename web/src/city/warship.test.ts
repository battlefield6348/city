import { describe, expect, it } from 'vitest';
import type { BoatEnv } from './boat';
import { MAX_DMG_STEP, applyRequest, centerPose, damage, DAMAGE, freshWarship, NO_REQUEST, packHost, packRequest, parseHost, parseRequest, pickHelm, RESPAWN_SECONDS, seaDamage, shipPose, stepWarship, WARSHIP, WARSHIP_HP, type WarshipState } from './warship';

const dock = { x: 10, z: 20, heading: Math.PI / 2 };
const env: BoatEnv = { boxes: [], bounds: { minX: -1e4, maxX: 1e4, minZ: -1e4, maxZ: 1e4 }, others: [], afloat: (p) => p };
const last0 = { fire: 0, load: 0, eject: 0, sig: 0, dmg: 0 };

describe('會開的軍艦（S147）', () => {
  it('船身中心與模型原點互換一致', () => {
    const c = centerPose(dock);
    const s = shipPose(c);
    expect(s.x).toBeCloseTo(dock.x);
    expect(s.z).toBeCloseTo(dock.z);
    expect(Math.cos(s.heading - dock.heading)).toBeCloseTo(1);
  });
  it('停在碼頭：沒推油門不動；有人掌舵推油門就離開碼頭；放掉油門回到停靠位置附近就吸回去停好', () => {
    let w = freshWarship(dock);
    expect(stepWarship(w, { throttle: 0, steer: 0 }, 1, env, dock).docked).toBe(true);
    w = { ...w, helm: 1 };
    for (let i = 0; i < 60; i++) w = stepWarship(w, { throttle: 1, steer: 0 }, 0.1, env, dock);
    expect(w.docked).toBe(false);
    expect(Math.hypot(w.x - centerPose(dock).x, w.z - centerPose(dock).z)).toBeGreaterThan(1);
    // 拉回停靠位置、慢下來
    const home = centerPose(dock);
    w = stepWarship({ ...w, x: home.x + 0.5, z: home.z, heading: home.heading, speed: 0.1 }, { throttle: 0, steer: 0 }, 0.1, env, dock);
    expect(w.docked).toBe(true);
  });
  it('沒人掌舵：放掉油門慢慢漂（速度變小）', () => {
    let w: WarshipState = { ...freshWarship(dock), docked: false, speed: 3, helm: null };
    const v0 = w.speed;
    for (let i = 0; i < 20; i++) w = stepWarship(w, { throttle: 1, steer: 0 }, 0.1, env, dock);
    expect(w.speed).toBeLessThan(v0);
  });
  it('砲膛只放 1 發：開火後空了、留彈殼；有彈殼裝不進去，退了才裝得進；同一個流水號只算一次', () => {
    let w = freshWarship(dock);
    expect(w.ammo).toBe(1);
    let r = applyRequest(w, 2, { ...NO_REQUEST, fire: 1 }, last0);
    expect(r.w.ammo).toBe(0);
    expect(r.w.casing).toBe(true);
    r = applyRequest(r.w, 2, { ...NO_REQUEST, fire: 1 }, r.last);
    expect(r.w.ammo).toBe(0);
    r = applyRequest(r.w, 3, { ...NO_REQUEST, fire: 1, load: 1 }, r.last);
    expect(r.w.ammo).toBe(0); // 還有彈殼
    r = applyRequest(r.w, 3, { ...NO_REQUEST, fire: 1, load: 1, eject: 1 }, r.last);
    expect(r.w.casing).toBe(false);
    r = applyRequest(r.w, 3, { ...NO_REQUEST, fire: 1, load: 2, eject: 1 }, r.last);
    expect(r.w.ammo).toBe(1);
    w = r.w;
    r = applyRequest(w, 3, { ...NO_REQUEST, fire: 1, load: 2, eject: 1, sig: 4, sigKind: 'ready' }, r.last);
    expect(r.w.signals[r.w.signals.length - 1]).toEqual({ seq: 1, kind: 'ready', from: 3 });
  });
  it('掌舵：原本的還要就留著，不然給編號最小的', () => {
    const w = { ...freshWarship(dock), helm: 5 };
    expect(pickHelm(w, [3, 5])).toBe(5);
    expect(pickHelm(w, [3, 4])).toBe(3);
    expect(pickHelm(w, [])).toBeNull();
  });
  it('海怪打到扣血；歸零沉船、RESPAWN 秒後碼頭換新的', () => {
    let w = { ...freshWarship(dock), docked: false };
    expect(seaDamage(w, { kind: 'shell', x: w.x + 1, z: w.z, monster: 'leviathan' }, false)).toBe(DAMAGE.shell);
    expect(seaDamage(w, { kind: 'shell', x: w.x + 1, z: w.z }, false)).toBe(DAMAGE.navyShell); // 海軍的（沒帶 monster）減半
    expect(seaDamage(w, { kind: 'shell', x: w.x + 1, z: w.z, monster: 'kraken', bat: true }, false)).toBe(DAMAGE.bat); // 怪蝠撞上
    expect(seaDamage(w, { kind: 'shell', x: w.x + 100, z: w.z }, false)).toBe(0);
    // 落在船旁（側面外 3）不算：命中照船身長方形，不是船身半長當半徑的圓
    const side = { x: w.x + Math.cos(w.heading) * (WARSHIP.body.w + 3), z: w.z - Math.sin(w.heading) * (WARSHIP.body.w + 3) };
    expect(seaDamage(w, { kind: 'shell', ...side, monster: 'leviathan' }, false)).toBe(0);
    expect(seaDamage(w, { kind: 'grab', x: w.x, z: w.z }, false)).toBe(0); // 抓的不是船上的人
    w = damage(w, WARSHIP_HP);
    expect(w.sunk).toBe(RESPAWN_SECONDS);
    expect(w.helm).toBeNull();
    w = stepWarship(w, { throttle: 0, steer: 0 }, RESPAWN_SECONDS + 1, env, dock);
    expect(w.sunk).toBeNull();
    expect(w.hp).toBe(WARSHIP_HP);
    expect(w.docked).toBe(true);
  });
  it('線上格式：打包拆開一樣；壞資料不收', () => {
    const w = { ...freshWarship(dock), helm: 2, signals: [{ seq: 1, kind: 'need' as const, from: 2 }], sigSeq: 1 };
    const back = parseHost(JSON.parse(JSON.stringify(packHost(w))))!;
    expect(back.helm).toBe(2);
    expect(back.signals).toEqual(w.signals);
    expect(back.x).toBeCloseTo(w.x, 1);
    expect(parseHost([1, 2, 3])).toBeNull();
    expect(parseHost([...packHost(w).slice(0, 11), [[1, 9, 2]], 0])).toBeNull();
    expect(parseHost({ ...[] })).toBeNull();
    const q = { ...NO_REQUEST, helm: true, throttle: 1, steer: -1, fire: 3, eject: 2, sig: 2, sigKind: 'ready' as const, act: 'load' as const, prog: 0.6, aimH: -2.5, aimE: 32.5, aimD: 85 };
    expect(parseRequest(packRequest(q))).toEqual(q);
    // 舊版 11 欄（沒有瞄準）、13 欄（沒有防空距離）照收、缺的當 0；長度不對的不收
    expect(parseRequest(packRequest(q).slice(0, 11))).toEqual({ ...q, aimH: 0, aimE: 0, aimD: 0 });
    expect(parseRequest(packRequest(q).slice(0, 13))).toEqual({ ...q, aimD: 0 });
    expect(parseRequest(packRequest(q).slice(0, 12))).toBeNull();
    expect(parseRequest([1, 'x', 0, 0, 0, 0, 0, 0, 0, 0])).toBeNull();
    expect(parseRequest([1, 0, 0, 0, 0, 0, 0, 0, 9, 0])).toBeNull(); // 動作不認得
  });
  it('玩家打軍艦：主機照累計值增加的量扣，一則有上限，舊版沒有 dmg 欄當 0（2026-11-17）', () => {
    const w = freshWarship(dock);
    const a = applyRequest(w, 1, { ...NO_REQUEST, dmg: 30 }, last0);
    expect(a.w.hp).toBe(WARSHIP_HP - 30);
    const b = applyRequest(a.w, 1, { ...NO_REQUEST, dmg: 30 }, a.last); // 同一個累計值不重扣
    expect(b.w.hp).toBe(WARSHIP_HP - 30);
    const c = applyRequest(b.w, 1, { ...NO_REQUEST, dmg: 1000 }, b.last);
    expect(c.w.hp).toBe(WARSHIP_HP - 30 - MAX_DMG_STEP);
    expect(parseRequest(packRequest({ ...NO_REQUEST, dmg: 12.4 }))?.dmg).toBe(12);
    expect(parseRequest(packRequest(NO_REQUEST).slice(0, 10))?.dmg).toBe(0);
  });
});
