import { describe, expect, it } from 'vitest';
import { grenadeLaunch } from '../grenadeCharge';
import { aimPoint, lob } from './aim';

describe('aimPoint', () => {
  const from = { x: 0, y: 0.3, z: 0 };
  it('游標下沒有空中的東西：照胸口高度平射到游標', () => expect(aimPoint(from, { x: 5, z: -2 }, [])).toEqual({ x: 5, y: 0.3, z: -2 }));
  it('游標在直升機上：瞄它的中心', () => {
    const heli = { x: 5.5, y: 6, z: -2 };
    expect(aimPoint(from, { x: 5, z: -2 }, [heli])).toBe(heli);
  });
  it('離游標太遠的不算', () => expect(aimPoint(from, { x: 5, z: -2 }, [{ x: 9, y: 6, z: -2 }]).y).toBe(0.3));
});

describe('lob', () => {
  const G = 6;
  const land = (v: { x: number; y: number; z: number }) => {
    const t = (2 * v.y) / G;
    return { x: v.x * t, z: v.z * t };
  };
  it('丟得到就落在游標', () => {
    const p = land(lob(3, 4, 1, G));
    expect(p.x).toBeCloseTo(3);
    expect(p.z).toBeCloseTo(4);
  });
  it('太遠就落在蓄力能到的最遠處', () => {
    const { speed, up } = grenadeLaunch(0);
    const far = speed * ((2 * up) / G);
    const p = land(lob(100, 0, 0, G));
    expect(p.x).toBeCloseTo(far);
    expect(p.z).toBeCloseTo(0);
  });
  it('游標在腳下：往上丟、不往旁邊飛', () => {
    const v = lob(0, 0, 0.5, G);
    expect(v.x).toBe(0);
    expect(v.z).toBe(0);
    expect(v.y).toBeGreaterThan(0);
  });
});
