import { describe, expect, it } from 'vitest';

import { toEdge, toMap, type MapView } from './minimap';

const close = (a: { x: number; y: number }, b: { x: number; y: number }) => {
  expect(a.x).toBeCloseTo(b.x, 6);
  expect(a.y).toBeCloseTo(b.y, 6);
};

describe('toMap', () => {
  it('以人為中心、依比例換成像素（面向 +z 時前方在上、+x 在右邊的反方向）', () => {
    const v: MapView = { x: 10, z: 5, heading: 0, scale: 2 };
    close(toMap({ x: 10, z: 5 }, v), { x: 0, y: 0 });
    close(toMap({ x: 10, z: 9 }, v), { x: 0, y: -8 });
    close(toMap({ x: 10, z: 2 }, v), { x: 0, y: 6 });
    // 面向 +z 時右手邊是 -x
    close(toMap({ x: 7, z: 5 }, v), { x: 6, y: 0 });
    close(toMap({ x: 12, z: 5 }, v), { x: -4, y: 0 });
  });

  it.each([0, Math.PI / 2, Math.PI, -Math.PI / 3, 2.4])('跟著轉：面對的方向永遠在正上方、右手邊在右邊（heading %f）', (heading) => {
    const v: MapView = { x: -3, z: 4, heading, scale: 1.5 };
    const ahead = { x: v.x + Math.sin(heading) * 10, z: v.z + Math.cos(heading) * 10 };
    close(toMap(ahead, v), { x: 0, y: -15 });
    // 左手邊是 (cos h, -sin h)
    const left = { x: v.x + Math.cos(heading) * 4, z: v.z - Math.sin(heading) * 4 };
    close(toMap(left, v), { x: -6, y: 0 });
  });
});

describe('toEdge', () => {
  it('範圍內的點不用貼邊', () => {
    expect(toEdge({ x: 30, y: -40 }, 80)).toBeNull();
    expect(toEdge({ x: 0, y: 80 }, 80)).toBeNull();
  });

  it('範圍外的點貼到圓周上、方向不變，並給出指向它的角度（0 是正上方、順時針為正）', () => {
    const up = toEdge({ x: 0, y: -200 }, 80)!;
    close(up, { x: 0, y: -80 });
    expect(up.angle).toBeCloseTo(0, 6);

    const right = toEdge({ x: 300, y: 0 }, 80)!;
    close(right, { x: 80, y: 0 });
    expect(right.angle).toBeCloseTo(Math.PI / 2, 6);

    const back = toEdge({ x: 0, y: 90 }, 80)!;
    close(back, { x: 0, y: 80 });
    expect(Math.abs(back.angle)).toBeCloseTo(Math.PI, 6);

    const diag = toEdge({ x: -300, y: -400 }, 50)!;
    close(diag, { x: -30, y: -40 });
    expect(diag.angle).toBeCloseTo(-Math.atan2(3, 4), 6);
  });
});
