<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { NButton, NDrawer, NDrawerContent, NEmpty, NSelect, NSpace, NSpin, NTag, useMessage } from 'naive-ui';

import { api } from '@/api/client';
import { PRIORITY_LABELS, STATUS_LABELS, TYPE_LABELS, type IssueDetail, type IssueStatus, type IssueSummary } from '@/api/issues';
import { BOARD_COLUMNS, SPRINT_TYPES, daysLeftLabel, type Sprint } from '@/api/sprints';
import IssueDetailPanel from '@/issues/IssueDetail.vue';
import CompleteSprintModal from '@/sprints/CompleteSprintModal.vue';
import { useAuthStore } from '@/stores/auth';
import { usePeopleStore } from '@/stores/people';
import { onDataChange } from '@/realtime';

const route = useRoute();
const router = useRouter();
const auth = useAuthStore();
const people = usePeopleStore();
const message = useMessage();

const sprints = ref<Sprint[]>([]);
const issues = ref<IssueSummary[]>([]);
const loading = ref(false);
const active = computed(() => sprints.value.find((s) => s.state === 'active') ?? null);

// 只採用最後一次 load 的結果；quiet（即時同步觸發）不顯示載入遮罩
let loadSeq = 0;
async function load(quiet = false) {
  const seq = ++loadSeq;
  if (!quiet) loading.value = true;
  try {
    await people.ensure();
    const sp = await api<Sprint[]>('GET', '/sprints');
    const act = sp.find((s) => s.state === 'active');
    const list = act ? await api<IssueSummary[]>('GET', `/issues?sprint=${act.id}&type=${SPRINT_TYPES.join(',')}`) : [];
    if (seq !== loadSeq) return;
    sprints.value = sp;
    issues.value = list;
  } catch (e) {
    if (seq === loadSeq) message.error((e as Error).message);
  } finally {
    if (seq === loadSeq) loading.value = false;
  }
}
onMounted(load);

// 負責人篩選：null＝全部、'me'＝我的、數字＝某人
const assignee = ref<number | 'me' | null>(null);
const assigneeOptions = computed(() => [{ label: '我的', value: 'me' as const }, ...people.filterOptions]);
const visible = computed(() => {
  const id = assignee.value === 'me' ? auth.user?.id : assignee.value;
  return id == null ? issues.value : issues.value.filter((i) => i.assignee_id === id);
});
const columns = computed(() =>
  BOARD_COLUMNS.map((status) => ({ status, cards: visible.value.filter((i) => i.status === status) }))
);
const unfinished = computed(() => issues.value.filter((i) => i.status !== 'done').length);

// 拖拉：先在畫面上移過去，PATCH 失敗再移回來
const dragging = ref<string | null>(null);
const overColumn = ref<IssueStatus | null>(null);
async function drop(status: IssueStatus) {
  overColumn.value = null;
  const card = issues.value.find((i) => i.key === dragging.value);
  dragging.value = null;
  if (!card || card.status === status) return;
  // 進行中的重抓可能讀到改之前的資料，讓它作廢，不然卡片會跳回原欄
  loadSeq++;
  loading.value = false;
  const before = card.status;
  card.status = status;
  try {
    await api('PATCH', `/issues/${card.key}`, { status });
  } catch (e) {
    // 失敗前若又被拖到別欄，就不蓋掉後來的狀態
    if (card.status === status) card.status = before;
    message.error((e as Error).message);
  }
}

// 詳細面板跟著網址 /board/:key
const openKey = computed(() => (typeof route.params.key === 'string' ? route.params.key : null));
function open(key: string) {
  router.push({ name: 'board-issue', params: { key } });
}
function close() {
  router.push({ name: 'board' });
}
function onUpdated(updated: IssueDetail) {
  const idx = issues.value.findIndex((i) => i.key === updated.key);
  if (idx < 0) return;
  const card = issues.value[idx]!;
  // 詳細資料不帶子項目數，保留卡片上原本的數字
  issues.value[idx] = { ...card, ...updated, children_total: card.children_total, children_done: card.children_done };
}
// 面板裡可能把單移出 Sprint、改了子任務，關掉時重新載入
watch(openKey, (key, prev) => {
  if (!key && prev) load();
});

const showComplete = ref(false);

// 即時同步：別人改了相關資料就重抓（300ms 內的多個通知合併成一次）
const offChange = onDataChange(() => load(true), ['issues', 'sprints', 'users']);
onBeforeUnmount(offChange);
</script>

<template>
  <n-spin :show="loading">
    <n-empty v-if="!loading && !active" description="目前沒有進行中的 Sprint">
      <template #extra>
        <n-button @click="router.push({ name: 'backlog' })">到 Backlog 規劃 Sprint</n-button>
      </template>
    </n-empty>

    <template v-if="active">
      <n-space justify="space-between" align="center" style="margin-bottom: 12px">
        <div>
          <h2 style="margin: 0">{{ active.name }}</h2>
          <span class="muted">
            {{ active.start_date }} ～ {{ active.end_date }}
            <template v-if="daysLeftLabel(active)">（{{ daysLeftLabel(active) }}）</template>
            <template v-if="active.goal"> · {{ active.goal }}</template>
          </span>
        </div>
        <n-space>
          <n-select v-model:value="assignee" :options="assigneeOptions" clearable placeholder="全部負責人" style="width: 160px" />
          <n-button @click="showComplete = true">結束 Sprint</n-button>
        </n-space>
      </n-space>

      <div class="board">
        <div
          v-for="col in columns"
          :key="col.status"
          class="column"
          :class="{ over: overColumn === col.status }"
          :data-status="col.status"
          @dragover.prevent="overColumn = col.status"
          @dragleave="overColumn = null"
          @drop.prevent="drop(col.status)"
        >
          <div class="column-title">{{ STATUS_LABELS[col.status] }} <span class="muted">{{ col.cards.length }}</span></div>
          <div
            v-for="c in col.cards"
            :key="c.key"
            class="card"
            :data-key="c.key"
            draggable="true"
            @dragstart="dragging = c.key"
            @dragend="dragging = null"
            @click="open(c.key)"
          >
            <div class="summary">{{ c.summary }}</div>
            <n-space size="small" align="center">
              <span class="key">{{ c.key }}</span>
              <n-tag size="tiny">{{ TYPE_LABELS[c.type] }}</n-tag>
              <span v-if="c.priority !== 'medium'" class="muted">{{ PRIORITY_LABELS[c.priority] }}</span>
              <span v-if="c.children_total" class="muted">子任務 {{ c.children_done }}/{{ c.children_total }}</span>
            </n-space>
            <div class="assignee muted">{{ people.nameOf(c.assignee_id) }}</div>
          </div>
        </div>
      </div>

      <complete-sprint-modal
        v-model:show="showComplete"
        :sprint="active"
        :sprints="sprints"
        :unfinished="unfinished"
        @completed="() => load()"
      />
    </template>
  </n-spin>

  <n-drawer :show="!!openKey" :width="560" @update:show="(v: boolean) => !v && close()">
    <n-drawer-content closable>
      <issue-detail-panel v-if="openKey" :issue-key="openKey" @updated="onUpdated" @deleted="close" @open="open" />
    </n-drawer-content>
  </n-drawer>
</template>

<style scoped>
.board {
  display: grid;
  grid-template-columns: repeat(5, minmax(200px, 1fr));
  gap: 12px;
  overflow-x: auto;
}
.column {
  background: #f4f5f7;
  border-radius: 6px;
  padding: 8px;
  min-height: 60vh;
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.column.over {
  outline: 2px dashed #18a058;
}
.column-title {
  font-weight: 600;
  font-size: 13px;
  padding: 4px;
}
.card {
  background: #fff;
  border-radius: 4px;
  padding: 8px;
  box-shadow: 0 1px 2px rgba(0, 0, 0, 0.12);
  cursor: pointer;
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.summary {
  font-size: 14px;
}
.key {
  font-family: monospace;
  font-size: 12px;
}
.muted {
  color: #888;
  font-size: 12px;
}
</style>
