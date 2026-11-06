import { describe, expect, it } from 'vitest';
import { crossed, GATES, gatesOf, startLap, stepLap, type Lap } from './race';
import { carTrack, motoTrack } from './raceTrack';

const Q = (u: number, s: number) => ({ x: u, z: s });

for (const [name, make] of [['汽車', carTrack], ['機車', motoTrack]] as const) {
  describe(`${name}賽道的檢查點與圈速（S88-3）`, () => {
    const { track } = make(Q, 4);
    const gates = gatesOf(track);
    const L = track.loop;
    const fi = L.reduce((b, p, i) => (Math.hypot(p.x - track.finish.x, p.z - track.finish.z) < Math.hypot(L[b]!.x - track.finish.x, L[b]!.z - track.finish.z) ? i : b), 0);
    // 從終點線前一點開始，照迴圈順序開 n 點（每點 1 秒）
    const drive = (from: number, n: number, dir = 1) => Array.from({ length: n }, (_, k) => L[(((from + dir * k) % (L.length - 1)) + (L.length - 1)) % (L.length - 1)]!);

    it(`${GATES} 個檢查點、第一個在終點線上、彼此隔得夠遠`, () => {
      expect(gates).toHaveLength(GATES);
      expect(Math.hypot(gates[0]!.x - track.finish.x, gates[0]!.z - track.finish.z)).toBeLessThan(0.5);
      gates.forEach((g, i) => gates.slice(i + 1).forEach((h) => expect(Math.hypot(g.x - h.x, g.z - h.z)).toBeGreaterThan(8)));
    });

    it('線段經過檢查點才算（量這一格移動的整段，快車不漏判）', () => {
      const g = gates[0]!;
      const f = { x: Math.sin(g.heading), z: Math.cos(g.heading) };
      expect(crossed(g, { x: g.x - f.x * 3, z: g.z - f.z * 3 }, { x: g.x + f.x * 3, z: g.z + f.z * 3 })).toBe(true);
      expect(crossed(g, { x: g.x + 10, z: g.z + 10 }, { x: g.x + 11, z: g.z + 10 })).toBe(false);
    });

    it('順著開過終點線開始計時，倒著開不算', () => {
      expect(startLap(gates, L[fi - 2]!, L[fi + 2]!, 0)).toMatchObject({ next: 1, lap: 1, start: 0, laps: [] });
      expect(startLap(gates, L[fi + 2]!, L[fi - 2]!, 0)).toBeNull();
    });

    it('依序過完全部檢查點回到終點線才算一圈，圈速是經過的時間', () => {
      const path = drive(fi - 2, (L.length - 1) * 2 + 4);
      let lap: Lap | null = null;
      path.forEach((p, k) => {
        if (k === 0) return;
        lap = lap ? stepLap(gates, lap, path[k - 1]!, p, k) : startLap(gates, path[k - 1]!, p, k);
      });
      expect(lap!.laps).toHaveLength(2);
      expect(lap!.laps[0]).toBeGreaterThan(L.length - 10);
      expect(lap!.laps[0]).toBeLessThan(L.length + 10);
      expect(lap!.lap).toBe(3);
    });

    it('抄捷徑（跳過一個檢查點）回到終點線不算一圈', () => {
      let lap = startLap(gates, L[fi - 2]!, L[fi + 2]!, 0)!;
      // 直接從終點線後面跳到終點線前面：中間的檢查點都沒過
      lap = stepLap(gates, lap, L[fi + 2]!, L[fi - 2]!, 10);
      lap = stepLap(gates, lap, L[fi - 2]!, L[fi + 2]!, 11);
      expect(lap.laps).toHaveLength(0);
      expect(lap.next).toBe(1);
    });
  });
}
