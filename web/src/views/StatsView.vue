<script setup lang="ts">
// 管理員統計頁（S120）：依 Sprint 追蹤團隊和專案的進度。只用現有資料，限制寫在「資料怎麼算」；不做名次與綜合分數。
// 外觀照部署追蹤、工單頁：PageHeading、FilterBar、可收合的區塊標題、WorkTable＋SortHeader（使用者要求風格一致）。
import { computed, onMounted, reactive, ref, watch } from 'vue';
import { NButton, NDrawer, NDrawerContent, NEmpty, NModal, NProgress, NRadioButton, NRadioGroup, NSelect, NSpin, NTag } from 'naive-ui';
import PageHeading from '@/components/PageHeading.vue';
import FilterBar from '@/components/FilterBar.vue';
import ViewOptions from '@/components/ViewOptions.vue';
import WorkTable, { type WorkColumn } from '@/components/WorkTable.vue';
import SortHeader from '@/components/SortHeader.vue';
import StatusTag from '@/issues/StatusTag.vue';
import IssueTypeTag from '@/issues/IssueTypeTag.vue';
import PointsBadge from '@/issues/PointsBadge.vue';
import { getMemberItems, getStats, type StatsMemberItem, type StatsSummary } from '@/api/stats';
import { memberRows, FEW_SPRINTS, percent, sortMembers, type MemberRow, type MemberSortField } from '@/stats/memberStats';

const data = ref<StatsSummary | null>(null);
const loading = ref(false);
const error = ref('');
// 統計期間：空的＝全部已開始的 Sprint（含進行中）
const picked = ref<number[]>([]);
let seq = 0;
async function load() {
  const request = ++seq;
  loading.value = true;
  error.value = '';
  try {
    const result = await getStats(picked.value);
    if (request === seq) data.value = result;
  } catch (e) {
    if (request === seq) error.value = (e as Error).message;
  } finally {
    if (request === seq) loading.value = false;
  }
}
onMounted(load);
watch(picked, load);

const sprintOptions = computed(() => (data.value?.sprint_options ?? []).map(s => ({ label: `${s.name}${s.state === 'active' ? '（進行中）' : ''}`, value: s.id })));
const periodLabel = computed(() => picked.value.length ? `${picked.value.length} 個 Sprint` : '全部 Sprint');
const showHow = ref(false);
// 頁籤：專案進度（預設）／成員進度
const view = ref<'projects' | 'members'>('projects');

// 區塊可收合，跟部署追蹤的分區一樣（不存偏好）
const collapsed = reactive(new Set<string>());
function toggle(key: string) { if (collapsed.has(key)) collapsed.delete(key); else collapsed.add(key); }

// 成員表排序：預設依名字（為求公平，使用者決定）；點數字欄先由大到小，再點同一欄換方向
const sort = reactive<{ field: MemberSortField; descending: boolean }>({ field: 'name', descending: false });
function sortBy(field: string) {
  if (sort.field === field) sort.descending = !sort.descending;
  else { sort.field = field as MemberSortField; sort.descending = field !== 'name'; }
}
const members = computed(() => sortMembers(memberRows(data.value?.members ?? []).map(m => ({ ...m, key: String(m.id) })), sort.field, sort.descending));
const fmt = (n: number | null) => n == null ? '—' : String(n);

const memberColumns: WorkColumn[] = [
  { key: 'name', title: '成員', width: 'minmax(180px, 1fr)', fixed: true },
  { key: 'sprints', title: '參與 Sprint', width: '96px', align: 'center' },
  { key: 'avgPoints', title: '平均完成點數', width: '112px', align: 'center' },
  { key: 'avgCount', title: '平均完成張數', width: '112px', align: 'center' },
  { key: 'done_points', title: '完成點數', width: '92px', align: 'center' },
  { key: 'done_count', title: '完成張數', width: '112px', align: 'center' },
  { key: 'open_count', title: '手上工單', width: '120px', align: 'center' },
  { key: 'reported', title: '開單', width: '72px', align: 'center' }
];
const epicColumns: WorkColumn[] = [
  { key: 'summary', title: '專案（Epic）', width: 'minmax(200px, 1fr)' },
  { key: 'done', title: '完成張數', width: '100px', align: 'center' },
  { key: 'done_points', title: '完成點數', width: '110px', align: 'center' },
  { key: 'ratio', title: '完成比例（張數）', width: '200px' }
];

// 點成員看明細：哪些工單算進「完成」、哪些是「手上工單」，可以逐張查證
const detailFor = ref<MemberRow | null>(null);
const detail = ref<{ done: StatsMemberItem[]; open: StatsMemberItem[] } | null>(null);
const detailError = ref('');
// 用序號而不是成員 id 判斷：同一人換了統計期間再查，舊期間的回應晚到也不能蓋掉新的
let detailSeq = 0;
async function openMember(m: MemberRow) {
  const request = ++detailSeq;
  detailFor.value = m;
  detail.value = null;
  detailError.value = '';
  try {
    const result = await getMemberItems(m.id, picked.value);
    if (request === detailSeq) detail.value = result;
  } catch (e) {
    if (request === detailSeq) detailError.value = (e as Error).message;
  }
}
// 明細開著時換統計期間：標題已經跟著新期間，內容也要重查
watch(picked, () => { if (detailFor.value) openMember(detailFor.value); });
</script>

<template>
  <div class="stats-page">
    <page-heading title="統計">
      依 Sprint 追蹤團隊和專案的進度，數字只是參考，不是評分。
      <template #actions><n-button @click="showHow = true">資料怎麼算</n-button></template>
    </page-heading>

    <filter-bar>
      <template #fields>
        <!-- 統計期間只影響成員進度（專案完成度是目前狀態），所以只在成員進度頁籤出現 -->
        <n-select v-if="view === 'members'" v-model:value="picked" :options="sprintOptions" multiple clearable filterable :max-tag-count="2" placeholder="統計期間：全部 Sprint" class="filter-select filter-select--wide stats-period" aria-label="選擇統計期間的 Sprint" />
      </template>
      <template #shortcuts>
        <n-button v-if="view === 'members'" size="small" quaternary :disabled="!picked.length" @click="picked = []">清除篩選</n-button>
      </template>
      <template #view>
        <view-options>
          <n-radio-group v-model:value="view" size="small" aria-label="統計檢視">
            <n-radio-button value="projects">專案進度</n-radio-button>
            <n-radio-button value="members">成員進度</n-radio-button>
          </n-radio-group>
        </view-options>
      </template>
    </filter-bar>

    <p v-if="error" role="alert">{{ error }} <n-button size="small" @click="load">重試</n-button></p>
    <n-spin v-else-if="!data" class="stats-empty" />
    <template v-else>
      <!-- 先看專案、再看成員（使用者 2026-11-10），兩個頁籤照部署追蹤的檢視切換 -->
      <template v-if="view === 'projects'">
      <div class="stats-group-heading">
        <button type="button" :aria-expanded="!collapsed.has('epics')" @click="toggle('epics')"><span aria-hidden="true">{{ collapsed.has('epics') ? '▸' : '▾' }}</span> 專案完成度</button>
        <span class="stats-muted">{{ data.epics.length }} 個專案 · 目前狀態</span>
      </div>
      <work-table v-show="!collapsed.has('epics')" :columns="epicColumns" :rows="data.epics" :loading="loading" :min-width="760" empty="沒有專案">
        <template #cell="{ column, row }">
          <router-link v-if="column.key === 'summary'" :to="{ name: 'issue', params: { key: row.key } }" class="stats-issue"><span class="stats-key">{{ row.key }}</span> {{ row.summary }}</router-link>
          <span v-else-if="column.key === 'done'">{{ row.done }} / {{ row.total }}</span>
          <span v-else-if="column.key === 'done_points'">{{ row.done_points }} / {{ row.points }}</span>
          <span v-else-if="column.key === 'ratio'" class="stats-progress"><n-progress type="line" :percentage="percent(row.done, row.total)" :show-indicator="false" :height="6" /><span class="stats-muted">{{ percent(row.done, row.total) }}%</span></span>
        </template>
      </work-table>
      </template>
      <template v-else>
      <div class="stats-group-heading">
        <button type="button" :aria-expanded="!collapsed.has('members')" @click="toggle('members')"><span aria-hidden="true">{{ collapsed.has('members') ? '▸' : '▾' }}</span> 成員</button>
        <span class="stats-muted">{{ members.length }} 人 · {{ periodLabel }} · 點名字看是哪些工單</span>
      </div>
      <work-table v-show="!collapsed.has('members')" :columns="memberColumns" :rows="members" :loading="loading" :min-width="960" empty="沒有成員">
        <template #header="{ column }"><sort-header :label="column.title" :field="column.key" :active="sort.field" :descending="sort.descending" @sort="sortBy" /></template>
        <template #cell="{ column, row }">
          <span v-if="column.key === 'name'" class="stats-member">
            <button type="button" class="stats-link" @click="openMember(row)">{{ row.name }}</button>
            <n-tag v-if="row.fewSprints" size="small" type="warning" :title="`參與少於 ${FEW_SPRINTS} 個 Sprint，平均僅供參考`">資料較少</n-tag>
            <n-tag v-if="!row.active" size="small">停用</n-tag>
          </span>
          <span v-else-if="column.key === 'avgPoints'">{{ fmt(row.avgPoints) }}</span>
          <span v-else-if="column.key === 'avgCount'">{{ fmt(row.avgCount) }}</span>
          <span v-else-if="column.key === 'done_count'">{{ row.done_count }}<span v-if="row.done_unestimated" class="stats-muted">（未估 {{ row.done_unestimated }}）</span></span>
          <span v-else-if="column.key === 'open_count'">{{ row.open_count }} 張 · {{ row.open_points }} 點</span>
          <span v-else>{{ row[column.key as keyof MemberRow] }}</span>
        </template>
      </work-table>
      </template>
    </template>

    <n-modal v-model:show="showHow" preset="card" title="資料怎麼算" style="width: 640px; max-width: calc(100vw - 32px)">
      <ul class="stats-how">
        <li><strong>算誰的</strong>：有拆 Sub-task 的工單算 Sub-task 的負責人，沒拆的算工單本身的負責人（跟看板一樣）。只記<strong>現在</strong>的負責人，中途換人做，前一位做過的不會算到他身上。</li>
        <li><strong>用 Sprint 切期間</strong>：系統沒有記完成日期，只能看工單最後在哪個 Sprint。Sprint 結束時沒做完的工單會被移走，所以「參與 Sprint」看的是工單最後所在的 Sprint。沒排進 Sprint 就完成的工單不算。</li>
        <li><strong>延續到下一輪的工單</strong>：沒做完的工單在 Sprint 結束時會移到下一輪，整張（含點數）算在<strong>最後完成的那一輪</strong>，前一輪不會留紀錄。所以已結束的 Sprint 只看得到「這一輪完成多少」，看不到當初排了多少。</li>
        <li><strong>平均</strong>＝期間內完成 ÷ 參與 Sprint 數，參與 Sprint 多寡不同的人（例如剛加入、或部門比較晚才開始用 Sprint）才能放在同一個基準看。參與少於 {{ FEW_SPRINTS }} 個 Sprint 標「資料較少」，平均僅供參考。</li>
        <li>「全部 Sprint」不含還沒開始的，但含<strong>進行中</strong>的：進行中的 Sprint 還沒做完也算一次參與，會拉低平均，需要時可以只選已結束的 Sprint。</li>
        <li><strong>點數</strong>由開單的人估（Sub-task 由做的人自己估），各人估法不一；沒估點的工單只算張數。</li>
        <li><strong>開單</strong>＝期間內 Sprint 的工單（含 Sub-task）由他回報的張數。</li>
        <li><strong>看不到的</strong>：工作難度、Review 會議退回幾次、支援別人、開會、帶新人等，請搭配實際情況一起看。</li>
        <li><strong>專案完成度</strong>＝每個 Epic 底下 Story／Task／Bug／Feature 的完成張數與點數（不看 Sub-task；Backlog、還沒開始的 Sprint 裡的工單也算在總數）。</li>
        <li>「手上工單」、專案完成度是<strong>目前狀態</strong>，不受統計期間影響。</li>
      </ul>
    </n-modal>

    <n-drawer :show="detailFor !== null" :width="560" @update:show="v => { if (!v) detailFor = null }">
      <n-drawer-content v-if="detailFor" :title="`${detailFor.name} 的工單（${periodLabel}）`" closable>
        <p v-if="detailError" role="alert">{{ detailError }}</p>
        <n-spin v-else-if="!detail" />
        <template v-else>
          <h4>期間內完成（{{ detail.done.length }} 張）</h4>
          <n-empty v-if="!detail.done.length" size="small" description="沒有" />
          <div v-for="it in detail.done" :key="it.key" class="stats-item">
            <router-link :to="{ name: 'issue', params: { key: it.key } }" class="stats-key">{{ it.key }}</router-link>
            <issue-type-tag :type="it.type" />
            <span class="stats-item-title">{{ it.summary }}<span v-if="it.parent_key" class="stats-muted">（{{ it.parent_key }} 的 Sub-task）</span></span>
            <span class="stats-muted">{{ it.sprint_name ?? '' }}</span>
            <points-badge :points="it.story_points" />
          </div>
          <h4>手上工單（{{ detail.open.length }} 張）</h4>
          <n-empty v-if="!detail.open.length" size="small" description="沒有" />
          <div v-for="it in detail.open" :key="it.key" class="stats-item">
            <router-link :to="{ name: 'issue', params: { key: it.key } }" class="stats-key">{{ it.key }}</router-link>
            <status-tag :status="it.status" />
            <span class="stats-item-title">{{ it.summary }}</span>
            <span class="stats-muted">{{ it.sprint_name ?? 'Backlog' }}</span>
            <points-badge :points="it.story_points" />
          </div>
        </template>
      </n-drawer-content>
    </n-drawer>
  </div>
</template>

<style scoped>
.stats-page { display: flex; flex-direction: column; }
.stats-page > .filter-bar { margin-top: 12px; }
.stats-period { flex-basis: 320px; }
.stats-empty { padding: 48px 0; }
.stats-muted { color: var(--iini-text-muted); font-size: 13px; }
/* 區塊標題照部署追蹤的分區（deployment-group-heading） */
.stats-group-heading { display: flex; align-items: center; justify-content: space-between; gap: 8px; margin-top: 16px; padding: 8px 0; border-bottom: 1px solid var(--iini-border); margin-bottom: 8px; }
.stats-group-heading button { display: flex; align-items: center; gap: 8px; border: 0; padding: 4px; background: transparent; color: var(--iini-text-strong); font: inherit; font-weight: 600; cursor: pointer; text-align: left; }
.stats-member { display: inline-flex; align-items: center; gap: 6px; flex-wrap: wrap; }
.stats-link { padding: 0; border: 0; background: none; color: var(--iini-text-strong); font: inherit; cursor: pointer; text-align: left; }
.stats-link:hover, .stats-link:focus-visible { color: var(--iini-accent); text-decoration: underline; }
.stats-issue { color: var(--iini-text-strong); text-decoration: none; }
.stats-issue:hover { color: var(--iini-accent); }
.stats-key { font-family: monospace; font-size: 12px; color: var(--iini-text-key); }
.stats-progress { display: flex; align-items: center; gap: 8px; width: 100%; }
.stats-progress :deep(.n-progress) { flex: 1; }
.stats-how { margin: 0; padding-left: 20px; line-height: 1.8; font-size: 13px; }
.stats-page h4 { margin: 12px 0 4px; font-size: 14px; }
.stats-item { display: flex; align-items: center; gap: 8px; padding: 6px 0; border-bottom: 1px solid var(--iini-border); font-size: 13px; }
.stats-item-title { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
</style>
