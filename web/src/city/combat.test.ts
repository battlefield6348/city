import { describe, expect, it } from 'vitest';

import type { IssueSummary } from '@/api/issues';
import { MAX_HP, PICK_RANGE, SPOT_GAP, rayBox, rayCar, rayGround, PUNCH_RANGE, WEAPONS, allowHit, gunSpots, hurt, nearSpot, parseHits, parsePickups, punchTarget, regen, reload, reloadPose, carTire, parseTires, shotTarget, wheelSlot, blastTargets, parseBooms, parseLoadout, DEFAULT_LOADOUT, isGun, isExplosive } from './combat';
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
    expect(parseHits({ hit: [{ to: 7, w: 'punch' }, { to: 8, w: 'punch' }] }, 7)).toEqual(['punch']);
    expect(parseHits({ hit: [{ to: 7, w: 'laser' }, { to: '7', w: 'punch' }] }, 7)).toEqual([]);
    expect(parseHits({}, 7)).toEqual([]);
    expect(parseHits({ hit: 'x' }, 7)).toEqual([]);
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

describe('gunSpots（藏槍點）', () => {
  it('手槍最多、步槍其次、狙擊槍最少，彼此相隔至少 SPOT_GAP（不會走幾步就撿到下一把）', () => {
    for (const n of [4, 12, 25, 40]) {
      const spots = gunSpots(city(n));
      const count = (g: string) => spots.filter((s) => s.gun === g).length;
      expect(count('pistol')).toBeGreaterThanOrEqual(count('rifle'));
      expect(count('rifle')).toBeGreaterThanOrEqual(count('sniper'));
      if (spots.length >= 3) expect(count('sniper')).toBe(1);
      if (spots.length >= 4) expect(count('rocket')).toBe(1);
      for (const a of spots) for (const b of spots) if (a !== b) expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeGreaterThanOrEqual(SPOT_GAP);
    }
  });

  it('同佈局同結果，3～9 個，五種都有（點夠多時）', () => {
    const layout = city(12);
    const spots = gunSpots(layout);
    expect(gunSpots(layout)).toEqual(spots);
    expect(spots.length).toBeGreaterThanOrEqual(3);
    expect(spots.length).toBeLessThanOrEqual(9);
    const kinds = ['pistol', 'rifle', 'sniper', 'rocket', 'grenade'].slice(0, spots.length >= 6 ? 5 : 4);
    expect(new Set(spots.map((s) => s.gun))).toEqual(new Set(kinds));
  });

  it('藏在建築背面（門的反方向）、在街區裡、沒被建築或物體擋住', () => {
    for (const n of [4, 12, 25]) {
      const layout = city(n);
      const boxes = [...blockers(layout, 0), ...propBlockers(layout, 0)];
      for (const s of gunSpots(layout)) {
        expect(boxes.some((b) => s.x > b.minX && s.x < b.maxX && s.z > b.minZ && s.z < b.maxZ)).toBe(false);
        const d = layout.districts.find((d) => s.x > d.x && s.x < d.x + d.width && s.z > d.z && s.z < d.z + d.depth);
        expect(d).toBeTruthy();
        // 最近的建築：點在它門的反方向那側
        const b = layout.buildings.filter((b) => b.floors > 0).sort((p, q) => Math.hypot(p.x - s.x, p.z - s.z) - Math.hypot(q.x - s.x, q.z - s.z))[0]!;
        const door = DOOR_DIR[doorSide(b, layout.districts.find((x) => x.key === b.districtKey)!)];
        expect((s.x - b.x) * door.x + (s.z - b.z) * door.z).toBeLessThan(0);
      }
    }
  });
});

describe('撿槍', () => {
  const spots = [{ x: 0, z: 0, gun: 'pistol' as const }, { x: 5, z: 0, gun: 'rifle' as const }];

  it('走到 PICK_RANGE 內、還沒被撿走的才撿得到', () => {
    expect(nearSpot({ x: 0.2, z: 0 }, spots, () => true)).toBe(0);
    expect(nearSpot({ x: PICK_RANGE + 0.1, z: 0 }, spots, () => true)).toBeNull();
    expect(nearSpot({ x: 0.2, z: 0 }, spots, (i) => i !== 0)).toBeNull();
  });

  it('主機送的被撿走清單（不可信）：編號超出範圍、數字壞掉的不收', () => {
    expect(parsePickups({ gp: [[1, 1700000060, 7]] }, 2)).toEqual(new Map([[1, { until: 1700000060, by: 7 }]]));
    expect(parsePickups({ gp: [[2, 1, 7], [0, 'x', 7], [0, 1, 1.5]] }, 2)).toEqual(new Map());
    expect(parsePickups({}, 2)).toBeNull();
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
    expect(parseHits({ hit: [{ to: 1, w: 'sniper' }] }, 1)).toEqual(['sniper']);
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

  it('wheelSlot：選盤上滑鼠往哪個方向（七格從正上方順時針：拳頭、小刀、手槍、步槍、狙擊槍、火箭筒、手榴彈），太近中心不算', () => {
    const at = (deg: number) => wheelSlot(50 * Math.sin((deg * Math.PI) / 180), -50 * Math.cos((deg * Math.PI) / 180));
    const step = 360 / 7;
    expect([0, 1, 2, 3, 4, 5, 6].map((i) => at(i * step))).toEqual(['punch', 'knife', 'pistol', 'rifle', 'sniper', 'rocket', 'grenade']);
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

describe('reload（換彈匣）', () => {
  it('從備彈補到彈匣滿，備彈不夠就全補進去', () => {
    expect(reload('pistol', 3, 24)).toEqual([12, 15]);
    expect(reload('rifle', 0, 10)).toEqual([10, 0]);
    expect(reload('sniper', 5, 5)).toEqual([5, 5]);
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

describe('parseLoadout（city-config.json 的基礎配備）', () => {
  it('照設定發，彈匣夾到彈匣大小，不認得的槍、0 發的跳過', () => {
    expect(parseLoadout({ starter: { weapon: 'sniper', guns: { sniper: { ammo: 99, reserve: 10 }, pistol: { ammo: 0, reserve: 0 }, bazooka: { ammo: 1 } } } }))
      .toEqual({ weapon: 'sniper', guns: { sniper: { ammo: 5, reserve: 10 } } });
  });
  it('手上那把沒發就拿第一把；空的就拳頭；壞掉用預設', () => {
    expect(parseLoadout({ starter: { weapon: 'rocket', guns: { rifle: { ammo: 10, reserve: 0 } } } }).weapon).toBe('rifle');
    expect(parseLoadout({ starter: { guns: {} } })).toEqual({ weapon: 'punch', guns: {} });
    expect(parseLoadout(null)).toBe(DEFAULT_LOADOUT);
    expect(parseLoadout({ starter: 'x' })).toBe(DEFAULT_LOADOUT);
  });
});

describe('小刀與手榴彈（S35）', () => {
  it('小刀是近戰、比拳頭痛也打得遠一點；手榴彈是會爆炸的「槍」', () => {
    expect(isGun('knife')).toBe(false);
    expect(isGun('punch')).toBe(false);
    expect(isGun('grenade')).toBe(true);
    expect(isExplosive('grenade') && isExplosive('rocket') && !isExplosive('sniper')).toBe(true);
    expect(WEAPONS.knife.damage).toBeGreaterThan(WEAPONS.punch.damage);
    const other = [{ id: 1, x: 0, z: 0.6 }];
    expect(punchTarget({ x: 0, z: 0 }, { x: 0, z: 1 }, other)).toBeNull();
    expect(punchTarget({ x: 0, z: 0 }, { x: 0, z: 1 }, other, WEAPONS.knife.range)).toBe(1);
  });
  it('設定檔可以手上拿小刀', () => {
    expect(parseLoadout({ starter: { weapon: 'knife', guns: { grenade: { ammo: 1, reserve: 4 } } } })).toEqual({ weapon: 'knife', guns: { grenade: { ammo: 1, reserve: 4 } } });
  });
});
