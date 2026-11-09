<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue';
import { NButton, NTag, NCard, NForm, NFormItem, NInput, NSelect, NCollapse, NCollapseItem, NSpace, NEmpty, NSwitch, NRadioGroup, NRadioButton, useThemeVars } from 'naive-ui';
import PageHeading from '@/components/PageHeading.vue';
import IssueTypeHelp from './IssueTypeHelp.vue';
import { TYPE_LABELS, STATUS_LABELS, toOptions, type IssueStatus } from '@/api/issues';
import FilterBar from '@/components/FilterBar.vue';
import ViewOptions from '@/components/ViewOptions.vue';
import IssueSectionHeading from '@/issues/IssueSectionHeading.vue';
import IssueDetailRow from '@/issues/IssueDetailRow.vue';
import PointsBadge from '@/issues/PointsBadge.vue';
import PriorityTag from '@/issues/PriorityTag.vue';
import StatusTag from '@/issues/StatusTag.vue';
import PersonLabel from '@/issues/PersonLabel.vue';
import IssueTypeTag from '@/issues/IssueTypeTag.vue';
import WorkTable from '@/components/WorkTable.vue';
import { operationDemos, type OperationDemoID } from './operationDemos';

// The controls only change this simulated screen; no API client is used.
const props = defineProps<{ demo: OperationDemoID }>();
const theme = useThemeVars();
const definition = computed(() => operationDemos[props.demo]);
const step = ref(0);
const current = computed(() => definition.value.steps[step.value]!);
const playing = ref(false);
const stage = ref<HTMLElement>();
const pointer = ref({ x: 0, y: 0 });
const menuPosition = ref({ x: 0, y: 0 });
const visiblePointer = ref(false);
const ghost = ref({ x: 0, y: 0, width: 0, height: 0 });
// The ghost mounts only after it is measured, so it never slides in from a stale position.
const ghostReady = ref(false);
const isSprint = computed(() => props.demo === 'sprint' || props.demo === 'drag-sprint');
function statusID(label: string): IssueStatus { return (Object.entries(STATUS_LABELS).find(([, text]) => text === label)?.[0] ?? 'todo') as IssueStatus; }
const subtask = computed(() => props.demo === 'subtasks');
const browserPage = computed(() => isSprint.value ? 'Backlog' : props.demo === 'deployment' ? '部署追蹤' : '工單');
const title = computed(() => props.demo === 'deployment' ? '改善手機結帳畫面' : subtask.value ? '確認會員操作步驟' : '整理會員操作說明');
const rowStatus = computed(() => current.value.status ? statusID(current.value.status) : props.demo === 'deployment' || props.demo === 'finding' ? 'done' : 'todo');
// Which real page the list screen imitates; the form opens over the page it is launched from.
// Reserve room for a later dropdown or dialog so the frame keeps one height for the whole demo.
const hasForm = computed(() => definition.value.steps.some(item => item.screen === 'form'));
const hasMenu = computed(() => definition.value.steps.some(item => item.menu));
const pageKind = computed(() => isSprint.value ? 'backlog' : props.demo === 'deployment' ? 'deployments' : 'issues');
const baseScreen = computed(() => current.value.screen === 'form' ? (subtask.value ? 'children' : 'list') : current.value.screen);
// The list page vs. the issue page (detail, editor, children); the form is a dialog over whichever page opened it.
function pageOf(screen: string) { return screen === 'list' || screen === 'form' && !subtask.value ? 'list' : 'issue'; }
const pageTitle = computed(() => pageKind.value === 'backlog' ? 'Backlog' : pageKind.value === 'deployments' ? '部署追蹤' : '工單');
const rowTitles: Record<string, string> = { '範例-002': '確認操作步驟', '範例-003': '更新說明截圖' };
function rowTitle(key: string) { return props.demo === 'drag-order' ? rowTitles[key] ?? title.value : title.value; }
const rowPoints: Record<string, number> = { '範例-001': 3, '範例-002': 2, '範例-003': 1 };
function rowPoint(key: string) { return rowPoints[key] ?? null; }
const assigneeLabel = computed(() => current.value.assignee || (props.demo === 'drag-order' ? '我（範例）' : '未指派'));
const dragKey = computed(() => props.demo === 'drag-order' ? '範例-002' : '範例-001');
const columns = computed(() => pageKind.value === 'deployments'
  ? [
      { key: 'key', title: '單號', width: '85px' },
      { key: 'type', title: '類型', width: '66px' },
      { key: 'summary', title: '標題', width: 'minmax(160px, 1fr)' },
      { key: 'assignee', title: '負責人', width: '150px' },
      { key: 'environment', title: '部署環境', width: '160px' }
    ]
  : [
      { key: 'key', title: '單號', width: '78px' },
      { key: 'type', title: '類型', width: '60px' },
      { key: 'summary', title: '標題', width: 'minmax(140px, 1fr)' },
      { key: 'priority', title: '優先度', width: '92px' },
      { key: 'status', title: '狀態', width: '100px' },
      { key: 'points', title: '點數', width: '48px' },
      { key: 'assignee', title: '負責人', width: '112px' },
      ...(pageKind.value === 'backlog' ? [{ key: 'sprint', title: 'Sprint', width: '104px' }] : [])
    ]);
const tableSections = computed(() => isSprint.value
  ? [
      { key: 'sprint', rows: current.value.sprint ? [{ key: '範例-001' }] : [] },
      { key: 'backlog', rows: current.value.sprint ? [] : [{ key: '範例-001' }] }
    ]
  : props.demo === 'drag-order' ? [{ key: 'list', rows: (current.value.reordered ? ['範例-002', '範例-001', '範例-003'] : ['範例-001', '範例-002', '範例-003']).map(key => ({ key })) }]
  : [{ key: 'list', rows: props.demo === 'create' && !current.value.saved || props.demo === 'finding' && !current.value.includeDone ? [] : [{ key: '範例-001' }] }]);
function sectionStats(section: { key: string; rows: { key: string }[] }) {
  const count = section.rows.length;
  if (pageKind.value === 'deployments') return `${count} 張 · 2 個部署環境`;
  if (pageKind.value === 'issues') return `${count} 張`;
  const points = section.rows.reduce((sum, row) => sum + (rowPoint(row.key) ?? 0), 0);
  return `${count} 張 · ${points} 點${section.key === 'sprint' ? '／已完成 0 點' : ''}`;
}
const description = '交付成果：會員操作說明初稿。\n完成條件：每個操作步驟都有文字與截圖，並請合作夥伴確認。';
let timer: ReturnType<typeof setTimeout> | undefined;
let sequence = 0;
function stopTimer() { clearTimeout(timer); timer = undefined; }
async function locate() {
  const request = ++sequence;
  await nextTick();
  if (request !== sequence || !stage.value) return;
  const frame = stage.value.getBoundingClientRect();
  if (current.value.menu) {
    const anchor = stage.value.querySelector<HTMLElement>(`[data-demo-target="${current.value.menu.anchor}"]`);
    if (anchor) { const r = anchor.getBoundingClientRect(); menuPosition.value = { x: Math.min(r.left - frame.left, frame.width - 190), y: r.bottom - frame.top + 4 }; }
    await nextTick();
    if (request !== sequence) return;
  }
  const el = current.value.target === 'sprint-destination'
    ? stage.value.querySelector<HTMLElement>('[data-demo-table="sprint"] .table-empty')
    : stage.value.querySelector<HTMLElement>(`[data-demo-target="${current.value.target}"]`);
  if (!el) { visiblePointer.value = false; return; }
  const r = el.getBoundingClientRect();
  if (current.value.dragging) {
    const row = el.closest('[role="row"]') ?? el;
    const rect = row.getBoundingClientRect();
    ghost.value = { x: rect.left - frame.left, y: rect.top - frame.top, width: rect.width, height: rect.height };
    ghostReady.value = true;
  }
  pointer.value = { x: r.left - frame.left + Math.min(45, r.width / 2), y: r.top - frame.top + r.height / 2 };
  visiblePointer.value = true;
}
function pause() { playing.value = false; stopTimer(); }
// A step that leads to another page stays longer, so the switch does not feel like a skip.
function dwell() {
  if (step.value === 0) return 3500;
  const next = definition.value.steps[step.value + 1];
  return next && pageOf(next.screen) !== pageOf(current.value.screen) ? 4000 : 2800;
}
function schedule() {
  stopTimer();
  if (!playing.value) return;
  timer = setTimeout(() => {
    if (step.value === definition.value.steps.length - 1) { pause(); return; }
    step.value++;
    schedule();
  }, dwell());
}
async function play() {
  if (step.value === definition.value.steps.length - 1) step.value = 0;
  playing.value = true;
  await locate();
  if (playing.value) schedule();
}
function replay() { pause(); step.value = 0; play(); }
function move(delta: number) { pause(); step.value = Math.max(0, Math.min(step.value + delta, definition.value.steps.length - 1)); }
watch(step, () => { if (!current.value.dragging) ghostReady.value = false; void locate(); });
watch(() => props.demo, () => { pause(); visiblePointer.value = false; step.value = 0; });
onBeforeUnmount(() => { sequence++; stopTimer(); });
</script>
<template>
  <section class="operation-demo" :aria-label="definition.title">
    <page-heading :title="definition.title" class="demo-heading">示意畫面，可逐步觀看；不會修改工單或執行部署。
      <template #actions><div class="demo-controls"><n-button size="small" :disabled="step === 0" @click="move(-1)">上一步</n-button><n-button size="small" :disabled="step === definition.steps.length - 1" @click="move(1)">下一步</n-button><n-button size="small" @click="playing ? pause() : play()">{{ playing ? '暫停' : step === definition.steps.length - 1 ? '再看一次' : '播放示範' }}</n-button><n-button size="small" quaternary @click="replay">重播</n-button></div></template>
    </page-heading>
    <div class="demo-browser">
      <div class="demo-browser-chrome" aria-hidden="true">
        <span class="demo-browser-dots"><i></i><i></i><i></i></span>
        <span class="demo-browser-nav"><svg viewBox="0 0 16 16"><path d="m10 3-5 5 5 5" /></svg><svg viewBox="0 0 16 16"><path d="m6 3 5 5-5 5" /></svg></span>
        <span class="demo-browser-address"><svg viewBox="0 0 16 16"><rect x="4" y="7" width="8" height="7" rx="1" /><path d="M5.5 7V5a2.5 2.5 0 0 1 5 0v2" /></svg>IINI City<span class="demo-browser-divider">／</span>{{ browserPage }}</span>
        <span class="demo-browser-menu">···</span>
      </div>
    <div class="demo-viewport">
      <div ref="stage" class="demo-stage" :class="{ 'demo-stage--modal': hasForm, 'demo-stage--menu': hasMenu, 'demo-stage--sprint': isSprint, 'demo-stage--dragging': current.dragging, 'demo-stage--drop-sprint': demo === 'drag-sprint' && current.target === 'sprint-destination', 'demo-stage--drop-before': demo === 'drag-order' && current.dragging && current.target === 'drag-destination' }" aria-hidden="true" inert>
        <div :key="pageOf(baseScreen)" class="demo-screen">
        <template v-if="baseScreen !== 'list'">
          <div class="demo-issue-header"><span class="demo-header-label">工單</span><span class="demo-issue-key">範例-001</span><issue-type-tag type="task" /><span class="demo-muted">⌄</span><span class="demo-issue-actions">側邊檢視</span></div>
          <div class="demo-issue-title">{{ subtask ? '整理會員操作說明' : title }}</div>
          <div class="demo-issue-body">
            <div class="demo-issue-main">
              <section>
                <issue-section-heading title="描述"><template v-if="current.screen !== 'editor'" #action><span data-demo-target="edit"><n-button size="tiny" quaternary>編輯</n-button></span></template></issue-section-heading>
                <template v-if="current.screen === 'editor'"><issue-type-help type="task" /><div data-demo-target="content"><n-input :value="current.filled ? description : ''" type="textarea" :autosize="{ minRows: 6 }" placeholder="支援 Markdown，可直接貼上或拖進圖片、檔案" /></div><n-space style="margin-top: 8px"><span data-demo-target="save"><n-button size="small" type="primary">儲存</n-button></span><n-button size="small">取消</n-button></n-space></template>
                <div v-else data-demo-target="description"><div v-if="current.filled || demo === 'progress' || subtask" class="demo-description">{{ description }}</div><n-empty v-else description="沒有描述" size="small" /></div>
              </section>
              <section>
                <issue-section-heading title="子任務" :count="baseScreen === 'children' && current.saved ? 1 : 0"><template #action><span data-demo-target="add-child"><n-button size="tiny" quaternary>＋ 新增子任務</n-button></span></template></issue-section-heading>
                <issue-detail-row v-if="baseScreen === 'children' && current.saved" data-demo-target="child-row"><span class="demo-key">範例-002</span><span class="demo-grow">確認會員操作步驟</span><points-badge :points="null" /><status-tag status="todo" /><span class="demo-muted">⌄</span></issue-detail-row>
              </section>
              <section><issue-section-heading title="附件" :count="0"><template #action><n-button size="tiny" quaternary>＋ 上傳</n-button></template></issue-section-heading><span class="demo-muted demo-small">把檔案拖到這裡上傳</span></section>
              <section class="demo-comment" data-demo-target="comment"><strong>留言（{{ demo === 'progress' && current.saved ? 1 : 0 }}）</strong><template v-if="demo !== 'progress' || !current.saved"><n-input :value="current.comment || ''" type="textarea" :autosize="{ minRows: 2 }" placeholder="寫下留言（支援 Markdown，可直接貼上或拖進圖片、檔案）" /><span data-demo-target="send-comment"><n-button size="small" type="primary" :disabled="!current.comment">送出留言</n-button></span></template><template v-else><span class="demo-muted">我（範例） · 剛剛</span><span>{{ current.comment }}</span></template></section>
            </div>
            <aside class="demo-issue-meta">
              <div class="demo-meta-heading"><strong>基本資訊</strong><span class="demo-muted demo-small">欄位變更後自動儲存</span></div>
              <div class="demo-meta-field"><span>狀態</span><span class="demo-trigger" data-demo-target="status"><status-tag :status="statusID(current.status || 'To Do')" /><span class="demo-muted">⌄</span></span></div>
              <div class="demo-meta-field"><span>優先度</span><span class="demo-trigger"><priority-tag priority="medium" /><span class="demo-muted">⌄</span></span></div>
              <div class="demo-meta-field"><span>點數</span><span class="demo-trigger">3</span></div>
              <div class="demo-meta-field"><span>Sprint</span><span class="demo-trigger">{{ demo === 'create' ? 'Backlog' : '本週工作' }} <span class="demo-muted">⌄</span></span></div>
              <div class="demo-meta-field"><span>負責人</span><span class="demo-trigger" data-demo-target="assignee"><person-label :person-id="null" :label="current.assignee || (demo === 'create' ? '未指派' : '我（範例）')" /><span class="demo-muted">⌄</span></span></div>
            </aside>
          </div>
        </template>
        <template v-else>
          <page-heading :title="pageTitle"><span v-if="pageKind === 'deployments'">共 1 張已完成工單，依專案分區</span><span v-else>共 {{ tableSections.reduce((sum, section) => sum + section.rows.length, 0) }} 張<template v-if="demo === 'finding' && !current.includeDone"> · <span class="demo-accent">已隱藏 1 張已完成</span></template></span>
            <template v-if="pageKind !== 'deployments'" #actions><span data-demo-target="create"><n-button type="primary">新增單</n-button></span><n-button v-if="pageKind === 'backlog'">建立 Sprint</n-button></template>
          </page-heading>
          <filter-bar>
            <template #fields><n-input :value="current.query || ''" :placeholder="pageKind === 'deployments' ? '搜尋單號或標題' : '搜尋標題或單號'" class="filter-search" data-demo-target="search" /><n-select :value="null" :options="[]" placeholder="專案（大型工作）" class="filter-select" :to="false" /><n-select :value="null" :options="[]" :placeholder="pageKind === 'deployments' ? '部署環境（可多選）' : '狀態'" class="filter-select" :to="false" /></template>
            <template #shortcuts><n-button size="small">指派給我</n-button><n-button size="small">未指派</n-button><n-button size="small" quaternary data-demo-target="clear">清除篩選</n-button></template>
            <template #view><view-options>
              <n-radio-group v-if="pageKind === 'deployments'" value="list" size="small"><n-radio-button value="list">工單總覽</n-radio-button><n-radio-button value="matrix">環境對照表</n-radio-button></n-radio-group>
              <template v-else-if="pageKind === 'backlog'"><label class="demo-view-option"><n-switch :value="false" size="small" />依負責人分區塊</label><label class="demo-view-option"><n-switch :value="false" size="small" />展開子任務</label></template>
              <template v-else><label class="demo-view-option" data-demo-target="include-done"><n-switch :value="!!current.includeDone" size="small" />包含已完成</label><label class="demo-view-option"><n-switch :value="true" size="small" />依大型工作分區塊</label></template>
            </view-options></template>
          </filter-bar>
          <template v-for="section in tableSections" :key="section.key">
          <div class="demo-section-head" :data-demo-section="section.key">
            <span class="demo-muted">▾</span>
            <template v-if="section.key === 'sprint'"><span class="demo-input">本週工作</span><n-tag size="small" type="success">進行中</n-tag><span class="demo-input">2026-11-09 → 2026-11-20</span><span class="demo-input">交付會員操作說明</span></template>
            <strong v-else-if="section.key === 'backlog'">Backlog</strong>
            <template v-else><strong>會員服務專案</strong><span class="demo-key">範例-100</span></template>
            <span class="demo-muted demo-section-stats">{{ sectionStats(section) }}</span>
            <n-button v-if="section.key === 'sprint'" size="small">結束 Sprint</n-button>
          </div>
          <work-table :columns="columns" :rows="section.rows" :min-width="pageKind === 'deployments' ? 620 : 760" :empty="isSprint ? '尚未安排工單' : '目前沒有符合的工單'" :data-demo-table="section.key">
            <template #cell="{ column, row }"><span v-if="column.key === 'key'" class="demo-key" :data-demo-target="demo === 'drag-sprint' || demo === 'drag-order' && row.key === '範例-002' ? 'drag-source' : demo === 'drag-order' && row.key === '範例-001' ? 'drag-destination' : undefined">{{ row.key }}</span><issue-type-tag v-else-if="column.key === 'type'" :type="demo === 'deployment' ? 'story' : 'task'" /><span v-else-if="column.key === 'summary'" data-demo-target="result">{{ rowTitle(row.key) }}</span>
              <span v-else-if="column.key === 'priority'" class="demo-trigger"><priority-tag priority="medium" /><span class="demo-muted">⌄</span></span><span v-else-if="column.key === 'status'" class="demo-trigger"><status-tag :status="rowStatus" /><span class="demo-muted">⌄</span></span><points-badge v-else-if="column.key === 'points'" :points="rowPoint(row.key)" /><person-label v-else-if="column.key === 'assignee'" :person-id="null" :label="assigneeLabel" />
              <span v-else-if="column.key === 'environment'" class="demo-trigger" data-demo-target="environment"><n-tag v-if="current.environment" size="small">{{ current.environment }}</n-tag><span v-else :style="{ color: theme.warningColor }">尚未選擇</span><span class="demo-muted">⌄</span></span><span v-else-if="column.key === 'sprint'" class="demo-trigger" data-demo-target="sprint">{{ current.sprint || 'Backlog' }} <span class="demo-muted">⌄</span></span></template>
          </work-table>
          </template>
        </template>
        </div>
        <div v-if="current.screen === 'form'" class="demo-modal-mask">
          <n-card :title="subtask ? '新增單（範例-001 底下）' : '新增單'" closable class="demo-window">
            <n-form>
              <div data-demo-target="type"><n-form-item label="類型"><n-select :value="subtask ? 'subtask' : 'task'" :options="toOptions(TYPE_LABELS)" :to="false" /></n-form-item></div>
              <issue-type-help :type="subtask ? 'subtask' : 'task'" mode="choice" />
              <div data-demo-target="title"><n-form-item label="標題"><n-input :value="current.filled ? title : ''" maxlength="255" /></n-form-item></div>
              <div data-demo-target="parent"><n-form-item :label="subtask ? '父層（必填）' : '父層（選填）'"><n-select :value="current.filled ? 'demo' : null" :options="[{ value: 'demo', label: subtask ? '範例-001 整理會員操作說明' : '範例-100 會員服務專案' }]" :to="false" filterable clearable /></n-form-item></div>
              <n-collapse><n-collapse-item title="更多欄位（選填）" name="optional" /></n-collapse>
              <n-space justify="end" style="margin-top: 20px"><n-button>建立並繼續新增</n-button><span data-demo-target="submit"><n-button type="primary">建立</n-button></span></n-space>
            </n-form>
          </n-card>
        </div>
        <div v-if="current.menu" class="demo-menu" :style="{ left: `${menuPosition.x}px`, top: `${menuPosition.y}px` }"><div v-for="name in current.menu.options" :key="name" class="demo-menu-option" :class="{ 'demo-option-active': current.target === 'menu-choice' && name === current.menu.choice }" :data-demo-target="name === current.menu.choice ? 'menu-choice' : undefined"><status-tag v-if="demo === 'progress'" :status="statusID(name)" /><n-tag v-else-if="demo === 'deployment'" size="small">{{ name }}</n-tag><span v-else>{{ name }}</span></div></div>
        <div v-if="current.dragging && ghostReady" class="demo-drag-ghost work-table-row" :style="{ transform: `translate(${ghost.x}px, ${ghost.y}px)`, width: `${ghost.width}px`, height: `${ghost.height}px`, gridTemplateColumns: columns.map(column => column.width).join(' ') }"><template v-for="column in columns" :key="column.key"><span v-if="column.key === 'key'" class="demo-key">{{ dragKey }}</span><issue-type-tag v-else-if="column.key === 'type'" type="task" /><span v-else-if="column.key === 'summary'">{{ rowTitle(dragKey) }}</span><priority-tag v-else-if="column.key === 'priority'" priority="medium" /><status-tag v-else-if="column.key === 'status'" status="todo" /><points-badge v-else-if="column.key === 'points'" :points="rowPoint(dragKey)" /><person-label v-else-if="column.key === 'assignee'" :person-id="null" :label="assigneeLabel" /><span v-else class="demo-muted">Backlog ⌄</span></template></div>
        <svg v-if="visiblePointer" class="demo-pointer" :style="{ transform: `translate(${pointer.x}px, ${pointer.y}px)` }" width="26" height="32" viewBox="0 0 26 32"><path d="M3 2v23l6-5 5 10 5-3-5-9h9z" fill="var(--iini-text-strong)" stroke="var(--iini-card)" stroke-width="2" /></svg>
      </div>
    </div>
    </div>
    <div class="demo-caption" role="status" aria-live="polite"><span class="demo-step">{{ step + 1 }} / {{ definition.steps.length }}</span>{{ current.caption }}</div>
  </section>
</template>
<style scoped>
.operation-demo { margin: 12px 0 28px; }
.demo-browser { border: 1px solid var(--iini-border); border-radius: 12px; overflow: hidden; box-shadow: 0 8px 24px #0000000d; background: var(--iini-card); }
.demo-browser-chrome { display: flex; align-items: center; gap: 14px; height: 38px; padding: 0 14px; border-bottom: 1px solid var(--iini-border); background: var(--iini-sunken); color: var(--iini-text-muted); }
.demo-browser-dots { display: inline-flex; align-items: center; gap: 6px; flex: none; }
.demo-browser-dots i { width: 10px; height: 10px; border-radius: 50%; background: #ff6058; }
.demo-browser-dots i:nth-child(2) { background: #ffbd2e; }
.demo-browser-dots i:nth-child(3) { background: #28c840; }
.demo-browser-nav { display: inline-flex; gap: 10px; }
.demo-browser-chrome svg { width: 14px; height: 14px; fill: none; stroke: currentColor; stroke-width: 1.2; }
.demo-browser-address { display: flex; align-items: center; justify-content: center; gap: 8px; flex: 1; min-width: 0; font-size: 12px; }
.demo-browser-divider { opacity: .5; }
.demo-browser-menu { font-size: 18px; letter-spacing: 2px; }
.demo-heading { flex-wrap: wrap; gap: 12px; }
.demo-heading :deep(h2) { font-size: 16px; font-weight: 500; }
.demo-controls { display: flex; flex-wrap: wrap; gap: 6px; }
.demo-viewport { overflow-x: auto; padding: 16px; }
.demo-stage { min-width: 530px; min-height: 340px; position: relative; font-size: 13px; line-height: 1.6; padding: 8px 0; box-sizing: border-box; }
.demo-stage :deep(.work-table-scroll) { overflow: visible; }
.demo-stage :deep(.work-table-mobile-hint) { display: none; }
.demo-key { font: 12px monospace; color: var(--iini-text-key); }
.demo-trigger { display: inline-flex; align-items: center; gap: 5px; padding: 2px 5px; min-height: 28px; border-radius: 6px; }
.demo-muted { color: var(--iini-text-muted); }
.demo-menu { position: absolute; width: 184px; padding: 4px; box-sizing: border-box; border-radius: 6px; background: var(--iini-card); box-shadow: 0 3px 14px #0002; border: 1px solid var(--iini-border); z-index: 1; }
.demo-menu-option { padding: 5px 8px; line-height: 22px; border-radius: 4px; }
.demo-option-active { background: var(--iini-sunken); color: var(--iini-accent); }
.demo-drag-ghost { position: absolute; top: 0; left: 0; display: grid; align-items: center; gap: 8px; box-sizing: border-box; background: var(--iini-card); box-shadow: 0 4px 16px #0003; border: 1px solid var(--iini-accent); opacity: .95; z-index: 2; pointer-events: none; justify-items: start; transition: transform 650ms ease; }
.demo-stage--drop-sprint :deep([data-demo-table="sprint"] .table-empty) { outline: 2px dashed var(--iini-accent); outline-offset: -2px; background: var(--iini-sunken); }
.demo-stage--drop-before :deep([data-key="範例-001"]) { border-top: 2px solid var(--iini-accent); }
.demo-stage--dragging :deep([data-key="範例-002"]), .demo-stage--dragging.demo-stage--sprint :deep([data-key="範例-001"]) { opacity: .45; }
.demo-pointer { position: absolute; top: 0; left: 0; z-index: 2; pointer-events: none; transition: transform 500ms ease; }
.demo-caption { margin-top: 12px; display: flex; align-items: baseline; gap: 10px; font-size: 13px; line-height: 1.7; }
.demo-step { color: var(--iini-text-muted); white-space: nowrap; }
.demo-window { width: 480px; max-width: calc(100% - 32px); margin: 0 auto; }
.demo-description { white-space: pre-line; }
.demo-issue-header { display: flex; align-items: center; gap: 10px; min-height: 32px; }
.demo-header-label { color: var(--iini-text-muted); font-size: 12px; }
.demo-issue-key { color: var(--iini-text-key); font-weight: 600; }
.demo-issue-actions { margin-left: auto; color: var(--iini-text-muted); font-size: 12px; }
.demo-issue-title { margin: 10px 0 16px; font-size: 20px; font-weight: 650; color: var(--iini-text-strong); }
.demo-issue-body { display: grid; grid-template-columns: minmax(0, 1fr) 210px; gap: 24px; align-items: start; border-top: 1px solid var(--iini-border); padding-top: 16px; }
.demo-issue-main { display: flex; flex-direction: column; gap: 16px; min-width: 0; }
.demo-issue-main > section + section { border-top: 1px solid var(--iini-border); padding-top: 16px; }
.demo-issue-meta { display: flex; flex-direction: column; gap: 6px; border-left: 1px solid var(--iini-border); padding-left: 16px; }
.demo-meta-heading { display: flex; align-items: baseline; justify-content: space-between; gap: 8px; margin-bottom: 4px; }
.demo-meta-field { display: flex; flex-direction: column; gap: 2px; }
.demo-meta-field > span:first-child { color: var(--iini-text-muted); font-size: 12px; }
.demo-meta-field .demo-trigger { align-self: flex-start; padding-left: 0; }
.demo-small { font-size: 12px; }
.demo-comment { display: flex; align-items: flex-start; flex-direction: column; gap: 8px; }
.demo-comment > .n-input { align-self: stretch; }
.demo-grow { flex: 1; min-width: 0; }
.demo-section-head { display: flex; align-items: center; gap: 8px; margin-top: 16px; padding: 8px 0; border-bottom: 1px solid var(--iini-border); margin-bottom: 8px; }
.demo-section-stats { margin-left: auto; }
.demo-input { padding: 1px 10px; line-height: 26px; border: 1px solid var(--iini-border); border-radius: 3px; white-space: nowrap; }
.demo-accent { color: var(--iini-accent); }
.demo-modal-mask { position: absolute; inset: -24px -16px; z-index: 1; padding-top: 32px; background: rgb(0 0 0 / 40%); }
.demo-stage--menu { min-height: 540px; }
.demo-stage--modal { min-height: 620px; }
.demo-view-option { display: inline-flex; align-items: center; gap: 8px; }
.demo-screen { animation: demo-screen-in 300ms ease-out; }
@keyframes demo-screen-in { from { opacity: 0; } }
@media (prefers-reduced-motion: reduce) { .demo-pointer, .demo-drag-ghost { transition: none; } .demo-screen { animation: none; } }
</style>
