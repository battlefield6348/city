import { shallowRef } from 'vue';
import { api } from '@/api/client';
import type { IssueDetail, IssueSummary } from '@/api/issues';

export const completionPrompt = shallowRef<{ key: string; children: IssueSummary[] } | null>(null);
let resolvePrompt: ((confirmed: boolean) => void) | undefined;
export function finishCompletion(confirmed: boolean) {
  const resolve = resolvePrompt;
  resolvePrompt = undefined;
  completionPrompt.value = null;
  resolve?.(confirmed);
}

// 每次完成前讀取最新子工單，避免使用列表中過時的完成數。
export async function confirmCompletion(key: string): Promise<boolean> {
  const issue = await api<IssueDetail>('GET', `/issues/${key}`);
  const unfinished = issue.children.filter((child) => child.status !== 'done');
  if (!unfinished.length) return true;
  // 同時觸發另一個確認時，先取消前一個操作。
  finishCompletion(false);
  completionPrompt.value = { key, children: unfinished };
  return new Promise<boolean>((resolve) => { resolvePrompt = resolve; });
}
