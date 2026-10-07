<script setup lang="ts">
import { computed, h, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import {
  NButton,
  NDataTable,
  NDrawer,
  NDrawerContent,
  NInput,
  NSelect,
  NSpace,
  NSwitch,
  NTag,
  useMessage,
  type DataTableColumns
} from 'naive-ui';

import { api } from '@/api/client';
import {
  PRIORITY_LABELS,
  STATUS_LABELS,
  STATUS_TAG,
  TYPE_LABELS,
  toOptions,
  type IssueDetail,
  type IssueStatus,
  type IssueSummary,
  type IssueType
} from '@/api/issues';
import IssueCreateModal from '@/issues/IssueCreateModal.vue';
import IssueDetailPanel from '@/issues/IssueDetail.vue';
import { useAuthStore } from '@/stores/auth';
import { usePeopleStore } from '@/stores/people';
import { onDataChange } from '@/realtime';

const route = useRoute();
const router = useRouter();
const auth = useAuthStore();
const people = usePeopleStore();
const message = useMessage();

const issues = ref<IssueSummary[]>([]);
const loading = ref(false);
const filters = reactive({
  q: '',
  status: [] as IssueStatus[],
  type: [] as IssueType[],
  assignee: null as number | 'none' | null,
  label: null as string | null,
  deleted: false
});

// 篩選連續改動時只採用最後一次請求的結果，舊的回應晚到也不會蓋掉
let loadSeq = 0;
async function load() {
  const seq = ++loadSeq;
  loading.value = true;
  const params = new URLSearchParams();
  if (filters.q.trim()) params.set('q', filters.q.trim());
  if (filters.status.length) params.set('status', filters.status.join(','));
  if (filters.type.length) params.set('type', filters.type.join(','));
  if (filters.assignee !== null) params.set('assignee', String(filters.assignee));
  if (filters.label) params.set('label', filters.label);
  if (filters.deleted) params.set('deleted', 'only');
  try {
    await people.ensure();
    const list = await api<IssueSummary[]>('GET', `/issues?${params}`);
    if (seq === loadSeq) issues.value = list;
  } catch (e) {
    if (seq === loadSeq) message.error((e as Error).message);
  } finally {
    if (seq === loadSeq) loading.value = false;
  }
}

// 關鍵字輸入停 300ms 才查，其他篩選馬上查
let timer: ReturnType<typeof setTimeout> | undefined;
watch(
  () => filters.q,
  () => {
    clearTimeout(timer);
    timer = setTimeout(load, 300);
  }
);
watch(() => [filters.status, filters.type, filters.assignee, filters.label, filters.deleted], load, { deep: true });
onMounted(load);

const assigneeOptions = computed(() => [{ label: '未指派', value: 'none' as const }, ...people.filterOptions]);
// 標籤選項取自目前清單裡出現過的標籤
const labelOptions = computed(() =>
  [...new Set(issues.value.flatMap((i) => i.labels))].sort().map((l) => ({ label: l, value: l }))
);

// 詳細面板跟著網址 /issues/:key，重新整理或分享連結都會打開同一張
const openKey = computed(() => (typeof route.params.key === 'string' ? route.params.key : null));
function open(key: string) {
  router.push({ name: 'issue', params: { key } });
}
function close() {
  router.push({ name: 'issues' });
}
// 面板裡改過的單可能已不符合目前篩選，關掉面板時重新查一次
watch(openKey, (key, prev) => {
  if (!key && prev) load();
});

function onUpdated(updated: IssueDetail) {
  // 進行中的重抓可能讀到改之前的資料，讓它作廢（關面板時會重新查）
  loadSeq++;
  loading.value = false;
  const idx = issues.value.findIndex((i) => i.key === updated.key);
  if (idx >= 0) issues.value[idx] = updated;
}
function onDeleted(key: string) {
  issues.value = issues.value.filter((i) => i.key !== key);
  close();
}
async function onCreated(created: IssueDetail) {
  await load();
  open(created.key);
}

const showCreate = ref(false);

async function restore(key: string) {
  try {
    await api('POST', `/issues/${key}/restore`);
    message.success(`已救回 ${key}`);
    await load();
  } catch (e) {
    message.error((e as Error).message);
  }
}

const columns = computed<DataTableColumns<IssueSummary>>(() => [
  { title: '單號', key: 'key', width: 100 },
  { title: '類型', key: 'type', width: 100, render: (i) => TYPE_LABELS[i.type] },
  { title: '標題', key: 'summary', ellipsis: { tooltip: true } },
  {
    title: '狀態',
    key: 'status',
    width: 120,
    render: (i) => h(NTag, { size: 'small', type: STATUS_TAG[i.status] }, () => STATUS_LABELS[i.status])
  },
  { title: '優先度', key: 'priority', width: 90, render: (i) => PRIORITY_LABELS[i.priority] },
  { title: '負責人', key: 'assignee_id', width: 110, render: (i) => people.nameOf(i.assignee_id) },
  { title: '到期日', key: 'due_date', width: 110, render: (i) => i.due_date ?? '' },
  ...(filters.deleted
    ? [
        {
          title: '',
          key: 'restore',
          width: 80,
          render: (i: IssueSummary) =>
            h(
              NButton,
              {
                size: 'small',
                // 不讓點擊冒泡到整列的 onClick
                onClick: (e: MouseEvent) => {
                  e.stopPropagation();
                  restore(i.key);
                }
              },
              () => '救回'
            )
        }
      ]
    : [])
]);

const rowProps = (i: IssueSummary) => ({
  style: filters.deleted ? '' : 'cursor: pointer',
  onClick: () => !filters.deleted && open(i.key)
});

// 即時同步：別人改了相關資料就重抓（300ms 內的多個通知合併成一次）
const offChange = onDataChange(() => load(), ['issues', 'users']);
onBeforeUnmount(offChange);
</script>

<template>
  <n-space vertical>
    <n-space justify="space-between" align="center">
      <h2 style="margin: 0">單</h2>
      <n-button type="primary" @click="showCreate = true">新增單</n-button>
    </n-space>
    <n-space>
      <n-input v-model:value="filters.q" placeholder="搜尋標題或單號" clearable style="width: 200px" />
      <n-select v-model:value="filters.status" :options="toOptions(STATUS_LABELS)" multiple clearable placeholder="狀態" style="width: 200px" />
      <n-select v-model:value="filters.type" :options="toOptions(TYPE_LABELS)" multiple clearable placeholder="類型" style="width: 200px" />
      <n-select v-model:value="filters.assignee" :options="assigneeOptions" clearable filterable placeholder="負責人" style="width: 140px" />
      <n-select v-model:value="filters.label" :options="labelOptions" clearable filterable placeholder="標籤" style="width: 160px" />
      <n-space v-if="auth.isAdmin" align="center" :size="4">
        <n-switch v-model:value="filters.deleted" size="small" />
        <span>只看已刪除</span>
      </n-space>
    </n-space>
    <span class="count">共 {{ issues.length }} 張</span>
    <n-data-table
      :columns="columns"
      :data="issues"
      :loading="loading"
      :row-key="(i: IssueSummary) => i.key"
      :row-props="rowProps"
      :pagination="{ pageSize: 50 }"
      size="small"
    />
  </n-space>

  <n-drawer :show="!!openKey" :width="560" @update:show="(v: boolean) => !v && close()">
    <n-drawer-content closable>
      <issue-detail-panel v-if="openKey" :issue-key="openKey" @updated="onUpdated" @deleted="onDeleted" @open="open" />
    </n-drawer-content>
  </n-drawer>

  <issue-create-modal v-model:show="showCreate" @created="onCreated" />
</template>

<style scoped>
.count {
  color: #888;
  font-size: 13px;
}
</style>
