import { computed, ref, watch } from 'vue';
import { defineStore } from 'pinia';
import { useAuthStore } from '@/stores/auth';
import { readStore, writeStore } from '@/issues/safeStorage';

export const useGuideAnnouncement = defineStore('guide-announcement', () => {
  const auth = useAuthStore();
  const acknowledged = ref(false);
  const key = () => `iini.guide-announcement.v1.${auth.user?.id ?? 'anonymous'}`;
  watch(() => auth.user?.id, () => { acknowledged.value = readStore(key()) === '1'; }, { immediate: true });
  const visible = computed(() => !!auth.user && !acknowledged.value);
  function acknowledge() {
    if (!auth.user) return;
    acknowledged.value = true;
    writeStore(key(), '1');
  }
  return { visible, acknowledge };
});
