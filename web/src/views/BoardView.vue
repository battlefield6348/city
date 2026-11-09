<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { NButton, NDropdown, NModal, NDrawer, NDrawerContent, NEmpty, NInput, NSelect, NSpin, NSwitch, useMessage } from 'naive-ui';

import { api } from '@/api/client';
import { confirmCompletion } from '@/issues/confirmCompletion';
import { STATUS_LABELS, TYPE_LABELS, hasStoryPoints, type IssueDetail, type IssueStatus, type IssueSummary } from '@/api/issues';
import { BOARD_COLUMNS, SPRINT_TYPES, daysLeftLabel, type Sprint } from '@/api/sprints';
import { groupByEpic } from '@/issues/groupByEpic';
import { groupId, useGroupPrefs } from '@/issues/useGroupPrefs';
import IssueTypeTag from '@/issues/IssueTypeTag.vue';
import SubtaskRow from '@/issues/SubtaskRow.vue';
import { useSubtasks } from '@/issues/useSubtasks';
import { useFilterPrefs } from '@/issues/useFilterPrefs';
import { parseAssigneePrefs } from '@/sprints/assigneePrefs';
import EpicFilterSelect from '@/issues/EpicFilterSelect.vue';
import FilterBar from '@/components/FilterBar.vue';
import PageHeading from '@/components/PageHeading.vue';
import ViewOptions from '@/components/ViewOptions.vue';
import SubtaskAssigneeSwitch from '@/sprints/SubtaskAssigneeSwitch.vue';
import { pruneEpics } from '@/issues/epicFilter';
import EditablePoints from '@/issues/EditablePoints.vue';
import PointsBadge from '@/issues/PointsBadge.vue';
import PriorityTag from '@/issues/PriorityTag.vue';
import StatusTag from '@/issues/StatusTag.vue';
import { liftDrag } from '@/issues/liftDrag';
import IssueDetailPanel from '@/issues/IssueDetail.vue';
import IssueDrawerHeader from '@/issues/IssueDrawerHeader.vue';
import CompleteSprintModal from '@/sprints/CompleteSprintModal.vue';
import { emptyBacklogFilter, matchedByChildren, matchesFilter, parseBacklogFilter, pruneAssignee } from '@/sprints/filter';
import { sumPoints } from '@/sprints/points';
import { workloadByAssignee } from '@/sprints/workload';
import { assigneeWork } from '@/sprints/assigneeWork';
import { useAuthStore } from '@/stores/auth';
import IssueAssigneeSelect from '@/issues/IssueAssigneeSelect.vue';
import { usePersonLabel } from '@/issues/usePersonLabel';
import { usePeopleStore } from '@/stores/people';
import { onDataChange } from '@/realtime';

const route = useRoute();
const router = useRouter();
const auth = useAuthStore();
const people = usePeopleStore();
const { renderPersonLabel, renderPersonTag } = usePersonLabel();
const message = useMessage();

const sprints = ref<Sprint[]>([]);
const issues = ref<IssueSummary[]>([]);
// 泳道標題要用大型工作的名稱與狀態
const epics = ref<IssueSummary[]>([]);
const loading = ref(false);
const active = computed(() => sprints.value.find((s) => s.state === 'active') ?? null);
// 整個 Sprint 的點數，不受負責人篩選影響
const points = computed(() => sumPoints(issues.value));
const showWorkload = ref(false);
const workChildren = ref<IssueSummary[]>([]);
const personalWork = computed(() => assigneeWork(issues.value, workChildren.value));
const workload = computed(() => workloadByAssignee(personalWork.value.items).sort((a, b) => b.points - a.points || b.count - a.count));
const workPerson = ref<number | null | undefined>(undefined);
const personItems = computed(() => personalWork.value.items.filter(i => i.assignee_id === workPerson.value));
watch(showWorkload, () => { workPerson.value = undefined; });
function showPersonWork(assignee: number | null) {
  workPerson.value = assignee;
}
function openWorkIssue(key: string) {
  showWorkload.value = false;
  open(key);
}

// 只採用最後一次 load 的結果；quiet（即時同步觸發）不顯示載入遮罩
let loadSeq = 0;
async function load(quiet = false) {
  const seq = ++loadSeq;
  if (!quiet) loading.value = true;
  try {
    await people.ensure();
    // 還原回來的負責人篩選要再過濾：被移除的成員、沒有編輯權限卻有「我的」都丟掉，不然看板會莫名全空（同 Backlog）
    filter.assignee = pruneAssignee(filter.assignee, auth.canEdit, new Set(people.filterOptions.map((o) => Number(o.value))));
    const sp = await api<Sprint[]>('GET', '/sprints');
    const act = sp.find((s) => s.state === 'active');
    const [list, ep] = await Promise.all([
      act ? api<IssueSummary[]>('GET', `/issues?sprint=${act.id}&type=${SPRINT_TYPES.join(',')}`) : Promise.resolve([]),
      api<IssueSummary[]>('GET', '/issues?type=epic')
    ]);
    const children: IssueSummary[] = [];
    for (let n = 0; n < list.length; n += 200) {
      children.push(...await api<IssueSummary[]>('GET', `/issues?parent=${list.slice(n, n + 200).map(i => i.key).join(',')}`));
    }
    if (seq !== loadSeq) return;
    workChildren.value = children;
    sprints.value = sp;
    issues.value = list;
    epics.value = ep;
    filter.epics = pruneEpics(filter.epics, ep);
    subs.clear();
  } catch (e) {
    if (seq === loadSeq) message.error((e as Error).message);
  } finally {
    if (seq === loadSeq) loading.value = false;
  }
}
onMounted(load);

// 篩選（搜尋、專案、負責人）依帳號記在 localStorage，重新整理後恢復（跟 Backlog、單一致）；
// 格式沿用 BacklogFilter，看板沒有的類型、狀態、標籤一律空陣列（＝不限）。負責人：空陣列＝全部，我的、具名負責人與未指派可以混選
const filter = useFilterPrefs('board', () => auth.user?.id, (raw) => ({ ...parseBacklogFilter(raw), types: [], statuses: [], labels: [] }));
const assigneeOptions = computed(() => [
  ...(auth.canEdit ? [{ label: '我的', value: 'me' as const }] : []),
  { label: '未指派', value: 'none' as const },
  ...people.filterOptions
]);
function toggleAssignee(value: 'me' | 'none') {
  const i = filter.assignee.indexOf(value);
  if (i >= 0) filter.assignee.splice(i, 1);
  else filter.assignee.push(value);
}
// 清除篩選：「子任務負責人也算」是個人偏好，不跟著重設（同 Backlog）
function clearFilters() {
  Object.assign(filter, emptyBacklogFilter());
}
const filtering = computed(() => filter.q.trim() !== '' || filter.epics.length > 0 || filter.assignee.length > 0);
// 負責人篩選是靠子任務才命中的單（S78）：卡片上標出來，不然看起來像是篩選壞了
// 負責人篩選要不要算子任務：個人偏好（跟 Backlog 共用，依帳號記住）
const assigneePrefs = useFilterPrefs('assignee', () => auth.user?.id, parseAssigneePrefs);
const viaChildren = (i: IssueSummary) => matchedByChildren(i, filter.assignee, auth.user?.id ?? null, assigneePrefs.includeSubtasks);
// 展開子任務（S79）：卡片上的「子任務 0/11」可以點開；負責人篩選靠子任務才命中的卡片自動展開、只列符合的
const subs = useSubtasks({ autoMatch: viaChildren, selected: () => filter.assignee, me: () => auth.user?.id ?? null, includeSubtasks: () => assigneePrefs.includeSubtasks });
const expandAll = subs.expandAll; // 模板只會自動展開最上層的 ref，v-model 要綁這個
const visible = computed(() => issues.value.filter((i) => matchesFilter(i, filter, auth.user?.id ?? null, assigneePrefs.includeSubtasks)));
// 畫面上展開（或自動展開）的卡片就載入它的子任務
subs.track(() => visible.value);
const columns = computed(() =>
  BOARD_COLUMNS.map((status) => ({ status, count: visible.value.filter((i) => i.status === status).length }))
);

// 分區塊：每個大型工作一條泳道（使用者決定可切換、預設開、可收合）；開關與收合記在這個瀏覽器
const { grouped, collapsed, toggle: toggleLane } = useGroupPrefs('iini.board');
// 每條泳道各自分成 5 欄；不分區塊時只有一條沒有標題的泳道
const lanes = computed(() => {
  const groups = grouped.value
    ? groupByEpic(visible.value, epics.value)
    : [{ key: null, name: '', status: null, items: visible.value }];
  return groups.map((g) => ({
    ...g,
    id: grouped.value ? groupId(g.key) : '__all',
    cells: BOARD_COLUMNS.map((status) => ({ status, cards: g.items.filter((i) => i.status === status) }))
  }));
});
const unfinished = computed(() => issues.value.filter((i) => i.status !== 'done').length);

// 拖拉：先在畫面上移過去，PATCH 失敗再移回來
// 拖到別條泳道的格子也只改狀態，不改所屬大型工作（使用者決定）
const dragging = ref<string | null>(null);
const overCell = ref<string | null>(null);
async function drop(status: IssueStatus) {
  overCell.value = null;
  const card = issues.value.find((i) => i.key === dragging.value);
  dragging.value = null;
  // 檢視者的卡片不能拖，但拖選取的文字仍會觸發 dragstart，這裡再擋一次
  if (!auth.canEdit || !card || card.status === status) return;
  // 進行中的重抓可能讀到改之前的資料，讓它作廢，不然卡片會跳回原欄
  loadSeq++;
  loading.value = false;
  const before = card.status;
  card.status = status;
  try {
    if (status === 'done' && !(await confirmCompletion(card.key))) {
      if (card.status === status) card.status = before;
      return;
    }
    await api('PATCH', `/issues/${card.key}`, { status });
  } catch (e) {
    // 失敗前若又被拖到別欄，就不蓋掉後來的狀態
    if (card.status === status) card.status = before;
    message.error((e as Error).message);
  }
}

// 卡片上直接改負責人：同拖拉，先改畫面，失敗再改回
const savingAssignee = ref(new Set<string>());
async function setAssignee(card: IssueSummary, id: number | null) {
  if (!auth.canEdit || card.assignee_id === id || savingAssignee.value.has(card.key)) return;
  loadSeq++;
  loading.value = false;
  const before = card.assignee_id;
  card.assignee_id = id;
  savingAssignee.value.add(card.key);
  try {
    await api('PATCH', `/issues/${card.key}`, { assignee_id: id });
  } catch (e) {
    if (card.assignee_id === id) card.assignee_id = before;
    message.error((e as Error).message);
  } finally {
    savingAssignee.value.delete(card.key);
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
  const child = workChildren.value.find(i => i.key === updated.key);
  if (child) Object.assign(child, updated);
  if (issues.value.some(i => i.key === updated.key)) {
    workChildren.value = [...workChildren.value.filter(i => i.parent_key !== updated.key), ...updated.children];
  }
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
  <n-modal v-if="auth.isAdmin" v-model:show="showWorkload" preset="card" title="本次 Sprint · 每人接單與點數" style="width: 540px; max-width: calc(100vw - 32px)">
    <div class="workload-popup">
      <table class="workload-table">
        <thead><tr><th>負責人</th><th>工單數</th><th>已估點數</th><th>未估張數</th></tr></thead>
        <tbody><tr v-for="row in workload" :key="row.assignee ?? 'none'">
          <td><button type="button" :title="people.nameOf(row.assignee)" @click="showPersonWork(row.assignee)">{{ people.nameOf(row.assignee) }}</button></td>
          <td>{{ row.count }}</td><td>{{ row.points }}</td><td>{{ row.unestimated }}</td>
        </tr></tbody>
      </table>
      <p v-if="!workload.length">目前尚無工單</p>
    </div>
    <section v-if="workPerson !== undefined" class="work-person-detail">
      <strong>{{ people.nameOf(workPerson) }} · {{ personItems.length }} 張</strong>
      <button v-for="item in personItems" :key="item.key" type="button" class="work-issue" @click="openWorkIssue(item.key)">
        <span>{{ item.key }} · {{ item.summary }}</span><points-badge :points="item.story_points" />
      </button>
    </section>
    <p class="workload-caption">點人名查看明細。有子任務時計子任務負責人，未拆才計父工單；Sprint 總點數維持計父工單。</p>
    <p v-if="personalWork.mismatches.length" class="workload-caption">{{ personalWork.mismatches.length }} 張父工單點數未對齊或子任務未估，差額不分配給任何人。</p>
  </n-modal>
  <n-spin :show="loading">
    <n-empty v-if="!loading && !active" description="目前沒有進行中的 Sprint">
      <template #extra>
        <n-button @click="router.push({ name: 'backlog' })">到 Backlog 規劃 Sprint</n-button>
      </template>
    </n-empty>

    <template v-if="active">
      <page-heading :title="active.name">
            {{ active.start_date }} ～ {{ active.end_date }}
            <template v-if="daysLeftLabel(active)">（{{ daysLeftLabel(active) }}）</template>
            <span data-testid="board-count"> · <template v-if="filtering">符合 {{ visible.length }} 張 · </template>共 {{ issues.length }} 張</span>
            <span data-testid="sprint-points"> · {{ points.total }} 點／已完成 {{ points.done }} 點</span>

            <template v-if="active.goal"> · {{ active.goal }}</template>
        <template v-if="auth.isAdmin" #actions>
          <n-button @click="showComplete = true">結束 Sprint</n-button>
        </template>
      </page-heading>
      <filter-bar data-tour="board" data-testid="board-filters">
        <template #fields>
          <n-input v-model:value="filter.q" class="filter-search" placeholder="搜尋標題或單號" aria-label="搜尋看板的單" clearable />
          <epic-filter-select v-model:value="filter.epics" :epics="epics" class="filter-select" />
          <n-select v-model:value="filter.assignee" :options="assigneeOptions" :render-label="renderPersonLabel" :render-tag="renderPersonTag" class="filter-select filter-select--wide" aria-label="看板篩選負責人" multiple clearable filterable placeholder="負責人（可多選）" />
        </template>
        <template #shortcuts>
          <n-button v-if="auth.canEdit" size="small" :type="filter.assignee.includes('me') ? 'primary' : 'default'" @click="toggleAssignee('me')">指派給我</n-button>
          <n-button size="small" :type="filter.assignee.includes('none') ? 'primary' : 'default'" @click="toggleAssignee('none')">未指派</n-button>
          <n-button size="small" quaternary :disabled="!filtering" @click="clearFilters">清除篩選</n-button>
        </template>
        <template #view>

          <view-options>
            <label class="view-option">
              <n-switch v-model:value="grouped" size="small" data-testid="group-switch" />
              依大型工作分區塊
            </label>
            <label class="view-option" title="展開每張卡片底下的子任務（也可以點卡片上的「子任務 0/11」一張一張展開）">
              <n-switch v-model:value="expandAll" size="small" data-testid="expand-switch" />
              展開子任務
            </label>
            <subtask-assignee-switch v-model:value="assigneePrefs.includeSubtasks" :selected="filter.assignee" />
          </view-options>
          <n-dropdown v-if="auth.isAdmin" trigger="click" :options="[{ label: '查看每人接單與點數', key: 'workload' }]" @select="showWorkload = true">
            <n-button size="small" quaternary aria-label="看板更多操作" title="更多操作">⋯</n-button>
          </n-dropdown>
        </template>
      </filter-bar>

      <div class="board" :class="{ grouped }">
        <div class="head">
          <div v-for="col in columns" :key="col.status" class="column-title">
            {{ STATUS_LABELS[col.status] }} <span class="muted">{{ col.count }}</span>
          </div>
        </div>
        <section v-for="lane in lanes" :key="lane.id" class="lane" :data-lane="lane.id">
          <button
            v-if="grouped"
            type="button"
            class="lane-title"
            :aria-expanded="!collapsed.has(lane.id)"
            @click="toggleLane(lane.id)"
          >
            <span class="chevron" :class="{ open: !collapsed.has(lane.id) }">▸</span>
            <span class="lane-name">{{ lane.name }}</span>
            <span v-if="lane.key" class="key">{{ lane.key }}</span>
            <status-tag v-if="lane.status" :status="lane.status" size="tiny" />
            <span class="muted">{{ lane.items.length }} 張</span>
          </button>
          <div v-if="!grouped || !collapsed.has(lane.id)" class="cells">
            <div
              v-for="cell in lane.cells"
              :key="cell.status"
              class="column"
              :class="{ over: overCell === `${lane.id}:${cell.status}` }"
              :data-status="cell.status"
              @dragover.prevent="overCell = `${lane.id}:${cell.status}`"
              @dragleave="overCell = null"
              @drop.prevent="drop(cell.status)"
            >
              <div
                v-for="c in cell.cards"
                :key="c.key"
                class="card"
                :data-key="c.key"
                :draggable="auth.canEdit"
                @dragstart="(e: DragEvent) => { dragging = c.key; if (auth.canEdit) liftDrag(e, e.currentTarget as HTMLElement); }"
                @dragend="dragging = null"
                @click="open(c.key)"
              >
                <div class="summary" :title="c.summary">{{ c.summary }}</div>
                <div class="card-meta">
                  <span class="card-id">
                    <span class="key">{{ c.key }}</span>
                    <issue-type-tag :type="c.type" />
                  </span>
                  <button
                    v-if="c.children_total"
                    type="button"
                    class="card-sub"
                    :aria-expanded="subs.modeOf(c) !== 'closed'"
                    :title="subs.modeOf(c) === 'closed' ? '展開子任務' : subs.modeOf(c) === 'matches' ? '只列出符合篩選的子任務，點一下看全部' : '收合子任務'"
                    data-testid="card-expand"
                    @click.stop="subs.toggle(c)"
                    @dragstart.prevent
                  >
                    <span class="chev" aria-hidden="true">{{ subs.modeOf(c) === 'closed' ? '▸' : '▾' }}</span>
                    <template v-if="subs.modeOf(c) === 'matches'">符合 {{ subs.visible(c).length }}／{{ c.children_total }}</template>
                    <template v-else>子任務 {{ c.children_done }}/{{ c.children_total }}</template>
                  </button>
                </div>
                <div v-if="subs.modeOf(c) !== 'closed'" class="card-sub-block" data-testid="subtask-block" @click.stop @dragstart.prevent>
                  <div v-if="subs.failed.has(c.key)" class="sub-note">子任務載入失敗　<button type="button" class="link" @click="subs.retry(c.key)">重試</button></div>
                  <div v-else-if="!subs.cache.has(c.key)" class="sub-note">載入子任務…</div>
                  <template v-else>
                    <subtask-row v-for="s in subs.visible(c)" :key="s.key" :issue="s" variant="card" @open="open" />
                    <div v-if="subs.modeOf(c) === 'matches' && !subs.visible(c).length" class="sub-note">沒有符合篩選的子任務（資料可能剛更新）</div>
                  </template>
                </div>
                <div class="card-foot">
                  <div class="assignee muted">
                    <issue-assignee-select :issue-key="c.key" :assignee-id="c.assignee_id" :saving="savingAssignee.has(c.key)" @change="(id) => setAssignee(c, id)" />
                  </div>
                  <span class="card-foot-meta">
                    <priority-tag v-if="c.priority !== 'medium'" :priority="c.priority" />
                    <editable-points :points="c.story_points" :issue-key="c.key" :applicable="hasStoryPoints(c.type)" @updated="onUpdated" />
                  </span>
                </div>
              </div>
            </div>
          </div>
        </section>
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
      <template #header><issue-drawer-header v-if="openKey" :issue-key="openKey" /></template>
      <issue-detail-panel v-if="openKey" :issue-key="openKey" @updated="onUpdated" @deleted="close" @open="open" />
    </n-drawer-content>
  </n-drawer>
</template>

<style scoped>
/* 欄位標題一列固定在上面；每條泳道是 5 格（不分區塊時只有一條，格子拉高）
   有 overflow-x 時 sticky 只認 .board 自己的捲動，所以限高、讓看板在框裡上下捲 */
.board {
  display: flex;
  flex-direction: column;
  gap: 10px;
  overflow: auto;
  max-height: calc(100vh - 150px);
}
.head,
.cells {
  display: grid;
  grid-template-columns: repeat(5, minmax(200px, 1fr));
  gap: 12px;
}
.head {
  position: sticky;
  top: 0;
  z-index: 1;
  background: var(--iini-page);
  padding-bottom: 2px;
}
.column {
  background: var(--iini-sunken);
  border-radius: 6px;
  padding: 8px;
  min-height: 60vh;
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.board.grouped .column {
  min-height: 64px;
}
.column.over {
  outline: 2px dashed var(--iini-accent);
}
.column-title {
  font-weight: 600;
  font-size: 13px;
  padding: 4px;
}
.lane {
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.lane-title {
  display: flex;
  align-items: center;
  gap: 8px;
  background: none;
  border: none;
  border-bottom: 1px solid var(--iini-border);
  padding: 6px 2px;
  font: inherit;
  text-align: left;
  cursor: pointer;
}
.lane-title:focus-visible {
  outline: 2px solid var(--iini-accent);
  outline-offset: 2px;
}
.lane-name {
  font-weight: 600;
}
.chevron {
  display: inline-block;
  transition: transform 0.15s;
  color: var(--iini-text-muted);
}
.chevron.open {
  transform: rotate(90deg);
}
@media (prefers-reduced-motion: reduce) {
  .chevron {
    transition: none;
  }
}
.card-foot { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
.card-foot .assignee { flex: 1; min-width: 0; }
/* 負責人選單預設固定 140px，卡片頁腳右邊還有優先度與點數，放不下會互相壓到；卡片裡讓它跟著剩餘空間縮小（名稱超出顯示省略號） */
.card-foot .assignee :deep(.assignee-editor) { width: 100%; min-width: 0; }
.card-foot-meta { display: flex; flex: none; align-items: center; gap: 6px; }
.card {
  background: var(--iini-card);
  border-radius: 4px;
  padding: 8px;
  box-shadow: 0 1px 2px var(--iini-shadow);
  cursor: pointer;
  display: flex;
  flex-direction: column;
  gap: 6px;
}
/* 看板卡片固定三區（Jira 式）：標題最多三行、單號與類型一排、頁腳一排，每一排都不換行，卡片高度才穩定 */
.summary {
  font-size: 14px;
  display: -webkit-box;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 3;
  line-clamp: 3;
  overflow: hidden;
  overflow-wrap: anywhere;
}
/* 放不下時（子任務數加上篩選命中的標記）整組子任務資訊掉到下一行；單號不准斷成兩行 */
.card-meta { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 4px 8px; }
.card-id { display: flex; align-items: center; gap: 8px; white-space: nowrap; }
.card-id .key { white-space: nowrap; }
.card-sub { display: inline-flex; align-items: center; gap: 4px; flex: none; padding: 0 2px; border: 0; border-radius: 4px; background: transparent; color: var(--iini-text-muted); font: inherit; font-size: 12px; white-space: nowrap; cursor: pointer; }
.card-sub:hover { background: var(--iini-sunken); color: var(--iini-text-strong); }
.card-sub:focus-visible, .link:focus-visible { outline: 2px solid var(--iini-accent); outline-offset: 1px; }
.card-sub-block { display: flex; flex-direction: column; gap: 4px; }
.sub-note { color: var(--iini-text-muted); font-size: 12px; }
.link { padding: 0; border: 0; background: none; color: var(--iini-accent); font: inherit; cursor: pointer; }
.link:hover { text-decoration: underline; }
.key {
  font-family: monospace;
  font-size: 12px;
}
.muted {
  color: var(--iini-text-muted);
  font-size: 12px;
}
</style>

<style scoped>
.workload-popup { max-width: min(460px, calc(100vw - 48px)); max-height: 360px; overflow: auto; }
.workload-caption { color: var(--iini-text-muted); font-size: 12px; padding: 4px 0; }
.workload-table { width: 100%; border-collapse: collapse; text-align: right; font-variant-numeric: tabular-nums; }
.workload-table th, .workload-table td { padding: 8px; border-bottom: 1px solid var(--iini-border); white-space: nowrap; }
.workload-table th { font-size: 12px; color: var(--iini-text-muted); }
.workload-table th:first-child, .workload-table td:first-child { text-align: left; }
.workload-table button { display: block; max-width: 190px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; background: transparent; border: 0; padding: 0; font: inherit; color: var(--iini-text-strong); cursor: pointer; }
.workload-table button:hover { text-decoration: underline; }
</style>

<style scoped>
.work-person-detail { border-top: 1px solid var(--iini-border); padding-top: 12px; margin-top: 12px; max-height: 260px; overflow-y: auto; }
.work-issue { width: 100%; display: flex; justify-content: space-between; gap: 12px; border: 0; background: transparent; color: var(--iini-text-strong); padding: 8px 0; cursor: pointer; text-align: left; font: inherit; font-size: 12px; }
.work-issue:hover { background: var(--iini-sunken); }
.work-issue span:last-child { white-space: nowrap; }
</style>
