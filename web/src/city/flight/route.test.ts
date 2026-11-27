import { describe, expect, it } from 'vitest';
import { AIRPORT_Z, cloudiness, phaseAt, poseAt, ROUTES, SKIP_TO, T_END, T_SWITCH, T_SWITCH2, T_TOUCH } from './route';

describe('flight route', () => {
  for (const r of ROUTES) {
    describe(r.name, () => {
      it('跑道上等待、離地後一路爬升，兩次換段都在雲裡全白', () => {
        expect(poseAt(r, 0).y).toBeLessThan(5);
        expect(poseAt(r, 10).y).toBeLessThan(5);
        for (let t = 17; t < T_SWITCH; t++) expect(poseAt(r, t).y).toBeGreaterThan(poseAt(r, t - 1).y);
        for (const s of [T_SWITCH, T_SWITCH2]) for (let t = s - 3; t <= s + 3; t += 0.5) expect(cloudiness(r, t, poseAt(r, t).y)).toBeGreaterThan(0.95);
      });

      it('直直飛過地標：地標一直在右手邊、晴朗，正橫在兩分鐘左右', () => {
        let abeam = 50, best = Infinity;
        for (let t = 50; t < 215; t += 1) {
          const p = poseAt(r, t);
          expect(p.heading).toBe(r.heading);
          expect(cloudiness(r, t, p.y)).toBe(0);
          // 右手邊 (cos h, -sin h) 指向地標（原點）那側
          expect(Math.cos(p.heading) * -p.x - Math.sin(p.heading) * -p.z).toBeGreaterThan(0);
          const d = Math.hypot(p.x, p.z);
          if (d < best) { best = d; abeam = t; }
        }
        expect(abeam).toBeGreaterThan(110);
        expect(abeam).toBeLessThan(140);
        expect(phaseAt(abeam)).toBe('sight');
        expect(phaseAt(SKIP_TO)).toBe('sight');
      });

      it('約 5 分鐘降落在機場跑道上、滑行停住', () => {
        expect(T_END).toBeGreaterThan(280);
        expect(T_END).toBeLessThan(320);
        const touch = poseAt(r, T_TOUCH);
        expect(touch.y).toBeCloseTo(3);
        expect(Math.abs(touch.z - AIRPORT_Z)).toBeLessThan(1);
        expect(poseAt(r, T_TOUCH - 0.1).z).toBeGreaterThan(touch.z); // 從南邊進場
        const stop = poseAt(r, T_END);
        expect(poseAt(r, T_END - 1).z).toBeCloseTo(stop.z);
        expect(AIRPORT_Z - stop.z).toBeGreaterThan(200);
        expect(phaseAt(T_END)).toBe('landed');
      });
    });
  }
});
