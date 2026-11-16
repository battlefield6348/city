import { describe, expect, it } from 'vitest';

import type { IssueSummary, IssueStatus, IssueType } from '@/api/issues';
import { ROAD, layoutCity, type CityLayout } from './layout';
import { CAR_SPEED, LANE_OFFSET, addCar, carPose, carUnder, createTraffic, signalColor, stepTraffic, type Traffic } from './traffic';

let n = 0;
function issue(type: IssueType, status: IssueStatus, parent: string | null): IssueSummary {
  n++;
  return {
    key: `IINI-${n}`,
    type,
    status,
    priority: 'medium',
    summary: `單 ${n}`,
    parent_key: parent,
    assignee_id: null,
    reporter_id: null,
    labels: [],
    due_date: null,
    sprint_id: null,
    story_points: null,
    children_total: 0,
    children_done: 0,
    created_at: '2026-10-01T00:00:00Z',
    updated_at: '2026-10-01T00:00:00Z',
    deleted_at: null
  };
}

// 固定種子的亂數城市（LCG）：街區數、每個街區的建築數都不同，路網跟著不同
function cities(count: number): CityLayout[] {
  let seed = 11;
  const rand = (max: number) => {
    seed = (seed * 1103515245 + 12345) % 2147483648;
    return seed % max;
  };
  const out: CityLayout[] = [];
  for (let c = 0; c < count; c++) {
    n = 0;
    const list: IssueSummary[] = [];
    const epics = 1 + rand(10);
    for (let e = 0; e < epics; e++) list.push(issue('epic', 'in_progress', null));
    for (let e = 0; e < epics; e++) {
      const k = rand(25);
      for (let i = 0; i < k; i++) list.push(issue('story', 'done', `IINI-${e + 1}`));
    }
    out.push(layoutCity(list));
  }
  return out;
}

// 兩台車的車身（長 1.2、寬 0.6 的旋轉方框）有沒有重疊：分離軸法，兩台車各自的前後、左右兩軸都分得開就沒重疊
function overlap(a: { x: number; z: number; heading: number }, b: { x: number; z: number; heading: number }) {
  const corners = (p: typeof a) =>
    [[0.6, 0.3], [0.6, -0.3], [-0.6, 0.3], [-0.6, -0.3]].map(([f, r]) => ({
      x: p.x + Math.sin(p.heading) * f! + Math.cos(p.heading) * r!,
      z: p.z + Math.cos(p.heading) * f! - Math.sin(p.heading) * r!
    }));
  const ca = corners(a);
  const cb = corners(b);
  for (const p of [a, b]) {
    for (const ax of [{ x: Math.sin(p.heading), z: Math.cos(p.heading) }, { x: Math.cos(p.heading), z: -Math.sin(p.heading) }]) {
      const pa = ca.map((c) => c.x * ax.x + c.z * ax.z);
      const pb = cb.map((c) => c.x * ax.x + c.z * ax.z);
      if (Math.max(...pa) < Math.min(...pb) + 1e-6 || Math.max(...pb) < Math.min(...pa) + 1e-6) return false;
    }
  }
  return true;
}

// 跑 seconds 秒（每格 0.1 秒），每格呼叫 check
function run(tr: Traffic, seconds: number, check: (t: number) => void, t0 = 0) {
  for (let t = t0; t < t0 + seconds; t += 0.1) {
    stepTraffic(tr, 0.1, t);
    check(t);
  }
}

describe('traffic', () => {
  it('車款輪流分：車數夠的話每一款都有，各款台數最多差 1（S48）', () => {
    for (const layout of cities(10)) {
      const tr = createTraffic(layout, 1, 8);
      if (tr.cars.length < 8) continue;
      const n = Array.from({ length: 8 }, (_, v) => tr.cars.filter((c) => c.variant === v).length);
      expect(Math.min(...n)).toBeGreaterThan(0);
      expect(Math.max(...n) - Math.min(...n)).toBeLessThanOrEqual(1);
    }
  });

  const layouts = cities(20);

  it('車永遠在路面上；在路段上時走右側車道', () => {
    for (const layout of layouts) {
      const tr = createTraffic(layout, 1, 5);
      expect(tr.cars.length).toBeGreaterThan(0);
      const onRoad = (x: number, z: number) =>
        layout.roads.some((r) => x >= r.x1 - ROAD / 2 && x <= r.x2 + ROAD / 2 && z >= r.z1 - ROAD / 2 && z <= r.z2 + ROAD / 2);
      run(tr, 60, () => {
        for (const c of tr.cars) {
          const p = carPose(tr, c);
          expect(onRoad(p.x, p.z)).toBe(true);
          if (c.turn) continue;
          // 路段上：在路中心線右邊 LANE_OFFSET（右 = 行進方向順時針轉 90°，俯視 x 往東、z 往南）
          const lane = tr.lanes[c.lane]!;
          const r = layout.roads[lane.road]!;
          const right = { x: -lane.dir.z, z: lane.dir.x };
          expect((p.x - r.x1) * right.x + (p.z - r.z1) * right.z).toBeCloseTo(LANE_OFFSET);
        }
      });
    }
  });

  it('到路口只轉到相連的路，不迴轉', () => {
    let turns = 0;
    for (const layout of layouts) {
      const tr = createTraffic(layout, 2, 5);
      let before = tr.cars.map((c) => c.lane);
      run(tr, 60, () => {
        tr.cars.forEach((c, i) => {
          if (c.lane === before[i]) return;
          const from = tr.lanes[before[i]!]!;
          const to = tr.lanes[c.lane]!;
          turns++;
          expect(to.from).toEqual(from.to);
          expect(to.road).not.toBe(from.road);
        });
        before = tr.cars.map((c) => c.lane);
      });
    }
    expect(turns).toBeGreaterThan(100);
  });

  it('紅燈停在停止線前，綠燈會走', () => {
    const layout = layouts.find((l) => l.roads.length > 8)!;
    const tr = createTraffic(layout, 3, 5);
    // 一段終點有紅綠燈、夠長、停得下來的車道，只放一台車在起點
    const i = tr.lanes.findIndex((l) => l.signal && l.stopAt > 2);
    expect(i).toBeGreaterThanOrEqual(0);
    const lane = tr.lanes[i]!;
    tr.cars = [{ lane: i, s: 0, turn: null, variant: 0 }];
    let red = 0;
    while (signalColor(lane.signal!, red) !== 'red') red += 0.5;
    // 一直是紅燈（時間停在 red）：開到停止線就停住，不進路口
    for (let k = 0; k < 200; k++) stepTraffic(tr, 0.1, red);
    expect(tr.cars[0]!.turn).toBeNull();
    expect(tr.cars[0]!.s).toBeCloseTo(lane.stopAt);
    // 換綠燈：開過停止線、進路口轉彎
    let green = red;
    while (signalColor(lane.signal!, green) !== 'green') green += 0.5;
    for (let k = 0; k < 50 && !tr.cars[0]!.turn && tr.cars[0]!.lane === i; k++) stepTraffic(tr, 0.1, green);
    expect(tr.cars[0]!.turn !== null || tr.cars[0]!.lane !== i).toBe(true);
  });

  it('停著的車慢慢起步、開到紅燈前慢慢煞停（S33）', () => {
    const layout = layouts.find((l) => l.roads.length > 8)!;
    const tr = createTraffic(layout, 3, 5);
    const i = tr.lanes.findIndex((l) => l.signal && l.stopAt > 6);
    expect(i).toBeGreaterThanOrEqual(0);
    const lane = tr.lanes[i]!;
    let green = 0;
    while (signalColor(lane.signal!, green) !== 'green') green += 0.5;
    tr.cars = [{ lane: i, s: 0, turn: null, variant: 0 }];
    for (let k = 0; k < 5; k++) stepTraffic(tr, 0.1, green);
    expect(tr.cars[0]!.v).toBeGreaterThan(0);
    expect(tr.cars[0]!.v).toBeLessThan(CAR_SPEED);
    for (let k = 0; k < 20; k++) stepTraffic(tr, 0.1, green);
    expect(tr.cars[0]!.v).toBeCloseTo(CAR_SPEED);
    // 全速開向紅燈：到停止線前會有一段在減速，最後停在停止線
    let red = 0;
    while (signalColor(lane.signal!, red) !== 'red') red += 0.5;
    tr.cars = [{ lane: i, s: lane.stopAt - 5, turn: null, variant: 0, v: CAR_SPEED }];
    let braking = false;
    for (let k = 0; k < 60; k++) {
      stepTraffic(tr, 0.05, red);
      const c = tr.cars[0]!;
      if (c.v! > 0 && c.v! < CAR_SPEED * 0.8 && c.s < lane.stopAt - 0.05) braking = true;
    }
    expect(braking).toBe(true);
    expect(tr.cars[0]!.s).toBeCloseTo(lane.stopAt);
    expect(tr.cars[0]!.v).toBe(0);
  });

  it('人擋在車道上：車先減速，等超過約 2 秒就開過去（S33）', () => {
    const layout = layouts.find((l) => l.roads.length > 8)!;
    const tr = createTraffic(layout, 4, 5);
    const i = tr.lanes.findIndex((l) => l.length > 6);
    const lane = tr.lanes[i]!;
    tr.cars = [{ lane: i, s: 0, turn: null, variant: 0, v: CAR_SPEED }];
    const person = { x: lane.start.x + lane.dir.x * 4, z: lane.start.z + lane.dir.z * 4, r: 0.15, person: true };
    let slowed = false;
    // 車到 s = 2.4（人前方 AHEAD）才開始煞，看 1.5 秒
    for (let k = 0; k < 15; k++) {
      stepTraffic(tr, 0.1, 0, [person]);
      if (tr.cars[0]!.v! > 0 && tr.cars[0]!.v! < CAR_SPEED * 0.8) slowed = true;
    }
    expect(slowed).toBe(true);
    expect(tr.cars[0]!.s).toBeLessThan(4);
    for (let k = 0; k < 40; k++) stepTraffic(tr, 0.1, 0, [person]);
    expect(tr.cars[0]!.s).toBeGreaterThan(4);
  });

  it('人突然衝到車頭前：煞車力有限，來不及停照樣撞上（S33）', () => {
    const layout = layouts.find((l) => l.roads.length > 8)!;
    const tr = createTraffic(layout, 4, 5);
    const i = tr.lanes.findIndex((l) => l.length > 6);
    const lane = tr.lanes[i]!;
    tr.cars = [{ lane: i, s: 1, turn: null, variant: 0, v: CAR_SPEED }];
    const at = 1.9;
    const person = { x: lane.start.x + lane.dir.x * at, z: lane.start.z + lane.dir.z * at, r: 0.15, person: true };
    stepTraffic(tr, 0.05, 0, [person]);
    expect(tr.cars[0]!.v).toBeGreaterThan(CAR_SPEED - 0.2);
  });

  it('紅燈前停著時旁邊有人不算讓人：綠燈後照樣先為人煞停（S33 審查）', () => {
    const layout = layouts.find((l) => l.roads.length > 8)!;
    const tr = createTraffic(layout, 3, 5);
    const i = tr.lanes.findIndex((l) => l.signal && l.stopAt > 6);
    const lane = tr.lanes[i]!;
    let red = 0;
    while (signalColor(lane.signal!, red) !== 'red') red += 0.5;
    let green = red;
    while (signalColor(lane.signal!, green) !== 'green') green += 0.5;
    tr.cars = [{ lane: i, s: lane.stopAt, turn: null, variant: 0 }];
    // 人站在停止線前方 2（斑馬線上），紅燈等 8 秒
    const at = lane.stopAt + 2;
    const person = { x: lane.start.x + lane.dir.x * at, z: lane.start.z + lane.dir.z * at, r: 0.15, person: true };
    for (let k = 0; k < 80; k++) stepTraffic(tr, 0.1, red, [person]);
    expect(tr.cars[0]!.yielded ?? 0).toBeLessThan(0.5);
    // 綠燈：1.5 秒內停在人前面，不會直接撞上去
    for (let k = 0; k < 15; k++) stepTraffic(tr, 0.1, green, [person]);
    expect(tr.cars[0]!.s).toBeLessThan(at - 0.65);
  });

  it('前方有障礙點就停在它後面，障礙移走就繼續走', () => {
    const layout = layouts.find((l) => l.roads.length > 8)!;
    const tr = createTraffic(layout, 4, 5);
    const i = tr.lanes.findIndex((l) => l.length > 6);
    const lane = tr.lanes[i]!;
    tr.cars = [{ lane: i, s: 0, turn: null, variant: 0 }];
    // 障礙在車道上 s = 4 的位置
    const block = { x: lane.start.x + lane.dir.x * 4, z: lane.start.z + lane.dir.z * 4, r: 0.55 };
    for (let k = 0; k < 50; k++) stepTraffic(tr, 0.1, 0, [block]);
    const stopped = tr.cars[0]!.s;
    // 停在障礙點後 AHEAD（= CAR_GAP 1.6）的地方，誤差一步之內
    expect(stopped).toBeCloseTo(4 - 1.6, 0);
    stepTraffic(tr, 0.1, 0);
    expect(tr.cars[0]!.s).toBeGreaterThan(stopped);
  });

  it('障礙點在旁邊車道（隔 ROAD / 2）不擋', () => {
    const layout = layouts.find((l) => l.roads.length > 8)!;
    const tr = createTraffic(layout, 4, 5);
    const i = tr.lanes.findIndex((l) => l.length > 6);
    const lane = tr.lanes[i]!;
    // 一開始就全速（這裡測的是擋不擋，不是起步）
    tr.cars = [{ lane: i, s: 0, turn: null, variant: 0, v: CAR_SPEED }];
    // 對向車道上的同一個位置：往左偏兩個 LANE_OFFSET
    const other = { x: lane.start.x + lane.dir.x * 4 + lane.dir.z * 2 * LANE_OFFSET, z: lane.start.z + lane.dir.z * 4 - lane.dir.x * 2 * LANE_OFFSET, r: 0.55 };
    for (let k = 0; k < 20; k++) stepTraffic(tr, 0.1, 0, [other]);
    expect(tr.cars[0]!.s).toBeGreaterThan(4);
  });

  it('人站進車道會讓車停，站在路邊不會', () => {
    const layout = layouts.find((l) => l.roads.length > 8)!;
    const i = createTraffic(layout, 4, 5).lanes.findIndex((l) => l.length > 6);
    // 車道中心往右偏 side 的地方站一個人（右 = (−dir.z, dir.x)），跑 2 秒看車有沒有過 s = 4
    const passes = (side: number) => {
      const tr = createTraffic(layout, 4, 5);
      const lane = tr.lanes[i]!;
      tr.cars = [{ lane: i, s: 0, turn: null, variant: 0, v: CAR_SPEED }];
      const person = { x: lane.start.x + lane.dir.x * 4 - lane.dir.z * side, z: lane.start.z + lane.dir.z * 4 + lane.dir.x * side, r: 0.15 };
      for (let k = 0; k < 20; k++) stepTraffic(tr, 0.1, 0, [person]);
      return tr.cars[0]!.s > 4;
    };
    expect(passes(0.2)).toBe(false);
    expect(passes(0.6)).toBe(true); // 人只有 0.15 寬，偏一點車就過得去（玩家的車用車的半徑，0.6 會擋）
    expect(passes(ROAD / 2 - LANE_OFFSET + 0.15)).toBe(true); // 站在路緣外的人行道上
  });

  it('離開車流的車（free）停在原地，不算車道上的前車（擋不擋車流由場景傳 obstacles 決定）', () => {
    const layout = layouts.find((l) => l.roads.length > 8)!;
    const tr = createTraffic(layout, 5, 5);
    const i = tr.lanes.findIndex((l) => l.length > 6);
    const lane = tr.lanes[i]!;
    const parked = { x: lane.start.x + lane.dir.x * 3, z: lane.start.z + lane.dir.z * 3, heading: 1 };
    tr.cars = [
      { lane: i, s: 0, turn: null, variant: 0 },
      { lane: i, s: 3, turn: null, variant: 0, free: parked }
    ];
    for (let k = 0; k < 20; k++) stepTraffic(tr, 0.1, 0);
    expect(carPose(tr, tr.cars[1]!)).toEqual(parked);
    expect(tr.cars[0]!.s).toBeGreaterThan(3);
  });

  it('補車放在沒有車流的車道，被搶走（free）的車占的車道不算', () => {
    for (const layout of layouts) {
      const tr = createTraffic(layout, 6, 5);
      tr.cars[0]!.free = { ...carPose(tr, tr.cars[0]!) };
      const car = addCar(tr, 3);
      if (!car) continue; // 車道都有車
      expect(car.variant).toBe(3);
      const others = tr.cars.filter((c) => c !== car && !c.free);
      expect(others.some((c) => c.lane === car.lane || c.turn?.next === car.lane)).toBe(false);
      expect(tr.cars.filter((c) => !c.free).length).toBe(others.length + 1);
    }
  });

  it('同種子結果一樣', () => {
    const layout = layouts[0]!;
    const a = createTraffic(layout, 9, 5);
    const b = createTraffic(layout, 9, 5);
    run(a, 30, () => {});
    run(b, 30, () => {});
    expect(a.cars.map((c) => carPose(a, c))).toEqual(b.cars.map((c) => carPose(b, c)));
  });

  it('下一條路被堵住等太久，改走別條', () => {
    const layout = layouts.find((l) => l.roads.length > 8)!;
    const tr = createTraffic(layout, 8, 5);
    // 終點有紅綠燈、出去有兩條以上可以選的車道（不迴轉）
    const options = (i: number) => (tr.out.get(tr.lanes[i]!.to) ?? []).filter((k) => tr.lanes[k]!.road !== tr.lanes[i]!.road && !tr.lanes[k]!.through && tr.lanes[k]!.length > 2);
    const i = tr.lanes.findIndex((l, k) => l.signal && l.stopAt > 2 && options(k).length >= 2);
    expect(i).toBeGreaterThanOrEqual(0);
    const jammed = options(i)[0]!;
    const j = tr.lanes[jammed]!;
    // 堵住的車道：起點一台車，前面有停著的障礙，走不了
    tr.cars = [
      { lane: jammed, s: 0, turn: null, variant: 0 },
      { lane: i, s: tr.lanes[i]!.stopAt, turn: null, variant: 0, next: jammed }
    ];
    const block = { x: j.start.x + j.dir.x * 1.2, z: j.start.z + j.dir.z * 1.2, r: 0.55 };
    let green = 0;
    while (signalColor(tr.lanes[i]!.signal!, green) !== 'green') green += 0.5;
    for (let k = 0; k < 150 && tr.cars[1]!.lane === i; k++) stepTraffic(tr, 0.1, green, [block]);
    expect(tr.cars[1]!.lane === i && !tr.cars[1]!.turn).toBe(false);
    expect(tr.cars[1]!.turn?.next ?? tr.cars[1]!.lane).not.toBe(jammed);
  });

  it('地下道路口地面的車不看紅綠燈（下沉方向從底下過，地面不是路口）', () => {
    let checked = 0;
    for (const layout of layouts) {
      const tr = createTraffic(layout, 7, 5);
      const nodes = new Set(tr.unders.map((u) => `${u.x},${u.z}`));
      for (const l of tr.lanes) if (nodes.has(l.to)) {
        expect([l.signal, l.through]).toEqual([null, false]);
        checked++;
      }
    }
    expect(checked).toBeGreaterThan(0);
  });

  it('20 座城市各跑 300 秒：車身不重疊、沒有車卡住超過 60 秒', { timeout: 20_000 }, () => { // 單跑約 3 秒，整套平行跑時常超過預設 5 秒
    let overlaps = 0;
    let longest = 0;
    for (const layout of layouts) {
      const tr = createTraffic(layout, 7, 5);
      const still = tr.cars.map(() => 0);
      let last = tr.cars.map((c) => carPose(tr, c));
      run(tr, 300, () => {
        const now = tr.cars.map((c) => carPose(tr, c));
        for (let a = 0; a < now.length; a++) {
          for (let b = a + 1; b < now.length; b++) {
            // 地下道（S35）：路口下面的車跟路口上面的車平面上重疊是正常的
            if (carUnder(tr, tr.cars[a]!) !== carUnder(tr, tr.cars[b]!)) continue;
            if (overlap(now[a]!, now[b]!)) overlaps++;
          }
          still[a] = now[a]!.x === last[a]!.x && now[a]!.z === last[a]!.z ? still[a]! + 0.1 : 0;
          longest = Math.max(longest, still[a]!);
        }
        last = now;
      });
    }
    expect(overlaps).toBe(0);
    expect(longest).toBeLessThan(60);
  });

  it('停一台車在車道中間或路口正中央 300 秒：其他車會繞路，不會整座城卡住', () => {
    for (const where of ['lane', 'node'] as const) {
      for (const layout of layouts.filter((l) => l.roads.length >= 8)) {
        const tr = createTraffic(layout, 3, 5);
        const c0 = tr.cars[0]!;
        const l = tr.lanes[c0.lane]!;
        c0.s = l.length / 2;
        const [x, z] = l.to.split(',').map(Number) as [number, number];
        c0.free = where === 'lane' ? carPose(tr, c0) : { x, z, heading: 0 };
        const parked = [{ x: c0.free.x, z: c0.free.z, r: 0.55 }];
        const still = tr.cars.map(() => 0);
        let last = tr.cars.map((c) => carPose(tr, c));
        for (let t = 0; t < 300; t += 0.1) {
          stepTraffic(tr, 0.1, t, parked);
          const now = tr.cars.map((c) => carPose(tr, c));
          now.forEach((p, i) => (still[i] = p.x === last[i]!.x && p.z === last[i]!.z ? still[i]! + 0.1 : 0));
          last = now;
        }
        // 只容許本來就開往那裡、排在後面的車；沒繞路時一座城會卡住大半（審查量到幾分鐘內幾乎全城）。
        // S35 地下道只能直行：擋路車出現時已經開在地下道坑道裡的車改不了道，所以多容許一台（實測 3 台都是一開始就開往那裡的）
        expect(tr.cars.filter((c, i) => !c.free && still[i]! > 60).length).toBeLessThanOrEqual(3);
      }
    }
  });
});

describe('路口選路每台電腦一致（S141）', () => {
  it('turnRoll 照編號、車道、時段固定，0～1，同時段同值、換時段會變、分布不偏', async () => {
    const { turnRoll, TURN_PERIOD } = await import('./traffic');
    expect(turnRoll(5, 3, TURN_PERIOD * 5)).toBe(turnRoll(5, 3, TURN_PERIOD * 5.9)); // 同一個時段
    const vals = Array.from({ length: 2000 }, (_, i) => turnRoll(i, i % 37, 1000));
    for (const v of vals) expect(v >= 0 && v < 1).toBe(true);
    expect(Math.abs(vals.reduce((a, b) => a + b, 0) / vals.length - 0.5)).toBeLessThan(0.03);
    const changed = Array.from({ length: 200 }, (_, i) => turnRoll(i, 2, 0) !== turnRoll(i, 2, TURN_PERIOD)).filter(Boolean).length;
    expect(changed).toBeGreaterThan(190);
  });
});
