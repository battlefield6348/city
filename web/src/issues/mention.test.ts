import { describe, expect, it } from 'vitest';
import { mentionable } from './mention';

describe('mentionable', () => {
  it('開頭、空白、標點後面的 @ 算', () => {
    expect(mentionable('@a', 0)).toBe(true);
    expect(mentionable('cc @a', 3)).toBe(true);
    expect(mentionable('(@a', 1)).toBe(true);
    expect(mentionable('第一\n@a', 3)).toBe(true);
  });
  it('email、網址、程式碼的 @ 不算', () => {
    expect(mentionable('ryan@x.com', 4)).toBe(false);
    expect(mentionable('medium.com/@a', 11)).toBe(false);
    expect(mentionable('a@@b', 2)).toBe(false);
    expect(mentionable('abc', 1)).toBe(false);
  });
});
