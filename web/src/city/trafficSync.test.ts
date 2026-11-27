import { describe, expect, it } from 'vitest';

import type { IssueSummary } from '@/api/issues';
import { layoutCity } from './layout';
import { addCar, carPose, createTraffic, stepTraffic } from './traffic';
import { carryLag, catchUp, LAG_TAU, lagNow, packTraffic, parseTrafficEvent, unpackTraffic } from './trafficSync';
import { ROOM_Y } from './warshipRooms';

function city() {
  const list: IssueSummary[] = [];
  const add = (key: string, type: IssueSummary['type'], parent: string | null) =>
    list.push({
      key, type, status: 'done', priority: 'medium', summary: key, parent_key: parent, assignee_id: null, reporter_id: null,
      labels: [], due_date: null, sprint_id: null, story_points: null, children_total: 0, children_done: 0,
      created_at: '2026-10-01T00:00:00Z', updated_at: '2026-10-01T00:00:00Z', deleted_at: null
    });
  for (let e = 1; e <= 4; e++) {
    add(`IINI-${e}`, 'epic', null);
    for (let i = 0; i < 3 + e * 2; i++) add(`IINI-${e}${i}`, 'story', `IINI-${e}`);
  }
  return layoutCity(list);
}

const VARIANTS = 7;
const roads = (l: ReturnType<typeof city>) => JSON.stringify(l.roads);

describe('車的編號', () => {
  it('每台車編號不同，補的車拿新的編號', () => {
    const tr = createTraffic(city(), 1, VARIANTS);
    const ids = tr.cars.map((c) => c.id);
    expect(new Set(ids).size).toBe(ids.length);
    const added = addCar(tr, 0)!;
    expect(ids).not.toContain(added.id);
  });

  it('路網變了重建車流時編號接著用（留下來的停著的車不會撞號）', () => {
    const tr = createTraffic(city(), 1, VARIANTS, 50);
    expect(Math.min(...tr.cars.map((c) => c.id!))).toBe(50);
    expect(tr.nextId).toBe(50 + tr.cars.length);
  });
});

describe('carryLag／lagNow', () => {
  it('快照把車拉回去時畫面不跳、慢慢收掉；差太遠當瞬移', () => {
    const lag = carryLag({ x: 1, z: 0, heading: 3.1 }, { x: 0.6, z: 0, heading: -3.1 }, 10)!;
    expect(lag.dx).toBeCloseTo(0.4);
    expect(Math.abs(lag.dh)).toBeLessThan(0.1); // 角度走短的那邊，不會轉一圈
    expect(lagNow(lag, 10).dx).toBeCloseTo(0.4);
    expect(lagNow(lag, 10 + LAG_TAU * 3).dx).toBeLessThan(0.03);
    expect(carryLag({ x: 10, z: 0, heading: 0 }, { x: 0, z: 0, heading: 0 }, 10)).toBeNull();
  });
});

describe('packTraffic／unpackTraffic', () => {
  it('收到的快照晚了 0.2 秒（網路延遲），catchUp 快轉後跟主機現在的位置對上（不然每包把車拉回去、正式版車子抖）', () => {
    const layout = city();
    const host = createTraffic(layout, 1, VARIANTS);
    for (let i = 0; i < 100; i++) stepTraffic(host, 0.05, i * 0.05);
    const wire = JSON.parse(JSON.stringify(packTraffic(host, roads(layout), null, new Map(), new Map())));
    for (let i = 0; i < 4; i++) stepTraffic(host, 0.05, 5 + (i + 1) * 0.05); // 封包在路上的 0.2 秒
    const guest = createTraffic(layout, 99, VARIANTS);
    const got = unpackTraffic(wire, guest, roads(layout), VARIANTS)!;
    guest.cars = got.cars.map((c) => c.car);
    guest.seed = got.seed;
    const gap = () => Math.max(...host.cars.map((c, i) => {
      const a = carPose(host, c);
      const b = carPose(guest, guest.cars[i]!);
      return Math.hypot(a.x - b.x, a.z - b.z);
    }));
    expect(gap()).toBeGreaterThan(0.1); // 沒補的話差一段
    catchUp(guest, 0.2, 5.2);
    expect(gap()).toBeLessThan(0.05);
  });
  it('停在地圖底下房間（OFFICE 辦公椅，ROOM_Y）的車照樣收，不會整包丟掉（2026-11-26 線上不是主機的人叫不出車）', () => {
    const layout = city();
    const host = createTraffic(layout, 1, VARIANTS);
    const chair = host.cars[0]!;
    chair.free = { x: 5, z: 1, heading: 0 };
    chair.level = ROOM_Y;
    const wire = JSON.parse(JSON.stringify(packTraffic(host, roads(layout), null, new Map(), new Map())));
    const got = unpackTraffic(wire, createTraffic(layout, 99, VARIANTS), roads(layout), VARIANTS);
    expect(got).not.toBeNull();
    expect(got!.cars.find((c) => c.car.id === chair.id)!.car.level).toBe(ROOM_Y);
    expect(parseTrafficEvent({ k: 'park', x: 1, z: 2, h: 0, v: 0, y: ROOM_Y }, VARIANTS)).toMatchObject({ y: ROOM_Y });
    wire.c[0].fl = -50; // 其他離譜的高度照樣不收
    expect(unpackTraffic(wire, createTraffic(layout, 99, VARIANTS), roads(layout), VARIANTS)).toBeNull();
  });
  it('打包再拆開，另一個分頁跑出一樣的車流（含轉彎中、停著、滑行中、倒數中的車）', () => {
    const layout = city();
    const host = createTraffic(layout, 1, VARIANTS);
    for (let i = 0; i < 200; i++) stepTraffic(host, 0.05, i * 0.05);
    expect(host.cars.some((c) => c.turn)).toBe(true);
    const parked = host.cars[0]!;
    parked.free = { x: 1.234, z: -2.5, heading: 0.5 };
    parked.level = 2.6; // 停在橫貫線上（S39），別人那邊不能畫到底下的街道
    const sliding = host.cars[1]!;
    sliding.free = { x: 3, z: 4, heading: 1 };
    host.cars[2]!.yielded = 1.25; // 讓人讓了幾秒也要同步，不然別人那邊的車永遠讓不滿 2 秒
    const wire = JSON.parse(JSON.stringify(packTraffic(host, roads(layout), null, new Map([[sliding, { vx: 1, vz: -0.5, spin: 0.2 }]]), new Map([[sliding, 12]]))));

    const guest = createTraffic(layout, 99, VARIANTS);
    const got = unpackTraffic(wire, guest, roads(layout), VARIANTS)!;
    expect(got).not.toBeNull();
    expect(got.seed).toBe(host.seed);
    expect(got.nextId).toBe(host.nextId);
    expect(got.cars.map((c) => c.car.id)).toEqual(host.cars.map((c) => c.id));
    expect(got.cars.find((c) => c.car.id === parked.id)!.car.level).toBe(2.6);
    expect(got.cars[1]).toMatchObject({ slide: { vx: 1, vz: -0.5, spin: 0.2 }, wreck: 12 });
    expect(got.cars[2]!.car.yielded).toBe(1.25);
    // 跳車後自己往前滑（S55）的旗子也要帶過去，不然別人那邊照撞開的摩擦力算、滑得短很多
    const rolling = JSON.parse(JSON.stringify(packTraffic(host, roads(layout), null, new Map([[sliding, { vx: 2, vz: 0, spin: 0, roll: 1 }]]), new Map())));
    expect(unpackTraffic(rolling, createTraffic(layout, 99, VARIANTS), roads(layout), VARIANTS)!.cars[1]).toMatchObject({ slide: { vx: 2, roll: 1 } });
    guest.cars = got.cars.map((c) => c.car);
    guest.seed = got.seed;
    for (const [a, b] of host.cars.map((c, i) => [carPose(host, c), carPose(guest, guest.cars[i]!)] as const)) {
      expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeLessThan(0.01);
    }
    // 之後兩邊各自跑，位置仍然一樣（數字取過小數也不會分岔太多）
    for (let i = 0; i < 40; i++) {
      stepTraffic(host, 0.05, 10 + i * 0.05);
      stepTraffic(guest, 0.05, 10 + i * 0.05);
    }
    const drift = Math.max(...host.cars.map((c, i) => {
      const a = carPose(host, c);
      const b = carPose(guest, guest.cars[i]!);
      return Math.hypot(a.x - b.x, a.z - b.z);
    }));
    expect(drift).toBeLessThan(0.05);
  });

  it('最多打包 150 台（停著的車一直累積也不超過 32KB），對方照收', () => {
    const layout = city();
    const tr = createTraffic(layout, 1, VARIANTS);
    for (let i = 0; i < 350; i++) tr.cars.push({ id: tr.nextId++, lane: 0, s: 0, turn: null, variant: 0, free: { x: i, z: 0, heading: 0 } });
    const wire = packTraffic(tr, roads(layout), null, new Map(), new Map());
    expect(wire.c.length).toBe(150);
    expect(JSON.stringify(wire).length).toBeLessThan(16 * 1024);
    expect(wire.c[0]!.i).toBe(tr.cars[0]!.id);
    expect(unpackTraffic(JSON.parse(JSON.stringify(wire)), tr, roads(layout), VARIANTS)).not.toBeNull();
  });

  it('自己正在開的車不打包（別人看到的是你的狀態）', () => {
    const layout = city();
    const tr = createTraffic(layout, 1, VARIANTS);
    tr.cars[0]!.flats = 5;
    expect(unpackTraffic(JSON.parse(JSON.stringify(packTraffic(tr, roads(layout), null, new Map(), new Map()))), tr, roads(layout), VARIANTS)!.cars[0]!.car.flats).toBe(5);
    const mine = tr.cars[2]!;
    const wire = packTraffic(tr, roads(layout), mine, new Map(), new Map());
    expect(wire.c.map((c) => c.i)).not.toContain(mine.id);
  });

  it('別人送的是不可信資料：路網不同或任何一台車壞掉，整包不收', () => {
    const layout = city();
    const tr = createTraffic(layout, 1, VARIANTS);
    const good = () => JSON.parse(JSON.stringify(packTraffic(tr, roads(layout), null, new Map(), new Map())));
    expect(unpackTraffic(good(), tr, roads(layout), VARIANTS)).not.toBeNull();
    expect(unpackTraffic(good(), tr, '[]', VARIANTS)).toBeNull();
    const broken = [
      (w: any) => (w.c[0].l = tr.lanes.length),
      (w: any) => (w.c[0].l = -1),
      (w: any) => (w.c[0].s = 'x'),
      (w: any) => (w.c[0].v = VARIANTS),
      (w: any) => (w.c[0].i = 0),
      (w: any) => (w.c[1].i = w.c[0].i),
      (w: any) => (w.c[0].t = [0, tr.lanes.length, 0.5, 1, 0, 0, 0, 0, 0, 0]),
      (w: any) => (w.c[0].t = [0, 1, 2, 1, 0, 0, 0, 0, 0, 0]),
      (w: any) => (w.c[0].n = 9999),
      (w: any) => (w.c[0].f = [0, 0]),
      (w: any) => (w.c[0].sl = [1, 2, 'x']),
      (w: any) => (w.c[0].wr = -1),
      (w: any) => (w.c[0].ft = 16),
      (w: any) => (w.sd = 1.5),
      (w: any) => (w.c = 'x'),
      (w: any) => (w.c = Array(600).fill(w.c[0]))
    ];
    for (const f of broken) {
      const w = good();
      f(w);
      expect(unpackTraffic(w, tr, roads(layout), VARIANTS)).toBeNull();
    }
    expect(unpackTraffic(null, tr, roads(layout), VARIANTS)).toBeNull();
  });
});

describe('parseTrafficEvent', () => {
  it('搶車、撞車、停車照收，壞掉或太誇張的不收', () => {
    expect(parseTrafficEvent({ k: 'take', i: 3 }, VARIANTS)).toEqual({ k: 'take', i: 3 });
    expect(parseTrafficEvent({ k: 'knock', i: 3, vx: 1, vz: -2, spin: 0.5 }, VARIANTS)).toEqual({ k: 'knock', i: 3, vx: 1, vz: -2, spin: 0.5 });
    expect(parseTrafficEvent({ k: 'park', x: 1, z: 2, h: 0.5, v: 3 }, VARIANTS)).toEqual({ k: 'park', x: 1, z: 2, h: 0.5, v: 3 });
    expect(parseTrafficEvent({ k: 'park', x: 1, z: 2, h: 0.5, v: 3, ft: 6 }, VARIANTS)).toEqual({ k: 'park', x: 1, z: 2, h: 0.5, v: 3, ft: 6 });
    expect(parseTrafficEvent({ k: 'park', x: 1, z: 2, h: 0.5, v: 3, ft: 15, b: 1 }, VARIANTS)).toEqual({ k: 'park', x: 1, z: 2, h: 0.5, v: 3, ft: 15, b: 1 });
    // 停在哪一層（S39），壞掉或太誇張就當地面
    expect(parseTrafficEvent({ k: 'park', x: 1, z: 2, h: 0.5, v: 3, y: 2.6 }, VARIANTS)).toEqual({ k: 'park', x: 1, z: 2, h: 0.5, v: 3, y: 2.6 });
    expect(parseTrafficEvent({ k: 'park', x: 1, z: 2, h: 0.5, v: 3, y: 1e6 }, VARIANTS)).toEqual({ k: 'park', x: 1, z: 2, h: 0.5, v: 3 });
    expect(parseTrafficEvent({ k: 'tire', i: 3, t: 8 }, VARIANTS)).toEqual({ k: 'tire', i: 3, t: 8 });
    expect(parseTrafficEvent({ k: 'tire', i: 3, t: 16 }, VARIANTS)).toBeNull();
    // 開著跳車（S55）：停車事件帶車往前滑的速度，太誇張的不收
    expect(parseTrafficEvent({ k: 'park', x: 1, z: 2, h: 0.5, v: 3, vx: 4, vz: -2 }, VARIANTS)).toEqual({ k: 'park', x: 1, z: 2, h: 0.5, v: 3, vx: 4, vz: -2 });
    expect(parseTrafficEvent({ k: 'park', x: 1, z: 2, h: 0.5, v: 3, vx: 1e6, vz: 0 }, VARIANTS)).toEqual({ k: 'park', x: 1, z: 2, h: 0.5, v: 3 });
    // 打倒居民（S53）：編號要是正整數
    expect(parseTrafficEvent({ k: 'npc', i: 4 }, VARIANTS)).toEqual({ k: 'npc', i: 4 });
    expect(parseTrafficEvent({ k: 'npc', i: 0 }, VARIANTS)).toBeNull();
    expect(parseTrafficEvent({ k: 'npc', i: 1.5 }, VARIANTS)).toBeNull();
    // 叫車流裡的警車去追（S56）
    expect(parseTrafficEvent({ k: 'cop', i: 5 }, VARIANTS)).toEqual({ k: 'cop', i: 5 });
    expect(parseTrafficEvent({ k: 'cop', i: 0 }, VARIANTS)).toBeNull();
    // 撿槍（S35：哪個藏槍點；主機再照點數檢查）
    expect(parseTrafficEvent({ k: 'gun', i: 0 }, VARIANTS)).toBeNull(); // S35 拿掉撿槍
    for (const bad of [
      null, {}, { k: 'boom', i: 1 }, { k: 'take', i: 1.5 }, { k: 'take', i: -1 },
      { k: 'knock', i: 1, vx: 1000, vz: 0, spin: 0 }, { k: 'knock', i: 1, vx: NaN, vz: 0, spin: 0 },
      { k: 'park', x: 1, z: 2, h: 0, v: 7 }, { k: 'park', x: 1e9, z: 2, h: 0, v: 0 }
    ]) {
      expect(parseTrafficEvent(bad, VARIANTS)).toBeNull();
    }
  });
});
