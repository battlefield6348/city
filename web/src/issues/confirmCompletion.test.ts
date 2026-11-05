import { afterEach, describe, expect, it, vi } from 'vitest';
vi.mock('@/api/client', () => ({ api: vi.fn() }));
import { api } from '@/api/client';
import { confirmCompletion, completionPrompt, finishCompletion } from './confirmCompletion';
afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals(); });
describe('confirmCompletion', () => {
 it('continues without a prompt when all children are done', async () => {
  vi.mocked(api).mockResolvedValue({ children: [{ status: 'done' }] });
  expect(await confirmCompletion('I-1')).toBe(true);
 });
 it('allows continuing or cancelling when a child is unfinished', async () => {
  vi.mocked(api).mockResolvedValue({ children: [{ key: 'I-2', summary: '待辦', status: 'todo' }] });
  const cancelled = confirmCompletion('I-1');
  await vi.waitFor(() => expect(completionPrompt.value?.children[0]?.key).toBe('I-2'));
  finishCompletion(false);
  expect(await cancelled).toBe(false);
  const accepted = confirmCompletion('I-1');
  await vi.waitFor(() => expect(completionPrompt.value?.key).toBe('I-1'));
  finishCompletion(true);
  expect(await accepted).toBe(true);
 });
});
