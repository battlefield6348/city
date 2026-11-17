<script setup lang="ts">
import { computed, h, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { NButton, NCheckbox, NDrawer, NDrawerContent, NDropdown, NEmpty, NInput, NPagination, NRadioButton, NRadioGroup, NSelect, NSpin, NTooltip, useMessage, type SelectOption } from 'naive-ui';
import { pickRange } from '@/deployments/pickRange';
import { compareDeployments, defaultDeploymentOrder, validDeploymentSort } from '@/deployments/sort';
import EpicFilterSelect from '@/issues/EpicFilterSelect.vue';
import IssueTypeTag from '@/issues/IssueTypeTag.vue';
import StatusTag from '@/issues/StatusTag.vue';
import PersonLabel from '@/issues/PersonLabel.vue';
import { usePeopleStore } from '@/stores/people';
import SortHeader from '@/components/SortHeader.vue';
import IssueMultiSelectMenu from '@/issues/IssueMultiSelectMenu.vue';
import WorkTable, { type WorkColumn } from '@/components/WorkTable.vue';
import PageHeading from '@/components/PageHeading.vue';
import FilterBar from '@/components/FilterBar.vue';
import ViewOptions from '@/components/ViewOptions.vue';
import DeploymentEnvironments from '@/deployments/DeploymentEnvironments.vue';
import { api } from '@/api/client';
import { STATUS_LABELS, TYPE_LABELS, type IssueStatus, type IssueSummary, type IssueType } from '@/api/issues';
import { usePersonLabel } from '@/issues/usePersonLabel';
import type { DeployedIssue, DeploymentState, DeploymentTracking, DeploymentGroup } from '@/api/deployments';
import { useAuthStore } from '@/stores/auth';
import { useFilterPrefs } from '@/issues/useFilterPrefs';
import { onDataChange } from '@/realtime';
const auth = useAuthStore();
const people = usePeopleStore();
const { renderPersonLabel, renderPersonTag, assigneeFilterOptions: assigneeOptions } = usePersonLabel();
const route = useRoute();
const router = useRouter();
const message = useMessage();
const projects = ref<IssueSummary[]>([]);
function projectCount(project: IssueSummary) {
  return typeof project.deployment_environment_count === 'number' ? `${project.deployment_environment_count} 個部署環境` : '部署環境數未載入';
}
function renderProjectLabel(option: SelectOption) {
  const project = projects.value.find(p => p.key === option.value);
  if (!project) return String(option.label ?? '');
  const title = `${project.key} ${project.summary}`;
  return h('span', { style: 'display:flex;align-items:center;gap:8px;width:100%;min-width:0', title: `${title}（${projectCount(project)}）` }, [
    h('span', { style: 'flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap' }, title),
    h('span', { style: 'flex:none;font-size:12px;color:var(--iini-text-muted)' }, `（${projectCount(project)}）`)
  ]);
}
const projectsLoading = ref(false);
const projectError = ref('');
const selected = ref<string | null>(typeof route.query.epic === 'string' ? route.query.epic : null);
const prefs = useFilterPrefs('deployment-view', () => auth.user?.id, raw => {
  const v = raw as { mode?: string; field?: string; descending?: boolean } | null;
  return { mode: v?.mode === 'matrix' ? 'matrix' : 'list', field: validDeploymentSort(v?.field), descending: v?.descending === true };
});
// 導覽用 ?view= 暫時切換檢視，不寫進個人偏好（使用者決定：教學結束要回到原本習慣的檢視）；自己點切換才存，並拿掉網址上的 view
const mode = computed(() => route.query.view === 'list' || route.query.view === 'matrix' ? route.query.view : prefs.mode);
function setMode(value: 'list' | 'matrix') {
  prefs.mode = value;
  if (route.query.view) void router.replace({ query: { ...route.query, view: undefined } });
}
function sortBy(field: string) {
  if (prefs.field === field && prefs.descending) { prefs.field = ''; prefs.descending = false; }
  else if (prefs.field === field) prefs.descending = true;
  else { prefs.field = field; prefs.descending = false; }
}
const query = ref('');
const filters = reactive({ types: [] as IssueType[], statuses: [] as IssueStatus[], assignees: [] as (number | string)[], environments: [] as (number | string)[] });
const typeOptions = (['story', 'task', 'bug', 'feature'] as IssueType[]).map(type => ({ label: TYPE_LABELS[type], value: type }));
const statusOptions = (Object.keys(STATUS_LABELS) as IssueStatus[]).map(status => ({ label: STATUS_LABELS[status], value: status }));
const hasFilters = computed(() => !!query.value || !!filters.types.length || !!filters.statuses.length || !!filters.assignees.length || !!filters.environments.length);
function toggleAssignee(value: 'me' | 'none') {
  filters.assignees = filters.assignees.includes(value) ? filters.assignees.filter(id => id !== value) : [...filters.assignees, value];
}
function clearFilters() { query.value = ''; filters.types = []; filters.statuses = []; filters.assignees = []; filters.environments = []; }

const manage = ref(false);
const loading = ref(false);
const error = ref('');
const data = ref<DeploymentTracking>({ environments: [], issues: [] });
const page = ref(1);
const allGroups = ref<DeploymentGroup[]>([]);
const collapsed = reactive(new Set<string>());
const groupPages = reactive<Record<string, number>>({});
function toggleGroup(key: string) { if (collapsed.has(key)) collapsed.delete(key); else collapsed.add(key); }
const saving = reactive(new Set<string>());
let seq = 0;
let projectSeq = 0;
let disposed = false;
let pending = false;
function environmentTotal(issue: DeployedIssue) {
  return selected.value ? data.value.environments.length : allGroups.value.find(g => g.key === issue.epic_key)?.environments.length ?? 0;
}
const matches = computed(() => {
  const q = query.value.trim().toLocaleLowerCase();
  return data.value.issues.filter(i =>
    (!q || `${i.key} ${i.summary}`.toLocaleLowerCase().includes(q)) &&
    (!filters.types.length || filters.types.includes(i.type)) &&
    (!filters.statuses.length || filters.statuses.includes(i.status)) &&
    (!filters.assignees.length || filters.assignees.some(value => value === 'me' ? i.assignee_id === auth.user?.id : value === (i.assignee_id ?? 'none'))) &&
    (!filters.environments.length || filters.environments.some(id => id === 'none' ? !i.not_required && !i.environment_ids.length : id === 'not-required' ? !!i.not_required : i.environment_ids.includes(Number(id))))
  ).sort((a, b) => {
    if (!prefs.field) return defaultDeploymentOrder(a, b, environmentTotal);
    const result = compareDeployments(a, b, prefs.field, people.nameOf);
    return prefs.descending ? -result : result;
  });
});
const pageSize = 50;
const pageCount = computed(() => Math.max(1, Math.ceil(matches.value.length / pageSize)));
const shown = computed(() => {
  const current = Math.min(page.value, pageCount.value);
  return matches.value.slice((current - 1) * pageSize, current * pageSize);
});
async function loadProjects() {
  const request = ++projectSeq;
  projectsLoading.value = true;
  projectError.value = '';
  try {
    const list = await api<IssueSummary[]>('GET', '/issues?type=epic');
    if (!disposed && request === projectSeq) projects.value = list;
  } catch (e) {
    if (!disposed && request === projectSeq) projectError.value = (e as Error).message;
  } finally {
    if (request === projectSeq) projectsLoading.value = false;
  }
}
async function load() {
  if (saving.size || batching.value) { pending = true; return; }
  const request = ++seq;
  const key = selected.value;
  error.value = '';
  loading.value = true;
  try {
    if (!key) {
      const groups = await api<DeploymentGroup[]>('GET', '/issues/deployment-tracking');
      if (!disposed && request === seq && !selected.value) {
        allGroups.value = groups;
        data.value = { environments: [], issues: groups.flatMap(g => g.issues.map(i => ({ ...i, epic_key: g.key }))) };
      }
    } else {
      const result = await api<DeploymentTracking>('GET', `/issues/${key}/deployment-tracking`);
      if (!disposed && request === seq && key === selected.value) data.value = result;
    }
  } catch (e) {
    if (!disposed && request === seq) { data.value = { environments: [], issues: [] }; error.value = (e as Error).message; }
  } finally {
    if (request === seq) loading.value = false;
  }
}
watch(() => route.query.epic, value => {
  const next = typeof value === 'string' ? value : null;
  if (next !== selected.value) selected.value = next;
});
watch(selected, key => {
  filters.environments = [];
  seq++;
  data.value = { environments: [], issues: [] };
  page.value = 1;
  manage.value = false;
  void router.replace({ query: { ...route.query, epic: key || undefined } });
  void load();
});
watch(() => [query.value, mode.value, prefs.field, prefs.descending, ...filters.types, ...filters.statuses, ...filters.assignees, ...filters.environments], () => { page.value = 1; for (const key of Object.keys(groupPages)) groupPages[key] = 1; });
onMounted(() => { void loadProjects(); void load(); void people.ensure().catch(e => message.error((e as Error).message)); });
async function save(issue: DeployedIssue, ids: number[]) {
  if (!auth.canEdit || saving.has(issue.key) || batching.value) return;
  const project = selected.value;
  const epicKey = project || issue.epic_key;
  saving.add(issue.key);
  if (loading.value) pending = true; // 在途中的背景重抓被作廢，結束後要補抓
  seq++;
  loading.value = false;
  try {
    const result = await api<DeploymentState>('PUT', `/issues/${issue.key}/deployments`, { environment_ids: ids.filter(id => id !== 0), not_required: ids.includes(0) });
    if (!disposed && project === selected.value) {
      if (result.epic_key === epicKey) {
        const row = data.value.issues.find(i => i.key === issue.key);
        if (row) { row.environment_ids = result.environment_ids; row.not_required = result.not_required; row.deployed_at = result.deployed_at; }
      } else pending = true;
    }
  } catch (e) {
    if (!disposed) { message.error((e as Error).message); pending = true; }
  } finally {
    saving.delete(issue.key);
    if (!disposed && !saving.size && pending) { pending = false; void load(); }
  }
}
// 批次改環境（S121）：工單總覽可勾選，同一個專案的勾選一起加上／移除環境或設不需部署；勾選只算目前篩選看得到的
const BATCH_MAX = 200; // 跟後端上限一致
const picked = reactive(new Set<string>());
const batching = ref(false);
const canPick = computed(() => auth.canEdit && mode.value === 'list');
function epicOf(issue: DeployedIssue) { return selected.value ?? issue.epic_key ?? ''; }
function pickedIn(epic: string) { return matches.value.filter(i => epicOf(i) === epic && picked.has(i.key)); }
function togglePick(key: string, on: boolean) { if (on) picked.add(key); else picked.delete(key); }
// 按住 Shift 點勾選框：上一次點的那張到這張之間（同專案、照目前篩選排序，可跨頁）全部設成這次的勾選狀態
let anchor: string | null = null;
function pickRow(row: DeployedIssue, on: boolean, e?: Event) {
  const keys = (e as MouseEvent | undefined)?.shiftKey ? matches.value.filter(i => epicOf(i) === epicOf(row)).map(i => i.key) : [];
  for (const key of keys.length ? pickRange(keys, anchor, row.key) : [row.key]) togglePick(key, on);
  anchor = row.key;
}
function pageState(rows: DeployedIssue[]) {
  const n = rows.filter(r => picked.has(r.key)).length;
  return { checked: !!rows.length && n === rows.length, indeterminate: n > 0 && n < rows.length };
}
function pickPage(rows: DeployedIssue[], on: boolean) { for (const r of rows) togglePick(r.key, on); }
function clearPicks(epic: string) { anchor = null; for (const r of data.value.issues) if (epicOf(r) === epic) picked.delete(r.key); }
// 資料重抓後，不在清單裡的勾選拿掉
watch(() => data.value.issues, rows => { const keys = new Set(rows.map(r => r.key)); for (const k of [...picked]) if (!keys.has(k)) picked.delete(k); });
watch(selected, () => { picked.clear(); anchor = null; });
function batchOptions(environments: { id: number; name: string }[]) {
  return [
    { label: '加上環境', key: 'add', children: environments.map(e => ({ label: e.name, key: `add:${e.id}` })), disabled: !environments.length },
    { label: '移除環境', key: 'remove', children: environments.map(e => ({ label: e.name, key: `remove:${e.id}` })), disabled: !environments.length },
    { type: 'divider', key: 'd1' },
    { label: '設為不需部署', key: 'nr:on' },
    { label: '取消不需部署', key: 'nr:off' }
  ];
}
async function runBatch(epic: string, action: string) {
  const rows = pickedIn(epic);
  if (!rows.length || batching.value || saving.size) return;
  if (rows.length > BATCH_MAX) { message.warning(`一次最多改 ${BATCH_MAX} 張，目前勾了 ${rows.length} 張`); return; }
  const [kind, value] = action.split(':');
  const body: Record<string, unknown> = { keys: rows.map(r => r.key) };
  if (kind === 'add') body.add = [Number(value)];
  else if (kind === 'remove') body.remove = [Number(value)];
  else if (kind === 'nr') body.not_required = value === 'on';
  else return;
  batching.value = true;
  if (loading.value) pending = true; // 在途中的背景重抓被作廢，結束後要補抓
  seq++;
  loading.value = false;
  try {
    const result = await api<{ key: string; not_required: boolean; environment_ids: number[]; deployed_at?: Record<number, string> }[]>('POST', '/issues/deployments/batch', body);
    for (const r of result) {
      const row = data.value.issues.find(i => i.key === r.key);
      if (row) { row.environment_ids = r.environment_ids; row.not_required = r.not_required; row.deployed_at = r.deployed_at; }
    }
    message.success(`已更新 ${result.length} 張工單`);
  } catch (e) {
    if (!disposed) { message.error((e as Error).message); pending = true; }
  } finally {
    batching.value = false;
    if (!disposed && !saving.size && pending) { pending = false; void load(); }
  }
}
const columns = computed<WorkColumn[]>(() => mode.value === 'list' ? [
  ...(canPick.value ? [{ key: 'pick', title: '勾選', width: '28px' }] : []),
  { key: 'key', title: '單號', width: '90px' },
  { key: 'type', title: '類型', width: '74px' },
  { key: 'status', title: '狀態', width: 'var(--iini-col-status)' },
  { key: 'summary', title: '標題', width: 'minmax(240px, 1fr)' },
  { key: 'assignee', title: '負責人', width: '160px' },
  { key: 'environments', title: '部署環境', width: '480px' }
] : [
  { key: 'key', title: '單號', width: '90px', fixed: true },
  { key: 'type', title: '類型', width: '74px' },
  { key: 'status', title: '狀態', width: 'var(--iini-col-status)' },
  { key: 'summary', title: '標題', width: '240px' },
  { key: 'assignee', title: '負責人', width: '160px' },
  ...data.value.environments.map(env => ({ key: String(env.id), title: env.name, width: 'minmax(160px, 1fr)', align: 'center' as const })),
  ...(!data.value.environments.length ? [{ key: 'no-environments', title: '部署環境（尚未設定）', width: 'minmax(240px, 1fr)' }] : [])
]);
function groupPage(key: string, total: number) { return Math.min(groupPages[key] || 1, Math.max(1, Math.ceil(total / pageSize))); }
const sections = computed(() => selected.value
  ? [{ key: selected.value, summary: '', environments: data.value.environments, total: matches.value.length, issues: shown.value }]
  : allGroups.value.map(g => {
      const rows = matches.value.filter(i => i.epic_key === g.key);
      return { ...g, total: rows.length, issues: rows.slice((groupPage(g.key, rows.length) - 1) * pageSize, groupPage(g.key, rows.length) * pageSize) };
    }).filter(g => g.total));
function optionsFor(issue: DeployedIssue) {
  return selected.value ? environmentOptions.value : (allGroups.value.find(g => g.key === issue.epic_key)?.environments ?? []).map(e => ({ label: e.name, value: e.id }));
}
const needsProject = computed(() => mode.value === 'matrix' && !selected.value);
const environmentOptions = computed(() => data.value.environments.map(e => ({ label: e.name, value: e.id })));
// 環境對照表用加入時間取代勾勾；舊紀錄沒時間才顯示勾勾
function deployedTime(issue: DeployedIssue, key: string) { const t = issue.deployed_at?.[Number(key)]; return t ? new Date(t).toLocaleString('zh-TW', { hour12: false, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }) : ''; }
function environmentURL(key: string) { return data.value.environments.find(e => String(e.id) === key)?.url; }
const scrollWidth = computed(() => mode.value === 'list' ? 1028 + (canPick.value ? 36 : 0) : 702 + Math.max(1, data.value.environments.length) * 180);
function environmentsChanged() { void loadProjects(); void load(); }
const off = onDataChange(() => { void loadProjects(); void load(); }, ['issues']);
onBeforeUnmount(() => { disposed = true; seq++; projectSeq++; off(); });
</script>
<template>
  <div class="deployment-page" data-tour="deployments">
    <page-heading title="部署追蹤">
      <span v-if="!needsProject">共 {{ data.issues.length }} 張工單<span v-if="!selected">，依專案分區</span></span><span v-else>先選擇專案，再查看環境對照表。</span>
      <template #actions>
        <n-tooltip :disabled="!!selected" trigger="hover">
          <template #trigger><span tabindex="0" :aria-label="!selected ? '請先選擇專案，再管理部署環境' : undefined"><n-button type="primary" :disabled="!selected || saving.size > 0" @click="manage = true">{{ auth.canEdit ? '管理部署環境' : '查看部署環境' }}</n-button></span></template>
          請先選擇專案
        </n-tooltip>
      </template>
    </page-heading>
    <filter-bar>
      <template #fields>
        <n-input v-model:value="query" :disabled="needsProject" clearable placeholder="搜尋單號或標題" :input-props="{ 'aria-label': '搜尋部署追蹤工單' }" class="filter-search" />
        <epic-filter-select v-model:selected="selected" :epics="projects" single :render-label="renderProjectLabel" :loading="projectsLoading" :disabled="saving.size > 0 || batching" aria-label="部署追蹤專案" class="filter-select deployment-project" />
        <n-select v-model:value="filters.types" :options="typeOptions" :disabled="needsProject" class="filter-select" multiple clearable placeholder="類型（可多選）" aria-label="部署追蹤篩選類型" />
        <n-select v-model:value="filters.statuses" :options="statusOptions" :disabled="needsProject" class="filter-select" multiple clearable placeholder="狀態（可多選）" aria-label="部署追蹤篩選狀態" />
        <n-select v-model:value="filters.assignees" :options="assigneeOptions" :render-label="renderPersonLabel" :render-tag="renderPersonTag" :disabled="needsProject" class="filter-select filter-select--wide" multiple clearable filterable placeholder="負責人（可多選）" aria-label="部署追蹤篩選負責人" />
        <n-select v-model:value="filters.environments" :options="[{ label: '尚未選擇', value: 'none' }, { label: '不需部署', value: 'not-required' }, ...environmentOptions]" :disabled="needsProject" class="filter-select filter-select--wide" multiple clearable placeholder="部署環境（可多選）" aria-label="部署追蹤篩選環境" />
      </template>
      <template #shortcuts>
        <n-button v-if="auth.canEdit" size="small" :disabled="needsProject" :type="filters.assignees.includes('me') ? 'primary' : 'default'" @click="toggleAssignee('me')">指派給我</n-button>
        <n-button size="small" :disabled="needsProject" :type="filters.assignees.includes('none') ? 'primary' : 'default'" @click="toggleAssignee('none')">未指派</n-button>
        <n-button size="small" quaternary :disabled="!hasFilters" @click="clearFilters">清除篩選</n-button><span v-if="!needsProject && hasFilters" class="deployment-muted">符合 {{ matches.length }} 張</span></template>
      <template #view><view-options><n-radio-group :value="mode" size="small" @update:value="setMode" aria-label="部署追蹤檢視方式"><n-radio-button value="list">工單總覽</n-radio-button><n-radio-button value="matrix">環境對照表</n-radio-button></n-radio-group></view-options></template>
    </filter-bar>
    <p v-if="projectError" role="alert">{{ projectError }} <n-button size="small" @click="loadProjects">重新讀取專案</n-button></p>
    <n-empty v-if="needsProject" description="請先選擇 Epic（專案）。" class="deployment-empty" />
    <template v-else>
      <div v-if="selected" class="deployment-table-tools"><span class="deployment-muted">{{ matches.length }} 張 · {{ data.environments.length }} 個部署環境<template v-if="pageCount > 1"> · 共 {{ pageCount }} 頁</template></span><n-pagination v-if="pageCount > 1" :page="Math.min(page, pageCount)" :page-count="pageCount" size="small" @update:page="value => page = value" /></div>
      <p v-if="error" role="alert">{{ error }} <n-button size="small" @click="load">重試</n-button></p>
      <n-spin v-else-if="loading && !sections.length" class="deployment-empty" aria-label="讀取部署紀錄中" />
      <n-empty v-else-if="!sections.length" :description="hasFilters ? '沒有符合的工單。' : '目前沒有工單。'" class="deployment-empty" />
      <template v-for="section in (error ? [] : sections)" :key="section.key">
        <div v-if="!selected" class="deployment-group-heading">
          <button type="button" :aria-expanded="!collapsed.has(section.key)" @click="toggleGroup(section.key)"><span aria-hidden="true">{{ collapsed.has(section.key) ? '▸' : '▾' }}</span> {{ section.summary }} <span class="deployment-issue-key">{{ section.key }}</span></button>
          <div class="deployment-group-tools"><span class="deployment-muted">{{ section.total }} 張 · {{ section.environments.length }} 個部署環境<template v-if="section.total > pageSize"> · 共 {{ Math.ceil(section.total / pageSize) }} 頁</template></span><n-pagination v-if="section.total > pageSize && !collapsed.has(section.key)" :page="groupPage(section.key, section.total)" :page-count="Math.ceil(section.total / pageSize)" size="small" @update:page="value => groupPages[section.key] = value" /></div>
        </div>
      <div v-if="canPick && pickedIn(section.key).length && (selected || !collapsed.has(section.key))" class="deployment-batch" role="toolbar" :aria-label="`${section.key} 批次修改部署環境`" data-testid="deployment-batch">
        <span>已勾選 {{ pickedIn(section.key).length }} 張</span><span class="deployment-muted">按住 Shift 點另一張可連續勾選</span>
        <n-dropdown trigger="click" :options="batchOptions(section.environments)" @select="(key: string) => runBatch(section.key, key)"><n-button size="small" type="primary" :disabled="saving.size > 0 || batching">批次改環境</n-button></n-dropdown>
        <n-button size="small" quaternary :disabled="batching" @click="clearPicks(section.key)">取消勾選</n-button>
      </div>
      <work-table v-show="selected || !collapsed.has(section.key)" :columns="columns" :rows="section.issues" :loading="loading" :min-width="scrollWidth" :empty="hasFilters ? '沒有符合的工單。' : '這個專案還沒有工單。'" data-testid="deployment-table">
        <template #header="{ column }"><n-checkbox v-if="column.key === 'pick'" v-bind="pageState(section.issues)" :disabled="batching || !section.issues.length" aria-label="勾選這一頁的工單" @update:checked="(on: boolean) => pickPage(section.issues, on)" /><sort-header v-else-if="['key', 'summary', 'type', 'status', 'assignee'].includes(column.key)" :label="column.title" :field="column.key" :active="prefs.field" :descending="prefs.descending" @sort="sortBy" /><span v-else>{{ column.title }}</span><a v-if="environmentURL(column.key)" :href="environmentURL(column.key)" :title="environmentURL(column.key)" target="_blank" rel="noopener noreferrer" class="deployment-environment-url"><span class="deployment-url-text">{{ environmentURL(column.key) }}</span><span aria-hidden="true">↗</span></a></template>
        <template #cell="{ column, row }">
          <n-checkbox v-if="column.key === 'pick'" :checked="picked.has(row.key)" :disabled="batching" :aria-label="`勾選 ${row.key}`" @mousedown="(e: MouseEvent) => e.shiftKey && e.preventDefault()" @update:checked="(on: boolean, e?: Event) => pickRow(row, on, e)" />
          <router-link v-else-if="column.key === 'key'" :to="{ name: 'issue', params: { key: row.key } }" class="deployment-issue-key">{{ row.key }}</router-link>
          <issue-type-tag v-else-if="column.key === 'type'" :type="row.type" />
          <status-tag v-else-if="column.key === 'status'" :status="row.status" />
          <person-label v-else-if="column.key === 'assignee'" :person-id="row.assignee_id ?? null" />
          <router-link v-else-if="column.key === 'summary'" :to="{ name: 'issue', params: { key: row.key } }" class="deployment-issue-summary" :title="row.summary">{{ row.summary }}</router-link>
          <issue-multi-select-menu v-else-if="column.key === 'environments'" :value="row.environment_ids" allow-not-required :not-required="row.not_required" :options="optionsFor(row)" :times="row.deployed_at ?? {}" :saving="saving.has(row.key) || (batching && picked.has(row.key))" :editable="auth.canEdit && !batching" :label="`${row.key} 部署環境`" @change="(ids) => save(row, ids)" />
          <span v-else-if="row.not_required" class="deployment-muted">不需部署</span>
          <span v-else-if="column.key === 'no-environments'" class="deployment-muted">尚未設定部署環境</span>
          <span v-else-if="row.environment_ids.includes(Number(column.key)) && row.deployed_at?.[Number(column.key)]" class="deployment-time" :aria-label="`${row.key} ${deployedTime(row, column.key)} 加入 ${column.title}`">{{ deployedTime(row, column.key) }}</span>
          <svg v-else-if="row.environment_ids.includes(Number(column.key))" class="deployment-checkmark" viewBox="0 0 20 20" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" role="img" :aria-label="`${row.key} 已部署至 ${column.title}`"><path d="m4 10 4 4 8-9" /></svg>
          <span v-else class="deployment-muted" :aria-label="`${row.key} 尚未記錄部署至 ${column.title}`">—</span>
        </template>
      </work-table>
      </template>
    </template>
    <n-drawer v-model:show="manage" width="min(480px, 100vw)" :auto-focus="true"><n-drawer-content title="部署環境" closable><deployment-environments v-if="selected" :show-heading="false" :key="selected" :epic-key="selected" @changed="environmentsChanged" /></n-drawer-content></n-drawer>
  </div>
</template>
<style scoped>
.deployment-page { display: flex; flex-direction: column; gap: 12px; }
.deployment-page > .page-heading { margin-bottom: 0; }
.deployment-page > .filter-bar { margin-bottom: 8px; }
.deployment-group-tools { display: flex; align-items: center; flex-wrap: wrap; justify-content: flex-end; gap: 8px; }
.deployment-group-heading { display: flex; align-items: center; justify-content: space-between; gap: 8px; padding: 8px 0; border-bottom: 1px solid var(--iini-border); }
.deployment-group-heading button { display: flex; align-items: center; gap: 8px; border: 0; padding: 4px; background: transparent; color: var(--iini-text-strong); font: inherit; cursor: pointer; text-align: left; }
.deployment-group-heading button:focus-visible { outline: 2px solid var(--iini-accent); }
.deployment-batch { display: flex; align-items: center; flex-wrap: wrap; gap: 8px; padding: 6px 10px; border-radius: 6px; background: var(--iini-sunken); color: var(--iini-text-strong); font-size: 13px; }
.deployment-empty { padding: 36px 12px; }
.deployment-table-tools { display: flex; flex-wrap: wrap; align-items: center; justify-content: flex-end; gap: 8px; }
.deployment-muted { color: var(--iini-text-muted); font-size: 13px; line-height: 1.7; }
.deployment-page :deep(.deployment-muted) { color: var(--iini-text-muted); }
.deployment-issue-key { color: var(--iini-text-key); font-family: monospace; font-size: 12px; text-decoration: none; }
.deployment-issue-summary { display: block; color: var(--iini-text-strong); font-weight: 500; text-decoration: none; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.deployment-environment-url { display: flex; align-items: center; justify-content: center; gap: 3px; min-width: 0; max-width: 100%; margin-top: 3px; color: var(--iini-accent); font-size: 12px; font-weight: 400; white-space: nowrap; }
.deployment-url-text { min-width: 0; overflow: hidden; text-overflow: ellipsis; }
.deployment-environment-url > :last-child { flex: none; }
.deployment-page :deep(.deployment-time) { color: var(--iini-accent); font-size: 13px; font-variant-numeric: tabular-nums; white-space: nowrap; }
.deployment-page :deep(.deployment-checkmark) { color: var(--iini-accent); vertical-align: middle; }
.deployment-page :deep(.deployment-tags) { display: flex; flex-wrap: wrap; gap: 6px; }
</style>
