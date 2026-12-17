import { describe, expect, it } from 'vitest';

import type { IssueSummary } from '@/api/issues';
import { MAX_HP, PICK_RANGE, rayBox, rayCar, rayGround, PUNCH_RANGE, WEAPONS, allowHit, hurt, parseHits, punchTarget, regen, reloadPose, carTire, parseTires, shotTarget, wheelSlot, wheelSlots, blastTargets, parseBooms, parseShots, capShots, isGun, isExplosive, breaksVehicles, MAG, wearDown, VEHICLE_HP, WEAR_RESET, type Wear } from './combat';
import { layoutCity } from './layout';
import { DOOR_DIR, doorSide } from './model';
import { blockers, propBlockers } from './walk';

function city(n: number) {
  const list: IssueSummary[] = [];
  const add = (key: string, type: IssueSummary['type'], parent: string | null) =>
    list.push({
      key, type, status: 'done', priority: 'medium', summary: key, parent_key: parent, assignee_id: null, reporter_id: null,
      labels: [], due_date: null, sprint_id: null, story_points: null, children_total: 0, children_done: 0,
      created_at: '2026-10-01T00:00:00Z', updated_at: '2026-10-01T00:00:00Z', deleted_at: null
    });
  for (let e = 1; e <= 4; e++) {
    add(`IINI-${e}`, 'epic', null);
    for (let i = 0; i < n; i++) add(`IINI-${e}0${i}`, 'story', `IINI-${e}`);
  }
  return layoutCity(list);
}

describe('血量', () => {
  it('拳頭一拳 20，5 拳倒地（到 0 為止）', () => {
    let hp = MAX_HP;
    for (let i = 0; i < 4; i++) hp = hurt(hp, 'punch');
    expect(hp).toBe(20);
    expect(hurt(hp, 'punch')).toBe(0);
    expect(hurt(0, 'punch')).toBe(0);
  });

  it('5 秒沒受傷後慢慢回血，回到滿為止', () => {
    expect(regen(40, 3, 1)).toBe(40);
    expect(regen(40, 6, 1)).toBe(50);
    expect(regen(95, 10, 1)).toBe(MAX_HP);
    expect(regen(0, 10, 1)).toBe(0); // 倒地了不回
  });
});

describe('punchTarget', () => {
  const me = { x: 0, z: 0 };
  const facing = { x: 0, z: 1 };

  it('打面前範圍內最近的那個人', () => {
    const others = [
      { id: 1, x: 0, z: PUNCH_RANGE * 0.9 },
      { id: 2, x: 0.1, z: PUNCH_RANGE * 0.5 }
    ];
    expect(punchTarget(me, facing, others)).toBe(2);
  });

  it('背後、太遠、側邊超過 60 度的打不到', () => {
    expect(punchTarget(me, facing, [{ id: 1, x: 0, z: -0.3 }])).toBeNull();
    expect(punchTarget(me, facing, [{ id: 1, x: 0, z: PUNCH_RANGE + 0.1 }])).toBeNull();
    expect(punchTarget(me, facing, [{ id: 1, x: 0.4, z: 0.1 }])).toBeNull();
    expect(punchTarget(me, facing, [])).toBeNull();
  });
});

describe('parseHits（別人送的打擊，不可信）', () => {
  it('只收打給自己的、武器認得的', () => {
    expect(parseHits({ hit: [{ to: 7, w: 'punch' }, { to: 8, w: 'punch' }] }, 7)).toEqual([{ w: 'punch', cop: false }]);
    expect(parseHits({ hit: [{ to: 7, w: 'laser' }, { to: '7', w: 'punch' }] }, 7)).toEqual([]);
    expect(parseHits({}, 7)).toEqual([]);
    expect(parseHits({ hit: 'x' }, 7)).toEqual([]);
    // 警用直升機的飛彈（S73）：帶 cop，只認爆炸物（不能拿 cop 讓手槍的擊殺變成沒兇手）
    expect(parseHits({ hit: [{ to: 7, w: 'rocket', cop: 1 }, { to: 7, w: 'pistol', cop: 1 }] }, 7)).toEqual([{ w: 'rocket', cop: true }, { w: 'pistol', cop: false }]);
    // 一則最多收 4 個
    expect(parseHits({ hit: Array(10).fill({ to: 7, w: 'punch' }) }, 7)).toHaveLength(4);
  });
});

describe('allowHit（出手頻率上限）', () => {
  it('同一人同一種武器：一口氣最多 2 下，之後照冷卻時間補回（同一則訊息裡的兩發步槍、網路抖動擠在一起的兩則都不丟）', () => {
    const cd = WEAPONS.rifle.cooldown;
    let b = allowHit(undefined, 10, 'rifle');
    expect(b.ok).toBe(true);
    b = allowHit(b.budget, 10, 'rifle');
    expect(b.ok).toBe(true);
    b = allowHit(b.budget, 10, 'rifle');
    expect(b.ok).toBe(false);
    b = allowHit(b.budget, 10 + cd, 'rifle');
    expect(b.ok).toBe(true);
    // 一直照冷卻打都收得到
    let budget = allowHit(undefined, 0, 'punch').budget;
    for (let t = 1; t <= 10; t++) {
      const r = allowHit(budget, t * WEAPONS.punch.cooldown, 'punch');
      expect(r.ok).toBe(true);
      budget = r.budget;
    }
  });
});

describe('槍（S35-3）', () => {
  it('手槍 3 槍、步槍 4 槍、狙擊槍 1 槍倒地', () => {
    const shots = (w: 'pistol' | 'rifle' | 'sniper') => {
      let hp = MAX_HP;
      let n = 0;
      while (hp > 0) [hp, n] = [hurt(hp, w), n + 1];
      return n;
    };
    expect(shots('pistol')).toBe(3);
    expect(shots('rifle')).toBe(4);
    expect(shots('sniper')).toBe(1);
    expect(parseHits({ hit: [{ to: 1, w: 'sniper' }] }, 1)).toEqual([{ w: 'sniper', cop: false }]);
  });

  it('shotTarget：射線打到最近的人（身體是站著的圓柱），被牆擋住、超出射程、偏太多都打不到', () => {
    const eye = { x: 0, y: 0.43, z: 0 };
    const forward = { x: 0, y: 0, z: 1 };
    const people = [{ id: 1, x: 0, y: 0, z: 10 }, { id: 2, x: 0.05, y: 0, z: 5 }];
    expect(shotTarget(eye, forward, people, 30, Infinity)).toBe(2);
    expect(shotTarget(eye, forward, people, 30, 4)).toBeNull(); // 牆在 4
    expect(shotTarget(eye, forward, people, 3, Infinity)).toBeNull(); // 射程 3
    expect(shotTarget(eye, forward, [{ id: 1, x: 0.5, y: 0, z: 5 }], 30, Infinity)).toBeNull(); // 偏 0.5
    // 往上打從頭上飛過去
    const up = { x: 0, y: 0.2, z: 0.98 };
    expect(shotTarget(eye, up, [{ id: 1, x: 0, y: 0, z: 10 }], 30, Infinity)).toBeNull();
    expect(shotTarget(eye, forward, [{ id: 1, x: 0, y: 0, z: -5 }], 30, Infinity)).toBeNull(); // 背後
  });

  it('wheelSlot：選盤上滑鼠往哪個方向（八格從正上方順時針：拳頭、小刀、手槍、步槍、火神機砲、狙擊槍、火箭筒、手榴彈），太近中心不算', () => {
    const at = (deg: number) => wheelSlot(50 * Math.sin((deg * Math.PI) / 180), -50 * Math.cos((deg * Math.PI) / 180));
    const step = 360 / 8;
    expect([0, 1, 2, 3, 4, 5, 6, 7].map((i) => at(i * step))).toEqual(['punch', 'knife', 'pistol', 'rifle', 'minigun', 'sniper', 'rocket', 'grenade']);
    expect(at(355)).toBe('punch');
    expect(wheelSlot(3, 3)).toBeNull();
  });
});

describe('射線打到什麼（S35 射擊回饋）', () => {
  const eye = { x: 0, y: 0.43, z: 0 };
  const forward = { x: 0, y: 0, z: 1 };

  it('rayBox：碰到方盒（地面到 top 高）回距離與那一面朝外的方向，太高、背後、旁邊回 null', () => {
    const box = { minX: -1, maxX: 1, minZ: 4, maxZ: 6 };
    expect(rayBox(eye, forward, box, 1)).toEqual({ dist: 4, normal: { x: 0, y: 0, z: -1 } });
    expect(rayBox(eye, forward, box, 0.3)).toBeNull(); // 方盒比眼睛矮
    expect(rayBox(eye, { x: 0, y: 0, z: -1 }, box, 1)).toBeNull();
    expect(rayBox(eye, forward, { minX: 2, maxX: 3, minZ: 4, maxZ: 6 }, 1)).toBeNull();
    // 從側面打到
    const side = rayBox({ x: -5, y: 0.2, z: 5 }, { x: 1, y: 0, z: 0 }, box, 1)!;
    expect(side.dist).toBeCloseTo(4);
    expect(side.normal).toEqual({ x: -1, y: 0, z: 0 });
  });

  it('rayCar：車身是旋轉的長方體（長 1.2、寬 0.6、高約 0.4）', () => {
    // 車在前方 5、車頭朝 +x（橫在路上）：車身沿 z 只有 0.6 寬
    const car = { x: 0, z: 5, heading: Math.PI / 2 };
    expect(rayCar({ x: 0, y: 0.2, z: 0 }, forward, car)).toBeCloseTo(4.7);
    // 車頭朝 +z：沿 z 是 1.2 長
    expect(rayCar({ x: 0, y: 0.2, z: 0 }, forward, { x: 0, z: 5, heading: 0 })).toBeCloseTo(4.4);
    expect(rayCar(eye, forward, car)).toBeNull(); // 從車頂上飛過去
  });

  it('rayGround：往下打碰到地面的距離，水平或往上回 null', () => {
    expect(rayGround(eye, { x: 0, y: -0.43, z: 1 })).toBeCloseTo(Math.hypot(1, 0.43));
    expect(rayGround(eye, forward)).toBeNull();
    expect(rayGround(eye, { x: 0, y: 0.1, z: 1 })).toBeNull();
  });
});

describe('爆胎（S35）', () => {
  const car = { x: 0, z: 0, heading: 0 }; // 車頭 +z、左邊 +x
  const shot = (x: number, z: number, y: number) => carTire({ x, y, z: -5 }, { x: 0, y: 0, z: 1 }, z + 5, car);
  it('carTire：打在車身低處、前後輪的位置才算輪胎', () => {
    expect(shot(0.2, 0.4, 0.05)).toBe(1); // 左前
    expect(shot(-0.2, 0.4, 0.05)).toBe(2); // 右前
    expect(shot(0.2, -0.4, 0.05)).toBe(4); // 左後
    expect(shot(-0.2, -0.4, 0.05)).toBe(8); // 右後
    expect(shot(0.2, 0.4, 0.3)).toBe(0); // 太高是車門
    expect(shot(0.2, 0, 0.05)).toBe(0); // 兩輪中間
  });
  it('parseTires：只收打給自己、位元合法的', () => {
    expect(parseTires({ hit: [{ to: 7, w: 'pistol', t: 1 }, { to: 7, w: 'rifle', t: 8 }, { to: 3, w: 'rifle', t: 2 }, { to: 7, w: 'rifle', t: 16 }] }, 7)).toBe(9);
    expect(parseHits({ hit: [{ to: 7, w: 'pistol', t: 1 }] }, 7)).toEqual([]);
  });
});

describe('reloadPose（換彈匣動畫）', () => {
  it('頭尾槍是正的、彈匣在槍裡；中間翻最多、彈匣不見', () => {
    expect(reloadPose(0)).toEqual({ tilt: 0, mag: 0, magVisible: true });
    expect(reloadPose(1).mag).toBe(0);
    expect(reloadPose(1).tilt).toBeCloseTo(0);
    expect(reloadPose(0.5)).toEqual({ tilt: 1, mag: 1, magVisible: false });
    expect(reloadPose(0.3).mag).toBeGreaterThan(0);
    expect(reloadPose(0.7).mag).toBeGreaterThan(0);
  });
});

describe('blastTargets（火箭爆炸）', () => {
  it('爆炸半徑內的人都算，外面的不算', () => {
    expect(blastTargets({ x: 0, z: 0 }, [{ id: 1, x: 0.5, z: 0 }, { id: 2, x: 0, z: -0.79 }, { id: 3, x: 0.9, z: 0 }])).toEqual([1, 2]);
  });
});

describe('parseBooms', () => {
  it('收合法的爆炸位置，壞的跳過，沒有回空', () => {
    expect(parseBooms({ bm: [[1, 0.2, -3], [1, 'x', 2], [1, 2], [Infinity, 0, 0]] })).toEqual([{ x: 1, y: 0.2, z: -3 }]);
    expect(parseBooms({})).toEqual([]);
  });
});

describe('小刀與手榴彈（S35）', () => {
  it('小刀是近戰、比拳頭痛也打得遠一點；手榴彈是會爆炸的「槍」', () => {
    expect(isGun('knife')).toBe(false);
    expect(isGun('punch')).toBe(false);
    expect(isGun('grenade')).toBe(true);
    expect(isExplosive('grenade') && isExplosive('rocket') && !isExplosive('sniper')).toBe(true);
    // 火神機砲（S74）：不是爆炸物，但子彈打得爛載具；沒有彈匣
    expect(isExplosive('minigun')).toBe(false);
    expect(breaksVehicles('minigun') && breaksVehicles('rocket') && !breaksVehicles('rifle')).toBe(true);
    expect(MAG.minigun).toBe(Infinity);
    expect(WEAPONS.knife.damage).toBeGreaterThan(WEAPONS.punch.damage);
    const other = [{ id: 1, x: 0, z: 0.6 }];
    expect(punchTarget({ x: 0, z: 0 }, { x: 0, z: 1 }, other)).toBeNull();
    expect(punchTarget({ x: 0, z: 0 }, { x: 0, z: 1 }, other, WEAPONS.knife.range)).toBe(1);
  });
});

describe('parseShots（別人的火箭、手榴彈彈道，S35）', () => {
  it('收合法的，壞的跳過', () => {
    expect(parseShots({ sh: [[0, 1, 2, 3, 4, 5, 6], [1, 0, 1, 0, 3, 1.5, 4], [2, 0, 0, 0, 7, 8, 9], [4, 0, 0, 0, 0, 0, 0], [1, 0, 0, 0, 99, 0, 0], [0, 1, 2]] })).toEqual([
      { kind: 'rocket', from: { x: 1, y: 2, z: 3 }, to: { x: 4, y: 5, z: 6 } },
      { kind: 'grenade', from: { x: 0, y: 1, z: 0 }, vel: { x: 3, y: 1.5, z: 4 } },
      { kind: 'shell', from: { x: 0, y: 0, z: 0 }, to: { x: 7, y: 8, z: 9 } } // 坦克砲彈（S128）
    ]);
    expect(parseShots(null)).toEqual([]);
  });

  it('子彈曳光彈（S206）是種類 3：起點、終點', () => {
    expect(parseShots({ sh: [[3, 1, 2, 3, 4, 5, 6]] })).toEqual([{ kind: 'bullet', from: { x: 1, y: 2, z: 3 }, to: { x: 4, y: 5, z: 6 } }]);
  });

  it('capShots：火箭手榴彈先送，子彈只用剩下的名額', () => {
    const b = (i: number): [3, number, number, number, number, number, number] => [3, i, 0, 0, 0, 0, 0];
    const out = capShots([b(1), b(2), b(3), [0, 9, 9, 9, 9, 9, 9], b(4), [1, 8, 8, 8, 1, 1, 1]]);
    expect(out.map((s) => s[0])).toEqual([0, 1, 3, 3]);
    expect(out[2]![1]).toBe(1); // 子彈照原本順序
  });
});

describe('wearDown', () => {
  it('火神機砲連打車 10 發才爆、停太久歸零、各台分開算', () => {
    const wear: Wear = new Map();
    const shots = (key: string, n: number, t: number) => Array.from({ length: n }, (_, i) => wearDown(wear, key, VEHICLE_HP.car, WEAPONS.minigun.damage, t + i * 0.05));
    expect(shots('a', 9, 0).some(Boolean)).toBe(false);
    expect(shots('b', 1, 0.5)).toEqual([false]);
    expect(shots('a', 1, 0.5)).toEqual([true]);
    expect(shots('b', 1, 1 + WEAR_RESET)).toEqual([false]); // 前一發太久以前，重新算
    expect(wear.get('b')!.dmg).toBe(WEAPONS.minigun.damage);
  });
});

describe('爆炸的死法（2026-11-25）', () => {
  it('爆炸武器帶認得的 k 才收，其他武器或亂寫的不收', async () => {
    const { parseHits } = await import('./combat');
    expect(parseHits({ hit: [{ to: 1, w: 'rocket', k: 'beam' }] }, 1)).toEqual([{ w: 'rocket', cop: false, how: 'beam' }]);
    expect(parseHits({ hit: [{ to: 1, w: 'rocket', k: 'toString' }] }, 1)).toEqual([{ w: 'rocket', cop: false }]);
    expect(parseHits({ hit: [{ to: 1, w: 'pistol', k: 'titan' }] }, 1)).toEqual([{ w: 'pistol', cop: false }]);
  });
  it('擊殺通知認得新的死法', async () => {
    const { parseKill, KILL_LABELS } = await import('./kills');
    for (const how of ['beam', 'titan', 'shell', 'missile', 'blast', 'nape'] as const) {
      expect(parseKill({ kill: { w: how, b: 2 } })).toEqual({ by: 2, how });
      expect(KILL_LABELS[how]).not.toBe(KILL_LABELS.rocket);
    }
  });
  it('wheelSlots：調查兵團角色（S197）多一格立體機動裝置排在最後，九格時正上方偏左那格就是它', () => {
    expect(wheelSlots(false)).toHaveLength(8);
    const nine = wheelSlots(true);
    expect(nine).toHaveLength(9);
    expect(nine[8]).toBe('odm');
    const a = (8 / 9) * 2 * Math.PI;
    expect(wheelSlot(50 * Math.sin(a), -50 * Math.cos(a), nine)).toBe('odm');
    expect(wheelSlot(0, -50, nine)).toBe('punch');
  });
  it('wheelSlots：巨人城（S233）只有立體機動裝置，不管是不是調查兵團角色；其他城市不變', () => {
    expect(wheelSlots(false, true)).toEqual(['odm']);
    expect(wheelSlots(true, true)).toEqual(['odm']);
    expect(wheelSlot(0, -50, wheelSlots(false, true))).toBe('odm');
    expect(wheelSlots(false, false)).toEqual(wheelSlots(false));
  });
  it('wheelSlots：魔法城（S229）只有魔杖一格，往哪邊都選到它', () => {
    const one = wheelSlots(true, false, true);
    expect(one).toEqual(['pistol']);
    for (const [dx, dy] of [[0, -50], [50, 0], [0, 50], [-50, 0]] as const) expect(wheelSlot(dx, dy, one)).toBe('pistol');
  });
});

describe('parseHits 魔法傷害 d', () => {
  it('只收魔法爆炸帶的、夾在 1～武器傷害', () => {
    const one = (h: object) => parseHits({ hit: [{ to: 1, w: 'grenade', ...h }] }, 1)[0];
    expect(one({ k: 'spell-fire', d: 42 })?.damage).toBe(42);
    expect(one({ k: 'spell-lightning', d: 9999 })?.damage).toBe(WEAPONS.grenade.damage);
    expect(one({ k: 'spell-fire', d: -5 })?.damage).toBe(1);
    expect(one({ k: 'spell-fire', d: 'x' })?.damage).toBeUndefined();
    expect(one({ k: 'shell', d: 10 })?.damage).toBeUndefined();
    expect(one({ d: 10 })?.damage).toBeUndefined();
  });
});

it('直擊蓄力傷害只限魔法城，保留光彈命中掃把騎士的判定', () => {
  const hit = [{ to: 1, w: 'pistol', k: 'spell-direct', d: 900 }];
  expect(parseHits({ hit }, 1)).toEqual([{ w: 'pistol', cop: false }]);
  expect(parseHits({ hit }, 1, true)).toEqual([{ w: 'pistol', cop: false, how: 'spell-direct', damage: 100 }]);
});
