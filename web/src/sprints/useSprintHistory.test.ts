import { effectScope, nextTick } from 'vue';
import { describe, expect, it, vi } from 'vitest';
import type { IssueSummary } from '@/api/issues';
import type { Sprint } from '@/api/sprints';
import { useSprintHistory } from './useSprintHistory';

const api = vi.hoisted(() => vi.fn());
vi.mock('@/api/client', () => ({ api }));
vi.mock('@/stores/auth', () => ({ useAuthStore: () => ({ canEdit: true, user: { id: 1 } }) }));
vi.mock('@/stores/people', () => ({ usePeopleStore: () => ({ ensure: () => Promise.resolve() }) }));

function sprint(id: number, start: string, end: string): Sprint {
  return { id, name: `Sprint ${id}`, goal: '', state: 'closed', start_date: start, end_date: end, completed_at: null, created_at: '', updated_at: '' };
}
function issue(key: string, fields: Partial<IssueSummary>): IssueSummary {
  return {
    key, type: 'story', status: 'done', priority: 'medium', summary: key, parent_key: null,
    assignee_id: 1, reporter_id: null, labels: [], due_date: null, sprint_id: null, story_points: 8,
    created_at: '', updated_at: '', deleted_at: null, ...fields
  };
}
function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>(done => { resolve = done; });
  return { promise, resolve };
}

describe('Sprint 紀錄資料流程', () => {
  it('目錄載入時選月份使用最新選擇，較舊月份的回應不能覆蓋最新結果', async () => {
    const jan = sprint(1, '2026-01-01', '2026-01-20');
    const feb = sprint(2, '2026-02-01', '2026-02-20');
    const catalog = deferred<Sprint[]>();
    const janIssues = deferred<IssueSummary[]>();
    const newParent = issue('IINI-20', { sprint_id: feb.id, epic_key: 'IINI-100' });
    const newSubtask = issue('IINI-21', { type: 'subtask', parent_key: 'IINI-20', epic_key: 'IINI-100', story_points: 3 });
    api.mockImplementation(async (_method, path: string) => {
      switch (path) {
        case '/sprints': return catalog.promise;
        case '/issues?type=epic': return [issue('IINI-100', { type: 'epic', summary: '測試專案' })];
        case '/issues?sprint=1&type=story,task,bug,feature': return janIssues.promise;
        case '/issues?sprint=2&type=story,task,bug,feature': return [newParent];
        case '/issues?parent=IINI-20': return [newSubtask];
        case '/issues?parent=IINI-10': return [];
        default: throw Error(`Unexpected API request: ${path}`);
      }
    });
    const scope = effectScope();
    try {
      const state = scope.run(useSprintHistory)!;
      const started = state.load();
      state.month.value = '2026-01';
      await nextTick();
      expect(api).toHaveBeenCalledTimes(2);
      catalog.resolve([jan, feb]);
      await vi.waitFor(() => expect(api).toHaveBeenCalledWith('GET', '/issues?sprint=1&type=story,task,bug,feature'));

      state.month.value = '2026-02';
      await vi.waitFor(() => expect(state.loading.value).toBe(false));
      expect(state.totalPoints.value).toBe(3);
      expect(state.shown.value).toMatchObject([{ key: 'IINI-21', sprintName: 'Sprint 2' }]);
      expect(state.groups.value[0]?.summary).toBe('測試專案');

      janIssues.resolve([issue('IINI-10', { sprint_id: jan.id })]);
      await started;
      expect(state.error.value).toBe('');
      expect(state.shown.value.map(r => r.key)).toEqual(['IINI-21']);
    } finally {
      scope.stop();
      vi.resetAllMocks();
    }
  });
});
