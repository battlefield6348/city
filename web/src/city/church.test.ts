import { describe, expect, it } from 'vitest';

import { addCandle, CANDLE_LABEL, CANDLE_LIFE, CANDLES_PER_USER, CHURCH_INTERIOR, DOOR_W, MAX_CANDLES, nearestSeat, packCandles, parseCandles, PEW_SEATS } from './church';
import type { Box } from './walk';

const inBox = (p: { x: number; z: number }, b: Box) => p.x >= b.minX && p.x <= b.maxX && p.z >= b.minZ && p.z <= b.maxZ;

describe('教堂', () => {
  it('正門留開口：門口中線走得進去', () => {
    for (let z = 4; z <= 6; z += 0.1) expect(CHURCH_INTERIOR.walls.some((b) => inBox({ x: 0, z }, b))).toBe(false);
    expect(DOOR_W).toBeGreaterThan(0.6);
  });

  it('座位不在牆裡', () => {
    for (const s of PEW_SEATS) expect(CHURCH_INTERIOR.walls.some((b) => inBox(s, b))).toBe(false);
  });

  it('找最近的空位，有人坐就跳過，坐滿回 null', () => {
    const seats = [{ x: 0, z: 0 }, { x: 1, z: 0 }];
    expect(nearestSeat(seats, { x: 0.1, z: 0 }, [])).toEqual({ x: 0, z: 0 });
    expect(nearestSeat(seats, { x: 0.1, z: 0 }, [{ x: 0, z: 0 }])).toEqual({ x: 1, z: 0 });
    expect(nearestSeat(seats, { x: 0, z: 0 }, seats)).toBeNull();
  });

  it('蠟燭：每人最多幾根、燭台滿了不收、燒完拿掉', () => {
    let list = addCandle([], 1, 'x'.repeat(100), 0);
    expect(list[0]!.label).toHaveLength(CANDLE_LABEL);
    expect(list[0]!.until).toBe(CANDLE_LIFE);
    for (let i = 0; i < CANDLES_PER_USER + 2; i++) list = addCandle(list, 1, String(i), i);
    expect(list.filter((c) => c.user === 1)).toHaveLength(CANDLES_PER_USER);
    let full = Array.from({ length: MAX_CANDLES }, (_, i) => ({ user: 100 + i, label: '', until: 99999 }));
    expect(addCandle(full, 2, '', 0)).toHaveLength(MAX_CANDLES);
    full = addCandle(full, 2, '', 100000);
    expect(full).toHaveLength(1);
  });

  it('打包拆開一樣，壞資料跳過', () => {
    const list = addCandle([], 3, '借小明的火', 10);
    expect(parseCandles({ cd: packCandles(list) })).toEqual(list.map((c) => ({ ...c, until: Math.round(c.until) })));
    expect(parseCandles({ cd: [[1.5, 'a', 1], ['x'], [2, 'b', Infinity], [4, 'ok', 5]] })).toEqual([{ user: 4, label: 'ok', until: 5 }]);
    expect(parseCandles({})).toBeNull();
  });
});
