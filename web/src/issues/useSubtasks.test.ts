import { nextTick, ref } from 'vue';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useSubtasks } from './useSubtasks';
import type { IssueSummary } from '@/api/issues';
import { api } from '@/api/client';
import type { AssigneeFilter } from '@/sprints/filter';

vi.mock('@/api/client', () => ({ api: vi.fn() }));

const story = { key: 'IINI-1', children_total: 3 } as IssueSummary;
const make = (autoMatch: boolean) => useSubtasks({ autoMatch: () => autoMatch, selected: () => ['me'], me: () => 1, includeSubtasks: () => true });

describe('useSubtasks.toggle（展開鈕一路輪替）', () => {
  it('靠 Sub-task 才命中的單：只列符合 → 全部 → 收起 → 回到只列符合', () => {
    const s = make(true);
    expect(s.modeOf(story)).toBe('matches');
    s.toggle(story);
    expect(s.modeOf(story)).toBe('all');
    s.toggle(story);
    expect(s.modeOf(story)).toBe('closed');
    s.toggle(story);
    expect(s.modeOf(story)).toBe('matches');
  });

  it('沒有自動展開的單：收起 ⇄ 全部', () => {
    const s = make(false);
    expect(s.modeOf(story)).toBe('closed');
    s.toggle(story);
    expect(s.modeOf(story)).toBe('all');
    s.toggle(story);
    expect(s.modeOf(story)).toBe('closed');
  });

  it('整頁展開時：全部 → 收起 → 全部（不會跳到只列符合）', () => {
    const s = make(true);
    s.expandAll.value = true;
    expect(s.modeOf(story)).toBe('all');
    s.toggle(story);
    expect(s.modeOf(story)).toBe('closed');
    s.toggle(story);
    expect(s.modeOf(story)).toBe('all');
  });
});

const kid = (key: string, summary: string) => ({ key, parent_key: 'IINI-1', summary, assignee_id: 1 }) as unknown as IssueSummary;
const deferred = <T,>() => { let resolve!: (v: T) => void; const promise = new Promise<T>((r) => { resolve = r; }); return { promise, resolve }; };
const tick = () => new Promise((r) => setTimeout(r, 0));

describe('useSubtasks.toggle 的手動結果在篩選改變時作廢', () => {
  it('負責人篩選或「Sub-task 負責人也算」一變，手動收起的結果就清掉，回到自動規則', async () => {
    const sel = ref<AssigneeFilter>(['me']);
    const inc = ref(true);
    const s = useSubtasks({ autoMatch: () => true, selected: () => sel.value, me: () => 1, includeSubtasks: () => inc.value });
    s.toggle(story); // matches → all
    s.toggle(story); // all → closed
    expect(s.modeOf(story)).toBe('closed');
    inc.value = false;
    await nextTick();
    expect(s.modeOf(story)).toBe('matches');
    s.toggle(story);
    sel.value = [2];
    await nextTick();
    expect(s.modeOf(story)).toBe('matches');
  });
});

describe('useSubtasks 重新載入（clear）', () => {
  beforeEach(() => vi.mocked(api).mockReset());

  it('暫存留著只標成過期：畫面不閃回載入中，新資料回來才換掉', async () => {
    vi.mocked(api).mockResolvedValueOnce([kid('IINI-2', '舊標題')]);
    const s = make(false);
    await s.ensure('IINI-1');
    expect(s.cache.get('IINI-1')?.[0]?.summary).toBe('舊標題');
    s.clear();
    expect(s.cache.has('IINI-1')).toBe(true); // 沒有被清空
    vi.mocked(api).mockResolvedValueOnce([kid('IINI-2', '新標題')]);
    await s.ensure('IINI-1');
    expect(s.cache.get('IINI-1')?.[0]?.summary).toBe('新標題');
  });

  it('clear 之前送出的請求回來時不採用（舊資料），之後重新要一次', async () => {
    const d = deferred<IssueSummary[]>();
    vi.mocked(api).mockReturnValueOnce(d.promise);
    const s = make(false);
    const first = s.ensure('IINI-1');
    s.clear();
    d.resolve([kid('IINI-2', '重新載入前的舊資料')]);
    await first;
    expect(s.cache.has('IINI-1')).toBe(false);
    expect(s.loading.has('IINI-1')).toBe(false);
    vi.mocked(api).mockResolvedValueOnce([kid('IINI-2', '新資料')]);
    await s.ensure('IINI-1');
    expect(s.cache.get('IINI-1')?.[0]?.summary).toBe('新資料');
    await tick();
  });
});
