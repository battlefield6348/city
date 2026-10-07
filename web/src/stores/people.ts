import { computed, ref } from 'vue';
import { defineStore } from 'pinia';

import { api } from '@/api/client';

export interface Person {
  id: number;
  username: string;
  display_name: string;
  active: boolean;
  assigned_count: number;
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

  // 篩選負責人用：啟用中的人，加上停用但還有單的人（Jira 匯入的帳號都是停用，使用者決定要篩得到）
  const filterOptions = computed(() =>
    people.value
      .filter((p) => p.active || p.assigned_count > 0)
      .map((p) => ({ label: p.active ? p.display_name : `${p.display_name}（停用）`, value: p.id }))
  );

  function nameOf(id: number | null) {
    if (id === null) return '未指派';
    return byId.value.get(id)?.display_name ?? `#${id}`;
  }

  return { people, assigneeOptions, filterOptions, ensure, nameOf };
});
