import { computed, ref } from 'vue';
import { defineStore } from 'pinia';

import { api } from '@/api/client';
import { onDataChange } from '@/realtime';

export interface Person {
  id: number;
  username: string;
  display_name: string;
  active: boolean;
  // 啟用中且不是檢視者
  assignable: boolean;
  // 成員管理移除了；篩選不列，名字照樣顯示
  removed: boolean;
  assigned_count: number;
  // 自己選的顏色（S35，城市屋頂用）；null＝沒選過
  color: string | null;
  // 所屬團隊（S225）：城市照這個把工單分到各隊城市；null＝沒有團隊（預設城市）
  team_id: number | null;
}

// 成員清單（/api/people），選負責人、顯示名字用；同一個頁面生命週期只載一次
export const usePeopleStore = defineStore('people', () => {
  const people = ref<Person[]>([]);
  let loading: Promise<void> | null = null;

  const byId = computed(() => new Map(people.value.map((p) => [p.id, p])));
  // 選負責人只列能指派的帳號（啟用中、不是檢視者）
  const assigneeOptions = computed(() =>
    people.value.filter((p) => p.assignable).map((p) => ({ label: p.display_name, value: p.id }))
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

  // 篩選負責人用：啟用中的人，加上停用但還有單的人（Jira 匯入的帳號都是停用，使用者決定要篩得到）；成員管理移除的不列
  const filterOptions = computed(() =>
    people.value
      .filter((p) => !p.removed && (p.active || p.assigned_count > 0))
      .map((p) => ({ label: p.active ? p.display_name : `${p.display_name}（停用）`, value: p.id }))
  );

  // 別人改了成員（改名、停用、新增）：清掉快取重抓；整個 app 只訂閱一次
  function refresh() {
    loading = null;
    return ensure().catch(() => {});
  }
  onDataChange(refresh, ['users']);

  function nameOf(id: number | null) {
    if (id === null) return '未指派';
    return byId.value.get(id)?.display_name ?? `#${id}`;
  }

  return { people, assigneeOptions, filterOptions, ensure, refresh, nameOf };
});
