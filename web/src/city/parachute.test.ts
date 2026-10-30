import { describe, expect, it } from 'vitest';
import type { Building, CityLayout, District } from './layout';
import { CHUTE_SINK, GLIDE_SPEED, canClimb, helipadBuilding, landing, landsAlive, leap, roofHeight, stepFall, towerAt, treeBoxes, type Cushion, type Fall } from './parachute';
import { moveWithin } from './walk';

const building = (key: string, builtFloors: number, x: number, z: number): Building => ({
  key, summary: key, type: 'task', status: 'done', stage: 'done', districtKey: 'D', x, z,
  floors: builtFloors, builtFloors, size: 1, assignee: null
});

// 街區 0..10 × 0..10：A 靠南邊（門朝南、z = 9.5），B 靠北邊（門朝北、z = 0.5）
const tall = building('A', 12, 5, 9);
const short = building('B', 9, 5, 1);
const layout = {
  districts: [{ key: 'D', x: 0, z: 0, width: 10, depth: 10 } as District],
  buildings: [tall, short]
} as CityLayout;

// 每格 1/60 秒一直算到落地（或超過 10 秒），回傳落地那格
function fallUntilGround(f: Fall, ground: number, openAt: number | null) {
  for (let t = 0; t < 10; t += 1 / 60) {
    f = stepFall({ ...f, chute: f.chute || (openAt !== null && t >= openAt) }, { heading: 0, throttle: 0 }, 1 / 60);
    if (f.y <= ground) return f;
  }
  throw new Error('沒落地');
}

describe('canClimb', () => {
  it('蓋好 10 層以上的建築才能上頂樓', () => {
    expect(canClimb(building('X', 10, 0, 0))).toBe(true);
    expect(canClimb(building('X', 9, 0, 0))).toBe(false);
    // 總樓層夠、蓋好的不夠也不行（藍圖樓層站不上去）
    expect(canClimb({ ...building('X', 4, 0, 0), floors: 15 })).toBe(false);
  });
});

describe('helipadBuilding', () => {
  it('屋頂最高的那棟；不到 10 層也能從門口上去', () => {
    expect(helipadBuilding(layout)?.key).toBe('A');
    const low = { ...layout, buildings: [building('L', 3, 5, 9), building('M', 1, 5, 1)] } as CityLayout;
    expect(helipadBuilding(low)?.key).toBe('L');
    expect(towerAt({ x: 5, z: 9.7 }, low)?.key).toBe('L');
    expect(helipadBuilding({ ...layout, buildings: [building('Z', 0, 0, 0)] } as CityLayout)).toBeNull();
    // 上面還有藍圖樓層的不挑（直升機會包在藍圖裡），都有才挑整體最高的
    const ghost = { ...building('G', 8, 5, 9), floors: 12 };
    expect(helipadBuilding({ ...layout, buildings: [ghost, building('H', 4, 5, 1)] } as CityLayout)?.key).toBe('H');
    expect(helipadBuilding({ ...layout, buildings: [ghost] } as CityLayout)?.key).toBe('G');
  });
});

describe('towerAt', () => {
  it('站在門口附近才找得到那棟', () => {
    expect(towerAt({ x: 5, z: 9.7 }, layout)?.key).toBe('A');
    // 站在同一棟的另一側（不是門那邊）找不到
    expect(towerAt({ x: 5, z: 8.3 }, layout)).toBeNull();
    // 離門太遠
    expect(towerAt({ x: 5, z: 11 }, layout)).toBeNull();
    // 不到 10 層的門口也找不到
    expect(towerAt({ x: 5, z: 0.3 }, layout)).toBeNull();
  });
});

describe('stepFall', () => {
  it('自由落體越掉越快，開傘後慢下來、能往前滑', () => {
    let f = leap({ x: 0, z: 0, y: 10 }, 0);
    const speeds: number[] = [];
    for (let i = 0; i < 60; i++) {
      f = stepFall(f, { heading: 0, throttle: 0 }, 1 / 60);
      speeds.push(-f.vy);
    }
    expect(speeds[59]).toBeGreaterThan(speeds[30]!);
    expect(speeds[30]).toBeGreaterThan(speeds[5]!);
    const fast = -f.vy;
    // 開傘 2 秒後：往下的速度降到約 CHUTE_SINK、往面對的方向（heading π/2 = +x）滑
    f = { ...f, chute: true };
    const x0 = f.x;
    for (let i = 0; i < 120; i++) f = stepFall(f, { heading: Math.PI / 2, throttle: 0 }, 1 / 60);
    expect(-f.vy).toBeLessThan(fast);
    expect(-f.vy).toBeCloseTo(CHUTE_SINK, 1);
    expect(f.vx).toBeCloseTo(GLIDE_SPEED, 1);
    expect(f.x).toBeGreaterThan(x0 + 2);
    // W 滑得比 S 快
    const ahead = stepFall(f, { heading: Math.PI / 2, throttle: 1 }, 0.5);
    const back = stepFall(f, { heading: Math.PI / 2, throttle: -1 }, 0.5);
    expect(ahead.vx).toBeGreaterThan(back.vx);
  });
});

describe('landsAlive', () => {
  it('落地太快會死，及時開傘能安全落地', () => {
    const top = roofHeight(tall, layout);
    const start = leap({ x: 0, z: 0, y: top }, 0);
    // 不開傘
    expect(landsAlive(fallUntilGround(start, 0, null))).toBe(false);
    // 跳下 1.5 秒開傘
    expect(landsAlive(fallUntilGround(start, 0, 1.5))).toBe(true);
    // 快落地才開（開太晚）
    const late = fallUntilGround(start, 0.3, null);
    expect(landsAlive(fallUntilGround({ ...late, chute: true }, 0, null))).toBe(false);
  });
});

// 一棵大樹（樹冠頂 2、方框 ±0.5）、一個花台（頂 0.3）
const square = (x: number, z: number, h: number) => ({ minX: x - h, maxX: x + h, minZ: z - h, maxZ: z + h });
const cushionsFixture: Cushion[] = [
  { kind: 'tree-large', box: square(0, 0, 0.5), top: 2 },
  { kind: 'planter', box: square(5, 0, 0.5), top: 0.3 }
];

describe('landing', () => {
  it('不開傘落進花台、樹叢不會死；落在其他地方照樣摔死', () => {
    const fast = (x: number, y: number): Fall => ({ x, z: 0, y, vx: 0, vz: 0, vy: -6, chute: false });
    // 從樹冠上面掉進去、從花台上面掉進去
    expect(landing(fast(0, 2.05), fast(0, 1.95), 0, cushionsFixture)).toBe('cushion');
    expect(landing(fast(5, 0.35), fast(5, 0.25), 0, cushionsFixture)).toBe('cushion');
    // 旁邊空地：摔死
    expect(landing(fast(2.5, 0.05), fast(2.5, -0.05), 0, cushionsFixture)).toBe('dead');
    // 開傘慢慢落地：活著
    const slow = (y: number): Fall => ({ ...fast(2.5, y), vy: -1, chute: true });
    expect(landing(slow(0.01), slow(-0.01), 0, cushionsFixture)).toBe('safe');
    // 還在空中
    expect(landing(fast(2.5, 3), fast(2.5, 2.9), 0, cushionsFixture)).toBeNull();
  });
});

describe('treeBoxes', () => {
  it('空中碰到樹會沿著樹滑開，比樹高就飛得過去', () => {
    const area = square(0, 0, 20);
    // 低於樹冠頂：往 +x 斜著撞上樹，x 被擋、z 照走
    const low = moveWithin({ x: -1, z: 0 }, 1, 0.3, treeBoxes(cushionsFixture, 1), area);
    expect(low.x).toBeLessThanOrEqual(-0.5);
    expect(low.z).toBeCloseTo(0.3);
    // 比樹高：直接飛過
    const high = moveWithin({ x: -1, z: 0 }, 2, 0, treeBoxes(cushionsFixture, 2.5), area);
    expect(high.x).toBeCloseTo(1);
    // 花台太矮，不算擋
    expect(treeBoxes(cushionsFixture, 0.1)).toHaveLength(1);
  });
});
