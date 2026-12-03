import { describe, expect, it } from 'vitest';
import { bodyParts } from './carMod';
import { futureVehicle, PRIVATE_BIKE_ZONES, PRIVATE_VEHICLES } from './futureVehicles';

const area = (g: import('three').BufferGeometry) => g.getAttribute('position').count; // 近似：頂點數夠比大小
const BIKES = ['motorcycle', 'nsr250r', 'scooter125'];

describe('私人載具的賽博龐克造型（S225）', () => {
  for (const name of Object.keys(PRIVATE_VEHICLES)) {
    it(`${name}：建得出來、烤漆找得到車身`, () => {
      const parts = futureVehicle(name)!;
      expect(parts.length).toBeGreaterThan(2);
      if (BIKES.includes(name)) {
        // 機車照材質分區：車殼、座墊、車架都要有
        for (const z of [1, 2, 3]) expect(parts.some((p) => PRIVATE_BIKE_ZONES[p.mat] === z)).toBe(true);
      } else {
        for (const w of ['fl', 'fr', 'rl', 'rr']) expect(parts.some((p) => p.name === `wheel-${w}`)).toBe(true);
        const body = bodyParts(parts.map((p) => ({ rgb: [p.color.r, p.color.g, p.color.b], area: area(p.geo), textured: false })));
        expect(body.length).toBeGreaterThan(0);
      }
    });
  }
});
