import { describe, expect, it, vi, afterEach } from 'vitest';
import { WORK_AREAS, workExample, type WorkArea } from './workExamples';
import { articles } from './articles';
import { searchArticles } from './search';
import { ISSUE_HELP, ISSUE_TYPE_ORDER, parentHelp } from './issueTypes';
import { TYPE_LABELS } from '@/api/issues';
import { stepsForRole } from './tours';
import { readProgress, saveProgress } from './useGuidePrefs';

afterEach(() => vi.unstubAllGlobals());
describe('工作指南與開票提示', () => {
  it('涵蓋系統全部票種，每種都有用途、問題、範例與完成條件提示', () => {
    expect(ISSUE_TYPE_ORDER).toEqual(Object.keys(TYPE_LABELS));
    for (const type of ISSUE_TYPE_ORDER) {
      expect(ISSUE_HELP[type].meaning.length).toBeGreaterThan(10);
      expect(ISSUE_HELP[type].questions).toHaveLength(3);
      expect(ISSUE_HELP[type].example).toBeTruthy();
      expect(ISSUE_HELP[type].template).toContain('##');
    }
    expect(parentHelp('subtask')).toContain('必須');
    expect(parentHelp('epic')).toContain('不能');
  });
  it('各工作面向都有可交付與可確認的例子，PM／QA 的內容也能搜尋', () => {
    for (const area of Object.keys(WORK_AREAS) as WorkArea[]) {
      for (const type of ISSUE_TYPE_ORDER) {
        const example = workExample(area, type);
        expect(example.title).toBeTruthy();
        expect(example.work).toBeTruthy();
        expect(example.done).toBeTruthy();
        if (type === 'subtask') expect(example.parent).toBeTruthy();
      }
    }
    expect(searchArticles('上線範圍').some(a => a.id === 'examples')).toBe(true);
    expect(searchArticles('訂單消失').some(a => a.id === 'types')).toBe(true);
    expect(workExample('qa', 'epic')).toEqual(workExample('pm', 'epic'));
  });
  it('能用正文與共用票種內容搜尋，並與分類一起篩選', () => {
    expect(searchArticles('電子郵件').some(a => a.id === 'types')).toBe(true);
    expect(searchArticles('環境').some(a => a.id === 'examples')).toBe(true);
    expect(searchArticles('子任務', '從這裡開始').every(a => a.category === '從這裡開始')).toBe(true);
    expect(searchArticles('完全不存在的搜尋字串')).toEqual([]);
    expect(searchArticles('')).toHaveLength(articles.length);
    expect(new Set(articles.map(a => a.id)).size).toBe(articles.length);
  });
});
describe('導覽權限與儲存', () => {
  it('檢視者不會進入建立或修改練習', () => {
    const viewer = stepsForRole('viewer');
    expect(viewer.some(s => s.practice === 'create' || s.practice === 'update')).toBe(false);
    expect(viewer.some(s => s.id === 'read-only')).toBe(true);
    for (const role of ['admin', 'member'] as const) {
      expect(stepsForRole(role).some(s => s.practice === 'create')).toBe(true);
      expect(stepsForRole(role).some(s => s.practice === 'update')).toBe(true);
    }
  });
  it('保留 S109 完成紀錄，隔離帳號並安全處理毀損或不可用的儲存', () => {
    const data = new Map<string, string>();
    vi.stubGlobal('localStorage', { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => data.set(k, v) });
    data.set('old', '1');
    expect(readProgress('old')?.status).toBe('completed');
    saveProgress('account-1', 'skipped', 2);
    expect(readProgress('account-1')).toEqual({ status: 'skipped', step: 2 });
    expect(readProgress('account-2')).toBeNull();
    data.set('broken', '{'); expect(readProgress('broken')).toBeNull();
    data.set('invalid', '{"status":"completed","step":-1}'); expect(readProgress('invalid')).toBeNull();
    vi.stubGlobal('localStorage', { getItem: () => { throw Error('blocked'); }, setItem: () => { throw Error('blocked'); } });
    expect(readProgress('x')).toBeNull();
    expect(() => saveProgress('x', 'completed', 1)).not.toThrow();
  });
});
