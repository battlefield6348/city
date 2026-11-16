import { describe, expect, it } from 'vitest';
import { fromRoom, roomAt, ROOMS, roomWalk, spotAt, toRoom } from './warshipRooms';

const inside = (b: { minX: number; maxX: number; minZ: number; maxZ: number }, p: { x: number; z: number }) => p.x > b.minX && p.x < b.maxX && p.z > b.minZ && p.z < b.maxZ;

describe('軍艦的房間（S147 第 2 版）', () => {
  for (const r of Object.values(ROOMS)) {
    it(`${r.kind}：互動點都站得到（在範圍裡、不在設備裡），進來的位置不卡、在出口旁`, () => {
      const { bounds, boxes } = roomWalk(r, 0.12);
      for (const s of r.spots) {
        const p = fromRoom(r, s.at);
        expect(inside(bounds, p)).toBe(true);
        expect(boxes.some((b) => inside(b, p))).toBe(false);
        expect(spotAt(r, p)).toBe(s.fixture);
      }
      const sp = fromRoom(r, r.spawn);
      expect(inside(bounds, sp)).toBe(true);
      expect(boxes.some((b) => inside(b, sp))).toBe(false);
      expect(spotAt(r, sp)).toBe('exit');
      expect(roomAt(sp)).toBe(r);
      expect(toRoom(r, sp).x).toBeCloseTo(r.spawn.x);
      expect(toRoom(r, sp).z).toBeCloseTo(r.spawn.z);
    });
  }
  it('房間外面不算', () => {
    expect(roomAt({ x: 50, z: 50 })).toBeNull();
  });
});
