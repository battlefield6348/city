import { describe, expect, it } from 'vitest';
import { parseAssigneePrefs } from './assigneePrefs';

describe('parseAssigneePrefs', () => {
  it('沒存過、壞掉的資料預設開', () => {
    for (const bad of [null, undefined, 'x', 3, [], {}, { includeSubtasks: 'false' }, { includeSubtasks: 0 }, { includeSubtasks: null }]) {
      expect(parseAssigneePrefs(bad)).toEqual({ includeSubtasks: true });
    }
  });
  it('只有明確存了 false 才關', () => {
    expect(parseAssigneePrefs({ includeSubtasks: false })).toEqual({ includeSubtasks: false });
    expect(parseAssigneePrefs({ includeSubtasks: true })).toEqual({ includeSubtasks: true });
  });
});
