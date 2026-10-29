import { describe, expect, it } from 'vitest';

import type { IssueSummary, IssueStatus, IssueType } from '@/api/issues';
import { ROAD, layoutCity, type CityLayout } from './layout';
import { LANE_OFFSET, carPose, createTraffic, signalColor, stepTraffic, type Traffic } from './traffic';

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

// 跑 seconds 秒（每格 0.1 秒），每格呼叫 check
function run(tr: Traffic, seconds: number, check: (t: number) => void, t0 = 0) {
  for (let t = t0; t < t0 + seconds; t += 0.1) {
    stepTraffic(tr, 0.1, t);
    check(t);
  }
}

describe('traffic', () => {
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

  it('前方有障礙點就停在它後面，障礙移走就繼續走', () => {
    const layout = layouts.find((l) => l.roads.length > 8)!;
    const tr = createTraffic(layout, 4, 5);
    const i = tr.lanes.findIndex((l) => l.length > 6);
    const lane = tr.lanes[i]!;
    tr.cars = [{ lane: i, s: 0, turn: null, variant: 0 }];
    // 障礙在車道上 s = 4 的位置
    const block = { x: lane.start.x + lane.dir.x * 4, z: lane.start.z + lane.dir.z * 4 };
    for (let k = 0; k < 50; k++) stepTraffic(tr, 0.1, 0, [block]);
    const stopped = tr.cars[0]!.s;
    expect(stopped).toBeLessThan(4);
    expect(stopped).toBeGreaterThan(1);
    stepTraffic(tr, 0.1, 0);
    expect(tr.cars[0]!.s).toBeGreaterThan(stopped);
  });

  it('離開車流的車（free）停在原地，不擋車流的車', () => {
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

  it('同種子結果一樣', () => {
    const layout = layouts[0]!;
    const a = createTraffic(layout, 9, 5);
    const b = createTraffic(layout, 9, 5);
    run(a, 30, () => {});
    run(b, 30, () => {});
    expect(a.cars.map((c) => carPose(a, c))).toEqual(b.cars.map((c) => carPose(b, c)));
  });
});
