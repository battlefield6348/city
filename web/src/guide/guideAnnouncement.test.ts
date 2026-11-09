import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { createPinia, setActivePinia } from 'pinia';
import { nextTick } from 'vue';
import { useAuthStore } from '@/stores/auth';
import type { User } from '@/api/types';
import { useGuideAnnouncement } from './useGuideAnnouncement';
let data: Map<string, string>;
beforeEach(() => {
  data = new Map();
  vi.stubGlobal('localStorage', { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => data.set(k, v) });
  setActivePinia(createPinia());
});
afterEach(() => vi.unstubAllGlobals());
const user = (id: number) => ({ id, role: 'member' } as User);
it('shows once per account and preserves acknowledgement across store creation', async () => {
  const auth = useAuthStore(); auth.user = user(10);
  const notice = useGuideAnnouncement(); expect(notice.visible).toBe(true);
  notice.acknowledge(); expect(notice.visible).toBe(false);
  auth.user = user(11); await nextTick(); expect(notice.visible).toBe(true);
  auth.user = user(10); await nextTick(); expect(notice.visible).toBe(false);
  setActivePinia(createPinia()); useAuthStore().user = user(10);
  expect(useGuideAnnouncement().visible).toBe(false);
});
it('does not show or persist acknowledgement for signed out users', () => {
  const notice = useGuideAnnouncement(); expect(notice.visible).toBe(false);
  notice.acknowledge(); expect(data.size).toBe(0);
});
it('can dismiss for the current session when browser storage is blocked', () => {
  vi.stubGlobal('localStorage', { getItem: () => { throw Error('blocked'); }, setItem: () => { throw Error('blocked'); } });
  useAuthStore().user = user(10);
  const notice = useGuideAnnouncement(); expect(notice.visible).toBe(true);
  expect(() => notice.acknowledge()).not.toThrow(); expect(notice.visible).toBe(false);
});
