import { describe, expect, it } from 'vitest';
import { parseWraiths } from './shadowWraith';

describe('parseWraiths', () => {
  it('收好的格式', () => {
    expect(parseWraiths([[1, 2, 3, 0], [4.5, 0.3, -2, 1]])).toEqual([[1, 2, 3, 0], [4.5, 0.3, -2, 1]]);
  });
  it('壞掉、太多、種類不認得都當沒有', () => {
    expect(parseWraiths(undefined)).toBeUndefined();
    expect(parseWraiths([])).toBeUndefined();
    expect(parseWraiths([[1, 2, 3]])).toBeUndefined();
    expect(parseWraiths([[1, 2, 3, 2]])).toBeUndefined();
    expect(parseWraiths([[1, NaN, 3, 0]])).toBeUndefined();
    expect(parseWraiths([[1, 2, 1e9, 0]])).toBeUndefined();
    expect(parseWraiths(Array(5).fill([0, 0, 0, 0]))).toBeUndefined();
  });
});
