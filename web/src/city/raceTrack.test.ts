import { describe, expect, it } from 'vitest';
import { bump, carTrack, GRID_SLOTS, motoTrack, TRACK_D, TRACK_ROAD_W, TRACK_W } from './raceTrack';
import { roadDist } from './suburbs';

const Q = (u: number, s: number) => ({ x: u, z: s }); // 局部座標直接當世界座標
const S0 = 4;
const tracks = [
  { name: '汽車', ...carTrack(Q, S0), maxSlope: 0.35, minTop: 1.9 },
  { name: '機車', ...motoTrack(Q, S0), maxSlope: 0.6, minTop: 1.5 }
];

describe('賽道（S88）', () => {
  it('bump：兩頭是 0、中間平頂是 1、連續', () => {
    expect(bump(0)).toBe(0);
    expect(bump(1)).toBe(0);
    expect(bump(0.5)).toBe(1);
    for (let t = 0; t < 1; t += 0.01) expect(Math.abs(bump(t + 0.01) - bump(t))).toBeLessThan(0.05);
  });

  for (const { name, track, roads, maxSlope, minTop } of tracks) {
    describe(name, () => {
      const loop = track.loop;
      const along = loop.reduce<number[]>((acc, p, k) => [...acc, k ? acc[k - 1]! + Math.hypot(p.x - loop[k - 1]!.x, p.z - loop[k - 1]!.z) : 0], []);

      it('迴圈頭尾同一點、取樣夠密、高度連續、有夠高的坡或跳台', () => {
        expect(loop[0]).toEqual(loop[loop.length - 1]);
        let top = 0;
        for (let k = 1; k < loop.length; k++) {
          const d = along[k]! - along[k - 1]!;
          expect(d).toBeLessThan(0.6);
          if (d > 1e-6) expect(Math.abs(loop[k]!.y - loop[k - 1]!.y) / d, `第 ${k} 點`).toBeLessThan(maxSlope);
          top = Math.max(top, loop[k]!.y);
        }
        expect(top).toBeGreaterThan(minTop);
      });

      it('不只一個環：一圈夠長、彎很多', () => {
        expect(along[along.length - 1]).toBeGreaterThan(250);
        // 累計轉了多少角度：單純一個環剛好一圈（2π），有髮夾彎、S 彎、折返就多很多
        let turned = 0;
        for (let k = 2; k < loop.length; k++) {
          const h0 = Math.atan2(loop[k - 1]!.x - loop[k - 2]!.x, loop[k - 1]!.z - loop[k - 2]!.z);
          const h1 = Math.atan2(loop[k]!.x - loop[k - 1]!.x, loop[k]!.z - loop[k - 1]!.z);
          turned += Math.abs(Math.atan2(Math.sin(h1 - h0), Math.cos(h1 - h0)));
        }
        expect(turned).toBeGreaterThan(4 * Math.PI);
      });

      it('不自己壓到自己：沿路相隔 15 以上的兩點，平面距離至少路寬加 2', () => {
        for (let i = 0; i < loop.length; i += 3)
          for (let j = i + 3; j < loop.length; j += 3) {
            const gap = Math.min(along[j]! - along[i]!, along[along.length - 1]! - (along[j]! - along[i]!));
            if (gap > 15) expect(Math.hypot(loop[i]!.x - loop[j]!.x, loop[i]!.z - loop[j]!.z), `${i}↔${j}`).toBeGreaterThan(TRACK_ROAD_W + 2);
          }
      });

      it('整條在賽道範圍裡（含土堤）', () => {
        for (const p of [...loop, ...track.props.map((b) => ({ x: (b.minX + b.maxX) / 2, z: (b.minZ + b.maxZ) / 2 }))]) {
          expect(Math.abs(p.x)).toBeLessThan(TRACK_W / 2);
          expect(p.z).toBeGreaterThan(S0);
          expect(p.z).toBeLessThan(S0 + TRACK_D);
        }
      });

      it('起跑格都在路面上、在終點線後面、彼此分開', () => {
        const f = { x: Math.sin(track.finish.heading), z: Math.cos(track.finish.heading) };
        expect(track.grid).toHaveLength(GRID_SLOTS);
        track.grid.forEach((g, i) => {
          expect(roadDist(loop, g)).toBeLessThan(TRACK_ROAD_W / 2 - 0.3);
          expect(loop.find((p) => Math.hypot(p.x - g.x, p.z - g.z) < 1)?.y).toBe(0);
          expect((g.x - track.finish.x) * f.x + (g.z - track.finish.z) * f.z).toBeLessThan(-1);
          track.grid.slice(i + 1).forEach((h) => expect(Math.hypot(g.x - h.x, g.z - h.z)).toBeGreaterThan(1.4));
        });
      });

      it('入口從外環（s = 0）接到迴圈', () => {
        const entry = roads.find((r) => !r.race)!;
        expect(entry.pts[0]).toMatchObject({ x: 0, z: 0 });
        expect(roadDist(loop, entry.pts[entry.pts.length - 1]!)).toBeLessThan(0.01);
      });

      it('土堤在彎道外側、不壓到路面', () => {
        for (const b of track.props) expect(roadDist(loop, { x: (b.minX + b.maxX) / 2, z: (b.minZ + b.maxZ) / 2 })).toBeGreaterThan(TRACK_ROAD_W / 2 + 0.2);
      });
    });
  }

  for (const { name, track, roads } of tracks)
    it(`${name}賽道入口旁的停車場：四格都在停車場裡、不壓到路、彼此分開`, () => {
      const inLot = (p: { x: number; z: number }) => p.x > track.lot.minX && p.x < track.lot.maxX && p.z > track.lot.minZ && p.z < track.lot.maxZ;
      expect(track.slots).toHaveLength(4);
      track.slots.forEach((p, i) => {
        expect(inLot(p)).toBe(true);
        for (const r of roads) expect(roadDist(r.pts, p)).toBeGreaterThan(r.w / 2 + 0.6);
        track.slots.slice(i + 1).forEach((q) => expect(Math.hypot(p.x - q.x, p.z - q.z)).toBeGreaterThan(1.4));
      });
      expect(track.loop.some((p) => inLot(p))).toBe(false);
    });

  it('越野賽道折返的彎都有土堤、汽車賽道沒有', () => {
    expect(tracks[0]!.track.props).toHaveLength(0);
    expect(tracks[1]!.track.props.length).toBeGreaterThan(50);
  });
});
