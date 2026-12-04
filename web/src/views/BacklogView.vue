<script setup lang="ts">
import '@/components/workTable.css';
import SortHeader from '@/components/SortHeader.vue';
import { computed, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { NButton, NCheckbox, NDatePicker, NDrawer, NDrawerContent, NEmpty, NInput, NPopover, NProgress, NSelect, NSpace, NSpin, NSwitch, NTag, useMessage, useThemeVars } from 'naive-ui';

import { api } from '@/api/client';
import { confirmCompletion } from '@/issues/confirmCompletion';
import { copyText } from '@/clipboard';
import { PRIORITY_LABELS, STATUS_LABELS, TYPE_LABELS, hasStoryPoints, toOptions, type IssueDetail, type IssuePriority, type IssueStatus, type IssueSummary } from '@/api/issues';
import { BACKLOG, SPRINT_TYPES, toSprintId, type Sprint } from '@/api/sprints';
import EditablePoints from '@/issues/EditablePoints.vue';
import IssueAssigneeSelect from '@/issues/IssueAssigneeSelect.vue';
import { compareField, moveBefore, parseOrderPrefs } from '@/issues/personalOrder';
import { liftDrag } from '@/issues/liftDrag';
import IssueCreateModal from '@/issues/IssueCreateModal.vue';
import IssueTypeTag from '@/issues/IssueTypeTag.vue';
import IssueLabelFilterTag from '@/issues/IssueLabelFilterTag.vue';
import IssueStatusMenu from '@/issues/IssueStatusMenu.vue';
import IssuePrioritySelect from '@/issues/IssuePrioritySelect.vue';
import IssueDetailPanel from '@/issues/IssueDetail.vue';
import IssueDrawerHeader from '@/issues/IssueDrawerHeader.vue';
import CompleteSprintModal from '@/sprints/CompleteSprintModal.vue';
import StartSprintModal from '@/sprints/StartSprintModal.vue';
import { NEEDS_CONFIRM, emptyBacklogFilter, matchedByChildren, matchesFilter, needsConfirm, parseBacklogFilter, pruneAssignee, type BacklogFilter } from '@/sprints/filter';
import { sumPoints } from '@/sprints/points';
import { assigneeWork, ownedWithoutWork, withParents, type PersonRow } from '@/sprints/assigneeWork';
import { readStore, writeStore } from '@/issues/safeStorage';
import { byDoneLast, byPriority } from '@/sprints/order';
import { visibleSelection } from '@/sprints/selection';
import FilterBar from '@/components/FilterBar.vue';
import PageHeading from '@/components/PageHeading.vue';
import ViewOptions from '@/components/ViewOptions.vue';
import SubtaskAssigneeSwitch from '@/sprints/SubtaskAssigneeSwitch.vue';
import SubtaskRow from '@/issues/SubtaskRow.vue';
import { useSubtasks } from '@/issues/useSubtasks';
import EpicFilterSelect from '@/issues/EpicFilterSelect.vue';
import { pruneEpics } from '@/issues/epicFilter';
import { parseAssigneePrefs } from '@/sprints/assigneePrefs';
import { useFilterPrefs } from '@/issues/useFilterPrefs';
import { useAuthStore } from '@/stores/auth';
import { usePersonLabel } from '@/issues/usePersonLabel';
import { usePeopleStore } from '@/stores/people';
import { onDataChange } from '@/realtime';
import { useSprintsStore } from '@/stores/sprints';

const route = useRoute();
const router = useRouter();
const auth = useAuthStore();
const people = usePeopleStore();
// 自己建立、改名、改日期的 Sprint：詳情與新增單用的 Sprint 清單要跟著更新（自己造成的 realtime 通知會被擋掉；這頁自己會重抓，所以不廣播本地事件）
const sprintStore = useSprintsStore();
const { renderPersonLabel, renderPersonTag, assigneeFilterOptions: assigneeOptions } = usePersonLabel();
const message = useMessage();
// 「待確認」列左邊的邊線用主題的 warning 色（深色模式跟著換）
const themeVars = useThemeVars();

const sprints = ref<Sprint[]>([]);
const issues = ref<IssueSummary[]>([]);
// 父層（大型工作）的標題：Backlog 只有 Story 層級，父層只會是大型工作
const epicSummaries = ref(new Map<string, string>());
const epicRefs = computed(() => [...epicSummaries.value].map(([key, summary]) => ({ key, summary })));
// 父層不是大型工作（匯入後不合層級）時查不到標題，只顯示單號
const parentLabel = (key: string) => [key, epicSummaries.value.get(key)].filter(Boolean).join(' ');
const loading = ref(false);
const collapsedSections = reactive(new Set<number | 'backlog'>());
function toggleSection(id: number | 'backlog') {
  if (collapsedSections.has(id)) collapsedSections.delete(id);
  else collapsedSections.add(id);
}
// 每次 load 遞增；Sprint 名稱、目標的輸入框用它當 key，load 後重新掛載，存檔失敗時回到伺服器上的值
const renderSeq = ref(0);

// 只載入進行中與未開始的 Sprint 裡的工單，加上 Backlog（沒排 Sprint、還沒 Done）
// 只採用最後一次 load 的結果。quiet（即時同步觸發）：不顯示遮罩、不重建 Sprint 名稱與目標的輸入框，
// 不然正在打的字會不見（輸入框是 default-value，重建才會回到伺服器上的值）
let loadSeq = 0;
let disposed = false;
let pendingLoad = false;
const editingRow = ref<string | null>(null);
const savingRows = reactive(new Set<string>());
function flushLoad() {
  if (!disposed && pendingLoad && !editingRow.value && !savingRows.size) {
    pendingLoad = false;
    void load(true);
  }
}
function rowEditing(key: string, open: boolean) {
  editingRow.value = open ? key : editingRow.value === key ? null : editingRow.value;
  queueMicrotask(flushLoad);
}
onBeforeUnmount(() => { disposed = true; loadSeq++; });
async function load(quiet = false) {
  if (disposed) return;
  if (editingRow.value || savingRows.size) { pendingLoad = true; return; }
  const seq = ++loadSeq;
  if (!quiet) loading.value = true;
  try {
    await people.ensure();
    // 還原回來的負責人篩選要再過濾：不在成員清單裡（被移除）、或沒有編輯權限卻有「我的」都丟掉，不然列表會莫名全空
    filter.assignee = pruneAssignee(filter.assignee, auth.canEdit, new Set(people.filterOptions.map((o) => Number(o.value))));
    const all = await api<Sprint[]>('GET', '/sprints');
    const open = all.filter((s) => s.state !== 'closed');
    const types = SPRINT_TYPES.join(',');
    const [epics, ...lists] = await Promise.all([
      api<IssueSummary[]>('GET', '/issues?type=epic'),
      api<IssueSummary[]>('GET', `/issues?sprint=none&type=${types}`),
      ...open.map((s) => api<IssueSummary[]>('GET', `/issues?sprint=${s.id}&type=${types}`))
    ]);
    const parents = lists.flat();
    const children: IssueSummary[] = [];
    for (let n = 0; n < parents.length; n += 200) {
      children.push(...await api<IssueSummary[]>('GET', `/issues?parent=${parents.slice(n, n + 200).map(i => i.key).join(',')}`));
    }
    if (seq !== loadSeq || disposed) return;
    if (editingRow.value || savingRows.size) { pendingLoad = true; return; }
    sprints.value = open;
    issues.value = parents;
    workChildren.value = children;
    subs.clear();
    // 重抓後已經不在清單裡的工單（被刪、被別人改成完成…）不留在勾選裡
    const present = new Set(issues.value.map((i) => i.key));
    for (const k of [...selected]) if (!present.has(k)) selected.delete(k);
    epicSummaries.value = new Map(epics.map((e) => [e.key, e.summary]));
    filter.epics = pruneEpics(filter.epics, epics);
    if (!quiet) renderSeq.value++;
  } catch (e) {
    if (seq === loadSeq) message.error((e as Error).message);
  } finally {
    if (seq === loadSeq) loading.value = false;
  }
}
onMounted(load);

// 預設依 sprints/order.ts；個人欄位排序與自訂排列只存在本機，不改團隊排程。
// 停在已結束 Sprint 裡的工單也算 Backlog（使用者決定），所以判斷「不在任何進行中／未開始的 Sprint」

const sortPrefs = useFilterPrefs('backlog-order', () => auth.user?.id, raw => parseOrderPrefs(raw, ['key', 'type', 'summary', 'priority', 'status', 'story_points', 'assignee_id', 'sprint_id']));
const sortField = computed({ get: () => sortPrefs.field, set: (value: string) => { sortPrefs.field = value; } });
const descending = computed({ get: () => sortPrefs.descending, set: (value: boolean) => { sortPrefs.descending = value; } });
const sortColumns = [
  { field: 'key', label: '單號', cls: 'key' }, { field: 'type', label: '類型', cls: 'row-type' },
  { field: 'summary', label: '標題', cls: 'summary' }, { field: 'priority', label: '優先度', cls: 'priority-head' },
  { field: 'status', label: '狀態', cls: 'status' }, { field: 'story_points', label: '點數', cls: 'points' },
  { field: 'assignee_id', label: '負責人', cls: 'assignee-head' }, { field: 'sprint_id', label: 'Sprint', cls: 'row-sprint' }
];
function sortBy(field: string) {
  if (sortField.value === field && descending.value) { sortField.value = ''; descending.value = false; }
  else if (sortField.value === field) descending.value = true;
  else { sortField.value = field; descending.value = false; }
}
function personalOrder(items: IssueSummary[]) {
  const ranks = new Map(sortPrefs.keys.map((key, index) => [key, index]));
  return [...items].sort((a, b) => sortField.value ? compareField(a, b, sortField.value, descending.value, id => people.nameOf(id)) : (ranks.get(a.key) ?? Infinity) - (ranks.get(b.key) ?? Infinity) || 0);
}
function resetOrder() { sortPrefs.keys = []; sortField.value = ''; descending.value = false; }
const dropTarget = ref<string | null>(null);
function dropRow(event: DragEvent, target: IssueSummary, sectionId: number | null) {
  const from = issues.value.find(i => i.key === dragging.value);
  if (!from || !auth.canEdit) return;
  const sameSection = (i: IssueSummary) => sectionId === null ? inBacklog(i) : i.sprint_id === sectionId;
  if (!sameSection(from)) return; // Let the section handler move to another Sprint.
  event.stopPropagation();
  const section = sections.value.find(s => (s.sprint?.id ?? null) === sectionId);
  if (section) {
    const keys = section.shown.map(i => i.key);
    const moving = visibleSelected.value.has(from.key) ? [...visibleSelected.value] : [from.key];
    if (moving.includes(target.key)) { dragging.value = null; overSection.value = null; dropTarget.value = null; return; }
    const ordered = moveBefore(keys, moving, target.key);
    sortPrefs.keys = [...ordered, ...sortPrefs.keys.filter(k => !keys.includes(k))];
    sortField.value = ''; descending.value = false;
  }
  dragging.value = null; overSection.value = null; dropTarget.value = null;
}
const openSprintIds = computed(() => new Set(sprints.value.map((s) => s.id)));
const inBacklog = (i: IssueSummary) => i.sprint_id === null || !openSprintIds.value.has(i.sprint_id);
// 篩選（前端過濾）：區塊標題的張數、點數維持整個區塊的（跟看板一樣），篩選中另外顯示符合幾張
// 篩選條件依帳號記在 localStorage（useFilterPrefs，跟單清單共用，重新整理後恢復）
const filter = useFilterPrefs('backlog', () => auth.user?.id, parseBacklogFilter);
// 負責人篩選要不要算子任務（個人偏好，Backlog 與看板共用，不是篩選條件，所以「清除篩選」不會重設它）
const assigneePrefs = useFilterPrefs('assignee', () => auth.user?.id, parseAssigneePrefs);
// 負責人篩選是靠子任務才命中的工單（S78）：列上標出來，不然看起來像是篩選壞了
const viaChildren = (i: IssueSummary) => matchedByChildren(i, filter.assignee, auth.user?.id ?? null, assigneePrefs.includeSubtasks);
// 展開子任務（S79）：這頁只載入 Story 層級的工單，子任務展開才向後端取。負責人篩選靠子任務才命中的工單自動展開、只列符合的
const subs = useSubtasks({ autoMatch: viaChildren, selected: () => filter.assignee, me: () => auth.user?.id ?? null, includeSubtasks: () => assigneePrefs.includeSubtasks });
// 依負責人分區塊預設關閉、之後記住。S100 推版時統一重設一次（使用者決定）：換 key，舊的 backlog.groupAssignee 不再讀；要再全員重設就再換一次
const GROUP_ASSIGNEE_KEY = 'backlog.groupAssignee.s100';
const groupAssignee = ref(readStore(GROUP_ASSIGNEE_KEY) === '1');
watch(groupAssignee, value => writeStore(GROUP_ASSIGNEE_KEY, value ? '1' : '0'));
const collapsedPeople = reactive(new Set<string>());
const workChildren = ref<IssueSummary[]>([]);
function personGroups(items: IssueSummary[]) {
  if (!groupAssignee.value) return [{ id: 'all', name: '', items, rows: items.map((issue): PersonRow => ({ issue })), points: sumPoints(items), unestimated: 0 }];
  const groups = new Map<number | null, IssueSummary[]>();
  const owned = new Map<number | null, IssueSummary[]>();
  const append = (map: Map<number | null, IssueSummary[]>, issue: IssueSummary) => map.set(issue.assignee_id, [...(map.get(issue.assignee_id) ?? []), issue]);
  const byAssignee = (i: IssueSummary) => matchesFilter(i, { ...filter, types: [], statuses: [], labels: [], q: '', epics: [] }, auth.user?.id ?? null, false);
  for (const item of assigneeWork(items, workChildren.value).items) if (byAssignee(item)) append(groups, item);
  // 自己負責、子任務卻都不是自己的工單：在自己的區塊放「本人 0」標頭（S100，使用者決定），不算進區塊統計
  for (const parent of ownedWithoutWork(items, workChildren.value)) {
    if (!byAssignee(parent)) continue;
    append(owned, parent);
    if (!groups.has(parent.assignee_id)) groups.set(parent.assignee_id, []);
  }
  const ranks = new Map(personalOrder(items).map((i, n) => [i.key, n]));
  return [...groups].sort(([a], [b]) => a === null ? 1 : b === null ? -1 : people.nameOf(a).localeCompare(people.nameOf(b)))
    .map(([id, rows]) => ({ id: String(id ?? 'none'), name: people.nameOf(id), items: rows, rows: withParents(rows, items, owned.get(id), workChildren.value).sort((a, b) => (ranks.get(a.issue.key) ?? Infinity) - (ranks.get(b.issue.key) ?? Infinity) || 0), points: sumPoints(rows), unestimated: rows.filter(i => i.story_points == null).length }));
}
// 分組時 Story 底下這個人的子任務跟「展開子任務」開關走；一張一張點過的記在這（key：區塊:人:單號），切開關時清掉
const toggledKids = reactive(new Set<string>());
const kidsKey = (sprintId: number | undefined, personId: string, key: string) => `${sprintId ?? 'backlog'}:${personId}:${key}`;
function toggleIn(set: Set<string>, key: string) {
  if (set.has(key)) set.delete(key);
  else set.add(key);
}
const togglePerson = (key: string) => toggleIn(collapsedPeople, key);
const expandAll = subs.expandAll; // 模板只會自動展開最上層的 ref，v-model 要綁這個
const kidsOpen = (key: string) => expandAll.value !== toggledKids.has(key);
watch(expandAll, () => toggledKids.clear());
const filtering = computed(
  () => filter.q.trim() !== '' || filter.epics.length > 0 || filter.types.length > 0 || filter.statuses.length > 0 || filter.labels.length > 0 || filter.assignee.length > 0
);
// 頁面標題旁的總覽：這頁只載入 Story 層級的工單，所以子任務數另外說明；篩選中先講符合幾張、其中幾張是靠子任務才命中的
const summary = computed(() => {
  const all = sections.value.flatMap((s) => s.issues);
  const shown = sections.value.flatMap((s) => s.shown);
  return {
    total: all.length,
    shown: shown.length,
    subtasks: all.reduce((n, i) => n + (i.children_total ?? 0), 0),
    viaChildren: shown.filter(viaChildren).length,
  };
});
function clearFilters() {
  Object.assign(filter, emptyBacklogFilter());
}
function toggleAssignee(value: 'me' | 'none') {
  const i = filter.assignee.indexOf(value);
  if (i >= 0) filter.assignee.splice(i, 1);
  else filter.assignee.push(value);
}
const typeOptions = SPRINT_TYPES.map((t) => ({ label: TYPE_LABELS[t], value: t }));
const statusOptions = toOptions(STATUS_LABELS);
// 「待確認」排最前面（標籤選項、列上的標籤共用；列上太多會被截斷，排前面才不會被切掉）
const confirmFirst = (a: string, b: string) => Number(b === NEEDS_CONFIRM) - Number(a === NEEDS_CONFIRM);
// 標籤選項：各區塊裡的工單用到的標籤（不含 Backlog 不顯示的已完成單）
const labelOptions = computed(() =>
  [...new Set(sections.value.flatMap((sec) => sec.issues.flatMap((i) => i.labels)))]
    .sort((a, b) => confirmFirst(a, b) || a.localeCompare(b))
    .map((l) => ({ label: l, value: l }))
);
const sections = computed(() =>
  [
    ...sprints.value.map((s) => ({
      sprint: s as Sprint | null,
      issues: issues.value.filter((i) => i.sprint_id === s.id).sort(byDoneLast)
    })),
    { sprint: null, issues: issues.value.filter((i) => inBacklog(i) && i.status !== 'done').sort(byPriority) }
  ].map((sec) => ({
    ...sec,
    points: sumPoints(sec.issues),
    shown: personalOrder(sec.issues.filter((i) => matchesFilter(i, filter, auth.user?.id ?? null, assigneePrefs.includeSubtasks)))
  })).map((sec) => ({ ...sec, groups: personGroups(sec.shown) })) // 分區塊結果每區只算一次（S100，模板的空白提示與列表共用；模板不要再呼叫 personGroups）
);

// 畫面上展開（或自動展開）的工單就載入它的子任務
subs.track(() => sections.value.flatMap((s) => s.shown));

const moveOptions = computed(() => [
  ...sprints.value.map((s) => ({ label: s.name, value: s.id as number | typeof BACKLOG })),
  { label: 'Backlog', value: BACKLOG as number | typeof BACKLOG }
]);

function move(issue: IssueSummary, sprintId: number | null) {
  if (issue.sprint_id !== sprintId) void patchRow(issue, { sprint_id: sprintId });
}

// 拖列到別的區塊＝「移到」那個 Sprint／Backlog（跟下拉同一條路；檢視者由 patchRow 擋）
// 拖的是勾選中的列就整批移，否則只移那一列；放下後清掉勾選
const selected = reactive(new Set<string>());
// 計數與拖曳搬移只算現在看得到的勾選（收合、篩選隱藏的留在 selected，展開後還在，但不會被誤搬）
const visibleSelected = computed(() =>
  visibleSelection(selected, sections.value.map((s) => ({ id: s.sprint?.id ?? 'backlog', shown: s.shown })), collapsedSections)
);
const hiddenSelectedCount = computed(() => selected.size - visibleSelected.value.size);
// 勾選的工單複製成「單號 標題」一張一行（使用者要貼到會議議程），照畫面上的順序；收合、篩選隱藏的不算（同拖曳）
async function copySelected() {
  const lines = sections.value.flatMap((s) => s.shown).filter((i) => visibleSelected.value.has(i.key)).map((i) => `${i.key} ${i.summary}`);
  if (await copyText(lines.join('\n'))) message.success(`已複製 ${lines.length} 張`);
  else message.error('瀏覽器不允許複製，請改用 https 或 localhost 開啟');
}
const dragging = ref<string | null>(null);
const overSection = ref<number | 'backlog' | null>(null);
function startDrag(e: DragEvent, key: string) {
  dragging.value = key;
  if (!auth.canEdit) return;
  const el = e.currentTarget as HTMLElement;
  const keys = visibleSelected.value.has(key) ? visibleSelected.value : new Set([key]);
  const rows = [...document.querySelectorAll<HTMLElement>('.row[data-key]')].filter((r) => keys.has(r.dataset.key!));
  liftDrag(e, el, rows.length ? rows : [el], keys.size);
}
function drop(sprintId: number | null) {
  overSection.value = null;
  dropTarget.value = null;
  const key = dragging.value;
  dragging.value = null;
  if (!key) return;
  collapsedSections.delete(sprintId ?? 'backlog');
  const batch = visibleSelected.value.has(key);
  const keys = batch ? new Set(visibleSelected.value) : new Set([key]);
  if (batch) for (const k of keys) selected.delete(k);
  for (const issue of issues.value.filter((i) => keys.has(i.key))) {
    // 停在已結束 Sprint 的工單本來就顯示在 Backlog，拖回 Backlog 不算移動
    if (sprintId === null ? !inBacklog(issue) : issue.sprint_id !== sprintId) {
      move(issue, sprintId);
      // 放開就落到新區塊，不等 PATCH 回來（失敗時 patchRow 收尾會重抓、回到伺服器上的值）
      issue.sprint_id = sprintId;
    }
  }
}

// 所有列上修改共用儲存追蹤，避免重抓替換清單後仍更新舊物件。
function setPriority(issue: IssueSummary, priority: IssuePriority) {
  if (issue.priority !== priority) void patchRow(issue, { priority });
}
function setStatus(issue: IssueSummary, status: IssueStatus) {
  if (issue.status !== status) void patchRow(issue, { status });
}
function setAssignee(issue: IssueSummary, id: number | null) {
  if (issue.assignee_id !== id) void patchRow(issue, { assignee_id: id });
}
async function patchRow(issue: IssueSummary, fields: Partial<Pick<IssueSummary, 'sprint_id' | 'priority' | 'assignee_id' | 'status'>>) {
  if (!auth.canEdit || savingRows.has(issue.key)) return;
  savingRows.add(issue.key);
  editingRow.value = null;
  loadSeq++;
  loading.value = false;
  try {
    if (fields.status === 'done' && !(await confirmCompletion(issue.key))) return;
    const updated = await api<IssueDetail>('PATCH', `/issues/${issue.key}`, fields);
    if (!disposed) { onUpdated(updated); message.success(`已更新 ${issue.key}`); }
  } catch (e) {
    if (!disposed) message.error((e as Error).message);
  } finally {
    savingRows.delete(issue.key);
    pendingLoad = true;
    flushLoad();
  }
}

// 勾選批次修改（使用者要求）：只改簡單欄位（狀態、優先度、負責人、Sprint），說明不能批次改；
// 範圍同拖曳搬移，只算看得到的勾選；值已一樣的跳過，改 Done 的照常逐張確認未完成的 Sub-task
type BatchFields = Partial<Pick<IssueSummary, 'sprint_id' | 'priority' | 'assignee_id' | 'status'>>;
const batchSaving = ref(false);
const batchPriorityOptions = toOptions(PRIORITY_LABELS);
const batchAssigneeOptions = computed(() => [{ label: '未指派', value: 'none' as number | 'none' }, ...people.assigneeOptions]);
function differs(issue: IssueSummary, fields: BatchFields) {
  if ('sprint_id' in fields) return fields.sprint_id === null ? !inBacklog(issue) : issue.sprint_id !== fields.sprint_id;
  return (Object.keys(fields) as (keyof BatchFields)[]).some((k) => issue[k] !== fields[k]);
}
async function batchPatch(fields: BatchFields) {
  if (!auth.canEdit || batchSaving.value) return;
  const targets = issues.value.filter((i) => visibleSelected.value.has(i.key) && !savingRows.has(i.key) && differs(i, fields));
  if (!targets.length) { message.info('勾選的工單已經是這個值'); return; }
  batchSaving.value = true;
  for (const t of targets) savingRows.add(t.key);
  editingRow.value = null;
  loadSeq++;
  loading.value = false;
  let ok = 0;
  const failed: string[] = [];
  try {
    for (const t of targets) {
      try {
        if (fields.status === 'done' && !(await confirmCompletion(t.key))) continue;
        const updated = await api<IssueDetail>('PATCH', `/issues/${t.key}`, fields);
        if (disposed) return;
        onUpdated(updated);
        ok++;
      } catch (e) {
        failed.push(`${t.key}：${(e as Error).message}`);
      }
    }
    if (ok) message.success(`已更新 ${ok} 張`);
    if (failed.length) message.error(`${failed.length} 張沒改成功：${failed.join('；')}`);
  } finally {
    for (const t of targets) savingRows.delete(t.key);
    batchSaving.value = false;
    pendingLoad = true;
    flushLoad();
  }
}

async function createSprint() {
  try {
    const s = await api<Sprint>('POST', '/sprints', {});
    message.success(`已建立 ${s.name}`);
    void sprintStore.refresh();
    await load();
  } catch (e) {
    message.error((e as Error).message);
  }
}

// 開始 Sprint：對話框裡選日期區間（StartSprintModal）
const starting = ref<Sprint | null>(null);
const showStart = computed({
  get: () => starting.value !== null,
  set: (v) => {
    if (!v) starting.value = null;
  }
});

// 日期區間（管理員）：選完就存，失敗時重新載入回到伺服器上的值
async function saveDates(s: Sprint, range: [string, string] | null) {
  if (!range) return;
  try {
    Object.assign(s, await api<Sprint>('PATCH', `/sprints/${s.id}`, { start_date: range[0], end_date: range[1] }));
    void sprintStore.refresh();
  } catch (e) {
    message.error((e as Error).message);
    await load();
  }
}
const rangeOf = (s: Sprint): [string, string] | null => (s.start_date && s.end_date ? [s.start_date, s.end_date] : null);

// 名稱與目標：改完離開欄位時存
async function saveSprint(s: Sprint, field: 'name' | 'goal', value: string) {
  if (value.trim() === s[field]) return;
  try {
    Object.assign(s, await api<Sprint>('PATCH', `/sprints/${s.id}`, { [field]: value }));
    void sprintStore.refresh();
  } catch (e) {
    message.error((e as Error).message);
    await load();
  }
}

const completing = ref<Sprint | null>(null);
const showComplete = computed({
  get: () => completing.value !== null,
  set: (v) => {
    if (!v) completing.value = null;
  }
});
const unfinishedOf = (s: Sprint) => issues.value.filter((i) => i.sprint_id === s.id && i.status !== 'done').length;

const showCreate = ref(false);

// 詳細面板跟著網址 /backlog/:key
const openKey = computed(() => (typeof route.params.key === 'string' ? route.params.key : null));
function open(key: string) {
  router.push({ name: 'backlog-issue', params: { key } });
}
function close() {
  router.push({ name: 'backlog' });
}
function onUpdated(updated: IssueDetail) {
  const child = workChildren.value.find(i => i.key === updated.key);
  if (child) Object.assign(child, updated);
  const row = issues.value.find((i) => i.key === updated.key);
  if (!row) return;
  workChildren.value = [...workChildren.value.filter(i => i.parent_key !== updated.key), ...updated.children];
  // 詳細資料不帶子項目數，保留原本的數字
  Object.assign(row, { ...updated, children_total: row.children_total, children_done: row.children_done });
}
watch(openKey, (key, prev) => {
  if (!key && prev) load();
});

// 即時同步：別人改了相關資料就重抓（300ms 內的多個通知合併成一次）
const offChange = onDataChange(() => load(true), ['issues', 'sprints', 'users']);
onBeforeUnmount(offChange);
</script>

<template>
  <n-spin :show="loading" :style="{ '--confirm-color': themeVars.warningColor }">
    <page-heading title="Backlog">
        <span data-testid="backlog-summary" title="頁面總張數只算父工單；依負責人分組時，有拆 Sub-task 的工單改列 Sub-task">
          <template v-if="filtering">符合 {{ summary.shown }} 張<template v-if="summary.viaChildren">（其中 {{ summary.viaChildren }} 張是 Sub-task 符合）</template> · </template>共 {{ summary.total }} 張<template v-if="!filtering && summary.subtasks">（另有 {{ summary.subtasks }} 個 Sub-task）</template>
        </span>
      <template v-if="auth.canEdit" #actions>
        <template v-if="selected.size">
          <span class="muted" data-testid="selected-count">已勾選 {{ visibleSelected.size }} 張，可批次修改或拖到其他區塊一起移<template v-if="hiddenSelectedCount">（另有 {{ hiddenSelectedCount }} 張被收合或篩選隱藏，不會一起改）</template></span>
          <span class="batch-edit" data-testid="batch-edit">
            <n-select :value="null" :options="statusOptions" size="small" placeholder="改狀態" aria-label="批次改狀態" :disabled="!visibleSelected.size || batchSaving" data-testid="batch-status"
              @update:value="(v: IssueStatus) => batchPatch({ status: v })" />
            <n-select :value="null" :options="batchPriorityOptions" size="small" placeholder="改優先度" aria-label="批次改優先度" :disabled="!visibleSelected.size || batchSaving" data-testid="batch-priority"
              @update:value="(v: IssuePriority) => batchPatch({ priority: v })" />
            <n-select :value="null" :options="batchAssigneeOptions" :render-label="renderPersonLabel" size="small" filterable placeholder="改負責人" aria-label="批次改負責人" :disabled="!visibleSelected.size || batchSaving" data-testid="batch-assignee"
              @update:value="(v: number | 'none') => batchPatch({ assignee_id: v === 'none' ? null : v })" />
            <n-select :value="null" :options="moveOptions" size="small" placeholder="移到 Sprint" aria-label="批次移到 Sprint" :disabled="!visibleSelected.size || batchSaving" data-testid="batch-sprint"
              @update:value="(v: number | 'backlog') => batchPatch({ sprint_id: toSprintId(v) })" />
          </span>
          <n-button size="small" data-testid="copy-selected" :disabled="!visibleSelected.size" @click="copySelected">複製單號與標題</n-button>
          <n-button size="small" @click="selected.clear()">取消勾選</n-button>
        </template>
        <n-button type="primary" @click="showCreate = true">新增工單</n-button>
        <n-button v-if="auth.isAdmin" @click="createSprint">建立 Sprint</n-button>
      </template>
    </page-heading>
    <filter-bar data-tour="backlog" data-testid="backlog-filters">
      <template #fields>
        <n-input v-model:value="filter.q" class="filter-search" placeholder="搜尋標題或單號" aria-label="搜尋 Backlog 的工單" clearable />
        <epic-filter-select v-model:value="filter.epics" :epics="epicRefs" class="filter-select" />
        <n-select v-model:value="filter.statuses" :options="statusOptions" class="filter-select" multiple clearable placeholder="狀態" />
        <n-select v-model:value="filter.types" :options="typeOptions" class="filter-select" multiple clearable placeholder="類型" />
        <n-select v-model:value="filter.assignee" :options="assigneeOptions" :render-label="renderPersonLabel" :render-tag="renderPersonTag" class="filter-select filter-select--wide" aria-label="Backlog 篩選負責人" multiple clearable filterable placeholder="負責人（可多選）" />
        <n-select v-model:value="filter.labels" :options="labelOptions" class="filter-select" multiple clearable filterable placeholder="標籤" />
      </template>
      <template #shortcuts>
        <n-button v-if="auth.canEdit" size="small" :type="filter.assignee.includes('me') ? 'primary' : 'default'" @click="toggleAssignee('me')">指派給我</n-button>
        <n-button size="small" :type="filter.assignee.includes('none') ? 'primary' : 'default'" @click="toggleAssignee('none')">未指派</n-button>
        <n-button size="small" quaternary :disabled="!filtering" @click="clearFilters">清除篩選</n-button>
      </template>
      <template #view>
        <view-options>
          <label class="view-option" title="在各 Sprint 與 Backlog 內，依工單直接負責人分組">
            <n-switch v-model:value="groupAssignee" size="small" />
            依負責人分區塊
          </label>
          <label class="view-option" title="展開每張 Story 底下的 Sub-task（也可以按列最左邊的箭頭一張一張展開）">
            <n-switch v-model:value="expandAll" size="small" data-testid="expand-switch" />
            展開 Sub-task
          </label>
          <subtask-assignee-switch v-model:value="assigneePrefs.includeSubtasks" :selected="filter.assignee" />

        </view-options>
      </template>
    </filter-bar>

    <section
      v-for="sec in sections"
      :key="`${sec.sprint?.id ?? 'backlog'}-${renderSeq}`"
      class="section"
      :class="{ over: dragging && overSection === (sec.sprint?.id ?? 'backlog') }"
      :data-sprint="sec.sprint?.id ?? 'backlog'"
      @dragover.prevent="overSection = sec.sprint?.id ?? 'backlog'"
      @drop.prevent="drop(sec.sprint?.id ?? null)"
    >
      <n-space justify="space-between" align="center" class="section-head">
        <div class="section-heading-main">
          <button type="button" class="section-toggle" :aria-expanded="!collapsedSections.has(sec.sprint?.id ?? 'backlog')"
            :aria-label="`${collapsedSections.has(sec.sprint?.id ?? 'backlog') ? '展開' : '收合'} ${sec.sprint?.name ?? 'Backlog'}`"
            @click="toggleSection(sec.sprint?.id ?? 'backlog')">
            <span aria-hidden="true">{{ collapsedSections.has(sec.sprint?.id ?? 'backlog') ? '▸' : '▾' }}</span>
          </button>
        <n-space v-if="sec.sprint" align="center">
          <n-input
            :default-value="sec.sprint.name"
            size="small"
            style="width: 180px"
            :disabled="!auth.canEdit"
            @blur="(e: FocusEvent) => saveSprint(sec.sprint!, 'name', (e.target as HTMLInputElement).value)"
          />
          <n-tag size="small" :type="sec.sprint.state === 'active' ? 'success' : 'default'">
            {{ sec.sprint.state === 'active' ? '進行中' : '未開始' }}
          </n-tag>
          <n-date-picker
            v-if="auth.isAdmin"
            :formatted-value="rangeOf(sec.sprint)"
            value-format="yyyy-MM-dd"
            type="daterange"
            size="small"
            input-readonly
            style="width: 240px"
            data-testid="sprint-range"
            @update:formatted-value="(v: [string, string] | null) => saveDates(sec.sprint!, v)"
          />
          <span v-else class="muted">{{ sec.sprint.start_date ?? '' }}{{ sec.sprint.end_date ? ` ～ ${sec.sprint.end_date}` : '' }}</span>
          <n-input
            :default-value="sec.sprint.goal"
            size="small"
            placeholder="Sprint 目標"
            :disabled="!auth.canEdit"
            style="width: 220px"
            @blur="(e: FocusEvent) => saveSprint(sec.sprint!, 'goal', (e.target as HTMLInputElement).value)"
          />
        </n-space>
        <strong v-else>Backlog</strong>
        </div>
        <n-space align="center">

          <!-- Sprint 完成進度（S120，使用者要求）：已完成點數 ÷ 總點數，旁邊的文字照舊 -->
          <n-progress v-if="sec.sprint && sec.points.total" type="line" :percentage="Math.round(sec.points.done / sec.points.total * 100)" :show-indicator="false" :height="6" class="section-progress" data-testid="section-progress" :aria-label="`${sec.sprint.name} 完成 ${Math.round(sec.points.done / sec.points.total * 100)}%`" />
          <span class="muted" data-testid="section-points">
            {{ sec.issues.length }} 張 · {{ sec.points.total }} 點<template v-if="sec.sprint">／已完成 {{ sec.points.done }} 點<template v-if="sec.points.total">（{{ Math.round(sec.points.done / sec.points.total * 100) }}%）</template></template>
          </span>
          <span v-if="filtering" class="muted" data-testid="section-shown">符合 {{ sec.shown.length }} 張</span>
          <n-button v-if="auth.isAdmin && sec.sprint?.state === 'future'" size="small" @click="starting = sec.sprint">開始 Sprint</n-button>
          <n-button v-if="auth.isAdmin && sec.sprint?.state === 'active'" size="small" @click="completing = sec.sprint">結束 Sprint</n-button>
          <n-button v-if="sortField && sortPrefs.keys.length" size="small" secondary @click="sortField = ''">回到上次自訂排序</n-button>
          <n-button v-if="sortField || sortPrefs.keys.length" size="small" secondary data-testid="reset-sort" @click="resetOrder">恢復預設排序</n-button>
        </n-space>
      </n-space>

      <template v-if="!collapsedSections.has(sec.sprint?.id ?? 'backlog')">
      <div v-if="groupAssignee && assigneeWork(sec.shown, workChildren).mismatches.length" class="work-note">
        <n-popover trigger="click" placement="bottom-start" :show-arrow="false">
          <template #trigger>
            <button type="button" class="work-note-trigger">點數待確認：{{ assigneeWork(sec.shown, workChildren).mismatches.length }} 張 ▾</button>
          </template>
          <div class="work-checks">
            <p>以下工單的父子點數不一致，或 Sub-task 尚未估點。</p>
            <div class="work-check-links"><button v-for="key in assigneeWork(sec.shown, workChildren).mismatches" :key="key" type="button" @click="open(key)">{{ key }}</button></div>
            <p>個人點數依 Sub-task 分配，未拆才計本工單；Sprint 總點數依父工單。</p>
          </div>
        </n-popover>
      </div>
      <n-empty v-if="!sec.shown.length" size="small" :description="sec.issues.length ? '沒有符合的工單' : '沒有工單'" />
      <!-- 分區塊依子任務負責人重新歸組後一個區塊都沒有（例如篩「未指派」，符合的父單底下子任務都有人）：不要留白（S100） -->
      <n-empty v-else-if="groupAssignee && !sec.groups.length" size="small" description="符合的工單分區塊後沒有工作項：Sub-task 都不是篩選的負責人" data-testid="group-empty" />
      <div v-if="sec.shown.length" class="row backlog-table-head work-table-row work-table-head">
        <span class="expander-slot" /><span v-if="auth.canEdit" class="checkbox-slot" />
        <sort-header v-for="col in sortColumns" :key="col.field" :class="col.cls" :label="col.label" :field="col.field" :active="sortField" :descending="descending" @sort="sortBy" />
      </div>
      <template v-for="person in sec.groups" :key="person.id">
        <button v-if="groupAssignee" type="button" class="person-group-head" :aria-expanded="!collapsedPeople.has(`${sec.sprint?.id ?? 'backlog'}:${person.id}`)" @click="togglePerson(`${sec.sprint?.id ?? 'backlog'}:${person.id}`)">
          <span aria-hidden="true">{{ collapsedPeople.has(`${sec.sprint?.id ?? 'backlog'}:${person.id}`) ? '▸' : '▾' }}</span>
          <strong>{{ person.name }}</strong>
          <span class="muted">{{ person.items.length }} 張 · {{ person.points.total }} 點 · {{ person.unestimated }} 張未估</span>
        </button>
        <template v-if="!groupAssignee || !collapsedPeople.has(`${sec.sprint?.id ?? 'backlog'}:${person.id}`)">
            <template v-for="{ issue: i, kids, count, points } in person.rows" :key="i.key">
      <div
        class="row work-table-row"
        :class="{ 'row--confirm': needsConfirm(i.labels), 'row--draggable': auth.canEdit, 'row--done': i.status === 'done', 'row--drop-target': dropTarget === i.key && dragging !== i.key }"
        :data-key="i.key"
        @dragover.prevent="dropTarget = i.key"
        @dragleave="dropTarget = null"
        @drop.prevent="dropRow($event, i, sec.sprint?.id ?? null)"
        :draggable="auth.canEdit && i.type !== 'subtask' && !savingRows.has(i.key)"
        @dragstart="(e: DragEvent) => startDrag(e, i.key)"
        @dragend="dragging = overSection = null; dropTarget = null"
      >
        <button
          v-if="i.children_total"
          type="button"
          class="expander"
          :aria-expanded="kids ? kidsOpen(kidsKey(sec.sprint?.id, person.id, i.key)) : subs.modeOf(i) !== 'closed'"
          :aria-label="(kids ? !kidsOpen(kidsKey(sec.sprint?.id, person.id, i.key)) : subs.modeOf(i) === 'closed') ? `展開 ${i.key} 的 Sub-task` : `收合 ${i.key} 的 Sub-task`"
          :title="`Sub-task ${i.children_done}/${i.children_total}`"
          data-testid="row-expand"
          @click.stop="kids ? toggleIn(toggledKids, kidsKey(sec.sprint?.id, person.id, i.key)) : subs.toggle(i)"
          @dragstart.prevent
        >{{ (kids ? !kidsOpen(kidsKey(sec.sprint?.id, person.id, i.key)) : subs.modeOf(i) === 'closed') ? '▸' : '▾' }}</button>
        <span v-else class="expander-slot" />
        <n-checkbox
          v-if="auth.canEdit && i.type !== 'subtask'"
          :checked="selected.has(i.key)"
          :disabled="savingRows.has(i.key)"
          data-testid="row-select"
          @update:checked="(v: boolean) => (v ? selected.add(i.key) : selected.delete(i.key))"
        />
        <span class="key" @click="open(i.key)">{{ i.key }}</span>
        <span class="row-type"><issue-type-tag :type="i.type" /></span>
        <span class="summary" @click="open(i.key)">{{ i.summary }}</span>
        <span v-if="i.labels.length" class="labels" data-testid="row-labels" :title="i.labels.join('、')">
          <issue-label-filter-tag v-for="l in [...i.labels].sort(confirmFirst)" :key="l" :label="l" @select="(label) => filter.labels = [label]" />
        </span>
        <span v-if="kids" class="mine muted" data-testid="row-mine">本人 {{ count }}／{{ i.children_total }} · {{ points }} 點</span>
        <span v-if="i.parent_key" class="parent muted" data-testid="row-parent" :title="parentLabel(i.parent_key)">
          {{ parentLabel(i.parent_key) }}
        </span>
        <issue-priority-select
          :issue-key="i.key" :priority="i.priority" :disabled="!auth.canEdit" :saving="savingRows.has(i.key)"
          data-testid="row-priority"
          @change="(priority) => setPriority(i, priority)" @editing="(open) => rowEditing(`${i.key}:priority`, open)"
        />
        <span class="status">
          <issue-status-menu
            :issue-key="i.key" :status="i.status" :editable="auth.canEdit" :saving="savingRows.has(i.key)"
            @change="(status) => setStatus(i, status)" @editing="(open) => rowEditing(`${i.key}:status`, open)"
          />
        </span>
        <span class="points" data-testid="row-points"><editable-points :points="i.story_points" :issue-key="i.key" :applicable="hasStoryPoints(i.type)" @updated="onUpdated" /></span>
        <issue-assignee-select
          :issue-key="i.key" :assignee-id="i.assignee_id" :saving="savingRows.has(i.key)"
          @change="(id) => setAssignee(i, id)" @editing="(open) => rowEditing(`${i.key}:assignee`, open)"
        />
        <n-select
          v-if="i.type !== 'subtask'"
          :value="inBacklog(i) ? BACKLOG : i.sprint_id!"
          :options="moveOptions"
          :bordered="false"
          size="small"
          class="row-sprint"
          :disabled="!auth.canEdit || savingRows.has(i.key)"
          @update:show="(open) => rowEditing(`${i.key}:sprint`, open)"
          @update:value="(v: number | 'backlog') => move(i, toSprintId(v))"
        />
      </div>

      <div v-if="kids && kidsOpen(kidsKey(sec.sprint?.id, person.id, i.key))" class="sub-block" :data-parent="i.key" data-testid="subtask-block">
        <!-- 狀態、點數、負責人塞可編輯選單（S100，使用者決定保留列上修改；外觀仍由 SubtaskRow 統一） -->
        <subtask-row v-for="c in kids" :key="c.key" :issue="c" variant="row" @open="open">
          <template #status>
            <issue-status-menu
              :issue-key="c.key" :status="c.status" :editable="auth.canEdit" :saving="savingRows.has(c.key)"
              @change="(status) => setStatus(c, status)" @editing="(open) => rowEditing(`${c.key}:status`, open)"
            />
          </template>
          <template #points><editable-points :points="c.story_points" :issue-key="c.key" :applicable="hasStoryPoints(c.type)" @updated="onUpdated" /></template>
          <template #assignee>
            <issue-assignee-select
              :issue-key="c.key" :assignee-id="c.assignee_id" :saving="savingRows.has(c.key)"
              @change="(id) => setAssignee(c, id)" @editing="(open) => rowEditing(`${c.key}:assignee`, open)"
            />
          </template>
        </subtask-row>
      </div>
      <div v-else-if="!kids && subs.modeOf(i) !== 'closed'" class="sub-block" :data-parent="i.key" data-testid="subtask-block">
        <div v-if="subs.failed.has(i.key)" class="sub-note">Sub-task 載入失敗　<button type="button" class="link" @click="subs.retry(i.key)">重試</button></div>
        <div v-else-if="!subs.cache.has(i.key)" class="sub-note">載入 Sub-task…</div>
        <template v-else>
          <subtask-row v-for="(c, n) in subs.visible(i)" :key="c.key" :issue="c" variant="row" @open="open">
            <template v-if="subs.modeOf(i) === 'matches' && n === subs.visible(i).length - 1" #tail>
              <span class="sub-hint">符合 {{ n + 1 }}／{{ i.children_total }}</span>
            </template>
          </subtask-row>
          <div v-if="subs.modeOf(i) === 'matches' && !subs.visible(i).length" class="sub-note">
            沒有符合篩選的 Sub-task（資料可能剛更新），按左邊的箭頭看全部
          </div>
        </template>
      </div>
      </template>
      </template>
      </template>
      </template>
    </section>

    <complete-sprint-modal
      v-if="completing"
      v-model:show="showComplete"
      :sprint="completing"
      :sprints="sprints"
      :unfinished="unfinishedOf(completing)"
      @completed="() => load()"
    />
    <start-sprint-modal v-if="starting" v-model:show="showStart" :sprint="starting" @started="() => load()" />
    <issue-create-modal v-model:show="showCreate" @created="() => load()" />
  </n-spin>

  <n-drawer :show="!!openKey" :width="560" @update:show="(v: boolean) => !v && close()">
    <n-drawer-content closable>
      <template #header><issue-drawer-header v-if="openKey" :issue-key="openKey" /></template>
      <issue-detail-panel v-if="openKey" :issue-key="openKey" @updated="onUpdated" @deleted="close" @open="open" />
    </n-drawer-content>
  </n-drawer>
</template>

<style scoped>
.backlog-table-head .key, .backlog-table-head .summary { color: inherit; font: inherit; }
.backlog-table-head .points { justify-content: flex-start; gap: 0; overflow: visible; }

.priority-head { flex: 0 0 var(--iini-col-priority); }
.assignee-head { flex: 0 0 140px; }
.checkbox-slot { flex: 0 0 16px; }
.batch-edit { display: inline-flex; gap: 6px; }
.batch-edit .n-select { width: 120px; }
.row.row--drop-target { border-top: 2px solid var(--iini-accent); }

/* 展開鈕：每列最左邊固定留一欄（沒有子任務的列放空位），各列的欄位才會對齊 */
.expander, .expander-slot { width: 18px; flex: 0 0 18px; }
.expander { height: 22px; padding: 0; border: 0; border-radius: 4px; background: transparent; color: var(--iini-text-muted); font-size: 12px; cursor: pointer; }
.expander:hover { background: var(--iini-sunken); color: var(--iini-text-strong); }
.expander:focus-visible, .link:focus-visible { outline: 2px solid var(--iini-accent); outline-offset: 1px; }
.sub-block { border-bottom: 1px solid var(--iini-border); }
.sub-note { padding: 6px 8px 6px 34px; color: var(--iini-text-muted); font-size: 12px; background: color-mix(in srgb, var(--iini-sunken) 60%, transparent); }
.link { padding: 0; border: 0; background: none; color: var(--iini-accent); font: inherit; cursor: pointer; }
.link:hover { text-decoration: underline; }
.sub-hint { color: var(--iini-text-muted); font-size: 12px; white-space: nowrap; }
/* 篩選列的版面在 components/FilterBar.vue；這裡只管跟下面區塊的間距 */
.section {
  margin-bottom: 26px;
}
.section.over {
  outline: 2px dashed var(--iini-accent);
}
.row--draggable {
  cursor: grab;
}
.section-heading-main { display: flex; align-items: center; gap: 8px; min-width: 0; }
.section-toggle { display: inline-flex; align-items: center; justify-content: center; width: 24px; height: 28px; flex: 0 0 24px; padding: 0; border: 0; border-radius: 4px; background: transparent; color: var(--iini-text-muted); font: inherit; cursor: pointer; }
.section-toggle:hover { background: var(--iini-sunken); }
.section-toggle:focus-visible { outline: 2px solid var(--iini-accent); }
.section-progress { width: 120px; }
.section-head {
  padding: 10px 0;
  border-bottom: 1px solid var(--iini-border);
}
.row {
  display: flex;
  align-items: center;
  gap: 8px;
}
.row :deep(.n-base-selection-label),
.row :deep(.n-base-selection-tags) { background-color: transparent; }
.row :deep(.n-base-selection-label:hover) { background-color: var(--iini-sunken); }
.row-sprint { width: 150px; flex: 0 0 150px; }
/* 已完成的列沉在區塊最下面並輕微淡化（不劃線）；滑鼠移上去或聚焦時恢復，操作選單才看得清楚 */
.row--done { opacity: 0.6; }
.mine { white-space: nowrap; }
.row--done:hover,
.row--done:focus-within { opacity: 1; }
/* 有「待確認」標籤：左邊一條 warning 色（橘色）邊線，捲動時一眼看得到 */
.row--confirm {
  box-shadow: inset 4px 0 0 var(--confirm-color);
}
/* 標籤：太多就截斷，滑鼠停上去看全部 */
.labels {
  display: flex;
  gap: 4px;
  flex-shrink: 0;
  max-width: 240px;
  overflow: hidden;
}
.key {
  /* 62px 放得下 8 個字的單號（IINI-865 約 58px）；4 位數的 IINI-1000 約 65px，會用掉後面 8px 的間距、不會碰到類型標籤 */
  flex: 0 0 62px;
  font-family: monospace;
  font-size: 12px;
  color: var(--iini-text-key);
  cursor: pointer;
  white-space: nowrap;
}
.summary {
  flex: 1;
  min-width: 0;
  color: var(--iini-text-strong);
  font-weight: 500;
  cursor: pointer;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.row-type {
  /* 66px 剛好放得下最寬的 Feature 標籤（約 66px）；標籤維持原寬、靠左，跟全站其他地方一樣（對齊靠這一欄，不靠撐寬標籤） */
  flex: 0 0 66px;
  display: flex;
  align-items: center;
}
/* 狀態：標籤寬度不一（To Do／IN REVIEW），固定寬度讓前面的優先度下拉各列對齊 */
.status { width: var(--iini-col-status); flex: 0 0 var(--iini-col-status); }
/* 點數：膠囊靠右，固定寬度讓各列對齊 */
.points {
  display: flex;
  justify-content: flex-end;
  width: var(--iini-col-points);
  flex: 0 0 var(--iini-col-points);
}
.assignee {
  width: var(--iini-col-assignee);
}
/* 父層：太長就截斷，滑鼠停上去看全名 */
.parent {
  max-width: 220px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.muted {
  color: var(--iini-text-muted);
  font-size: 12px;
}
</style>

<style scoped>
.person-group-head { display: flex; align-items: center; gap: 10px; width: 100%; padding: 10px 12px; border: 0; border-bottom: 1px solid var(--iini-border); background: var(--iini-sunken); color: var(--iini-text-strong); font: inherit; font-size: 13px; text-align: left; cursor: pointer; }
.person-group-head .muted { font-size: 12px; font-weight: normal; }
</style>

<style scoped>
.work-note { padding: 4px 12px; color: var(--iini-text-muted); font-size: 12px; }
.work-note-trigger { border: 0; background: transparent; color: inherit; font: inherit; cursor: pointer; padding: 2px 0; }
.work-note-trigger:hover { color: var(--iini-text-strong); }
.work-checks { max-width: min(400px, calc(100vw - 48px)); font-size: 12px; }
.work-checks p { color: var(--iini-text-muted); }
.work-check-links { display: flex; flex-wrap: wrap; gap: 8px; max-height: 200px; overflow-y: auto; }
.work-check-links button { border: 1px solid var(--iini-border); border-radius: 4px; padding: 3px 6px; background: transparent; color: var(--iini-text-strong); cursor: pointer; }
.work-note span { display: block; color: var(--iini-text-strong); }
</style>
