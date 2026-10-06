import { computed, ref } from 'vue';
import { defineStore } from 'pinia';

import { api } from '@/api/client';

export interface Person {
  id: number;
  username: string;
  display_name: string;
  active: boolean;
}

// 成員清單（/api/people），選負責人、顯示名字用；同一個頁面生命週期只載一次
export const usePeopleStore = defineStore('people', () => {
  const people = ref<Person[]>([]);
  let loading: Promise<void> | null = null;

  const byId = computed(() => new Map(people.value.map((p) => [p.id, p])));
  // 選負責人只列啟用中的帳號
  const assigneeOptions = computed(() =>
    people.value.filter((p) => p.active).map((p) => ({ label: p.display_name, value: p.id }))
  );

  function ensure() {
    loading ??= api<Person[]>('GET', '/people').then(
      (list) => {
        people.value = list;
      },
      (e) => {
        loading = null;
        throw e;
      }
    );
    return loading;
  }

  function nameOf(id: number | null) {
    if (id === null) return '未指派';
    return byId.value.get(id)?.display_name ?? `#${id}`;
  }

  return { people, assigneeOptions, ensure, nameOf };
});
