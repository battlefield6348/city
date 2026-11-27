import { describe, expect, it } from 'vitest';
import { AIRPORT_Z, cloudiness, FUJI, PASS_X, phaseAt, poseAt, SKIP_TO, T_END, T_SWITCH, T_SWITCH2, T_TOUCH } from './route';

describe('flight route', () => {
  it('跑道上等待、離地後一路爬升，兩次換段都在雲裡全白', () => {
    expect(poseAt(0).y).toBeLessThan(5);
    expect(poseAt(10).y).toBeLessThan(5);
    for (let t = 17; t < T_SWITCH; t++) expect(poseAt(t).y).toBeGreaterThan(poseAt(t - 1).y);
    for (const s of [T_SWITCH, T_SWITCH2]) for (let t = s - 3; t <= s + 3; t += 0.5) expect(cloudiness(t, poseAt(t).y)).toBeGreaterThan(0.95);
  });

  it('直直飛過富士山西側：山在右手邊、晴朗，正橫在兩分鐘左右', () => {
    let abeam = 0;
    for (let t = 50; t < 215; t += 1) {
      const p = poseAt(t);
      expect(p.x).toBe(PASS_X);
      expect(p.heading).toBe(0); // 朝北，右手邊是 +x，山在 +x
      expect(FUJI.x - p.x).toBeGreaterThan(0);
      expect(cloudiness(t, p.y)).toBe(0);
      if (Math.abs(p.z) < Math.abs(poseAt(abeam).z)) abeam = t;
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
