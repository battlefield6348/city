import { describe, expect, it, vi } from 'vitest';
import type { IssueDetail } from '@/api/issues';
import { backlogBatchTargets, patchBacklogBatch } from './backlogBatch';

function issue(key: string, sprintId: number | null = null): IssueDetail {
  return {
    key, type: 'story', status: 'todo', priority: 'medium', summary: key, parent_key: null,
    assignee_id: null, reporter_id: null, labels: [], due_date: null, sprint_id: sprintId,
    story_points: null, created_at: '', updated_at: '', deleted_at: null, description: '', children: [], links: []
  };
}

describe('Backlog 批次更新', () => {
  it('僅處理可見且未在儲存的工單，略過已在 Backlog 的工單', () => {
    const rows = [issue('closed', 1), issue('active', 2), issue('hidden', 2), issue('saving', 2)];
    const result = backlogBatchTargets(rows, new Set(['closed', 'active', 'saving']), new Set(['saving']), { sprint_id: null }, (row) => row.sprint_id === 1);
    expect(result.map((row) => row.key)).toEqual(['active']);
  });

  it('取消與失敗不影響下一張，成功只回報已存的工單', async () => {
    const confirmCompletion = vi.fn().mockResolvedValueOnce(false).mockResolvedValue(true);
    const patch = vi.fn().mockRejectedValueOnce(new Error('無法更新')).mockResolvedValueOnce(issue('saved'));
    const updated = vi.fn();
    const result = await patchBacklogBatch([issue('cancelled'), issue('failed'), issue('saved')], { status: 'done' }, {
      confirmCompletion, patch, updated, disposed: () => false
    });
    expect(confirmCompletion.mock.calls).toEqual([['cancelled'], ['failed'], ['saved']]);
    expect(patch.mock.calls).toEqual([['failed', { status: 'done' }], ['saved', { status: 'done' }]]);
    expect(updated).toHaveBeenCalledExactlyOnceWith(issue('saved'));
    expect(result).toEqual({ updated: 1, errors: ['failed：無法更新'] });
  });

  it('確認期間離開頁面後不再送出後續寫入', async () => {
    let disposed = false;
    const patch = vi.fn();
    const result = await patchBacklogBatch([issue('a'), issue('b')], { status: 'done' }, {
      confirmCompletion: async () => { disposed = true; return true; },
      patch, updated: vi.fn(), disposed: () => disposed
    });
    expect(result).toBeNull();
    expect(patch).not.toHaveBeenCalled();
  });
});
