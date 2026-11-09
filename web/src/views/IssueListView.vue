<script setup lang="ts">
import { computed, h, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import {
  NButton,
  NDrawer,
  NDrawerContent,
  NDropdown,
  NInput,
  NPagination,
  NPopover,
  NSelect,
  NSwitch,
  useMessage
} from 'naive-ui';

import { api } from '@/api/client';
import { confirmCompletion } from '@/issues/confirmCompletion';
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
import FilterBar from '@/components/FilterBar.vue';
import PageHeading from '@/components/PageHeading.vue';
import ViewOptions from '@/components/ViewOptions.vue';
import { groupByEpic } from '@/issues/groupByEpic';
import { nestSubtasks, type IssueRow } from '@/issues/nestSubtasks';
import SubtaskAssigneeSwitch from '@/sprints/SubtaskAssigneeSwitch.vue';
import { parseAssigneePrefs } from '@/sprints/assigneePrefs';
import { matchesAssigneeDeep } from '@/sprints/filter';
import { localToday } from '@/issues/dueDate';
import SortingTour from '@/components/SortingTour.vue';
import { compareField, moveBefore } from '@/issues/personalOrder';
import IssueListRows from '@/issues/IssueListRows.vue';
import EpicFilterSelect from '@/issues/EpicFilterSelect.vue';
import { matchesEpic, pruneEpics } from '@/issues/epicFilter';
import { emptyListFilters, parseListFilters } from '@/issues/listFilter';
import { useFilterPrefs } from '@/issues/useFilterPrefs';
import { groupId, useGroupPrefs } from '@/issues/useGroupPrefs';
import IssueAssigneeSelect from '@/issues/IssueAssigneeSelect.vue';
import EditablePoints from '@/issues/EditablePoints.vue';
import PointsBadge from '@/issues/PointsBadge.vue';
import StatusTag from '@/issues/StatusTag.vue';
import IssueCreateModal from '@/issues/IssueCreateModal.vue';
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
// 篩選條件依帳號記在 localStorage（useFilterPrefs，單清單與 Backlog 共用）
const filters = useFilterPrefs('issues', () => auth.user?.id, (raw) => parseListFilters(raw, { isAdmin: auth.isAdmin }));
const assigneePrefs = useFilterPrefs('assignee', () => auth.user?.id, parseAssigneePrefs);
const expandSubtasks = ref(true);
function clearFilters() {
  Object.assign(filters, emptyListFilters());
}
// 有沒有篩選條件（標題寫「符合」還是「共」）；包含已完成、只看已刪除不算條件，但「清除篩選」也會還原它們，所以按鈕另外看
const filtering = computed(() => filters.q.trim() !== '' || filters.epics.length > 0 || filters.status.length > 0 || filters.type.length > 0 || filters.assignee.length > 0 || filters.labels.length > 0);
const canClear = computed(() => filtering.value || filters.includeDone || filters.deleted);
// 管理者的已刪除工單入口。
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
  for (const l of filters.labels) params.append('label', l);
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
    // 還原回來的專案篩選，若那個大型工作已經不存在就丟掉（不然清單會莫名全空）
    filters.epics = pruneEpics(filters.epics, ep);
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
watch(() => [filters.status, filters.type, filters.assignee, filters.labels, filters.deleted], () => {
  keepDone.clear();
  void load();
}, { deep: true });
watch(() => [filters.includeDone, filters.epics], () => keepDone.clear(), { deep: true });
onMounted(load);
onBeforeUnmount(() => { disposed = true; clearTimeout(timer); loadSeq++; });

const assigneeOptions = computed(() => [{ label: '未指派', value: 'none' as const }, ...people.filterOptions]);
// 「包含已完成」（預設不含）：有搜尋關鍵字、狀態選了 Done、只看已刪除時自動包含，不然找單會回「查無結果」。
// 在畫面上過濾（API 照舊回全部），所以能算出「已隱藏 N 張已完成」。剛改成 Done 的單留在清單裡，等下次重新篩選才消失，不然一改狀態那一列就不見。
const doneForced = computed(() => filters.q.trim() !== '' || filters.status.includes('done') || filters.deleted);
const doneIncluded = computed(() => filters.includeDone || doneForced.value);
const keepDone = reactive(new Set<string>());
// 專案與負責人在畫面上篩選（保留可能靠子任務符合的父單），再處理已完成的顯示。
const epicScoped = computed(() => issues.value.filter((i) => matchesEpic(i, filters.epics) && matchesAssigneeDeep(i, filters.assignee, auth.user?.id ?? null, assigneePrefs.includeSubtasks)));
const shownIssues = computed(() => (doneIncluded.value ? epicScoped.value : epicScoped.value.filter((i) => i.status !== 'done' || keepDone.has(i.key))));
const hiddenDone = computed(() => epicScoped.value.length - shownIssues.value.length);
const doneForcedReason = computed(() =>
  filters.deleted ? '查看已刪除的單時一律包含已完成' : filters.q.trim() ? '搜尋中自動包含已完成，免得找不到單' : filters.status.includes('done') ? '狀態篩選已選 Done，自動包含' : ''
);
// 標籤選項取自目前載入的清單（含被隱藏的已完成）裡出現過的標籤，另外一定包含已選的那個——
// 選的標籤其單全是已完成、被隱藏時，選項不能跟著消失，不然下拉會顯示成原始字串
const labelOptions = computed(() =>
  [...new Set([...issues.value.flatMap((i) => i.labels), ...filters.labels])].sort().map((l) => ({ label: l, value: l }))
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
  // 剛改成 Done 的留在清單裡；改回去就不用留了（不然之後再被改成 Done 會一直顯示）
  if (updated.status === 'done') keepDone.add(updated.key);
  else keepDone.delete(updated.key);
  // 詳細資料不帶 epic_key 與子項目數，保留清單上的（不然這一列會跳到「未分類」）
  issues.value[idx] = { ...old, ...updated, epic_key: old.epic_key, children_total: old.children_total, children_done: old.children_done };
}

// 分區塊：每個大型工作一個區塊（使用者決定可切換、預設開、可收合），子任務跟著父層的大型工作；
// 開關與收合記在這個瀏覽器
const { grouped, collapsed, toggle: toggleGroup } = useGroupPrefs('iini.issues');
// 「只看已刪除」不分區塊：已刪除的單不多，而且已刪除的大型工作開不了（使用者決定）
const showGroups = computed(() => grouped.value && !filters.deleted);
const orderPrefs = useFilterPrefs('issue-order', () => auth.user?.id, (raw) => {
  const v = raw as { keys?: unknown } | null;
  return { keys: Array.isArray(v?.keys) ? v.keys.filter((k): k is string => typeof k === 'string') : [] as string[] };
});
const sortingTour = ref<InstanceType<typeof SortingTour>>();
const tourSteps = [
  { target: '.table-head', title: '點欄位，換個排序', text: '點欄位名稱切換升冪、降冪；再點一次就回到你的排列。' },
  { target: '.row[data-key]', title: '排成你習慣的順序', text: '按住工單整列，拖到另一張單前面。子任務會跟著父工單，排列只記在你的這個瀏覽器。' },
  { target: '[data-sort-menu="issues"]', title: '想重來，隨時都可以', text: '在排序選單恢復預設、回到上次自訂排序，也能重看教學。' }
];
const sortField = ref('');
const descending = ref(false);
function sortBy(field: string) {
  if (sortField.value === field && descending.value) { sortField.value = ''; descending.value = false; }
  else if (sortField.value === field) descending.value = true;
  else { sortField.value = field; descending.value = false; }
  pages.clear();
}
function ordered(rows: IssueRow[]): IssueRow[] {
  const ranks = new Map(orderPrefs.keys.map((key, index) => [key, index]));
  return rows.map(i => ({ ...i, children: i.children ? ordered(i.children) : undefined })).sort((a, b) => {
    if (!sortField.value) return (ranks.get(a.key) ?? Infinity) - (ranks.get(b.key) ?? Infinity) || 0;
    return compareField(a, b, sortField.value, descending.value, id => people.nameOf(id));
  });
}
function resetOrder() {
  orderPrefs.keys = [];
  sortField.value = '';
  descending.value = false;
  pages.clear();
}
function reorder(from: string, to: string) {
  const rows = showGroups.value ? groups.value.flatMap(g => g.rows) : flatRows.value;
  const keys = rows.map(i => i.key);
  if (from === to || !keys.includes(from) || !keys.includes(to)) return;
  const reordered = moveBefore(keys, [from], to);
  orderPrefs.keys = [...reordered, ...orderPrefs.keys.filter(k => !keys.includes(k))];
  sortField.value = '';
  descending.value = false;
}
const groups = computed(() =>
  groupByEpic(shownIssues.value, epics.value).map((g) => ({ ...g, id: groupId(g.key), rows: ordered(nestSubtasks(g.items, g.key)) }))
);
// 不分區塊時也一樣：子任務掛在父單底下、排序跟 Backlog 一樣（S101）
const flatRows = computed(() => ordered(nestSubtasks(shownIssues.value)));
// 子任務預設展開；開關切換時清除逐張操作，重新進入恢復預設
const collapsedParents = reactive(new Set<string>());
watch(expandSubtasks, () => collapsedParents.clear());
function toggleParent(key: string) {
  if (collapsedParents.has(key)) collapsedParents.delete(key);
  else collapsedParents.add(key);
}
// 今天的日期每次重抓時更新（頁面開過午夜，下次資料變動就會換）
const today = ref(localToday());
watch(issues, () => (today.value = localToday()));
// 分頁（S101）：使用者說頁碼放表格右下角常被忽略，改放在表格上方（區塊是標題列右邊），張數旁寫「共 N 頁」。
// 每頁算父單列數，子任務跟著父單、不佔名額。頁碼依區塊記在頁內，資料變少時夾回最後一頁
const GROUP_PAGE = 20;
const FLAT_PAGE = 50;
const pages = reactive(new Map<string, number>());
const pageCount = (rows: IssueRow[], size: number) => Math.max(1, Math.ceil(rows.length / size));
const pageOf = (id: string, rows: IssueRow[], size: number) => Math.min(pages.get(id) ?? 1, pageCount(rows, size));
const pageRows = (id: string, rows: IssueRow[], size: number) => {
  const p = pageOf(id, rows, size);
  return rows.slice((p - 1) * size, p * size);
};
const FLAT_ID = '__flat';
// 篩選一變回到第一頁，不然可能停在新結果的第 3 頁
watch(() => [filters.q, filters.status, filters.type, filters.assignee, filters.labels, filters.deleted, filters.epics, filters.includeDone, assigneePrefs.includeSubtasks], () => pages.clear(), { deep: true });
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
    if (field === 'status' && value === 'done' && !(await confirmCompletion(issue.key))) return;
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

const QuickValue = (props: { issue: IssueSummary; field: QuickField }) => quickCell(props.issue, props.field);

// 即時同步：別人改了相關資料就重抓（300ms 內的多個通知合併成一次）
const offChange = onDataChange(() => load(), ['issues', 'users']);
onBeforeUnmount(offChange);
</script>

<template>
  <div class="issue-list">
    <page-heading title="工單">
      <span data-testid="list-summary">{{ filtering ? '符合' : '共' }} {{ shownIssues.length }} 張<template v-if="hiddenDone"> · <button type="button" class="hidden-done" @click="filters.includeDone = true">已隱藏 {{ hiddenDone }} 張已完成</button></template></span>
      <template v-if="auth.canEdit" #actions>
        <n-button type="primary" @click="showCreate = true">新增單</n-button>
      </template>
    </page-heading>
    <filter-bar>
      <template #fields>
        <n-input v-model:value="filters.q" class="filter-search" placeholder="搜尋標題或單號" aria-label="搜尋工單" clearable />
        <epic-filter-select v-model:value="filters.epics" :epics="epics" class="filter-select" />
        <n-select v-model:value="filters.status" class="filter-select" aria-label="篩選狀態" :options="toOptions(STATUS_LABELS)" multiple clearable placeholder="狀態" />
        <n-select v-model:value="filters.type" class="filter-select" aria-label="篩選類型" :options="toOptions(TYPE_LABELS)" multiple clearable placeholder="類型" />
        <n-select v-model:value="filters.assignee" class="filter-select filter-select--wide" aria-label="篩選負責人" :options="assigneeOptions" :render-label="renderPersonLabel" :render-tag="renderPersonTag" multiple clearable filterable placeholder="負責人（可多選）" />
        <n-select v-model:value="filters.labels" class="filter-select" aria-label="篩選標籤" :options="labelOptions" multiple clearable filterable placeholder="標籤" />
      </template>
      <template #shortcuts>
        <n-button v-if="auth.canEdit && auth.user" size="small" :type="filters.assignee.includes(auth.user.id) ? 'primary' : 'default'" @click="toggleAssignee(auth.user.id)">指派給我</n-button>
        <n-button size="small" :type="filters.assignee.includes('none') ? 'primary' : 'default'" @click="toggleAssignee('none')">未指派</n-button>
        <n-button size="small" quaternary :disabled="!canClear" @click="clearFilters">清除篩選</n-button>
        <n-button v-if="filters.deleted" size="small" type="warning" secondary @click="filters.deleted = false">正在看已刪除的單．離開</n-button>
      </template>
      <template #view>
        <view-options>
          <label class="view-option" :title="doneForcedReason">
            <n-switch :value="doneIncluded" size="small" :disabled="doneForced" data-testid="done-switch" @update:value="(v: boolean) => (filters.includeDone = v)" />
            包含已完成
          </label>
          <label class="view-option">
            <n-switch v-model:value="grouped" size="small" :disabled="filters.deleted" data-testid="group-switch" />
            依大型工作分區塊
          </label>
          <label class="view-option">
            <n-switch v-model:value="expandSubtasks" size="small" data-testid="expand-subtasks-switch" />
            展開子任務
          </label>
          <subtask-assignee-switch v-model:value="assigneePrefs.includeSubtasks" :selected="filters.assignee" />
          <n-popover trigger="click" placement="bottom-end">
            <template #trigger><n-button size="small" quaternary aria-label="排序選項" data-sort-menu="issues">⇅ 排序</n-button></template>
            <div class="sort-help">
              <n-button v-if="sortField && orderPrefs.keys.length" size="small" @click="sortField = ''">回到上次自訂排序</n-button>
              <n-button size="small" :disabled="!sortField && !orderPrefs.keys.length" @click="resetOrder">恢復預設排序</n-button>
              <n-button size="small" quaternary @click="sortingTour?.start()">排序教學</n-button>
            </div>
          </n-popover>
        </view-options>
        <n-dropdown v-if="auth.isAdmin" trigger="click" placement="bottom-end" :options="moreOptions" @select="onMoreSelect">
          <n-button size="small" quaternary aria-label="更多" data-testid="more-menu">⋯</n-button>
        </n-dropdown>
      </template>
    </filter-bar>
    <span class="mobile-table-hint">表格可左右滑動，查看其他欄位</span>
    <!-- 沒有區塊時使用單一清單，同樣保留表頭、載入中與空結果提示。 -->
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
          <status-tag v-if="g.status" :status="g.status" size="tiny" />
          <span class="count">{{ g.items.length }} 張<template v-if="pageCount(g.rows, GROUP_PAGE) > 1"> · 共 {{ pageCount(g.rows, GROUP_PAGE) }} 頁</template></span>
          <n-pagination
            v-if="pageCount(g.rows, GROUP_PAGE) > 1 && !collapsed.has(g.id)"
            :page="pageOf(g.id, g.rows, GROUP_PAGE)"
            :page-count="pageCount(g.rows, GROUP_PAGE)"
            size="small"
            data-testid="group-pager"
            @update:page="(p: number) => pages.set(g.id, p)"
          />
        </div>
      <issue-list-rows v-if="!collapsed.has(g.id)"
        :sort-field="sortField" :descending="descending" @sort="sortBy" @reorder="reorder"
        :rows="pageRows(g.id, g.rows, GROUP_PAGE)" :collapsed="collapsedParents" :expand-subtasks="expandSubtasks" :today="today" :deleted="filters.deleted" :loading="loading"
        @open="open" @toggle="toggleParent" @label="(label) => { if (!filters.labels.includes(label)) filters.labels.push(label); }"
      >
        <template #priority="{ issue }"><quick-value :issue="issue" field="priority" /></template>
        <template #status="{ issue }"><quick-value :issue="issue" field="status" /></template>
        <template #points="{ issue }"><points-badge v-if="filters.deleted" :points="issue.story_points" :applicable="hasStoryPoints(issue.type)" /><editable-points v-else :points="issue.story_points" :issue-key="issue.key" :applicable="hasStoryPoints(issue.type)" @updated="onUpdated" /></template>
        <template #assignee="{ issue }"><quick-value :issue="issue" field="assignee_id" /></template>
        <template #restore="{ issue }"><n-button size="tiny" @click="restore(issue.key)">救回</n-button></template>
      </issue-list-rows>
      </section>
    </template>
    <template v-else>
      <div v-if="pageCount(flatRows, FLAT_PAGE) > 1" class="flat-pager">
        <span class="count">共 {{ pageCount(flatRows, FLAT_PAGE) }} 頁</span>
        <n-pagination
          :page="pageOf(FLAT_ID, flatRows, FLAT_PAGE)"
          :page-count="pageCount(flatRows, FLAT_PAGE)"
          size="small"
          data-testid="flat-pager"
          @update:page="(p: number) => pages.set(FLAT_ID, p)"
        />
      </div>
      <issue-list-rows
        :sort-field="sortField" :descending="descending" @sort="sortBy" @reorder="reorder"
        :rows="pageRows(FLAT_ID, flatRows, FLAT_PAGE)" :collapsed="collapsedParents" :expand-subtasks="expandSubtasks" :today="today" :deleted="filters.deleted" :loading="loading"
        @open="open" @toggle="toggleParent" @label="(label) => { if (!filters.labels.includes(label)) filters.labels.push(label); }"
      >
        <template #priority="{ issue }"><quick-value :issue="issue" field="priority" /></template>
        <template #status="{ issue }"><quick-value :issue="issue" field="status" /></template>
        <template #points="{ issue }"><points-badge v-if="filters.deleted" :points="issue.story_points" :applicable="hasStoryPoints(issue.type)" /><editable-points v-else :points="issue.story_points" :issue-key="issue.key" :applicable="hasStoryPoints(issue.type)" @updated="onUpdated" /></template>
        <template #assignee="{ issue }"><quick-value :issue="issue" field="assignee_id" /></template>
        <template #restore="{ issue }"><n-button size="tiny" @click="restore(issue.key)">救回</n-button></template>
      </issue-list-rows>
    </template>
  </div>

  <sorting-tour ref="sortingTour" scope="issues" :user-id="auth.user?.id" :ready="!loading && issues.length > 0" :steps="tourSteps" />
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
/* 標題與篩選列的間距要跟看板、Backlog 一樣（PageHeading 12px、FilterBar 20px）：這頁是 flex 有 gap 12px，扣掉 */
.issue-list > .page-heading { margin-bottom: 0; }
.issue-list > .filter-bar { margin-bottom: 8px; }
.hidden-done { padding: 0; border: 0; background: none; color: var(--iini-accent); font: inherit; cursor: pointer; }
.hidden-done:hover { text-decoration: underline; }
.mobile-table-hint { display: none; }
.sort-help { display: flex; flex-direction: column; align-items: stretch; gap: 8px; max-width: 280px; }
.sort-help p { margin: 0; font-size: 13px; }
.sort-help-note { color: var(--iini-text-muted); }
.count {
  color: var(--iini-text-muted);
  font-size: 13px;
}
.group {
  display: flex;
  flex-direction: column;
  gap: 6px;
}
/* 區塊之間多空一點；第一個區塊不加，篩選列到內容的距離才跟看板、Backlog 一樣 */
.group + .group { margin-top: 8px; }
.group-title {
  display: flex;
  align-items: center;
  gap: 8px;
  border-bottom: 1px solid var(--iini-border);
  padding: 12px 0 8px;
}
.group-title .count { margin-left: auto; }
.flat-pager { display: flex; align-items: center; justify-content: flex-end; gap: 12px; }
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
}
@media (prefers-reduced-motion: reduce) {
  .chevron {
    transition: none;
  }
}
</style>
