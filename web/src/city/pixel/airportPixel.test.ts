import { describe, expect, it } from 'vitest';
import { airportAt, type AirportSide } from '../airport';
import { airportPieces, glyphCells, localBox, pieceCovers, pieceRect, runwayNumbers, southFace, toLocal } from './airportPixel';
import { OBLIQUE } from './grid';

const SIDES: AirportSide[] = ['n', 's', 'e', 'w'];
const at = (side: AirportSide) => airportAt(side, 60, 3);

describe('機場像素圖（四個方位）', () => {
  for (const side of SIDES) {
    it(`${side}：航廈、塔台的圖跟碰撞方框同一個位置`, () => {
      const ap = at(side);
      const pieces = airportPieces(ap);
      const terminals = ap.blocks.filter((b) => b.kind === 'terminal');
      terminals.forEach((b, i) => {
        const glass = pieces.find((p) => p.key === `terminal${i}`)!.cubes.find((c) => c.mat === 'glass')!;
        for (const k of ['minX', 'maxX', 'minZ', 'maxZ'] as const) expect(glass[k]).toBeCloseTo(b.box[k]);
      });
      const tower = ap.blocks.find((b) => b.kind === 'tower')!;
      const body = pieces.find((p) => p.key === 'tower')!.cubes[0]!;
      for (const k of ['minX', 'maxX', 'minZ', 'maxZ'] as const) expect(body[k]).toBeCloseTo(tower.box[k]);
    });

    it(`${side}：空橋伸向停機坪那側、雨遮在下車處那側`, () => {
      const ap = at(side);
      const pieces = airportPieces(ap);
      const centerU = (key: string) => {
        const b = pieces.find((p) => p.key.startsWith(key))!.box;
        return toLocal(ap, { x: (b.minX + b.maxX) / 2, z: (b.minZ + b.maxZ) / 2 }).u;
      };
      expect(centerU('bridge')).toBeGreaterThan(7);
      expect(centerU('canopy')).toBeLessThan(3);
    });

    it(`${side}：圖的下緣是物件的南緣，往北多畫高度 × OBLIQUE`, () => {
      for (const p of airportPieces(at(side))) {
        const r = pieceRect(p);
        expect(r.maxZ).toBeCloseTo(p.front);
        expect(p.box.minZ - r.minZ).toBeCloseTo(OBLIQUE * p.top);
      }
    });
  }

  it('鏡頭看到的南面牆：北邊的機場是下車處那面、南邊的是停機坪那面、東西兩邊是兩頭', () => {
    expect(southFace(at('n'))).toBe('land');
    expect(southFace(at('s'))).toBe('air');
    expect(southFace(at('e'))).toBe('end');
    expect(southFace(at('w'))).toBe('end');
  });

  it('站在航廈北邊（圖蓋住的地方）被擋，站在南邊前面不擋', () => {
    const ap = at('e');
    const t = airportPieces(ap).find((p) => p.key === 'terminal1')!;
    const behind = { x: (t.box.minX + t.box.maxX) / 2, z: t.box.minZ - 0.3 };
    expect(pieceCovers(t, behind, behind.z)).toBe(true);
    const front = { x: behind.x, z: t.front + 0.5 };
    expect(pieceCovers(t, front, front.z)).toBe(false);
  });

  it('跑道編號照降落方向：東西向的跑道是 09／27、南北向是 18／36', () => {
    expect(runwayNumbers(at('n'))).toEqual({ a: '09', b: '27' }); // n：v 往 +x，a 在西頭、往東降落
    expect(runwayNumbers(at('e'))).toEqual({ a: '18', b: '36' }); // e：v 往 +z，a 在北頭、往南降落
    const s = runwayNumbers(at('s'));
    expect(s).toEqual({ a: '27', b: '09' });
  });

  it('漆在地上的字往 right 方向排、往 up 方向是上', () => {
    const cells = glyphCells('1', { u: 0, v: 0 }, { u: 0, v: 1 }, { u: 1, v: 0 }, 1);
    // 「1」最下排是 111：v 0～1 那排 u 0～3 都有
    expect(cells.filter((c) => c.v1 === 0).map((c) => c.u1).sort()).toEqual([0, 1, 2]);
    // 最上排只有中間一點：v 4～5、u 1～2
    expect(cells.filter((c) => c.v1 === 4)).toEqual([{ u1: 1, u2: 2, v1: 4, v2: 5 }]);
    const two = glyphCells('11', { u: 0, v: 0 }, { u: 0, v: 1 }, { u: -1, v: 0 }, 1);
    expect(Math.min(...two.map((c) => c.u1))).toBe(-7); // 往 −u 排兩個字（3 + 1 + 3）
  });

  it('localBox 跟 airport.ts 的方框同一套換算', () => {
    const ap = at('w');
    const b = localBox(ap, 3, 7, 1, 10);
    const terminal = ap.blocks[1]!.box;
    for (const k of ['minX', 'maxX', 'minZ', 'maxZ'] as const) expect(b[k]).toBeCloseTo(terminal[k]);
  });
});
