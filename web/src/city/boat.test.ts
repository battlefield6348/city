import { describe, expect, it } from 'vitest';
import type { Beach } from './beach';
import { BOAT_SHALLOW, BOATS, bobbing, boatBounds, CRUISER, keepAfloat, SPEEDBOAT, stepBoat, toBoat, wakePuff, type BoatEnv, type BoatHandling, type BoatInput, type BoatState } from './boat';
import { VEHICLE_HP } from './combat';
import type { Box } from './walk';

// 海在 +z（往海 out = +z），平均海岸線 z = 0；沿岸彎曲用 shoreAt 的真的式子（最多 ±4）
const beach: Pick<Beach, 'shore' | 'out'> = { shore: 0, out: { x: 0, z: 1 } };
const bounds: Box = { minX: -5000, maxX: 5000, minZ: -50, maxZ: 5000 };
const env = (over: Partial<BoatEnv> = {}): BoatEnv => ({ boxes: [], bounds, others: [], afloat: (p, h, b) => keepAfloat(beach, p, h, b), ...over });
const at = (over: Partial<BoatState> = {}): BoatState => ({ x: 0, z: 100, heading: 0, speed: 0, slip: 0, ...over });

// 照場景一樣切小步跑
function run(s: BoatState, input: BoatInput, seconds: number, h: BoatHandling, e = env()) {
  const dt = 1 / 60;
  let cur = s;
  let maxImpact = 0;
  for (let t = 0; t < seconds; t += dt) {
    const r = stepBoat(cur, input, dt, h, e);
    maxImpact = Math.max(maxImpact, r.impact);
    cur = { x: r.x, z: r.z, heading: r.heading, speed: r.speed, slip: r.slip };
  }
  return { s: cur, maxImpact };
}

describe('開船（boat.ts）', () => {
  it('全油門最後停在 top；快艇極速約郵輪的 2.5～3 倍', () => {
    const c = run(at(), { throttle: 1, steer: 0 }, 60, CRUISER).s;
    const b = run(at(), { throttle: 1, steer: 0 }, 60, SPEEDBOAT).s;
    expect(c.speed).toBeGreaterThan(CRUISER.top * 0.97);
    expect(c.speed).toBeLessThanOrEqual(CRUISER.top + 1e-6);
    expect(b.speed).toBeGreaterThan(SPEEDBOAT.top * 0.97);
    const ratio = SPEEDBOAT.top / CRUISER.top;
    expect(ratio).toBeGreaterThanOrEqual(2.5);
    expect(ratio).toBeLessThanOrEqual(3);
  });

  it('郵輪加速慢：到九成極速要 10 秒以上，快艇 8 秒內', () => {
    const until = (h: BoatHandling) => {
      let s = at();
      for (let t = 0; t < 60; t += 1 / 60) {
        s = stepBoat(s, { throttle: 1, steer: 0 }, 1 / 60, h, env());
        if (s.speed >= h.top * 0.9) return t;
      }
      return Infinity;
    };
    expect(until(CRUISER)).toBeGreaterThan(10);
    expect(until(SPEEDBOAT)).toBeLessThan(8);
  });

  it('沒有路面摩擦：極速放開油門還滑 15 單位以上，最後會停', () => {
    for (const h of [CRUISER, SPEEDBOAT]) {
      const start = at({ speed: h.top });
      const short = run(start, { throttle: 0, steer: 0 }, 3, h).s;
      expect(short.speed).toBeGreaterThan(0); // 3 秒後還在動
      const end = run(start, { throttle: 0, steer: 0 }, 120, h).s;
      expect(end.z - start.z).toBeGreaterThan(15);
      expect(end.speed).toBe(0);
    }
  });

  it('S 先反推減速，停了再倒退，最快 reverse', () => {
    const s = run(at({ speed: SPEEDBOAT.top }), { throttle: -1, steer: 0 }, 30, SPEEDBOAT).s;
    expect(s.speed).toBeCloseTo(-SPEEDBOAT.reverse, 1);
    expect(s.speed).toBeGreaterThanOrEqual(-SPEEDBOAT.reverse - 1e-9);
  });

  it('要有速度才轉得動', () => {
    const s = run(at(), { throttle: 0, steer: 1 }, 3, SPEEDBOAT).s;
    expect(s.heading).toBe(0);
    const moving = run(at({ speed: 5 }), { throttle: 1, steer: 1 }, 0.5, SPEEDBOAT).s;
    expect(moving.heading).toBeGreaterThan(0.3);
  });

  // 繞一圈量直徑（x 方向的範圍）
  const diameter = (h: BoatHandling, sharp = false) => {
    let s = at({ speed: h.top });
    let lo = s.x;
    let hi = s.x;
    for (let t = 0; t < 120 && s.heading < Math.PI * 2; t += 1 / 60) {
      s = stepBoat(s, { throttle: 1, steer: 1, sharp }, 1 / 60, h, env());
      lo = Math.min(lo, s.x);
      hi = Math.max(hi, s.x);
    }
    return hi - lo;
  };

  it('郵輪轉彎半徑大、快艇小；空白鍵急轉轉得更小', () => {
    const big = diameter(CRUISER);
    const small = diameter(SPEEDBOAT);
    expect(big).toBeGreaterThan(15);
    expect(small).toBeLessThan(big);
    expect(diameter(SPEEDBOAT, true)).toBeLessThan(small);
  });

  it('慣性：轉彎時船照原本的方向滑（側滑），郵輪比快艇滑得多', () => {
    expect(Math.abs(run(at({ speed: CRUISER.top }), { throttle: 1, steer: 1 }, 1, CRUISER).s.slip)).toBeGreaterThan(0);
    // 同樣橫著滑，1 秒後郵輪留下的側滑比較多
    const kept = (h: BoatHandling) => run(at({ slip: 2 }), { throttle: 0, steer: 0 }, 1, h).s.slip / 2;
    expect(kept(CRUISER)).toBeGreaterThan(0.4);
    expect(kept(CRUISER)).toBeGreaterThan(kept(SPEEDBOAT) * 2);
  });

  it('急轉：側滑收得慢、速度掉一點', () => {
    const plain = run(at({ speed: 8 }), { throttle: 1, steer: 1 }, 1, SPEEDBOAT).s;
    const sharp = run(at({ speed: 8 }), { throttle: 1, steer: 1, sharp: true }, 1, SPEEDBOAT).s;
    expect(Math.abs(sharp.slip)).toBeGreaterThan(Math.abs(plain.slip));
    expect(Math.hypot(sharp.speed, sharp.slip)).toBeLessThan(Math.hypot(plain.speed, plain.slip));
  });

  it('只能待在海上：直直往岸開會停在海岸線外，順著岸滑、船頭轉成沿岸', () => {
    for (const h of [CRUISER, SPEEDBOAT]) {
      // 斜著往岸開（往 −z、偏 +x）
      const r = run(at({ z: 30, heading: Math.PI - 0.5, speed: h.top }), { throttle: 1, steer: 0 }, 40, h);
      const s = r.s;
      // 船身任何一點都在海岸線 + BOAT_SHALLOW 外
      const f = { x: Math.sin(s.heading), z: Math.cos(s.heading) };
      const l = { x: f.z, z: -f.x };
      for (const [a, b] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
        const p = { x: s.x + f.x * h.body.len * a! + l.x * h.body.w * b!, z: s.z + f.z * h.body.len * a! + l.z * h.body.w * b! };
        expect(p.z).toBeGreaterThan(-4 + BOAT_SHALLOW - 0.05); // 海岸線最多往陸地彎 4
      }
      expect(r.maxImpact).toBeGreaterThan(0);
      expect(Math.abs(Math.cos(s.heading))).toBeLessThan(0.5); // 船頭轉成大致沿岸
      expect(s.x).toBeGreaterThan(20); // 沿岸滑出去了，不是卡死
    }
  });

  it('keepAfloat：海上不動，太靠岸沿 out 推出去', () => {
    expect(keepAfloat(beach, { x: 3, z: 50 }, 0, CRUISER.body)).toEqual({ x: 3, z: 50 });
    const q = keepAfloat(beach, { x: 3, z: 0 }, Math.PI / 2, SPEEDBOAT.body);
    expect(q.x).toBe(3);
    expect(q.z).toBeGreaterThan(BOAT_SHALLOW + SPEEDBOAT.body.w - 4.01);
  });

  it('碼頭（方框）擋船、沿邊滑；撞到別艘船停住並回報', () => {
    const pier: Box = { minX: -1.2, maxX: 1.2, minZ: 50, maxZ: 80 };
    const s = run(at({ x: 5, z: 60, heading: -Math.PI / 2 - 0.3, speed: 4 }), { throttle: 1, steer: 0 }, 5, SPEEDBOAT, env({ boxes: [pier] })).s;
    expect(s.x - SPEEDBOAT.body.w).toBeGreaterThan(1.2 - 0.05);
    const other = { x: 0, z: 100.5, heading: Math.PI / 2, body: CRUISER.body };
    const r = stepBoat(at({ z: 98, speed: 6 }), { throttle: 1, steer: 0 }, 0.2, SPEEDBOAT, env({ others: [other] }));
    expect(r.hit).toBe(0);
    expect(r.z).toBe(98);
    expect(r.impact).toBeGreaterThan(0);
  });

  it('燃料（§4.4 預留）：power 0 時油門沒有推力', () => {
    const s = run(at(), { throttle: 1, steer: 0, power: 0 }, 5, SPEEDBOAT).s;
    expect(s.speed).toBe(0);
  });

  it('血量：快艇同車、郵輪比 air 硬', () => {
    expect(SPEEDBOAT.hp).toBe(VEHICLE_HP.car);
    expect(CRUISER.hp).toBeGreaterThan(VEHICLE_HP.air);
    expect(BOATS.cruiser).toBe(CRUISER);
  });

  it('範圍：沿 out 往海伸出去', () => {
    const area = { minX: -100, maxX: 100, minZ: -100, maxZ: 40 };
    expect(boatBounds(area, beach).maxZ).toBeGreaterThan(140);
    expect(boatBounds(area, { shore: 30, out: { x: -1, z: 0 } }).minX).toBeLessThan(-170);
  });

  it('toBoat：船身裡是 0，旁邊照距離', () => {
    const pose = { x: 0, z: 0, heading: 0 };
    expect(toBoat({ x: 0.2, z: 0.5 }, pose, SPEEDBOAT.body)).toBe(0);
    expect(toBoat({ x: SPEEDBOAT.body.w + 1, z: 0 }, pose, SPEEDBOAT.body)).toBeCloseTo(1);
  });

  it('起伏只是小幅度；快艇越快船頭越抬', () => {
    for (let t = 0; t < 20; t += 0.37) {
      const c = bobbing('cruiser', t, 3);
      expect(Math.abs(c.y)).toBeLessThan(0.1);
      expect(Math.abs(c.roll)).toBeLessThan(0.05);
      const b = bobbing('speedboat', t, 9);
      expect(Math.abs(b.y)).toBeLessThan(0.3);
    }
    const avg = (v: number) => Array.from({ length: 50 }, (_, i) => bobbing('speedboat', i * 0.21, v).pitch).reduce((a, b) => a + b) / 50;
    expect(avg(9)).toBeGreaterThan(avg(0) + 0.05);
  });

  it('尾浪越久越大、越淡', () => {
    expect(wakePuff(0).fade).toBe(1);
    expect(wakePuff(1).scale).toBeGreaterThan(wakePuff(0.2).scale);
    expect(wakePuff(10).fade).toBe(0);
  });
});
