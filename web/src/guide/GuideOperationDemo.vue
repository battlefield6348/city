<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import {
  NButton, NCheckbox, NTag, NCard, NProgress, NForm, NFormItem, NInput, NSelect, NCollapse, NCollapseItem,
  NSpace, NEmpty, NSwitch, NRadioGroup, NRadioButton, useThemeVars
} from 'naive-ui';
import PageHeading from '@/components/PageHeading.vue';
import IssueTypeHelp from './IssueTypeHelp.vue';
import { TYPE_LABELS, STATUS_LABELS, toOptions, type IssueStatus } from '@/api/issues';
import { BOARD_COLUMNS } from '@/api/sprints';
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
import { operationDemos, DRAFT_FILE, PASTED_IMAGE, type OperationDemoID } from './operationDemos';
import { DEMO_ADDED_AT, DEMO_ENVIRONMENTS, demoDeploymentRecord, demoSprintProgress } from './demoTracking';
import { renderMarkdown } from '@/issues/markdown';
import { attachmentMarkdown } from '@/issues/attachments';
import { uploadingHolder } from '@/issues/useAttachmentInsert';

// The controls only change this simulated screen; no API client is used.
const props = defineProps<{ demo: OperationDemoID }>();
const theme = useThemeVars();
const definition = computed(() => operationDemos[props.demo]);
const step = ref(0);
const current = computed(() => definition.value.steps[step.value]!);
const lastStep = computed(() => definition.value.steps.length - 1);
const playing = ref(false);
const stage = ref<HTMLElement>();
const pointer = ref({ x: 0, y: 0 });
const menuPosition = ref({ x: 0, y: 0, width: 184 });
// Controls react only after the pointer has clicked them (CLICK_AT after it starts moving):
// a dropdown opens, a switch flips, an option lights up, a field gets focus. Look-only steps need no click.
const CLICK_AT = 550;
const reacted = ref(false);
let reactTimer: ReturnType<typeof setTimeout> | undefined;
// A choose step finds its dropdown already open from the step that clicked it.
const menuOpen = ref(false);
const playButton = ref<InstanceType<typeof NButton>>();
const visiblePointer = ref(false);
const ghost = ref({ x: 0, y: 0, width: 0, height: 0 });
// The ghost mounts only after it is measured, so it never slides in from a stale position.
const ghostReady = ref(false);

function statusID(label: string): IssueStatus {
  return (Object.entries(STATUS_LABELS).find(([, text]) => text === label)?.[0] ?? 'todo') as IssueStatus;
}
// 接單（pickup）也在 Backlog：認領後把工單拖進進行中的 Sprint，跟 drag-sprint 同一套拖曳
const dragsToSprint = computed(() => props.demo === 'drag-sprint' || props.demo === 'pickup');
const progressDemo = computed(() => props.demo === 'sprint-progress');
const manyEnvironments = computed(() => props.demo === 'deployment-tags');
const isSprint = computed(() => props.demo === 'sprint' || dragsToSprint.value || progressDemo.value);
const subtask = computed(() => props.demo === 'subtasks');
const attachDemo = computed(() => props.demo === 'attachments');
// The dialog opens on Story (the real default) and the demo picks Story too (team advice); from a parent it is preset to Sub-task.
const formType = computed(() => subtask.value ? 'subtask' : 'story');
// Which real page the list screen imitates; the browser address shows the same page name.
const deploymentDemo = computed(() => ['deployment', 'deployment-tags', 'environment-management', 'deployment-batch'].includes(props.demo));
const batchDemo = computed(() => props.demo === 'deployment-batch');
const displayStep = computed(() => reacted.value || current.value.look ? current.value : definition.value.steps[Math.max(0, step.value - 1)]!);
const envPanel = computed(() => displayStep.value.envPanel);
const pickedRows = computed(() => displayStep.value.selectedRows ?? 0);
const pageKind = computed(() => isSprint.value ? 'backlog' : deploymentDemo.value ? 'deployments' : 'issues');
const pageTitle = computed(() => props.demo === 'board' ? '看板' : pageKind.value === 'backlog' ? 'Backlog' : pageKind.value === 'deployments' ? '部署追蹤' : '工單');
const title = computed(() => deploymentDemo.value ? '改善手機結帳畫面' : subtask.value ? '確認會員操作步驟' : '整理會員操作說明');
const rowStatus = computed(() => current.value.status ? statusID(current.value.status) : deploymentDemo.value || props.demo === 'finding' ? 'done' : 'todo');
// Reserve room for a later dropdown or dialog so the frame keeps one height for the whole demo.
const hasForm = computed(() => definition.value.steps.some(item => item.screen === 'form'));
const hasMenu = computed(() => definition.value.steps.some(item => item.menu));
// The form is a dialog over whichever page opened it.
const baseScreen = computed(() => current.value.screen === 'form' ? (subtask.value ? 'children' : 'list') : current.value.screen);
// The list page vs. the issue page (detail, editor, children).
function pageOf(screen: string) { return screen === 'board' ? 'board' : screen === 'list' || screen === 'form' && !subtask.value ? 'list' : 'issue'; }
// 看板示範：自己的卡片照步驟的狀態放在那一欄；另外兩張是固定的背景卡片
const boardCard = computed(() => statusID(current.value.status || 'To Do'));
const BOARD_OTHERS = [{ key: '範例-003', title: '更新說明截圖', status: 'todo', person: '合作夥伴（範例）', points: 1 }, { key: '範例-002', title: '確認操作步驟', status: 'done', person: '合作夥伴（範例）', points: 2 }];
const stageClass = computed(() => ({
  'demo-stage--deployments': deploymentDemo.value,
  'demo-stage--modal': hasForm.value || props.demo === 'environment-management',
  'demo-stage--menu': hasMenu.value,
  'demo-stage--sprint': isSprint.value,
  'demo-stage--dragging': current.value.dragging,
  'demo-stage--drop-sprint': dragsToSprint.value && current.value.target === 'sprint-destination',
  'demo-stage--drop-before': props.demo === 'drag-order' && current.value.dragging && current.value.target === 'drag-destination'
}));

const rowTitles: Record<string, string> = { '範例-005': '交付會員教學文件', '範例-002': '確認操作步驟', '範例-003': '更新說明截圖', '範例-004': '修正付款失敗的提示' };
// 範例-001 是每個示範的主角，用示範自己的標題；其他列用固定的範例標題
function rowTitle(key: string) { return rowTitles[key] ?? title.value; }
const rowPoints: Record<string, number> = { '範例-001': 3, '範例-002': 2, '範例-003': 1 };
function rowPoint(key: string) { return rowPoints[key] ?? null; }
const assigneeLabel = computed(() => current.value.assignee || (props.demo === 'drag-order' ? '我（範例）' : '未指派'));
const dragKey = computed(() => props.demo === 'drag-order' ? '範例-002' : '範例-001');
// Which row the pointer grabs and where it drops it.
function keyTarget(key: string) {
  if (dragsToSprint.value || props.demo === 'drag-order' && key === '範例-002') return 'drag-source';
  return props.demo === 'drag-order' && key === '範例-001' ? 'drag-destination' : undefined;
}
const columns = computed(() => matrixView.value
  ? [
      { key: 'key', title: '單號', width: '74px' },
      { key: 'type', title: '類型', width: '60px' },
      { key: 'summary', title: '標題', width: 'minmax(140px, 1fr)' },
      { key: 'assignee', title: '負責人', width: '90px' },
      ...MATRIX_ENVIRONMENTS.map(env => ({ ...env, width: '154px', align: 'center' as const }))
    ]
  : pageKind.value === 'deployments'
  ? [
      ...(batchDemo.value ? [{ key: 'pick', title: '', width: '36px' }] : []),
      { key: 'key', title: '單號', width: '74px' },
      { key: 'type', title: '類型', width: '60px' },
      { key: 'summary', title: '標題', width: 'minmax(140px, 1fr)' },
      { key: 'assignee', title: '負責人', width: '90px' },
      { key: 'environment', title: '部署環境', width: 'minmax(220px, 1.2fr)' }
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
const ghostStyle = computed(() => ({
  transform: `translate(${ghost.value.x}px, ${ghost.value.y}px)`,
  width: `${ghost.value.width}px`,
  height: `${ghost.value.height}px`,
  gridTemplateColumns: columns.value.map(column => column.width).join(' ')
}));
// The 包含已完成 switch (and the rows it reveals) keeps the previous step's value until it is clicked.
const includeDone = computed(() => current.value.target === 'include-done' && !reacted.value
  ? !!definition.value.steps[step.value - 1]?.includeDone
  : !!current.value.includeDone);
// 部署追蹤的環境對照表：按「環境對照表」之前沿用上一步的檢視；沒選專案時跟真實頁面一樣請你先選
const matrixView = computed(() => current.value.target === 'view-matrix' && !reacted.value
  ? definition.value.steps[step.value - 1]?.view === 'matrix'
  : current.value.view === 'matrix');
const needsProject = computed(() => matrixView.value && !current.value.project);
const MATRIX_ENVIRONMENTS = [{ key: 'env-test', title: '測試站' }, { key: 'env-prod', title: '正式站' }];
// 有時間／舊紀錄／未記錄／不需部署均有獨立範例。
function envRecord(key: string, env: string) { return demoDeploymentRecord(key, env, current.value.environment === '測試站'); }
const selectedEnvironments = computed(() => manyEnvironments.value ? DEMO_ENVIRONMENTS : current.value.environment ? [current.value.environment] : []);
function listRows() {
  if (matrixView.value) return current.value.project ? ['範例-001', '範例-004', '範例-005'] : [];
  if (batchDemo.value) return ['範例-001', '範例-004'];
  if (props.demo === 'drag-order') return current.value.reordered ? ['範例-002', '範例-001', '範例-003'] : ['範例-001', '範例-002', '範例-003'];
  const empty = props.demo === 'create' && !current.value.saved || props.demo === 'finding' && !includeDone.value;
  return empty ? [] : ['範例-001'];
}
const tableSections = computed(() => progressDemo.value
  ? [{ key: 'sprint', rows: [{ key: '範例-001' }, { key: '範例-002' }] }, { key: 'backlog', rows: [] }]
  : isSprint.value
  ? [
      { key: 'sprint', rows: current.value.sprint ? [{ key: '範例-001' }] : [] },
      { key: 'backlog', rows: current.value.sprint ? [] : [{ key: '範例-001' }] }
    ]
  : [{ key: 'list', rows: listRows().map(key => ({ key })) }]);
const totalRows = computed(() => tableSections.value.reduce((sum, section) => sum + section.rows.length, 0));
function rowStatusFor(key: string): IssueStatus { return progressDemo.value && key === '範例-002' ? 'done' : rowStatus.value; }
function sectionProgress(section: { key: string; rows: { key: string }[] }) {
  return demoSprintProgress(section.rows.map(row => ({ points: rowPoint(row.key), done: rowStatusFor(row.key) === 'done' })));
}
function sectionStats(section: { key: string; rows: { key: string }[] }) {
  const count = section.rows.length;
  if (pageKind.value === 'deployments') return `${count} 張 · ${manyEnvironments.value ? 7 : 2} 個部署環境`;
  if (pageKind.value === 'issues') return `${count} 張`;
  const p = sectionProgress(section);
  return `${count} 張 · ${p.total} 點${section.key === 'sprint' ? `／已完成 ${p.done} 點${p.percentage !== null ? `（${p.percentage}%）` : ''}` : ''}`;
}
// 照團隊實際寫單的段落（背景、依據、驗收條件、已確認）縮短；用一般文字、不用 Markdown 符號，不是工程師也看得懂
const description = [
  '背景：客服常被會員問註冊、登入、改密碼怎麼操作，目前沒有文件可以直接給會員。', '',
  '依據：2026-11-03 客服週會', '',
  '驗收條件：', '[ ] 註冊、登入、改密碼每一步都有文字與截圖', '[ ] 說明放在團隊共用文件夾，客服找得到', '[ ] 請一位客服照著操作一次，確認看得懂', '',
  '已確認：', '先寫網頁版的操作，App 版不在這張工單（會議記錄的第 1 題，Q1）'
].join('\n');
const descriptionHtml = renderMarkdown(description);
// 貼上截圖：跟真實的 useAttachmentInsert 一樣，游標處（這裡是描述最後）先換行放「上傳中」佔位，傳完換成圖片標記；點下 Ctrl+V 之前還沒有
const pasteUploading = computed(() => current.value.paste === 'uploading' && reacted.value);
const pastedLine = computed(() => {
  if (current.value.paste === 'done') return `\n${attachmentMarkdown({ filename: PASTED_IMAGE, url: '/api/attachments/2', previewable: true })}`;
  return pasteUploading.value ? `\n${uploadingHolder(1, PASTED_IMAGE)}` : '';
});
// 從電腦拖來的檔案放到附件區上方時，附件區顯示虛線框與「放開即可上傳」
const dropping = computed(() => !!current.value.fileDrag && reacted.value);
function fileKind(name: string) { return name.split('.').pop()!.toUpperCase(); }

// Typing: the field's text appears character by character after the pointer has clicked into it.
const TYPE_DELAY = 550;
const CHAR_MS = 45;
// 長的內容（描述）加快打字，整段約 4 秒打完，不讓自動播放停太久；短的欄位維持 CHAR_MS
const TYPING_MAX_MS = 4000;
const typedLength = ref<number | null>(null);
let typingTimer: ReturnType<typeof setTimeout> | undefined;
function typingTotal() {
  const texts = { title: title.value, content: description, comment: current.value.comment ?? '', query: current.value.query ?? '', 'env-name': current.value.envName ?? '', 'env-url': current.value.envUrl ?? '' };
  return current.value.typing ? texts[current.value.typing].length : 0;
}
function charMs(total: number) { return Math.min(CHAR_MS, TYPING_MAX_MS / total); }
function typed(kind: string, full: string) {
  return current.value.typing === kind && typedLength.value !== null ? full.slice(0, typedLength.value) : full;
}
function stopTyping() { clearTimeout(typingTimer); clearInterval(typingTimer); typingTimer = undefined; }
function reducedMotion() { return typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches; }
function startTyping() {
  stopTyping();
  typedLength.value = null;
  const total = typingTotal();
  if (!total || reducedMotion()) return;
  typedLength.value = 0;
  typingTimer = setTimeout(() => {
    typingTimer = setInterval(() => {
      typedLength.value = (typedLength.value ?? 0) + 1;
      if (typedLength.value >= total) { stopTyping(); typedLength.value = null; }
    }, charMs(total));
  }, TYPE_DELAY);
}
// The field the pointer is working in: an open dropdown's anchor or the field being typed into.
function fieldClass(name: string) {
  const typing = !!current.value.typing && current.value.target === name && reacted.value;
  return { 'demo-field-active': menuOpen.value && current.value.menu?.anchor === name || typing };
}

let timer: ReturnType<typeof setTimeout> | undefined;
let sequence = 0;
function stopTimer() { clearTimeout(timer); timer = undefined; }
function relativeTo(frame: DOMRect, el: Element) {
  const r = el.getBoundingClientRect();
  return { left: r.left - frame.left, top: r.top - frame.top, bottom: r.bottom - frame.top, width: r.width, height: r.height };
}
// remeasure: only follow a size change (pointer, menu, ghost positions); no new click.
async function locate(remeasure = false) {
  const request = remeasure ? sequence : ++sequence;
  await nextTick();
  if (request !== sequence || !stage.value) return;
  let frame = stage.value.getBoundingClientRect();
  if (current.value.menu) {
    const anchor = stage.value.querySelector<HTMLElement>(`[data-demo-target="${current.value.menu.anchor}"]`);
    // In the dialog the menu drops from the select itself and is as wide as it, like naive-ui's.
    const field = current.value.screen === 'form' ? anchor?.querySelector('.n-base-selection') ?? anchor : anchor;
    if (field) {
      const r = relativeTo(frame, field);
      const width = current.value.screen === 'form' ? r.width : current.value.menu.parent ? 368 : 184;
      menuPosition.value = { x: Math.min(r.left, frame.width - width - 6), y: r.bottom + 4, width };
    }
    await nextTick();
    if (request !== sequence) return;
  }
  const el = current.value.target === 'sprint-destination'
    ? stage.value.querySelector<HTMLElement>('[data-demo-table="sprint"] .table-empty')
    : stage.value.querySelector<HTMLElement>(`[data-demo-target="${current.value.target}"]`);
  if (!el) { visiblePointer.value = false; return; }
  // 窄畫面只捲動示範內部，讓游標要看的欄位進入畫面，不把整頁撐寬。
  if (!remeasure) {
    const viewport = stage.value.closest<HTMLElement>('.demo-viewport');
    if (viewport) {
      const target = el.getBoundingClientRect(), view = viewport.getBoundingClientRect();
      const left = target.left + Math.min(45, target.width / 2);
      if (left < view.left + 24 || left > view.right - 24) viewport.scrollLeft += left - view.left - view.width / 2;
      frame = stage.value.getBoundingClientRect();
    }
  }
  if (current.value.dragging) {
    const row = relativeTo(frame, el.closest('[role="row"]') ?? el);
    ghost.value = { x: row.left, y: row.top, width: row.width, height: row.height };
    ghostReady.value = true;
  }
  const r = relativeTo(frame, el);
  pointer.value = { x: r.left + Math.min(45, r.width / 2), y: r.top + r.height / 2 };
  visiblePointer.value = true;
  if (remeasure || reacted.value) return;
  clearTimeout(reactTimer);
  reactTimer = setTimeout(() => {
    reacted.value = true;
    if (current.value.menu) menuOpen.value = true;
  }, reducedMotion() ? 0 : CLICK_AT);
}
function pause() { playing.value = false; stopTimer(); }
// A step that leads to another page stays longer, so the switch does not feel like a skip.
function dwell() {
  if (step.value === 0) return 3500;
  // Typing steps wait until the text is finished, then leave time to read it.
  if (current.value.typing && !reducedMotion()) return Math.max(2800, TYPE_DELAY + typingTotal() * charMs(typingTotal()) + 1500);
  const next = definition.value.steps[step.value + 1];
  return next && pageOf(next.screen) !== pageOf(current.value.screen) ? 4000 : 2800;
}
function schedule() {
  stopTimer();
  if (!playing.value) return;
  timer = setTimeout(() => {
    if (step.value === lastStep.value) { pause(); return; }
    step.value++;
    schedule();
  }, dwell());
}
async function play() {
  // Restarting from the end changes the step (the watcher enters it); otherwise replay this step's click.
  if (step.value === lastStep.value) step.value = 0;
  else enterStep();
  playing.value = true;
  await locate();
  if (playing.value) schedule();
}
function replay() { pause(); step.value = 0; play(); }
function move(delta: number) {
  pause();
  step.value = Math.max(0, Math.min(step.value + delta, lastStep.value));
  // At either end the pressed button becomes disabled and focus falls to <body>; hand it to the play button.
  void nextTick(() => {
    if (document.activeElement === document.body) (playButton.value?.$el as HTMLElement | undefined)?.focus();
  });
}
function enterStep() {
  if (!current.value.dragging) ghostReady.value = false;
  clearTimeout(reactTimer);
  reacted.value = !!current.value.look && !current.value.hover;
  menuOpen.value = !!current.value.menu && (current.value.target === 'menu-choice' || !!current.value.look);
  startTyping();
}
watch(step, () => { enterStep(); void locate(); });
// 勾選後工具列會把表格往下推，即使外框高度不變也要重定位游標。
watch(displayStep, () => { void locate(true); }, { flush: 'post' });
// Switching demos remounts this component (GuideView keys it by demo), so there is no demo watcher.
// The frame's width follows the window; re-measure so the pointer, menu and ghost stay on their targets.
let resize: ResizeObserver | undefined;
onMounted(() => {
  if (typeof ResizeObserver === 'undefined' || !stage.value) return;
  resize = new ResizeObserver(() => { void locate(true); });
  resize.observe(stage.value);
});
onBeforeUnmount(() => { sequence++; stopTimer(); stopTyping(); clearTimeout(reactTimer); resize?.disconnect(); });
</script>
<template>
  <section class="operation-demo" :aria-label="definition.title">
    <page-heading :title="definition.title" class="demo-heading">示意畫面，可逐步觀看；不會修改工單或執行部署。
      <template #actions>
        <div class="demo-controls">
          <n-button size="small" :disabled="step === 0" @click="move(-1)">上一步</n-button>
          <n-button size="small" :disabled="step === lastStep" @click="move(1)">下一步</n-button>
          <n-button ref="playButton" size="small" @click="playing ? pause() : play()">{{ playing ? '暫停' : step === lastStep ? '再看一次' : '播放示範' }}</n-button>
          <n-button size="small" quaternary @click="replay">重播</n-button>
        </div>
      </template>
    </page-heading>
    <div class="demo-browser">
      <div class="demo-browser-chrome" aria-hidden="true">
        <span class="demo-browser-dots"><i></i><i></i><i></i></span>
        <span class="demo-browser-nav">
          <svg viewBox="0 0 16 16"><path d="m10 3-5 5 5 5" /></svg>
          <svg viewBox="0 0 16 16"><path d="m6 3 5 5-5 5" /></svg>
        </span>
        <span class="demo-browser-address">
          <svg viewBox="0 0 16 16"><rect x="4" y="7" width="8" height="7" rx="1" /><path d="M5.5 7V5a2.5 2.5 0 0 1 5 0v2" /></svg>IINI City<span class="demo-browser-divider">／</span>{{ pageTitle }}
        </span>
        <span class="demo-browser-menu">···</span>
      </div>
      <div class="demo-viewport">
        <div ref="stage" class="demo-stage" :class="stageClass" aria-hidden="true" inert>
          <div :key="pageOf(baseScreen)" class="demo-screen">
            <!-- Issue page: header, title, main column and the 基本資訊 sidebar. -->
            <!-- 看板：進行中 Sprint 依狀態分五欄，卡片拖到另一欄就是改狀態 -->
            <template v-if="baseScreen === 'board'">
              <page-heading title="本週工作">2026-11-09 ～ 2026-11-20 · 共 3 張 · 6 點／已完成 2 點</page-heading>
              <div class="demo-board">
                <div v-for="col in BOARD_COLUMNS" :key="col" class="demo-board-col" :class="{ 'demo-board-col--drop': current.dragging && current.target === `col-${col}` }" :data-demo-target="`col-${col}`">
                  <div class="demo-board-head"><strong>{{ STATUS_LABELS[col] }}</strong> <span class="demo-muted">{{ (boardCard === col ? 1 : 0) + BOARD_OTHERS.filter(c => c.status === col).length }}</span></div>
                  <div v-if="boardCard === col" class="demo-board-card" :class="{ 'demo-board-card--lifted': current.dragging }" data-demo-target="board-card">
                    <div>整理會員操作說明</div>
                    <div class="demo-board-meta"><span class="demo-key">範例-001</span><issue-type-tag type="story" /></div>
                    <div class="demo-board-meta"><person-label :person-id="null" label="我（範例）" /><points-badge :points="3" /></div>
                  </div>
                  <div v-for="c in BOARD_OTHERS.filter(c => c.status === col)" :key="c.key" class="demo-board-card">
                    <div>{{ c.title }}</div>
                    <div class="demo-board-meta"><span class="demo-key">{{ c.key }}</span><issue-type-tag type="story" /></div>
                    <div class="demo-board-meta"><person-label :person-id="null" :label="c.person" /><points-badge :points="c.points" /></div>
                  </div>
                </div>
              </div>
            </template>
            <template v-else-if="baseScreen !== 'list'">
              <div class="demo-issue-header">
                <span class="demo-header-label">工單</span>
                <span class="demo-issue-key">範例-001</span>
                <issue-type-tag type="story" />
                <span class="demo-muted">⌄</span>
                <span class="demo-issue-actions">側邊檢視</span>
              </div>
              <div class="demo-issue-title">{{ subtask ? '整理會員操作說明' : title }}</div>
              <div class="demo-issue-body">
                <div class="demo-issue-main">
                  <section>
                    <issue-section-heading title="描述">
                      <template v-if="current.screen !== 'editor'" #action>
                        <span data-demo-target="edit"><n-button size="tiny" quaternary>編輯</n-button></span>
                      </template>
                    </issue-section-heading>
                    <template v-if="current.screen === 'editor'">
                      <issue-type-help type="story" />
                      <div data-demo-target="content" :class="fieldClass('content')">
                        <n-input :value="typed('content', current.filled ? description + pastedLine : '')" type="textarea" :autosize="{ minRows: 6 }" placeholder="支援 Markdown，可直接貼上或拖進圖片、檔案" />
                      </div>
                      <n-space style="margin-top: 8px">
                        <span data-demo-target="save"><n-button size="small" type="primary" :disabled="pasteUploading">{{ pasteUploading ? '上傳中…' : '儲存' }}</n-button></span>
                        <n-button size="small">取消</n-button>
                      </n-space>
                    </template>
                    <div v-else data-demo-target="description">
                      <!-- markdown-it 已跳脫原始 HTML，v-html 只會有它產生的標籤 -->
                      <div v-if="current.filled || demo === 'progress' || subtask || attachDemo" class="demo-description" v-html="descriptionHtml" />
                      <n-empty v-else description="沒有描述" size="small" />
                      <!-- 貼上的截圖儲存後直接顯示在描述裡（示意的畫面截圖，不是真的圖片檔） -->
                      <div v-if="current.paste === 'done'" class="demo-screenshot" data-demo-target="pasted-image" role="img" :aria-label="PASTED_IMAGE"><i></i><i></i><i></i></div>
                    </div>
                  </section>
                  <section>
                    <issue-section-heading title="Sub-task" :count="baseScreen === 'children' && current.saved ? 1 : 0">
                      <template #action>
                        <span data-demo-target="add-child"><n-button size="tiny" quaternary>＋ 新增 Sub-task</n-button></span>
                      </template>
                    </issue-section-heading>
                    <issue-detail-row v-if="baseScreen === 'children' && current.saved" data-demo-target="child-row">
                      <span class="demo-key">範例-002</span>
                      <span class="demo-grow">確認會員操作步驟</span>
                      <points-badge :points="null" />
                      <status-tag status="todo" />
                      <span class="demo-muted">⌄</span>
                    </issue-detail-row>
                  </section>
                  <section class="demo-attachments" :class="{ 'demo-attachments--dropping': dropping }" data-demo-target="attachments">
                    <issue-section-heading title="附件" :count="current.attachments?.length ?? 0">
                      <template #action><n-button size="tiny" quaternary>＋ 上傳</n-button></template>
                    </issue-section-heading>
                    <!-- 只有一筆時游標正好指在它上面（指向剛上傳的檔案的步驟只有一筆） -->
                    <div v-if="current.attachments?.length" data-demo-target="attachment-file">
                      <div v-for="name in current.attachments" :key="name" class="demo-attachment">
                        <!-- 圖示是簡化版（真實的是文件形 SVG／縮圖），刻意不照搬 -->
                        <span v-if="name === PASTED_IMAGE" class="demo-screenshot demo-screenshot--thumb"><i></i><i></i></span>
                        <span v-else class="demo-file-icon">{{ fileKind(name) }}</span>
                        <span class="demo-attachment-info"><span>{{ name }}</span><span class="demo-muted demo-small">{{ fileKind(name) }} · {{ name === PASTED_IMAGE ? '84.2 KB' : '1.2 MB' }}</span></span>
                        <span class="demo-muted">⋯</span>
                      </div>
                    </div>
                    <span v-else class="demo-muted demo-small">把檔案拖到這裡上傳</span>
                    <div v-if="dropping" class="demo-drop-overlay">放開即可上傳</div>
                  </section>
                  <section class="demo-comment" data-demo-target="comment" :class="fieldClass('comment')">
                    <strong>留言（{{ demo === 'progress' && current.saved ? 1 : 0 }}）</strong>
                    <template v-if="demo !== 'progress' || !current.saved">
                      <n-input :value="typed('comment', current.comment || '')" type="textarea" :autosize="{ minRows: 2 }" placeholder="寫下留言（支援 Markdown，可直接貼上或拖進圖片、檔案）" />
                      <span data-demo-target="send-comment"><n-button size="small" type="primary" :disabled="!current.comment">送出留言</n-button></span>
                    </template>
                    <template v-else>
                      <span class="demo-muted">我（範例） · 剛剛</span>
                      <span>{{ current.comment }}</span>
                    </template>
                  </section>
                </div>
                <aside class="demo-issue-meta">
                  <div class="demo-meta-heading">
                    <strong>基本資訊</strong>
                    <span class="demo-muted demo-small">欄位變更後自動儲存</span>
                  </div>
                  <div class="demo-meta-field">
                    <span>狀態</span>
                    <span class="demo-trigger" :class="fieldClass('status')" data-demo-target="status"><status-tag :status="statusID(current.status || 'To Do')" /><span class="demo-muted">⌄</span></span>
                  </div>
                  <div class="demo-meta-field">
                    <span>優先度</span>
                    <span class="demo-trigger"><priority-tag priority="medium" /><span class="demo-muted">⌄</span></span>
                  </div>
                  <div class="demo-meta-field">
                    <span>點數</span>
                    <span class="demo-trigger">3</span>
                  </div>
                  <div class="demo-meta-field">
                    <span>Sprint</span>
                    <span class="demo-trigger">{{ demo === 'create' ? 'Backlog' : '本週工作' }} <span class="demo-muted">⌄</span></span>
                  </div>
                  <div class="demo-meta-field">
                    <span>負責人</span>
                    <span class="demo-trigger" data-demo-target="assignee"><person-label :person-id="null" :label="current.assignee || (demo === 'create' ? '未指派' : '我（範例）')" /><span class="demo-muted">⌄</span></span>
                  </div>
                </aside>
              </div>
            </template>
            <!-- List page: 工單／Backlog／部署追蹤 with heading, filters and sectioned tables. -->
            <template v-else>
              <page-heading :title="pageTitle">
                <span v-if="needsProject">先選擇專案，再查看環境對照表。</span>
                <span v-else-if="pageKind === 'deployments'">共 {{ totalRows }} 張已完成工單<template v-if="!current.project">，依專案分區</template></span>
                <span v-else>共 {{ totalRows }} 張<template v-if="demo === 'finding' && !includeDone"> · <span class="demo-accent">已隱藏 1 張已完成</span></template></span>
                <template #actions>
                  <span v-if="pageKind === 'deployments'" data-demo-target="manage-environments" :title="!current.project ? '請先選擇專案' : undefined"><n-button type="primary" :disabled="!current.project">管理部署環境</n-button></span>
                  <template v-else>
                  <span data-demo-target="create"><n-button type="primary">新增工單</n-button></span>
                  <n-button v-if="pageKind === 'backlog'">建立 Sprint</n-button>
                  </template>
                </template>
              </page-heading>
              <filter-bar>
                <template #fields>
                  <n-input :value="typed('query', current.query || '')" :class="fieldClass('search')" :placeholder="pageKind === 'deployments' ? '搜尋單號或標題' : '搜尋標題或單號'" class="filter-search" :disabled="needsProject" data-demo-target="search" />
                  <n-select :value="current.project ? 'demo' : null" :options="[{ value: 'demo', label: '會員服務專案' }]" placeholder="專案（Epic）" class="filter-select" :class="fieldClass('project')" :to="false" data-demo-target="project" />
                  <n-select :value="null" :options="[]" :placeholder="pageKind === 'deployments' ? '部署環境（可多選）' : '狀態'" class="filter-select" :disabled="needsProject" :to="false" />
                </template>
                <template #shortcuts>
                  <!-- 對照表還沒選專案時，真實頁面的篩選與快捷鍵都停用 -->
                  <n-button size="small" :disabled="needsProject">指派給我</n-button>
                  <n-button size="small" :disabled="needsProject">未指派</n-button>
                  <n-button size="small" quaternary data-demo-target="clear">清除篩選</n-button>
                </template>
                <template #view>
                  <view-options>
                    <n-radio-group v-if="pageKind === 'deployments'" :value="matrixView ? 'matrix' : 'list'" size="small">
                      <n-radio-button value="list">工單總覽</n-radio-button>
                      <n-radio-button value="matrix" data-demo-target="view-matrix">環境對照表</n-radio-button>
                    </n-radio-group>
                    <template v-else-if="pageKind === 'backlog'">
                      <label class="demo-view-option"><n-switch :value="false" size="small" />依負責人分區塊</label>
                      <label class="demo-view-option"><n-switch :value="false" size="small" />展開 Sub-task</label>
                    </template>
                    <template v-else>
                      <label class="demo-view-option" data-demo-target="include-done"><n-switch :value="includeDone" size="small" />包含已完成</label>
                      <label class="demo-view-option"><n-switch :value="true" size="small" />依 Epic 分區塊</label>
                    </template>
                  </view-options>
                </template>
              </filter-bar>
              <n-empty v-if="needsProject" description="請先選擇 Epic（專案）。" class="demo-matrix-empty" />
              <!-- 選了專案的對照表不分區，跟真實頁面一樣只在表格上方寫張數 -->
              <div v-else-if="current.project" class="demo-muted demo-matrix-stats">{{ totalRows }} 張 · 2 個部署環境</div>
              <template v-for="section in (needsProject ? [] : tableSections)" :key="section.key">
                <div v-if="!current.project" class="demo-section-head" :data-demo-section="section.key">
                  <span class="demo-muted">▾</span>
                  <template v-if="section.key === 'sprint'">
                    <span class="demo-input">本週工作</span>
                    <n-tag size="small" type="success">進行中</n-tag>
                    <span class="demo-input">2026-11-09 → 2026-11-20</span>
                    <span class="demo-input">交付會員操作說明</span>
                  </template>
                  <strong v-else-if="section.key === 'backlog'">Backlog</strong>
                  <template v-else>
                    <strong>會員服務專案</strong>
                    <span class="demo-key">範例-100</span>
                  </template>
                  <n-progress v-if="section.key === 'sprint' && sectionProgress(section).total" type="line" :percentage="sectionProgress(section).percentage!" :show-indicator="false" :height="6" class="demo-sprint-progress" data-demo-target="sprint-progress" :aria-label="`完成 ${sectionProgress(section).percentage}%`" />
                  <span class="demo-muted demo-section-stats">{{ sectionStats(section) }}</span>
                  <n-button v-if="section.key === 'sprint'" size="small">結束 Sprint</n-button>
                </div>
                <div v-if="batchDemo && pickedRows" class="demo-batch-toolbar"><span>已勾選 {{ pickedRows }} 張</span><n-button type="primary" size="small" data-demo-target="batch-action">批次改環境</n-button><n-button size="small" quaternary>取消勾選</n-button></div>
                <work-table :columns="columns" :rows="section.rows" :min-width="pageKind === 'deployments' ? 720 : 760" :empty="isSprint ? '尚未安排工單' : '目前沒有符合的工單'" :data-demo-table="section.key">
                  <template #header="{ column }"><span v-if="column.key === 'pick'" data-demo-target="pick-all"><n-checkbox :checked="pickedRows === 2" :indeterminate="pickedRows === 1" /></span><span v-else>{{ column.title }}</span></template>
                  <template #cell="{ column, row }">
                    <span v-if="column.key === 'pick' && row.key === '範例-001'" data-demo-target="pick-first"><n-checkbox :checked="pickedRows >= 1" /></span>
                    <span v-else-if="column.key === 'pick'" data-demo-target="pick-second"><n-checkbox :checked="pickedRows >= 2" /></span>
                    <span v-else-if="column.key === 'key'" class="demo-key" :data-demo-target="keyTarget(row.key)">{{ row.key }}</span>
                    <issue-type-tag v-else-if="column.key === 'type'" type="story" />
                    <span v-else-if="column.key === 'summary'" data-demo-target="result">{{ rowTitle(row.key) }}</span>
                    <span v-else-if="column.key === 'priority'" class="demo-trigger"><priority-tag priority="medium" /><span class="demo-muted">⌄</span></span>
                    <span v-else-if="column.key === 'status'" class="demo-trigger" data-demo-target="status"><status-tag :status="rowStatusFor(row.key)" /><span class="demo-muted">⌄</span></span>
                    <points-badge v-else-if="column.key === 'points'" :points="rowPoint(row.key)" />
                    <person-label v-else-if="column.key === 'assignee' && pageKind === 'deployments'" :person-id="null" :label="assigneeLabel" />
                    <span v-else-if="column.key === 'assignee'" class="demo-trigger" :class="fieldClass('row-assignee')" data-demo-target="row-assignee"><person-label :person-id="null" :label="assigneeLabel" /><span class="demo-muted">⌄</span></span>
                    <span v-else-if="column.key.startsWith('env-')">
                      <span v-if="row.key === '範例-005' && column.key === 'env-test'" class="demo-muted" data-demo-target="matrix-not-required">不需部署</span>
                      <span v-else-if="row.key === '範例-005'" class="demo-muted">不需部署</span>
                      <span v-else-if="typeof envRecord(row.key, column.key) === 'string' && row.key === '範例-001'" class="demo-deployment-time" data-demo-target="matrix-time">{{ envRecord(row.key, column.key) }}</span>
                      <span v-else-if="typeof envRecord(row.key, column.key) === 'string'" class="demo-deployment-time">{{ envRecord(row.key, column.key) }}</span>
                      <span v-else-if="envRecord(row.key, column.key) === null" class="demo-check" data-demo-target="matrix-legacy"><svg viewBox="0 0 20 20" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2"><path d="m4 10 4 4 8-9" /></svg></span>
                      <span v-else-if="row.key === '範例-001'" class="demo-muted" data-demo-target="matrix-empty">—</span>
                      <span v-else class="demo-muted">—</span>
                    </span>
                    <span v-else-if="column.key === 'environment' && batchDemo" data-demo-target="batch-result"><template v-if="(displayStep.batchResult ?? '正式站').includes('站')"><n-tag v-for="env in (displayStep.batchResult ?? '正式站').split('、')" :key="env" size="small">{{ env }}</n-tag></template><span v-else :style="{ color: displayStep.batchResult === '尚未選擇' ? theme.warningColor : theme.textColor3 }">{{ displayStep.batchResult }}</span></span>
                    <span v-else-if="column.key === 'environment'" class="demo-trigger" :class="fieldClass('environment')" data-demo-target="environment">
                      <template v-for="(env, i) in selectedEnvironments.slice(0, 5)" :key="env">
                        <span v-if="i === 0" data-demo-target="environment-time"><n-tag size="small" :title="`加上於 ${DEMO_ADDED_AT}`">{{ env }}</n-tag></span>
                        <n-tag v-else size="small" :title="`加上於 ${DEMO_ADDED_AT}`">{{ env }}</n-tag>
                      </template>
                      <span v-if="selectedEnvironments.length > 5" data-demo-target="environment-overflow"><n-tag size="small">+{{ selectedEnvironments.length - 5 }}</n-tag></span>
                      <span v-if="!selectedEnvironments.length" :style="{ color: theme.warningColor }">尚未選擇</span>
                      <span class="demo-muted">⌄</span>
                    </span>
                    <span v-else-if="column.key === 'sprint'" class="demo-trigger" :class="fieldClass('sprint')" data-demo-target="sprint">{{ section.key === 'sprint' ? '本週工作' : 'Backlog' }} <span class="demo-muted">⌄</span></span>
                  </template>
                </work-table>
              </template>
            </template>
          </div>
          <div v-if="envPanel" class="demo-env-drawer">
            <div class="demo-env-heading"><strong>部署環境</strong><span data-demo-target="env-close">×</span></div>
            <div class="demo-env-actions"><n-button size="small" data-demo-target="env-create">新增環境</n-button></div>
            <div v-if="displayStep.envSaved" class="demo-env-row"><strong>{{ displayStep.envName || '測試站' }}</strong><span class="demo-accent">{{ displayStep.envUrl || '未填網址' }}</span><n-button size="tiny" quaternary data-demo-target="env-edit">編輯</n-button><n-button size="tiny" quaternary data-demo-target="env-delete">刪除</n-button></div>
            <n-empty v-else description="沒有部署環境" size="small" />
            <div v-if="envPanel === 'confirm'" class="demo-env-confirm">確定刪除「測試站」？已有部署紀錄的環境會保留。<n-space justify="end"><n-button size="small">取消</n-button><n-button size="small" type="primary" data-demo-target="env-confirm">確定</n-button></n-space></div>
          </div>
          <div v-if="envPanel === 'create' || envPanel === 'edit'" class="demo-modal-mask">
            <n-card :title="envPanel === 'edit' ? '編輯部署環境' : '新增部署環境'" class="demo-window" style="max-width: 440px">
              <n-form>
                <n-form-item label="環境名稱"><n-input :value="typed('env-name', current.envName || '')" placeholder="例如：測試站、正式站" data-demo-target="env-name" :class="fieldClass('env-name')" /></n-form-item>
                <n-form-item label="網址（選填）"><n-input :value="typed('env-url', current.envUrl || '')" placeholder="https://test.example.com" data-demo-target="env-url" :class="fieldClass('env-url')" /></n-form-item>
                <n-space justify="end"><n-button size="small">取消</n-button><n-button size="small" data-demo-target="env-save">{{ envPanel === 'edit' ? '儲存' : '新增' }}</n-button></n-space>
              </n-form>
            </n-card>
          </div>
          <div v-if="current.screen === 'form'" class="demo-modal-mask">
            <n-card :title="subtask ? '新增工單（範例-001 底下）' : '新增工單'" closable class="demo-window">
              <n-form>
                <div data-demo-target="type" :class="fieldClass('type')">
                  <n-form-item label="類型"><n-select :value="formType" :options="toOptions(TYPE_LABELS)" :to="false" /></n-form-item>
                </div>
                <issue-type-help :type="formType" mode="choice" />
                <div data-demo-target="title" :class="fieldClass('title')">
                  <n-form-item label="標題"><n-input :value="typed('title', current.filled ? title : '')" placeholder="請輸入" maxlength="255" /></n-form-item>
                </div>
                <div data-demo-target="parent" :class="fieldClass('parent')">
                  <n-form-item :label="subtask ? '父層（必填）' : '父層（選填）'">
                    <n-select :value="subtask || current.picked?.includes('parent') ? 'demo' : null" :options="[{ value: 'demo', label: subtask ? '範例-001 整理會員操作說明' : '範例-100 會員服務專案' }]" :to="false" filterable clearable />
                  </n-form-item>
                </div>
                <n-collapse><n-collapse-item title="更多欄位（選填）" name="optional" /></n-collapse>
                <n-space justify="end" style="margin-top: 20px">
                  <n-button>建立並繼續新增</n-button>
                  <span data-demo-target="submit"><n-button type="primary">建立</n-button></span>
                </n-space>
              </n-form>
            </n-card>
          </div>
          <div v-if="current.menu && menuOpen" class="demo-menu" :class="{ 'demo-menu--nested': current.menu.parent }" :style="{ left: `${menuPosition.x}px`, top: `${menuPosition.y}px`, width: `${menuPosition.width}px` }">
            <div v-if="current.menu.parent" class="demo-menu-parent"><div v-for="name in ['加上環境', '移除環境', '設為不需部署', '取消不需部署']" :key="name" class="demo-menu-option" :class="{ 'demo-option-active': name === current.menu.parent }">{{ name }}<span v-if="name.endsWith('環境')"> ›</span></div></div>
            <div class="demo-menu-choices" data-demo-target="environment-options"><div
              v-for="name in current.menu.options"
              :key="name"
              class="demo-menu-option"
              :class="{ 'demo-option-active': current.target === 'menu-choice' && reacted && name === current.menu.choice }"
              :data-demo-target="name === current.menu.choice ? 'menu-choice' : undefined"
            >
              <status-tag v-if="demo === 'progress' || progressDemo" :status="statusID(name)" />
              <template v-else-if="current.menu.anchor === 'environment'"><n-tag size="small">{{ name }}</n-tag><span v-if="selectedEnvironments.includes(name)" class="demo-environment-selected" aria-label="已選擇">✓</span></template>
              <span v-else>{{ name }}</span>
            </div></div>
          </div>
          <div v-if="current.hover && reacted && visiblePointer" class="demo-tag-tooltip" :style="{ left: `${pointer.x + 8}px`, top: `${pointer.y - 36}px` }">加上於 {{ DEMO_ADDED_AT }}</div>
          <!-- 看板拖曳：抓起的卡片跟著游標，原位留半透明 -->
          <div v-if="current.dragging && current.screen === 'board' && visiblePointer" class="demo-board-card demo-board-ghost" :style="{ transform: `translate(${pointer.x - 30}px, ${pointer.y - 18}px)` }">
            <div>整理會員操作說明</div>
            <div class="demo-board-meta"><span class="demo-key">範例-001</span><issue-type-tag type="story" /></div>
          </div>
          <div v-if="current.dragging && ghostReady && current.screen !== 'board'" class="demo-drag-ghost work-table-row" :style="ghostStyle">
            <template v-for="column in columns" :key="column.key">
              <span v-if="column.key === 'key'" class="demo-key">{{ dragKey }}</span>
              <issue-type-tag v-else-if="column.key === 'type'" type="story" />
              <span v-else-if="column.key === 'summary'">{{ rowTitle(dragKey) }}</span>
              <priority-tag v-else-if="column.key === 'priority'" priority="medium" />
              <status-tag v-else-if="column.key === 'status'" status="todo" />
              <points-badge v-else-if="column.key === 'points'" :points="rowPoint(dragKey)" />
              <person-label v-else-if="column.key === 'assignee'" :person-id="null" :label="assigneeLabel" />
              <span v-else class="demo-muted">Backlog ⌄</span>
            </template>
          </div>
          <!-- 從電腦拖來的檔案跟著游標；貼上時在游標旁標出按下的鍵 -->
          <div v-if="current.fileDrag && visiblePointer" class="demo-carried-file" :style="{ transform: `translate(${pointer.x + 14}px, ${pointer.y + 18}px)` }"><span class="demo-file-icon">{{ fileKind(DRAFT_FILE) }}</span>{{ DRAFT_FILE }}</div>
          <div v-if="pasteUploading && visiblePointer" class="demo-keys" :style="{ transform: `translate(${pointer.x + 18}px, ${pointer.y - 30}px)` }"><kbd>Ctrl</kbd>＋<kbd>V</kbd></div>
          <svg v-if="visiblePointer" class="demo-pointer" :style="{ transform: `translate(${pointer.x}px, ${pointer.y}px)` }" width="26" height="32" viewBox="0 0 26 32">
            <path d="M3 2v23l6-5 5 10 5-3-5-9h9z" fill="var(--iini-text-strong)" stroke="var(--iini-card)" stroke-width="2" />
          </svg>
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
.demo-field-active :deep(.n-base-selection__border), .demo-field-active :deep(.n-input__border), .demo-field-active.n-input :deep(.n-input__border) { border-color: var(--iini-accent); box-shadow: 0 0 0 2px color-mix(in srgb, var(--iini-accent) 20%, transparent); }
.demo-trigger.demo-field-active { background: var(--iini-sunken); }
.demo-pointer { position: absolute; top: 0; left: 0; z-index: 2; pointer-events: none; transition: transform 500ms ease; }
.demo-board { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 8px; margin-top: 12px; }
.demo-board-col { min-height: 220px; padding: 8px; border-radius: 6px; background: var(--iini-sunken); }
.demo-board-col--drop { outline: 2px dashed var(--iini-accent); outline-offset: -2px; }
.demo-board-head { margin-bottom: 8px; font-size: 12px; }
.demo-board-card { display: flex; flex-direction: column; gap: 6px; padding: 8px; margin-bottom: 8px; border: 1px solid var(--iini-border); border-radius: 6px; background: var(--iini-card); font-size: 12px; }
.demo-board-card--lifted { opacity: .4; }
.demo-board-meta { display: flex; align-items: center; justify-content: space-between; gap: 4px; min-width: 0; }
.demo-board-ghost { position: absolute; top: 0; left: 0; z-index: 2; width: 120px; margin: 0; box-shadow: 0 4px 16px #0003; border-color: var(--iini-accent); pointer-events: none; transition: transform 500ms ease; }
.demo-caption { margin-top: 12px; display: flex; align-items: baseline; gap: 10px; font-size: 13px; line-height: 1.7; }
.demo-step { color: var(--iini-text-muted); white-space: nowrap; }
.demo-window { width: 480px; max-width: calc(100% - 32px); margin: 0 auto; }
.demo-description { overflow-wrap: anywhere; min-width: 0; }
.demo-matrix-empty { margin-top: 48px; }
.demo-matrix-stats { margin: 16px 0 8px; text-align: right; } /* 真實頁面的張數靠右（.deployment-table-tools） */
.demo-check { display: inline-flex; color: var(--iini-accent); vertical-align: middle; }
.demo-attachments { position: relative; border-radius: 6px; }
.demo-attachments--dropping { outline: 2px dashed var(--iini-accent); outline-offset: 4px; }
.demo-drop-overlay { position: absolute; inset: -4px; display: flex; align-items: center; justify-content: center; border-radius: 6px; background: color-mix(in srgb, var(--iini-card) 85%, transparent); color: var(--iini-accent); font-weight: 500; }
.demo-attachment { display: flex; align-items: center; gap: 8px; padding: 4px 12px; line-height: 1.4; }
.demo-attachment-info { display: flex; flex-direction: column; gap: 3px; flex: 1; min-width: 0; font-size: 13px; color: var(--iini-text); }
.demo-file-icon { display: inline-flex; align-items: center; justify-content: center; width: 30px; height: 36px; flex: none; border: 1px solid var(--iini-text-muted); border-radius: 3px; font-size: 9px; font-weight: 600; color: var(--iini-text-muted); background: var(--iini-card); }
.demo-screenshot { display: flex; flex-direction: column; gap: 8px; width: 260px; max-width: 100%; height: 130px; margin-top: 8px; padding: 26px 14px 0; box-sizing: border-box; border: 1px solid var(--iini-border); border-top: 14px solid var(--iini-sunken); border-radius: 6px; background: var(--iini-card); }
.demo-screenshot i { display: block; height: 10px; border-radius: 3px; background: var(--iini-sunken); }
.demo-screenshot i:nth-child(1) { width: 70%; background: color-mix(in srgb, var(--iini-accent) 35%, transparent); }
.demo-screenshot i:nth-child(3) { width: 45%; }
.demo-screenshot--thumb { width: 30px; height: 36px; margin: 0; padding: 8px 4px 0; gap: 4px; border-top-width: 5px; flex: none; }
.demo-screenshot--thumb i { height: 4px; }
.demo-carried-file { position: absolute; top: 0; left: 0; z-index: 2; display: inline-flex; align-items: center; gap: 8px; padding: 4px 10px 4px 4px; border: 1px solid var(--iini-border); border-radius: 6px; background: var(--iini-card); box-shadow: 0 4px 16px #0003; opacity: .95; pointer-events: none; white-space: nowrap; transition: transform 500ms ease; }
.demo-carried-file .demo-file-icon { width: 22px; height: 26px; }
.demo-keys { position: absolute; top: 0; left: 0; z-index: 2; display: inline-flex; align-items: center; gap: 4px; padding: 3px 8px; border-radius: 6px; background: var(--iini-text-strong); color: var(--iini-card); font-size: 12px; pointer-events: none; }
.demo-keys kbd { font: inherit; font-weight: 600; }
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
@media (prefers-reduced-motion: reduce) { .demo-pointer, .demo-drag-ghost, .demo-carried-file, .demo-board-ghost { transition: none; } .demo-screen { animation: none; } }
</style>

<style scoped>
.demo-env-drawer { position: absolute; inset: 0 0 0 auto; width: min(480px, 90%); padding: 22px; box-sizing: border-box; background: var(--iini-card); box-shadow: -8px 0 28px #0002; z-index: 2; }
.demo-env-heading { display: flex; justify-content: space-between; padding-bottom: 20px; font-size: 18px; }
.demo-env-actions { display: flex; justify-content: flex-end; margin-bottom: 20px; }
.demo-env-row { display: flex; flex-wrap: wrap; align-items: center; gap: 10px; font-size: 12px; }
.demo-env-row > span { flex: 1; min-width: 140px; overflow-wrap: anywhere; }
.demo-env-confirm { margin-top: 15px; padding: 16px; border: 1px solid var(--iini-border); border-radius: 6px; font-size: 13px; }
.demo-env-confirm .n-space { margin-top: 12px; }
.demo-batch-toolbar { display: flex; align-items: center; gap: 12px; margin: 12px 0; font-size: 13px; }
</style>

<style scoped>
.demo-modal-mask { z-index: 3; }
.demo-pointer { z-index: 4; }
</style>

<style scoped>
.demo-menu--nested { display: grid; grid-template-columns: 1fr 1fr; gap: 6px; }
.demo-menu--nested .demo-menu-choices { border-left: 1px solid var(--iini-border); padding-left: 4px; }
</style>

<style scoped>
.demo-sprint-progress { width: 88px; flex: 0 0 88px; }
.demo-stage--deployments { min-width: 720px; }
.demo-stage--deployments .demo-trigger { flex-wrap: wrap; max-width: 100%; box-sizing: border-box; }
.demo-deployment-time { white-space: nowrap; font-size: 12px; color: var(--iini-text); }
.demo-environment-selected { margin-left: auto; opacity: .65; }
.demo-tag-tooltip { position: absolute; z-index: 5; padding: 6px 9px; border-radius: 4px; background: var(--iini-text-strong); color: var(--iini-card); font-size: 12px; white-space: nowrap; pointer-events: none; }
</style>
