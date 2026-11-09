import { describe, expect, it } from 'vitest';
import { NO_EPIC, epicOf, epicOptions, matchesEpic, parseEpicList, pruneEpics } from './epicFilter';

describe('epicOf', () => {
  it('Epic 本身是自己，其他取 epic_key，沒有就是未分類', () => {
    expect(epicOf({ key: 'IINI-58', type: 'epic' })).toBe('IINI-58');
    expect(epicOf({ key: 'IINI-87', type: 'story', epic_key: 'IINI-58' })).toBe('IINI-58');
    expect(epicOf({ key: 'IINI-409', type: 'subtask', epic_key: 'IINI-20' })).toBe('IINI-20');
    expect(epicOf({ key: 'IINI-9', type: 'story' })).toBe(NO_EPIC);
    expect(epicOf({ key: 'IINI-9', type: 'story', epic_key: null })).toBe(NO_EPIC);
  });
});

describe('matchesEpic', () => {
  const story = { key: 'IINI-87', type: 'story', epic_key: 'IINI-58' } as const;
  it('沒選＝不限', () => expect(matchesEpic(story, [])).toBe(true));
  it('多選是其中任一', () => {
    expect(matchesEpic(story, ['IINI-20', 'IINI-58'])).toBe(true);
    expect(matchesEpic(story, ['IINI-20'])).toBe(false);
  });
  it('未分類只命中沒有 Epic 的單，Epic 本身算自己那一個', () => {
    expect(matchesEpic({ key: 'IINI-9', type: 'task' }, [NO_EPIC])).toBe(true);
    expect(matchesEpic(story, [NO_EPIC])).toBe(false);
    expect(matchesEpic({ key: 'IINI-58', type: 'epic' }, ['IINI-58'])).toBe(true);
    expect(matchesEpic({ key: 'IINI-58', type: 'epic' }, [NO_EPIC])).toBe(false);
  });
});

describe('epicOptions', () => {
  it('未分類最前面，其餘依名稱排，標籤含單號', () => {
    const opts = epicOptions([{ key: 'IINI-39', summary: '後台報表' }, { key: 'IINI-1', summary: '會員系統' }]);
    expect(opts[0]).toEqual({ label: '未分類', value: 'none' });
    const expected = ['後台報表', '會員系統'].sort((x, y) => x.localeCompare(y));
    expect(opts.slice(1).map((o) => o.label.split(' ')[1])).toEqual(expected);
    expect(opts[1]!.label).toMatch(/^IINI-\d+ /);
  });
});

describe('parseEpicList', () => {
  it('只留單號格式與未分類，其他丟掉', () => {
    expect(parseEpicList(['IINI-58', 'none', 'x', 3, '', 'IINI-', 'a b-1'])).toEqual(['IINI-58', 'none']);
  });
  it('不是陣列給空陣列', () => {
    for (const bad of [null, undefined, 'IINI-1', {}, 3]) expect(parseEpicList(bad)).toEqual([]);
  });
});

describe('pruneEpics', () => {
  it('已經不存在的 Epic 丟掉，未分類與還在的保留', () => {
    expect(pruneEpics(['IINI-58', 'IINI-99', 'none'], [{ key: 'IINI-58', summary: 'x' }])).toEqual(['IINI-58', 'none']);
    expect(pruneEpics([], [])).toEqual([]);
    expect(pruneEpics(['IINI-1'], [])).toEqual([]);
  });
});

