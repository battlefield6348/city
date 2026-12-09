import { effectScope } from 'vue';
import { afterEach, expect, it, vi } from 'vitest';
import { fetchBacklog } from './backlogApi';
import { useBacklogReload } from './useBacklogReload';

vi.mock('./backlogApi', () => ({ fetchBacklog: vi.fn() }));
const fetch = vi.mocked(fetchBacklog);
const result = () => ({ sprints: [], epics: [], parents: [], children: [] });

function mount() {
  const scope = effectScope();
  const apply = vi.fn();
  const onError = vi.fn();
  const state = scope.run(() => useBacklogReload({
    ensurePeople: async () => {},
    prunePeopleFilter: vi.fn(),
    apply,
    onError
  }))!;
  return { scope, apply, onError, state };
}

afterEach(() => vi.resetAllMocks());

it('等待編輯器關閉與所有寫入完成才安靜重抓一次', async () => {
  fetch.mockResolvedValue(result());
  const { scope, apply, state } = mount();
  try {
    await state.load();
    expect(state.renderSeq.value).toBe(1);
    state.rowEditing('A', true);
    await state.load(true);
    state.beginSave(['A', 'B']);
    state.rowEditing('A', false);
    state.endSave(['A']);
    await Promise.resolve();
    expect(fetch).toHaveBeenCalledTimes(1);
    state.endSave(['B']);
    await vi.waitFor(() => expect(apply).toHaveBeenCalledTimes(2));
    expect(fetch).toHaveBeenCalledTimes(2);
    expect(state.renderSeq.value).toBe(1);
    expect(state.loading.value).toBe(false);
  } finally {
    scope.stop();
  }
});

it('忽略寫入前與頁面卸載後才回來的資料', async () => {
  let finish!: (data: ReturnType<typeof result>) => void;
  fetch.mockReturnValueOnce(new Promise(resolve => { finish = resolve; })).mockResolvedValueOnce(result());
  const { scope, apply, state } = mount();
  const older = state.load();
  await Promise.resolve();
  state.beginSave(['A']);
  state.endSave(['A']);
  await vi.waitFor(() => expect(apply).toHaveBeenCalledTimes(1));
  finish(result());
  await older;
  expect(apply).toHaveBeenCalledTimes(1);

  fetch.mockReturnValueOnce(new Promise(resolve => { finish = resolve; }));
  const later = state.load();
  await Promise.resolve();
  scope.stop();
  finish(result());
  await later;
  expect(apply).toHaveBeenCalledTimes(1);
});
