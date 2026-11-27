import { describe, expect, it } from 'vitest';
import { cloudiness, FUJI, fujiHeight, ORBIT_R, phaseAt, poseAt, SKIP_TO, T_SWITCH } from './route';

describe('flight route', () => {
  it('跑道上等待、離地後一路爬升，換段時在雲裡全白', () => {
    expect(poseAt(0).y).toBeLessThan(5);
    expect(poseAt(10).y).toBeLessThan(5);
    for (let t = 17; t < T_SWITCH; t++) expect(poseAt(t).y).toBeGreaterThan(poseAt(t - 1).y);
    for (let t = T_SWITCH - 3.5; t <= T_SWITCH + 3.5; t += 0.5) expect(cloudiness(t, poseAt(t).y)).toBeGreaterThan(0.95);
    expect(phaseAt(SKIP_TO)).toBe('cloud');
  });

  it('破雲後晴朗、繞山時山一直在右手邊', () => {
    for (const t of [60, 120, 400]) {
      const p = poseAt(t);
      expect(cloudiness(t, p.y)).toBe(0);
      expect(Math.hypot(p.x - FUJI.x, p.z - FUJI.z)).toBeCloseTo(ORBIT_R);
      // 機身右手邊（three：rotation.y = heading 時本地 +x 轉到世界）
      const right = { x: Math.cos(p.heading), z: -Math.sin(p.heading) };
      const toFuji = { x: (FUJI.x - p.x) / ORBIT_R, z: (FUJI.z - p.z) / ORBIT_R };
      expect(right.x * toFuji.x + right.z * toFuji.z).toBeGreaterThan(0.99);
    }
    expect(phaseAt(60)).toBe('view');
  });

  it('富士山山頂有火口、山腳歸零', () => {
    expect(fujiHeight(400)).toBeGreaterThan(fujiHeight(0));
    expect(fujiHeight(400)).toBeLessThanOrEqual(FUJI.peak);
    expect(fujiHeight(FUJI.radius)).toBe(0);
  });
});
