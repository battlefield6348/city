import { describe, expect, it } from 'vitest';
import { AIRPORT_Z, cloudiness, FUJI, PASS_Z, phaseAt, poseAt, SKIP_TO, T_END, T_SWITCH, T_SWITCH2, T_TOUCH } from './route';

describe('flight route', () => {
  it('跑道上等待、離地後一路爬升，兩次換段都在雲裡全白', () => {
    expect(poseAt(0).y).toBeLessThan(5);
    expect(poseAt(10).y).toBeLessThan(5);
    for (let t = 17; t < T_SWITCH; t++) expect(poseAt(t).y).toBeGreaterThan(poseAt(t - 1).y);
    for (const s of [T_SWITCH, T_SWITCH2]) for (let t = s - 3; t <= s + 3; t += 0.5) expect(cloudiness(t, poseAt(t).y)).toBeGreaterThan(0.95);
  });

  it('往西直直飛過富士山南側（東京往桃園）：山在右手邊、晴朗，正橫在兩分鐘左右', () => {
    let abeam = 50;
    for (let t = 50; t < 215; t += 1) {
      const p = poseAt(t);
      expect(p.z).toBe(PASS_Z);
      // 前進方向 (-sin h, -cos h) 朝西（-x）；右手邊 (cos h, -sin h) 朝北（-z），山在北邊
      expect(-Math.sin(p.heading)).toBeCloseTo(-1);
      expect(Math.cos(p.heading) * (FUJI.x - p.x) - Math.sin(p.heading) * (FUJI.z - p.z)).toBeGreaterThan(0);
      expect(cloudiness(t, p.y)).toBe(0);
      if (Math.abs(p.x) < Math.abs(poseAt(abeam).x)) abeam = t;
    }
    expect(abeam).toBeGreaterThan(110);
    expect(abeam).toBeLessThan(140);
    expect(phaseAt(abeam)).toBe('fuji');
    expect(phaseAt(SKIP_TO)).toBe('fuji');
  });

  it('約 5 分鐘降落在機場跑道上、滑行停住', () => {
    expect(T_END).toBeGreaterThan(280);
    expect(T_END).toBeLessThan(320);
    const touch = poseAt(T_TOUCH);
    expect(touch.y).toBeCloseTo(3);
    expect(Math.abs(touch.z - AIRPORT_Z)).toBeLessThan(1);
    expect(poseAt(T_TOUCH - 0.1).z).toBeGreaterThan(touch.z); // 從南邊進場
    const stop = poseAt(T_END);
    expect(poseAt(T_END - 1).z).toBeCloseTo(stop.z);
    expect(AIRPORT_Z - stop.z).toBeGreaterThan(200);
    expect(phaseAt(T_END)).toBe('landed');
  });
});
