import { describe, expect, it } from 'vitest';
import { pickRange } from './pickRange';
const keys = ['IINI-9', 'IINI-7', 'IINI-5', 'IINI-3'];
describe('pickRange', () => {
  it('covers both ends in either direction', () => {
    expect(pickRange(keys, 'IINI-7', 'IINI-3')).toEqual(['IINI-7', 'IINI-5', 'IINI-3']);
    expect(pickRange(keys, 'IINI-3', 'IINI-7')).toEqual(['IINI-7', 'IINI-5', 'IINI-3']);
  });
  it('falls back to the single row without a usable anchor', () => {
    expect(pickRange(keys, null, 'IINI-5')).toEqual(['IINI-5']);
    expect(pickRange(keys, 'IINI-99', 'IINI-5')).toEqual(['IINI-5']);
  });
});
