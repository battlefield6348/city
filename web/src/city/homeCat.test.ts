import { describe, expect, it } from 'vitest';
import { homeAt } from './costco';
import { CAT_OIIA_DURATION, createHomeCat, nearHomeCat, stepHomeCat, tapHomeCat } from './homeCat';
import type { District } from './layout';

const stubDistricts: District[] = [{ key: 'A', name: 'A', status: null, x: 0, z: 0, width: 10, depth: 10, buildingCount: 1 }];

describe('homeCat (S199 窗邊 OIIA CAT)', () => {
  it('triggers OIIA spin immediately on single tap', () => {
    const home = homeAt(stubDistricts)!;
    const cat = createHomeCat(home);

    const first = tapHomeCat(cat);
    expect(first.triggered).toBe(true);
    expect(cat.oiiaLeft).toBe(CAT_OIIA_DURATION);

    // Finishes spinning after duration
    for (let i = 0; i < 40; i++) stepHomeCat(cat, 0.2);
    expect(cat.oiiaLeft).toBe(0);
  });

  it('detects nearHomeCat only on 1F', () => {
    const home = homeAt(stubDistricts)!;
    const cat = createHomeCat(home);
    const pos = { x: home.catSpot.x + 0.2, z: home.catSpot.z };
    expect(nearHomeCat(home, cat, pos, 0)).toBe(true);
    expect(nearHomeCat(home, cat, pos, 0.88)).toBe(false);
  });
});
