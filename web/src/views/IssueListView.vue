<script setup lang="ts">
import { computed, h, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import {
  NButton,
  NDataTable,
  NDrawer,
  NDrawerContent,
  NDropdown,
  NInput,
  NSelect,
  NSpace,
  NSwitch,
  useMessage,
  type DataTableColumns
} from 'naive-ui';

import { api } from '@/api/client';
import {
  PRIORITY_LABELS,
  STATUS_LABELS,
  TYPE_LABELS,
  hasStoryPoints,
  toOptions,
  type IssueDetail,
  type IssueStatus,
  type IssuePriority,
  type IssueSummary,
  type IssueType
} from '@/api/issues';
import { groupByEpic } from '@/issues/groupByEpic';
import { groupId, useGroupPrefs } from '@/issues/useGroupPrefs';
import IssueAssigneeSelect from '@/issues/IssueAssigneeSelect.vue';
import PointsBadge from '@/issues/PointsBadge.vue';
import StatusTag from '@/issues/StatusTag.vue';
import IssueCreateModal from '@/issues/IssueCreateModal.vue';
import IssueTypeTag from '@/issues/IssueTypeTag.vue';
import IssueLabelFilterTag from '@/issues/IssueLabelFilterTag.vue';
import IssuePrioritySelect from '@/issues/IssuePrioritySelect.vue';
import IssueStatusMenu from '@/issues/IssueStatusMenu.vue';
import IssueDetailPanel from '@/issues/IssueDetail.vue';
import IssueDrawerHeader from '@/issues/IssueDrawerHeader.vue';
import { useAuthStore } from '@/stores/auth';
import PersonLabel from '@/issues/PersonLabel.vue';
import { usePersonLabel } from '@/issues/usePersonLabel';
import { usePeopleStore } from '@/stores/people';
import { onDataChange } from '@/realtime';

const route = useRoute();
const router = useRouter();
const auth = useAuthStore();
const people = usePeopleStore();
const { renderPersonLabel, renderPersonTag } = usePersonLabel();
const message = useMessage();

const issues = ref<IssueSummary[]>([]);
// 區塊標題要用大型工作的名稱；篩選後大型工作本身可能不在清單裡，所以另外抓
const epics = ref<IssueSummary[]>([]);
const loading = ref(false);
const filters = reactive({
  q: '',
  status: [] as IssueStatus[],
  type: [] as IssueType[],
  assignee: [] as (number | 'none')[],
  label: null as string | null,
  // 包含已完成的單；預設不含（Jira 的 Backlog 與一般待辦清單也是這個預設），條件之一，跟其他篩選一起生效
  includeDone: false,
  deleted: false
});

const prefsKey = () => `iini.issues.filters.${auth.user?.id ?? 'anonymous'}`;
try {
  const saved = JSON.parse(localStorage.getItem(prefsKey()) ?? 'null');
  if (saved && typeof saved === 'object') {
    filters.q = typeof saved.q === 'string' ? saved.q : '';
    filters.status = Array.isArray(saved.status) ? saved.status.filter((v: IssueStatus) => typeof v === 'string' && Object.prototype.hasOwnProperty.call(STATUS_LABELS, v)) : [];
    filters.type = Array.isArray(saved.type) ? saved.type.filter((v: IssueType) => typeof v === 'string' && Object.prototype.hasOwnProperty.call(TYPE_LABELS, v)) : [];
    filters.assignee = Array.isArray(saved.assignee) ? saved.assignee.filter((v: unknown) => v === 'none' || (typeof v === 'number' && Number.isSafeInteger(v) && v > 0)) : [];
    filters.label = typeof saved.label === 'string' ? saved.label : null;
    filters.includeDone = saved.includeDone === true;
    filters.deleted = auth.isAdmin && saved.deleted === true;
  }
} catch { /* 瀏覽器無法儲存或舊資料毀損時用預設 */ }
watch(filters, () => {
  try { localStorage.setItem(prefsKey(), JSON.stringify(filters)); } catch { /* 不影響篩選 */ }
}, { deep: true });
function clearFilters() {
  Object.assign(filters, { q: '', status: [], type: [], assignee: [], label: null, includeDone: false, deleted: false });
}
// 「⋯」更多選單（admin）：查看已刪除的單（可救回）。這是模式切換，不是篩選條件，所以收在選單裡，離開有獨立的按鈕
const moreOptions = computed(() => [{ label: filters.deleted ? '離開已刪除的單' : '查看已刪除的單（可救回）', key: 'deleted' }]);
function onMoreSelect(key: string) {
  if (key === 'deleted') filters.deleted = !filters.deleted;
}
function toggleAssignee(id: number | 'none') {
  filters.assignee = filters.assignee.includes(id) ? filters.assignee.filter((v) => v !== id) : [...filters.assignee, id];
}
const editing = ref<string | null>(null);
const savingKeys = reactive(new Set<string>());
let pendingLoad = false;
let disposed = false;
function flushLoad() {
  if (!disposed && pendingLoad && !editing.value && !savingKeys.size) {
    pendingLoad = false;
    void load();
  }
}

// 篩選連續改動時只採用最後一次請求的結果，舊的回應晚到也不會蓋掉
let loadSeq = 0;
async function load() {
  if (disposed) return;
  if (editing.value || savingKeys.size) { pendingLoad = true; return; }
  const seq = ++loadSeq;
  loading.value = true;
  const params = new URLSearchParams();
  if (filters.q.trim()) params.set('q', filters.q.trim());
  if (filters.status.length) params.set('status', filters.status.join(','));
  if (filters.type.length) params.set('type', filters.type.join(','));
  if (filters.assignee.length) params.set('assignee', filters.assignee.join(','));
  if (filters.label) params.set('label', filters.label);
  if (filters.deleted) params.set('deleted', 'only');
  try {
    await people.ensure();
    const validPeople = new Set(people.filterOptions.map((p) => p.value));
    const validAssignees = filters.assignee.filter((v) => v === 'none' || validPeople.has(v));
    if (validAssignees.length !== filters.assignee.length) {
      filters.assignee = validAssignees;
      return;
    }
    const [list, ep] = await Promise.all([
      api<IssueSummary[]>('GET', `/issues?${params}`),
      api<IssueSummary[]>('GET', '/issues?type=epic')
    ]);
    if (seq !== loadSeq || disposed) return;
    if (editing.value || savingKeys.size) { pendingLoad = true; return; }
    issues.value = list;
    epics.value = ep;
  } catch (e) {
    if (!disposed && seq === loadSeq) message.error((e as Error).message);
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
watch(() => [filters.status, filters.type, filters.assignee, filters.label, filters.deleted], () => {
  keepDone.clear();
  void load();
}, { deep: true });
watch(() => filters.includeDone, () => keepDone.clear());
onMounted(load);
onBeforeUnmount(() => { disposed = true; clearTimeout(timer); loadSeq++; });

const assigneeOptions = computed(() => [{ label: '未指派', value: 'none' as const }, ...people.filterOptions]);
// 「包含已完成」（預設不含）：有搜尋關鍵字、狀態選了 Done、只看已刪除時自動包含，不然找單會回「查無結果」。
// 在畫面上過濾（API 照舊回全部），所以能算出「已隱藏 N 張已完成」。剛改成 Done 的單留在清單裡，等下次重新篩選才消失，不然一改狀態那一列就不見。
const doneForced = computed(() => filters.q.trim() !== '' || filters.status.includes('done') || filters.deleted);
const doneIncluded = computed(() => filters.includeDone || doneForced.value);
const keepDone = reactive(new Set<string>());
const shownIssues = computed(() => (doneIncluded.value ? issues.value : issues.value.filter((i) => i.status !== 'done' || keepDone.has(i.key))));
const hiddenDone = computed(() => issues.value.length - shownIssues.value.length);
const doneForcedReason = computed(() =>
  filters.deleted ? '' : filters.q.trim() ? '搜尋中自動包含已完成，免得找不到單' : filters.status.includes('done') ? '狀態篩選已選 Done，自動包含' : ''
);
// 標籤選項取自目前清單裡出現過的標籤
const labelOptions = computed(() =>
  [...new Set(shownIssues.value.flatMap((i) => i.labels))].sort().map((l) => ({ label: l, value: l }))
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
  if (idx < 0) return;
  const old = issues.value[idx]!;
  if (updated.status === 'done') keepDone.add(updated.key);
  // 詳細資料不帶 epic_key 與子項目數，保留清單上的（不然這一列會跳到「未分類」）
  issues.value[idx] = { ...old, ...updated, epic_key: old.epic_key, children_total: old.children_total, children_done: old.children_done };
}

// 分區塊：每個大型工作一個區塊（使用者決定可切換、預設開、可收合），子任務跟著父層的大型工作；
// 開關與收合記在這個瀏覽器
const { grouped, collapsed, toggle: toggleGroup } = useGroupPrefs('iini.issues');
// 「只看已刪除」不分區塊：已刪除的單不多，而且已刪除的大型工作開不了（使用者決定）
const showGroups = computed(() => grouped.value && !filters.deleted);
const groups = computed(() => groupByEpic(shownIssues.value, epics.value).map((g) => ({ ...g, id: groupId(g.key) })));
function onDeleted(key: string) {
  issues.value = issues.value.filter((i) => i.key !== key);
  close();
}
async function onCreated(created: IssueDetail, keepOpen = false) {
  await load();
  if (!keepOpen) open(created.key);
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

type QuickField = 'status' | 'priority' | 'assignee_id';
function setEditing(key: string, show: boolean) {
  if (show) editing.value = key;
  else if (editing.value === key) editing.value = null;
  // 選值事件同一輪會啟動 PATCH，等它登記儲存中再處理背景更新。
  queueMicrotask(flushLoad);
}
async function quickPatch(issue: IssueSummary, field: QuickField, value: string | number | null) {
  if (!auth.canEdit || filters.deleted || savingKeys.has(issue.key) || issue[field] === value) return;
  savingKeys.add(issue.key);
  editing.value = null;
  loadSeq++;
  loading.value = false;
  try {
    const updated = await api<IssueDetail>('PATCH', `/issues/${issue.key}`, { [field]: value });
    if (disposed) return;
    onUpdated(updated);
    message.success(`已更新 ${issue.key}`);
  } catch (e) {
    message.error((e as Error).message);
  } finally {
    savingKeys.delete(issue.key);
    pendingLoad = true;
    flushLoad();
  }
}
function quickCell(issue: IssueSummary, field: QuickField) {
  const text = field === 'status' ? STATUS_LABELS[issue.status] : field === 'priority' ? PRIORITY_LABELS[issue.priority] : people.nameOf(issue.assignee_id);
  if (field === 'status') return h('div', { onClick: (e: MouseEvent) => e.stopPropagation() }, [h(IssueStatusMenu, {
    issueKey: issue.key, status: issue.status, editable: auth.canEdit && !filters.deleted, saving: savingKeys.has(issue.key),
    onChange: (status: IssueStatus) => { void quickPatch(issue, 'status', status); },
    onEditing: (show: boolean) => setEditing(`${issue.key}:status`, show)
  })]);
  if (!auth.canEdit || filters.deleted) return field === 'assignee_id' ? h(PersonLabel, { personId: issue.assignee_id }) : text;
  if (field === 'assignee_id') return h(IssueAssigneeSelect, {
    issueKey: issue.key, assigneeId: issue.assignee_id, saving: savingKeys.has(issue.key),
    onChange: (id: number | null) => { void quickPatch(issue, 'assignee_id', id); },
    onEditing: (show: boolean) => setEditing(`${issue.key}:assignee_id`, show)
  });
  return h(IssuePrioritySelect, {
    issueKey: issue.key, priority: issue.priority, saving: savingKeys.has(issue.key),
    onChange: (priority: IssuePriority) => { void quickPatch(issue, 'priority', priority); },
    onEditing: (show: boolean) => setEditing(`${issue.key}:priority`, show)
  });
}

const columns = computed<DataTableColumns<IssueSummary>>(() => [
  { title: '單號', key: 'key', width: 100, render: (i) => h('span', { class: 'issue-list-key' }, i.key) },
  { title: '類型', key: 'type', width: 100, render: (i) => h(IssueTypeTag, { type: i.type }) },
  { title: '標題', key: 'summary', render: (i) => h('div', { class: 'issue-summary-cell' }, [
    h('span', { class: 'issue-list-summary', title: i.summary }, i.summary),
    h('span', { class: 'issue-list-labels' }, i.labels.map(label => h(IssueLabelFilterTag, {
      label, onSelect: (value: string) => { filters.label = value; }
    })))
  ]) },
  {
    title: '狀態',
    key: 'status',
    width: 136,
    render: (i) => quickCell(i, 'status')
  },
  { title: '優先度', key: 'priority', width: 114, render: (i) => quickCell(i, 'priority') },
  { title: '點數', key: 'story_points', width: 60, align: 'center', render: (i) => h(PointsBadge, { points: i.story_points, applicable: hasStoryPoints(i.type) }) },
  { title: '負責人', key: 'assignee_id', width: 160, render: (i) => quickCell(i, 'assignee_id') },
  { title: '到期日', key: 'due_date', width: 106, render: (i) => i.due_date ?? '' },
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
  <div class="issue-list">
    <div class="list-heading">
      <div class="heading-copy">
        <h2>工單</h2>
        <span class="count">共 {{ shownIssues.length }} 張<template v-if="hiddenDone"> · <button type="button" class="hidden-done" @click="filters.includeDone = true">已隱藏 {{ hiddenDone }} 張已完成</button></template></span>
      </div>
      <n-button v-if="auth.canEdit" type="primary" @click="showCreate = true">新增單</n-button>
    </div>
    <div class="list-toolbar">
      <div class="filter-fields">
        <n-input v-model:value="filters.q" class="search-filter" placeholder="搜尋標題或單號" aria-label="搜尋工單" clearable />
        <n-select v-model:value="filters.status" class="select-filter" aria-label="篩選狀態" :options="toOptions(STATUS_LABELS)" multiple clearable placeholder="狀態" />
        <n-select v-model:value="filters.type" class="select-filter" aria-label="篩選類型" :options="toOptions(TYPE_LABELS)" multiple clearable placeholder="類型" />
        <n-select v-model:value="filters.assignee" class="select-filter assignee-filter" aria-label="篩選負責人" :options="assigneeOptions" :render-label="renderPersonLabel" :render-tag="renderPersonTag" multiple clearable filterable placeholder="負責人（可多選）" />
        <n-select v-model:value="filters.label" class="select-filter" :options="labelOptions" clearable filterable placeholder="標籤" />
      </div>
      <div class="filter-shortcuts">
        <n-button v-if="auth.canEdit && auth.user" size="small" :type="filters.assignee.includes(auth.user.id) ? 'primary' : 'default'" @click="toggleAssignee(auth.user.id)">指派給我</n-button>
        <n-button size="small" :type="filters.assignee.includes('none') ? 'primary' : 'default'" @click="toggleAssignee('none')">未指派</n-button>
        <n-button size="small" quaternary @click="clearFilters">清除篩選</n-button>
        <n-button v-if="filters.deleted" size="small" type="warning" secondary @click="filters.deleted = false">正在看已刪除的單．離開</n-button>
        <label class="done-toggle" :title="doneForcedReason">
          <n-switch :value="doneIncluded" size="small" :disabled="doneForced" data-testid="done-switch" @update:value="(v: boolean) => (filters.includeDone = v)" />
          包含已完成
        </label>
        <label class="group-toggle">
          <n-switch v-model:value="grouped" size="small" :disabled="filters.deleted" data-testid="group-switch" />
          依大型工作分區塊
        </label>
        <n-dropdown v-if="auth.isAdmin" trigger="click" placement="bottom-end" :options="moreOptions" @select="onMoreSelect">
          <n-button size="small" quaternary aria-label="更多" data-testid="more-menu">⋯</n-button>
        </n-dropdown>
      </div>
    </div>
    <span class="mobile-table-hint">表格可左右滑動，查看其他欄位</span>
    <!-- 沒有任何區塊時（載入中、查無結果）退回下面的單一表格，才有載入中與「無資料」 -->
    <template v-if="showGroups && groups.length">
      <section v-for="g in groups" :key="g.id" class="group" :data-group="g.id">
        <div class="group-title">
          <button
            type="button"
            class="toggle"
            :aria-expanded="!collapsed.has(g.id)"
            :aria-label="collapsed.has(g.id) ? `展開 ${g.name}` : `收合 ${g.name}`"
            @click="toggleGroup(g.id)"
          >
            <span class="chevron" :class="{ open: !collapsed.has(g.id) }">▸</span>
          </button>
          <!-- 名稱點了打開這張大型工作；未分類沒有單可開 -->
          <router-link v-if="g.key" class="group-name" :to="{ name: 'issue', params: { key: g.key } }">{{ g.name }}</router-link>
          <span v-else class="group-name">{{ g.name }}</span>
          <span v-if="g.key" class="key">{{ g.key }}</span>
          <status-tag v-if="g.status" :status="g.status" size="tiny" bordered />
          <span class="count">{{ g.items.length }} 張</span>
        </div>
        <n-data-table
          v-if="!collapsed.has(g.id)"
          :columns="columns"
          :bordered="false"
          :scroll-x="1030"
          :data="g.items"
          :loading="loading"
          :row-key="(i: IssueSummary) => i.key"
          :row-props="rowProps"
          :pagination="g.items.length > 20 ? { pageSize: 20 } : false"
          size="small"
        />
      </section>
    </template>
    <n-data-table
      v-else
      :columns="columns"
      :bordered="false"
      :scroll-x="1030"
      :data="shownIssues"
      :loading="loading"
      :row-key="(i: IssueSummary) => i.key"
      :row-props="rowProps"
      :pagination="{ pageSize: 50 }"
      size="small"
    />
  </div>

  <n-drawer :show="!!openKey" :width="560" @update:show="(v: boolean) => !v && close()">
    <n-drawer-content closable>
      <template #header><issue-drawer-header v-if="openKey" :issue-key="openKey" /></template>
      <issue-detail-panel v-if="openKey" :issue-key="openKey" @updated="onUpdated" @deleted="onDeleted" @open="open" />
    </n-drawer-content>
  </n-drawer>

  <issue-create-modal v-model:show="showCreate" @created="onCreated" />
</template>

<style scoped>
.issue-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.list-heading,
.heading-copy,
.filter-fields,
.filter-shortcuts,
.group-toggle,
.deleted-toggle {
  display: flex;
  align-items: center;
}
.list-heading { justify-content: space-between; gap: 16px; margin-bottom: 4px; }
.heading-copy { gap: 12px; }
.heading-copy h2 { margin: 0; font-size: 22px; }
.list-toolbar { display: flex; flex-direction: column; gap: 8px; }
.filter-fields { flex-wrap: wrap; gap: 8px; }
.search-filter { flex: 1 1 240px; max-width: 340px; }
.select-filter { flex: 0 1 165px; min-width: 145px; }
.assignee-filter { flex-basis: 220px; }
.filter-shortcuts { flex-wrap: wrap; gap: 6px; padding-bottom: 12px; border-bottom: 1px solid var(--iini-border); }
.done-toggle { display: flex; align-items: center; gap: 8px; margin-left: auto; color: var(--iini-text-muted); font-size: 13px; cursor: pointer; }
.group-toggle { gap: 8px; margin-left: 12px; color: var(--iini-text-muted); font-size: 13px; cursor: pointer; }
.hidden-done { padding: 0; border: 0; background: none; color: var(--iini-accent); font: inherit; cursor: pointer; }
.hidden-done:hover { text-decoration: underline; }
.issue-list :deep(.n-data-table .n-base-selection-label),
.issue-list :deep(.n-data-table .n-base-selection-tags) { background-color: transparent; }
.issue-list :deep(.n-data-table .n-base-selection-label:hover) { background-color: var(--iini-sunken); }
.issue-list :deep(.n-data-table-th) { background-color: transparent; color: var(--iini-text-muted); font-size: 12px; }
.issue-list :deep(.issue-summary-cell) { display: flex; align-items: center; gap: 8px; min-width: 0; }
.issue-list :deep(.issue-list-summary) { flex: 1 1 auto; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--iini-text-strong); font-weight: 500; }
.issue-list :deep(.issue-list-labels) { display: flex; flex: 0 1 auto; flex-wrap: wrap; justify-content: flex-end; gap: 4px; max-width: 45%; }
.issue-list :deep(.issue-list-key) { color: var(--iini-text-key); font-family: monospace; font-size: 12px; }
.mobile-table-hint { display: none; }
.count {
  color: var(--iini-text-muted);
  font-size: 13px;
}
.group {
  display: flex;
  flex-direction: column;
  gap: 6px;
  margin-top: 8px;
}
.group-title {
  display: flex;
  align-items: center;
  gap: 8px;
  border-bottom: 1px solid var(--iini-border);
  padding: 12px 0 8px;
}
.group-title .count { margin-left: auto; }
.toggle {
  background: none;
  border: none;
  padding: 0 4px;
  cursor: pointer;
  font: inherit;
}
.toggle:focus-visible,
.group-name:focus-visible {
  outline: 2px solid var(--iini-accent);
  outline-offset: 2px;
}
.group-name {
  font-weight: 600;
  font-size: 15px;
  color: inherit;
  text-decoration: none;
}
a.group-name:hover {
  color: var(--iini-accent);
}
.key {
  font-family: monospace;
  font-size: 12px;
  color: var(--iini-text-key);
}
.chevron {
  display: inline-block;
  transition: transform 0.15s;
  color: var(--iini-text-muted);
}
.chevron.open {
  transform: rotate(90deg);
}
@media (max-width: 700px) {
  .mobile-table-hint { display: block; color: var(--iini-text-muted); font-size: 12px; }
  .search-filter { max-width: none; }
  .select-filter { flex-grow: 1; }
  .group-toggle, .done-toggle { margin-left: 0; }
}
@media (prefers-reduced-motion: reduce) {
  .chevron {
    transition: none;
  }
}
</style>
