import { describe, expect, it } from 'vitest';
import { MAX_HP } from './combat';
import { eatSnack } from './snacks';

describe('eatSnack', () => {
  it('汽水、珍珠奶茶、泡麵補的血不一樣，補到滿就停', () => {
    expect(eatSnack(50, 'soda')).toBe(70);
    expect(eatSnack(50, 'boba')).toBe(85);
    expect(eatSnack(40, 'noodles')).toBe(90);
    expect(eatSnack(90, 'noodles')).toBe(MAX_HP);
    expect(eatSnack(MAX_HP, 'soda')).toBe(MAX_HP);
  });
});
