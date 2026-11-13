import { describe, expect, it } from 'vitest';

import { normalizeActions, ruleParse } from './draft';

const ctx = {
  me: { id: 1, display_name: '小明', username: 'ming' },
  people: [
    { id: 1, display_name: '小明', username: 'ming', assignable: true, active: true },
    { id: 2, display_name: 'Julia Chen', username: 'julia.chen', assignable: true, active: true },
    { id: 3, display_name: '停用', username: 'gone', assignable: false, active: true }
  ],
  epics: [{ key: 'IINI-1', summary: '數據平台 - CSV 匯入', status: 'in_progress' }],
  sprints: [{ id: 7, name: 'S7', state: 'active' }, { id: 8, name: 'S8', state: 'future' }],
  activeIssues: []
};

describe('布告欄規則解析（S130，原型 server.js 搬過來）', () => {
  it('開單：類型、優先度、負責人、點數、標籤、Sprint、Epic', () => {
    const r = ruleParse('請 julia 修正 CSV 匯入 失敗，緊急，3 點 #後端 排進這個 sprint', ctx);
    expect(r.actions).toHaveLength(1);
    const f = (r.actions[0] as { fields: Record<string, unknown> }).fields;
    expect(f).toMatchObject({ type: 'bug', priority: 'high', assignee_id: 2, story_points: 3, labels: ['後端'], sprint_id: 7, parent_key: 'IINI-1' });
  });

  it('改單與留言', () => {
    const r = ruleParse('把 IINI-12 改成驗收中，留言：已驗證', ctx);
    expect(r.actions).toEqual([
      { op: 'update', key: 'IINI-12', fields: { status: 'in_review' } },
      { op: 'comment', key: 'IINI-12', body: '已驗證' }
    ]);
  });

  it('一次寫很多行就很多張', () => {
    expect(ruleParse('修登入\n修登出', ctx).actions).toHaveLength(2);
  });
});

describe('normalizeActions：LLM 回的內容不可信', () => {
  it('負責人不能指派、Epic 不存在、壞掉的動作都擋掉', () => {
    const r = normalizeActions(
      {
        reply: 42,
        notes: 'x',
        actions: [
          null,
          'create',
          { op: 'create', fields: 'oops' },
          { op: 'create', fields: { summary: 'A', type: 'nope', priority: 'urgent', assignee_id: 3, parent_key: 'IINI-99', story_points: 5000 } },
          { op: 'update', key: 'NOPE-1', fields: { status: 'done' } },
          { op: 'comment', key: 'iini-5', body: 'hi' }
        ]
      },
      ctx
    );
    expect(r.reply).toBe('');
    expect(r.actions).toHaveLength(2);
    expect((r.actions[0] as { fields: Record<string, unknown> }).fields).toMatchObject({ summary: 'A', type: 'task', priority: 'medium', assignee_id: null, parent_key: null, story_points: null });
    expect(r.actions[1]).toEqual({ op: 'comment', key: 'IINI-5', body: 'hi' });
    expect(r.notes.length).toBeGreaterThan(0);
  });
});
