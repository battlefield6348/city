import { describe, expect, it } from 'vitest';
import { KONAMI, KONAMI_GAP, KONAMI_REVERSE, kaijuClock, kaijuLeft, konami, npcKaijuId, npcKaijuOwner, pickPrey } from './kaiju';

const press = (codes: string[], gap = 0.2) => {
  const buf = { n: 0, at: 0 };
  return codes.map((c, i) => konami(buf, c, 1 + i * gap));
};

describe('konami', () => {
  it('整串照順序按完才觸發一次', () => {
    const r = press(KONAMI);
    expect(r.slice(0, -1).every((x) => !x)).toBe(true);
    expect(r[r.length - 1]).toBe(true);
  });

  it('按錯中斷，之後重按一整串還是觸發', () => {
    const r = press(['ArrowUp', 'ArrowUp', 'ArrowLeft', ...KONAMI]);
    expect(r.filter(Boolean)).toHaveLength(1);
    expect(r[r.length - 1]).toBe(true);
  });

  it('多按一個上（上上上下下…）也算', () => {
    expect(press(["ArrowUp", ...KONAMI]).pop()).toBe(true);
  });

  it('兩個鍵隔太久要重來', () => {
    const buf = { n: 0, at: 0 };
    KONAMI.slice(0, 4).forEach((c, i) => konami(buf, c, 1 + i * 0.2));
    let t = 1 + 4 * 0.2 + KONAMI_GAP + 0.1;
    expect(KONAMI.slice(4).map((c) => konami(buf, c, (t += 0.2))).some(Boolean)).toBe(false);
  });

  it('觸發後歸零，不會接著一個鍵又觸發', () => {
    const buf = { n: 0, at: 0 };
    KONAMI.forEach((c, i) => konami(buf, c, 1 + i * 0.2));
    expect(konami(buf, 'ArrowRight', 3)).toBe(false);
  });
});

describe('倒數', () => {
  it('剩幾秒、顯示 m:ss', () => {
    expect(kaijuLeft(10_000, 4_000)).toBe(6);
    expect(kaijuLeft(10_000, 12_000)).toBe(0);
    expect(kaijuClock(300)).toBe('5:00');
    expect(kaijuClock(61.2)).toBe('1:02');
    expect(kaijuClock(0)).toBe('0:00');
  });
});

import { KAIJU_HP, kaijuDamage, kaijuDistance, rayKaiju } from './kaiju';

describe('打怪獸', () => {
  it('子彈刮痧、爆炸全額、近戰打不到；一個人用步槍要打很久', () => {
    expect(kaijuDamage('knife', 50)).toBe(0);
    expect(kaijuDamage('rocket', 100)).toBe(100);
    const rifleDps = kaijuDamage('rifle', 25) * 10;
    expect(KAIJU_HP / rifleDps).toBeGreaterThan(120);
    expect(kaijuDamage('unknown', 10)).toBe(0);
  });

  it('射線打得到身體、打不到旁邊；朝向會轉', () => {
    const k = { x: 10, y: 0, z: 0, heading: Math.PI / 2 }; // 頭朝 +x
    expect(rayKaiju({ x: 10, y: 5, z: -30 }, { x: 0, y: 0, z: 1 }, k)).toBeCloseTo(30 - 2.6, 1);
    expect(rayKaiju({ x: 10, y: 15, z: -30 }, { x: 0, y: 0, z: 1 }, k)).toBeNull(); // 太高
    expect(rayKaiju({ x: 30, y: 5, z: -30 }, { x: 0, y: 0, z: 1 }, k)).toBeNull(); // 頭前面 20 外
    expect(rayKaiju({ x: 15, y: 5, z: -30 }, { x: 0, y: 0, z: 1 }, k)).not.toBeNull(); // 頭那段
    expect(rayKaiju({ x: 10, y: 5, z: -30 }, { x: 0, y: 0, z: 1 }, k, 0.5)).toBeCloseTo(30 - 1.3, 1); // 畫一半大（S236 小巨人）
    expect(rayKaiju({ x: 10, y: 8, z: -30 }, { x: 0, y: 0, z: 1 }, k, 0.5)).toBeNull(); // 一半大時 8 已經太高
  });

  it('爆炸離身體多遠', () => {
    const k = { x: 0, y: 0, z: 0, heading: 0 };
    expect(kaijuDistance({ x: 0, y: 5, z: 0 }, k)).toBe(0);
    expect(kaijuDistance({ x: 4.6, y: 5, z: 0 }, k)).toBeCloseTo(2, 5);
  });
});

import { BREATH_MIN, stepEnergy } from './kaiju';

describe('吐息能量', () => {
  it('滿的噴 5 秒用光、空的充 5 秒滿', () => {
    let e = 1;
    for (let i = 0; i < 49; i++) e = stepEnergy(e, true, 0.1);
    expect(e).toBeGreaterThan(0);
    e = stepEnergy(e, true, 0.1);
    expect(e).toBeCloseTo(0, 6);
    for (let i = 0; i < 50; i++) e = stepEnergy(e, false, 0.1);
    expect(e).toBeCloseTo(1, 6);
    expect(stepEnergy(1, false, 1)).toBe(1);
    expect(BREATH_MIN).toBeLessThan(0.2);
  });
});

describe('召喚電腦怪獸（S129）', () => {
  it('右右左左下下上上：反過來那串才算，正的那串不算', () => {
    const buf = { n: 0, at: 0 };
    expect(KONAMI_REVERSE).toEqual(['ArrowRight', 'ArrowRight', 'ArrowLeft', 'ArrowLeft', 'ArrowDown', 'ArrowDown', 'ArrowUp', 'ArrowUp']);
    expect(KONAMI_REVERSE.map((c, i) => konami(buf, c, 1 + i * 0.2, KONAMI_REVERSE)).pop()).toBe(true);
    const buf2 = { n: 0, at: 0 };
    expect(KONAMI.map((c, i) => konami(buf2, c, 1 + i * 0.2, KONAMI_REVERSE)).some(Boolean)).toBe(false);
    const buf3 = { n: 0, at: 0 }; // 多按一個「右」照樣算
    expect(['ArrowRight', ...KONAMI_REVERSE].map((c, i) => konami(buf3, c, 1 + i * 0.2, KONAMI_REVERSE)).pop()).toBe(true);
  });

  it('編號是負的、換得回召喚的人，連線編號不算', () => {
    expect(npcKaijuId(0)).toBeLessThan(-999);
    expect(npcKaijuOwner(npcKaijuId(7))).toBe(7);
    expect(npcKaijuOwner(3)).toBeNull();
    expect(npcKaijuOwner(-1)).toBeNull();
  });

  it('pickPrey 跳過空的類別、只從最近的幾個裡挑', () => {
    const far = Array.from({ length: 10 }, (_, i) => ({ x: 100 + i, z: 0 }));
    const near = { x: 1, z: 0 };
    let n = 0;
    const rand = () => [0.99, 0][n++ % 2]!; // 挑最後一類、那類的第一個（最近的）
    expect(pickPrey([[], far, [near, { x: 50, z: 0 }]], { x: 0, z: 0 }, rand)).toBe(near);
    for (let i = 0; i < 30; i++) expect(pickPrey([far], { x: 0, z: 0 }, Math.random, 3)!.x).toBeLessThan(103);
    expect(pickPrey([[], []], { x: 0, z: 0 }, Math.random)).toBeNull();
  });
});

import { VENT_MAX_R, VENT_MIN_R, ventRadius } from './kaiju';
import { parsePeer } from './peers';

describe('巨人（S188）', () => {
  it('蒸氣爆發半徑照蓄力、夾在上下限', () => {
    expect(ventRadius(0)).toBe(VENT_MIN_R);
    expect(ventRadius(1)).toBe(VENT_MAX_R);
    expect(ventRadius(5)).toBe(VENT_MAX_R);
    expect(ventRadius(0.5)).toBeCloseTo((VENT_MIN_R + VENT_MAX_R) / 2);
  });
  it('kt: 1 才是巨人，只有走路時收', () => {
    expect(parsePeer({ m: 'walk', x: 0, z: 0, h: 0, kj: 100, kt: 1 }, 8)!.titan).toBe(true);
    expect(parsePeer({ m: 'walk', x: 0, z: 0, h: 0, kj: 100, kt: 'yes' }, 8)!.titan).toBe(false);
    expect(parsePeer({ m: 'drive', x: 0, z: 0, h: 0, kt: 1 }, 8)!.titan).toBe(false);
  });
});

import { KONAMI as K2, TITAN_CODE, TITAN_CODE_REVERSE } from './kaiju';

describe('巨人秘技（S188）', () => {
  const type = (seq: string[], codes: string[]) => {
    const buf = { n: 0, at: 0 };
    return codes.map((c, i) => konami(buf, c, i * 0.1, seq)).some(Boolean);
  };
  it('上上下下上上下下變巨人，跟恐龍的秘技互不觸發', () => {
    expect(type(TITAN_CODE, TITAN_CODE)).toBe(true);
    expect(type(K2, TITAN_CODE)).toBe(false);
    expect(type(TITAN_CODE, K2)).toBe(false);
    expect(type(TITAN_CODE_REVERSE, ['ArrowDown', 'ArrowDown', 'ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowDown', 'ArrowUp', 'ArrowUp'])).toBe(true);
  });
});
