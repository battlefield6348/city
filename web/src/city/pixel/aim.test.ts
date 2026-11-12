import { describe, expect, it } from 'vitest';
import { grenadeLaunch } from '../grenadeCharge';
import { aimPoint, lob, lockNear, targetAt } from './aim';
import { shown } from './grid';
import { OBLIQUE, drawnHeight } from './grid';

describe('aimPoint', () => {
  const from = { x: 0, y: 0.3, z: 0 };
  it('游標下沒有目標：照胸口高度平射到游標', () => expect(aimPoint(from, { x: 5, z: -2 }, [])).toEqual({ x: 5, y: 0.3, z: -2 }));
  it('游標在人的圖上（身體在腳的北邊）：打他的實際位置', () => {
    const at = { x: 5, y: 0.3, z: 0 };
    expect(aimPoint(from, { x: 5.2, z: -0.6 }, [{ at, kind: 'person' }])).toBe(at);
  });
  it('飛機照高度往北畫：游標要指在畫出來的地方', () => {
    const at = { x: 5, y: 10, z: 0 };
    expect(aimPoint(from, { x: 5, z: -drawnHeight(10) * OBLIQUE }, [{ at, kind: 'air', ground: drawnHeight(10) }])).toBe(at);
    expect(aimPoint(from, { x: 5, z: 0 }, [{ at, kind: 'air', ground: drawnHeight(10) }]).y).toBe(0.3);
  });
  it('站在高架上的人也照高度往北挪', () => {
    const at = { x: 5, y: 1.5, z: 0 };
    const hit = targetAt({ x: 5, z: -1.2 * OBLIQUE - 0.5 }, [{ at, kind: 'person', ground: 1.2 }]);
    expect(hit?.at).toBe(at);
  });
  it('重疊時取南邊那個', () => {
    const a = { at: { x: 0, y: 0.3, z: 0 }, kind: 'person' as const };
    const b = { at: { x: 0, y: 0.3, z: 0.5 }, kind: 'person' as const };
    expect(targetAt({ x: 0, z: -0.2 }, [a, b])).toBe(b);
  });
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

describe('lockNear', () => {
  const t = (key: string, x: number) => ({ key, kind: 'car' as const, at: { x, y: 0.3, z: 0 } });
  const c = (x: number) => shown({ x, z: 0 }, 0);
  it('游標附近就鎖得到、挑最近的；鎖著的在 hold 內不換', () => {
    const o = { x: 0, y: 0, z: 0 };
    expect(lockNear(c(2), [t('a', 0), t('b', 3)], 4, 6, null, o, 100)).toBe('b');
    expect(lockNear(c(2), [t('a', 0), t('b', 3)], 4, 6, 'a', o, 100)).toBe('a');
    expect(lockNear(c(20), [t('a', 0)], 4, 6, 'a', o, 100)).toBeNull();
    expect(lockNear(c(50), [t('far', 50)], 4, 6, 'far', o, 40)).toBeNull(); // 離自己超過射程就鎖不到、鎖著的也掉
  });
});
