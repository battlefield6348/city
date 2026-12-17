<script setup lang="ts">
import DeploymentEnvironments from '@/deployments/DeploymentEnvironments.vue';
import IssueDeployments from '@/deployments/IssueDeployments.vue';
import IssueTypeHelp from '@/guide/IssueTypeHelp.vue';
import IssueDetailRow from './IssueDetailRow.vue';
import IssueSectionHeading from './IssueSectionHeading.vue';
import MentionInput from './MentionInput.vue';
import { keepFocus, leftEditor, togglePreview } from './blurSave';
import { computed, h, nextTick, onBeforeUnmount, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import {
  NAlert,
  NButton,
  NDatePicker,
  NEmpty,
  NInput,
  NInputNumber,
  NPopconfirm,
  NSelect,
  NSpace,
  NSpin,
  useMessage,
  type SelectOption
} from 'naive-ui';

import { api } from '@/api/client';
import { confirmCompletion } from '@/issues/confirmCompletion';
import {
  LINK_LABELS,
  PRIORITY_LABELS,
  STATUS_LABELS,
  TYPE_LABELS,
  hasStoryPoints,
  parentTypesFor,
  toOptions,
  type IssueDetail,
  type IssueType,
  type IssueSummary,
  type LinkType
} from '@/api/issues';
import IssueTypeTag from '@/issues/IssueTypeTag.vue';
import EditablePoints from '@/issues/EditablePoints.vue';
import EditableStatus from '@/issues/EditableStatus.vue';
import StatusTag from '@/issues/StatusTag.vue';
import IssueAssigneeSelect from '@/issues/IssueAssigneeSelect.vue';
import IssueSearchMenu from '@/issues/IssueSearchMenu.vue';
import IssueLabelsSelect from '@/issues/IssueLabelsSelect.vue';
import PersonLabel from '@/issues/PersonLabel.vue';
import { renderPriorityOption, renderStatusOption } from '@/issues/issueSelectLabels';
import { copyText } from '@/clipboard';
import IssueLinkSelect from '@/issues/IssueLinkSelect.vue';
import IssueCreateModal from '@/issues/IssueCreateModal.vue';
import IssueAttachments from '@/issues/IssueAttachments.vue';
import CommentThread from '@/issues/CommentThread.vue';
import { clickedTask, renderMarkdown, toggleTask } from '@/issues/markdown';
import { useAttachmentImages } from '@/issues/attachmentImages';
import MarkdownPreview from '@/issues/MarkdownPreview.vue';
import { handleAttachmentClick } from '@/issues/attachments';
import { useAttachmentInsert } from '@/issues/useAttachmentInsert';
import AttachmentViewer from '@/issues/AttachmentViewer.vue';
import { SPRINT_TYPES, toSprintId } from '@/api/sprints';
import { sprintFieldOptions, sprintFieldValue, sprintLabel } from '@/sprints/sprintField';
import { childPointsCheck } from '@/sprints/points';
import { onChange } from '@/realtime';
import { useAuthStore } from '@/stores/auth';
import { usePeopleStore } from '@/stores/people';
import { useSprintsStore } from '@/stores/sprints';

const renderTypeLabel = (option: SelectOption) => h(IssueTypeTag, { type: option.value as IssueType });

const props = defineProps<{ issueKey: string }>();
const emit = defineEmits<{
  updated: [issue: IssueDetail];
  deleted: [key: string];
  open: [key: string];
}>();

const auth = useAuthStore();
const people = usePeopleStore();
const message = useMessage();
const route = useRoute();
const router = useRouter();
const drawerRoutes = new Set(['issue', 'board-issue', 'backlog-issue', 'city-issue']);
const fullPage = computed(() => route.name === 'issue-full');
const navigationTrail = ref<string[]>([]);
const returnKey = computed(() => navigationTrail.value[navigationTrail.value.length - 1] ?? issue.value?.parent_key ?? null);
// 面板內主動切換（點子項目、返回）預期會到的工單；其他來源換單（看板、城市點別張）要清掉返回路徑
let expectedKey: string | null = null;
function openRelated(key: string) {
  if (key === props.issueKey) return;
  navigationTrail.value.push(props.issueKey);
  expectedKey = key;
  emit('open', key);
}
function returnToIssue() {
  const key = returnKey.value;
  if (!key) return;
  if (navigationTrail.value.length) navigationTrail.value.pop();
  expectedKey = key;
  emit('open', key);
}
watch(() => props.issueKey, key => {
  // 瀏覽器上一頁回到已走過的工單時，同步修正面板內的返回路徑。
  if (key === expectedKey) { expectedKey = null; return; }
  expectedKey = null;
  const index = navigationTrail.value.indexOf(key);
  if (index >= 0) navigationTrail.value.splice(index);
  else navigationTrail.value = [];
});

async function copyLink() {
  if (!issue.value) return;
  const url = new URL(router.resolve({ name: 'issue-full', params: { key: issue.value.key } }).href, window.location.origin).href;
  if (await copyText(url)) message.success('已複製工單連結');
  else window.prompt('請複製工單連結', url); // 連舊式複製都不行時，讓使用者自己複製
}

function returnToPanel() {
  if (!issue.value) return;
  const from = route.query.from;
  router.push({ name: typeof from === 'string' && drawerRoutes.has(from) ? from : 'issue', params: { key: issue.value.key } });
}

const issue = ref<IssueDetail | null>(null);
const loading = ref(false);
// 別人改了這張工單（或斷線重連後）：只提示，不自動覆蓋正在看或編輯的內容（使用者決定）
const stale = ref(false);
// 按「重新載入」時遞增，讓留言、附件也跟著重抓
const refreshSeq = ref(0);
// 草稿與編輯狀態要宣告在下面 immediate watch 之前，否則 setup 時存取會 TDZ 錯誤
const summaryDraft = ref('');
const saveFeedback = ref<'idle' | 'saving' | 'saved' | 'error'>('idle');
let pendingSaves = 0;
let saveFailed = false;
let saveSession = 0;
let feedbackTimer: ReturnType<typeof setTimeout> | undefined;
// 真的在送出請求（給子元件停用用）；saveFeedback 是畫面上的回饋，轉圈至少顯示 MIN_SAVING_MS，不然一閃而過看不到
const saving = ref(false);
const MIN_SAVING_MS = 350;
let savingShownAt = 0;
function beginSave() {
  clearTimeout(feedbackTimer);
  pendingSaves++;
  saving.value = true;
  if (saveFeedback.value !== 'saving') savingShownAt = Date.now();
  saveFeedback.value = 'saving';
  return saveSession;
}
function finishSave(session: number, success: boolean) {
  if (session !== saveSession) return;
  if (!success) saveFailed = true;
  pendingSaves--;
  if (pendingSaves > 0) return;
  saving.value = false;
  const result = saveFailed ? 'error' : 'saved';
  saveFailed = false;
  const show = () => {
    saveFeedback.value = result;
    if (result === 'saved') feedbackTimer = setTimeout(() => { saveFeedback.value = 'idle'; }, 2400);
  };
  const wait = MIN_SAVING_MS - (Date.now() - savingShownAt);
  if (wait > 0) feedbackTimer = setTimeout(show, wait);
  else show();
}
// 標籤改名（S60）在浮層裡已經送到後端、改了所有工單；這裡只把目前這張工單的畫面換成新名稱
function onLabelsRenamed(from: string, to: string) {
  if (!issue.value) return;
  issue.value = { ...issue.value, labels: [...new Set(issue.value.labels.map((l) => (l === from ? to : l)))] };
}
// Sprint 欄位（S77）：只有能排進 Sprint 的類型（大型工作與子任務不行）才顯示；選項是 Backlog 加進行中、未開始的 Sprint，改了就存
const sprintStore = useSprintsStore();
const canSprint = computed(() => !!issue.value && (SPRINT_TYPES as readonly string[]).includes(issue.value.type));
const sprintOptions = computed(() => sprintFieldOptions(sprintStore.list));
const sprintValue = computed(() => sprintFieldValue(issue.value?.sprint_id ?? null, sprintStore.list));
// 還沒載入成功（失敗或載入中）時欄位停用：list 是空的會把所有工單誤顯示成 Backlog；失敗不彈訊息，下次開詳情會再試
sprintStore.ensure().catch(() => {});
// 子任務不能排進 Sprint，跟著父層 Story：欄位位置留著，唯讀顯示父層的 Sprint 並可以跳去父層改（大型工作也留著，寫明不排 Sprint）
const parentSprint = ref<number | null | 'loading' | 'failed'>('loading');
// refreshSeq 也算：按「重新載入」時父層可能已被移到別的 Sprint，要重抓
watch(() => [issue.value?.type, issue.value?.parent_key, refreshSeq.value] as const, async ([type, parentKey]) => {
  parentSprint.value = 'loading';
  if (type !== 'subtask' || !parentKey) return;
  try {
    const parent = await api<IssueDetail>('GET', `/issues/${parentKey}`);
    if (issue.value?.parent_key === parentKey) parentSprint.value = parent.sprint_id;
  } catch {
    if (issue.value?.parent_key === parentKey) parentSprint.value = 'failed';
  }
});
const parentSprintText = computed(() =>
  parentSprint.value === 'loading' || !sprintStore.loaded ? '載入中…' : parentSprint.value === 'failed' ? '—' : sprintLabel(parentSprint.value, sprintStore.list)
);
const savingAssignee = ref(false);
async function setAssignee(value: number | 'self' | null) {
  const id = value === 'self' ? auth.user?.id ?? null : value;
  if (!auth.canEdit || savingAssignee.value || !issue.value || issue.value.assignee_id === id) return;
  savingAssignee.value = true;
  try { await patch({ assignee_id: id }); } finally { savingAssignee.value = false; }
}
const editingDescription = ref(false);
const descriptionDraft = ref('');
// 在這張工單底下新增（S81）：大型工作底下新增 Story，Story／Task／Bug／Feature 底下新增子任務，子任務底下不能再有；檢視者看不到
// 這張工單底下可以放哪些類型：從 `parentTypesFor`（跟後端層級規則一致）反推，不在這裡寫第二份規則——大型工作底下是 Story／Task／Bug／Feature（預設 Story，能換），其他單底下是子任務，子任務底下沒有
const childTypes = computed<readonly IssueType[]>(() => {
  const type = issue.value?.type;
  return type ? (Object.keys(TYPE_LABELS) as IssueType[]).filter((t) => parentTypesFor(t).includes(type)) : [];
});
const canAddChild = computed(() => auth.canEdit && childTypes.value.length > 0);
// 新增表單放在詳情最外層、不放在會隨載入重建的區塊裡：「建立並繼續新增」後重新載入失敗時，表單不會跟著被銷毀；開的時候記下是在哪張工單底下（換單就關掉）
const showChildCreate = ref(false);
const childParent = ref<{ key: string; types: readonly IssueType[] } | null>(null);
function openChildCreate() {
  if (!issue.value) return;
  childParent.value = { key: issue.value.key, types: childTypes.value };
  showChildCreate.value = true;
}
// 建立後重新載入這張工單（底下的清單多一筆）；也通知頁面，跟改欄位一樣
async function onChildCreated() {
  await load();
  if (issue.value) emit('updated', issue.value);
}
// 子任務的點數合計跟 Story 比對；大型工作底下是 Story，不比對
const childPoints = computed(() =>
  issue.value && issue.value.type !== 'epic' ? childPointsCheck(issue.value.story_points, issue.value.children) : null
);

// 回應回來時面板可能已經換到別張工單（例如改完狀態馬上點子項目），換了就丟掉，免得蓋掉新的工單
async function load() {
  const key = props.issueKey;
  loading.value = true;
  try {
    await people.ensure();
    const loaded = await api<IssueDetail>('GET', `/issues/${key}`);
    if (key !== props.issueKey) return;
    issue.value = loaded;
    summaryDraft.value = loaded.summary;
    stale.value = false;
  } catch (e) {
    if (key !== props.issueKey) return;
    issue.value = null;
    message.error((e as Error).message);
  } finally {
    if (key === props.issueKey) loading.value = false;
  }
}
watch(
  () => props.issueKey,
  () => {
    saveSession++;
    pendingSaves = 0;
    saving.value = false;
    saveFailed = false;
    clearTimeout(feedbackTimer);
    saveFeedback.value = 'idle';
    editingDescription.value = false;
    showChildCreate.value = false; // 換到別張工單時關掉新增表單，不然父層還是舊的
    load();
  },
  { immediate: true }
);

// 每個欄位改完就存；失敗時重新載入，畫面回到伺服器上的值。回傳是否成功
async function patch(fields: Record<string, unknown>): Promise<boolean> {
  if (!issue.value) return false;
  const key = issue.value.key;
  let session: number | undefined;
  try {
    if (fields.status === 'done' && issue.value?.status !== 'done' && !(await confirmCompletion(key))) return false;
    // 等待確認時使用者可能已切到別張工單，不能再儲存舊畫面。
    if (key !== props.issueKey) return false;
    session = beginSave();
    const updated = await api<IssueDetail>('PATCH', `/issues/${key}`, fields);
    emit('updated', updated);
    if (key === props.issueKey) issue.value = updated;
    finishSave(session, true);
    return true;
  } catch (e) {
    message.error((e as Error).message);
    if (key === props.issueKey) await load();
    if (session !== undefined) finishSave(session, false);
    return false;
  }
}

// 點數在 blur / Enter 時才存（輸入中不送）；沒變就不送。
// 失敗時重新載入的值常跟原本一樣，輸入框不會重畫、會停在打錯的值，所以換 key 重新掛載。
// 回應回來前 :value 還是舊值，Enter 之後失焦會再觸發一次；換 key 卸載舊輸入框時也會觸發，
// 所以等重新掛載完才解除「存檔中」
const storyPointsSeq = ref(0);
let savingStoryPoints = false;
async function saveStoryPoints(v: number | null) {
  if (!issue.value || v === issue.value.story_points || savingStoryPoints) return;
  savingStoryPoints = true;
  if (!(await patch({ story_points: v }))) {
    storyPointsSeq.value++;
    await nextTick();
  }
  savingStoryPoints = false;
}

async function childUpdated(updated: IssueDetail) {
  if (!issue.value) return;
  const child = issue.value.children.find(c => c.key === updated.key);
  if (child) Object.assign(child, updated);
  emit('updated', updated);
  // 更新父單完成數與子任務點數合計，並通知外層列表。
  const key = issue.value.key;
  const parent = await api<IssueDetail>('GET', `/issues/${key}`).catch(() => null);
  if (parent && issue.value?.key === key) { issue.value = parent; emit('updated', parent); }
}

function saveSummary() {
  if (issue.value && summaryDraft.value.trim() !== issue.value.summary) patch({ summary: summaryDraft.value });
}

// 像 Jira 一樣點描述就進編輯；點連結、選取文字（要複製）時不進；點附件圖片放大檢視、點附件連結開檔（S87）
// 描述裡的任務清單直接勾（存一次描述）；存的時候不收下一個，免得兩次都從舊描述改、後面蓋掉前面
let togglingTask = false;
async function toggleDescriptionTask(line: number) {
  const next = toggleTask(issue.value?.description ?? '', line);
  if (togglingTask || next === null) return;
  togglingTask = true;
  await patch({ description: next });
  togglingTask = false;
}
function clickDescription(e: MouseEvent) {
  const task = clickedTask(e);
  if (task !== null) return void toggleDescriptionTask(task);
  if (handleAttachmentClick(e, (id) => (viewerId.value = id), (err) => message.error(err.message))) return;
  if (!auth.canEdit || (e.target as HTMLElement).closest('a') || window.getSelection()?.toString()) return;
  startEditDescription();
}
// 圖片放大檢視（AttachmentViewer）：附件區、描述、留言共用一個
const viewerId = ref<number | null>(null);
const descriptionHtml = computed(() => renderMarkdown(issue.value?.description ?? '', auth.canEdit));
const descriptionEl = ref<HTMLElement | null>(null);
useAttachmentImages(descriptionEl, () => descriptionHtml.value);
// 貼上、拖進檔案後附件區要重抓；不用 refreshSeq，那個會連留言一起重抓
const attachmentsSeq = ref(0);
// 編輯描述時貼上或拖進圖片、檔案（像 Jira；S87 起抽成 useAttachmentInsert，留言共用）：上傳中「儲存」停用，不然會把佔位存進去
const attach = useAttachmentInsert({
  issueKey: () => issue.value?.key ?? props.issueKey,
  onUploaded: () => attachmentsSeq.value++,
  onError: (msg) => message.error(msg)
});
const pasting = attach.uploading;
const descriptionInput = attach.on(descriptionDraft);
function startEditDescription() {
  descriptionDraft.value = issue.value?.description ?? '';
  descriptionPreview.value = false;
  editingDescription.value = true;
}
// 存檔失敗時留在編輯狀態，草稿不會不見；沒改就直接結束編輯；儲存中不重送（失焦和按「儲存」可能接連觸發）
// 上傳中不存（佔位文字還在；Ctrl+Enter 會繞過按鈕停用）。存的時候又繼續打字、或已換到別張單，回來時不結束編輯
let savingDescription = false;
async function saveDescription() {
  if (!editingDescription.value || savingDescription || pasting.value > 0) return;
  const sent = descriptionDraft.value;
  if (sent === (issue.value?.description ?? '')) {
    editingDescription.value = false;
    return;
  }
  const key = props.issueKey;
  savingDescription = true;
  try {
    if ((await patch({ description: sent })) && key === props.issueKey && descriptionDraft.value === sent) editingDescription.value = false;
  } finally {
    savingDescription = false;
  }
}
// 描述失去焦點就存（S241，使用者要求）
const descriptionEditor = ref<HTMLElement | null>(null);
const descriptionPreview = ref(false);
function onDescriptionBlur(e: FocusEvent) {
  if (leftEditor(e)) saveDescription();
}
// 上傳中點到別處沒存：傳完時焦點已經不在編輯區就補存
watch(pasting, (n) => {
  if (n === 0 && descriptionEditor.value && !descriptionEditor.value.contains(document.activeElement)) saveDescription();
});

// 父層候選：依目前類型能掛的類型，打開下拉時才載入
const parentCandidates = ref<IssueSummary[]>([]);
async function loadParentCandidates(open: boolean) {
  if (!open || !issue.value) return;
  const allowed = parentTypesFor(issue.value.type);
  if (allowed.length === 0) return;
  parentCandidates.value = await api<IssueSummary[]>('GET', `/issues?type=${allowed.join(',')}`);
}
const parentOptions = computed(() => {
  const opts = parentCandidates.value.map((i) => ({ label: `${i.key} ${i.summary}`, value: i.key }));
  const current = issue.value?.parent_key;
  // 候選還沒載入（下拉沒打開過）時，用詳細資料帶的父層標題顯示
  if (current && !opts.some((o) => o.value === current)) {
    const summary = issue.value?.parent_summary;
    opts.unshift({ label: summary ? `${current} ${summary}` : current, value: current });
  }
  return opts;
});

const newLink = ref<{ type: LinkType; target: string | null }>({ type: 'relates', target: null });
// 已經用目前選的關聯類型連著的工單：搜尋選單裡列出但停用（S82）
const linkedKeys = computed(() => new Set((issue.value?.links ?? []).filter((l) => l.type === newLink.value.type).map((l) => l.issue.key)));
// 選好還沒送出的關聯對象不帶到別張工單（可能剛好是那張工單自己）。這個 watch 要放在 newLink 宣告之後：issueKey 那個 watch 是 immediate，在它裡面碰 newLink 會丟 TDZ 錯誤、整個面板空白
watch(() => props.issueKey, () => { newLink.value.target = null; });
// 面板裡換到另一張工單（點子任務、關聯、父層、返回）時捲回最上面：同一個抽屜／頁面只換內容，捲動位置會留在原本那張的位置
// （使用者回報，2026-11-05）。捲動的是最近一個可捲動的外層（抽屜內容區），全頁面時是整頁
const rootEl = ref<HTMLElement | null>(null);
watch(() => props.issueKey, () => {
  // 上一張載入失敗時沒有內容（rootEl 是 null），找不到容器就不動，免得把清單頁捲走
  if (!rootEl.value) return;
  // 全頁面捲整頁；抽屜裡只找抽屜內的捲動區——內容短、抽屜不用捲時不能往外找到整頁，不然會把後面的清單頁捲到最上面
  if (fullPage.value) return window.scrollTo({ top: 0 });
  const stop = rootEl.value.closest('.n-drawer');
  let el = rootEl.value.parentElement;
  while (el && el !== stop && !(el.scrollHeight > el.clientHeight && /(auto|scroll)/.test(getComputedStyle(el).overflowY))) el = el.parentElement;
  if (el && el !== stop) el.scrollTop = 0;
});
// 換成另一種關聯類型後，選好的對象若已經用那種連著就清掉（不然送出去後端才擋）
watch(linkedKeys, (keys) => { if (newLink.value.target && keys.has(newLink.value.target)) newLink.value.target = null; });
const linkTypeOptions = (Object.keys(LINK_LABELS) as LinkType[]).map((t) => ({ label: LINK_LABELS[t][0], value: t }));
let addingLink = false; // 快速連點「新增關聯」時第二個請求會被後端擋成「已存在」，使用者卻以為失敗
async function addLink() {
  if (!issue.value || !newLink.value.target || addingLink) return;
  addingLink = true;
  try {
    issue.value = await api<IssueDetail>('POST', `/issues/${issue.value.key}/links`, {
      type: newLink.value.type,
      target_key: newLink.value.target
    });
    newLink.value.target = null;
  } catch (e) {
    message.error((e as Error).message);
  } finally {
    addingLink = false;
  }
}
async function removeLink(id: number) {
  if (!issue.value) return;
  try {
    await api('DELETE', `/issues/${issue.value.key}/links/${id}`);
    await load();
  } catch (e) {
    message.error((e as Error).message);
  }
}

const offChange = onChange((e) => {
  // 通知的單號一律大寫；網址可能是小寫，所以用載入後的單號比對
  const key = issue.value?.key ?? props.issueKey.toUpperCase();
  if (e.type === 'resync' || (e.key && e.key === key)) stale.value = true;
});
onBeforeUnmount(offChange);
onBeforeUnmount(() => clearTimeout(feedbackTimer));

function reloadStale() {
  refreshSeq.value++;
  load();
}

async function remove() {
  if (!issue.value) return;
  try {
    await api('DELETE', `/issues/${issue.value.key}`);
    message.success(`已刪除 ${issue.value.key}`);
    emit('deleted', issue.value.key);
  } catch (e) {
    message.error((e as Error).message);
  }
}
</script>

<template>
  <n-spin :show="loading">
    <div v-if="issue" ref="rootEl" class="detail" :class="{ 'full-page': fullPage }">
      <teleport v-if="returnKey" :to="fullPage ? 'body' : '#issue-drawer-back'" :disabled="fullPage">
      <n-button size="small" quaternary class="issue-return"
        :aria-label="navigationTrail.length ? '返回上一張工單' : '返回父層工單'" @click="returnToIssue">
        ← 返回 {{ returnKey }}
      </n-button>
      </teleport>
      <n-alert v-if="stale" type="info" :show-icon="false" class="stale" data-testid="stale-banner">
        <n-space justify="space-between" align="center">
          <span>這張工單有人更新了</span>
          <n-button size="small" @click="reloadStale">重新載入</n-button>
        </n-space>
      </n-alert>
      <n-space align="center" justify="space-between" class="detail-header">
        <n-space align="center">
          <span class="header-label">工單</span>
          <button type="button" class="issue-key" :title="`複製 ${issue.key} 連結`" :aria-label="`複製 ${issue.key} 連結`" @click="copyLink">{{ issue.key }}</button>
          <n-select
            :value="issue.type"
            :options="toOptions(TYPE_LABELS)"
            :render-label="renderTypeLabel"
            :bordered="false"
            class="type-picker"
            size="small"
            :disabled="!auth.canEdit"
            @update:value="(v) => patch({ type: v })"
          />
        </n-space>
        <n-space align="center">
          <n-button v-if="fullPage" size="small" quaternary @click="returnToPanel">
            <svg class="side-view-icon" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" aria-hidden="true">
              <rect x="3" y="4" width="18" height="16" rx="2" />
              <path d="M14 4v16" />
            </svg>
            側邊檢視
          </n-button>
          <n-popconfirm v-if="auth.isAdmin" @positive-click="remove">
            <template #trigger>
              <n-button size="small" type="error" quaternary>刪除</n-button>
            </template>
            確定刪除 {{ issue.key }}？（可由管理員救回）
          </n-popconfirm>
        </n-space>
      </n-space>

      <n-input
        v-model:value="summaryDraft"
        class="summary"
        maxlength="255"
        aria-label="工單標題"
        :bordered="false"
        :readonly="!auth.canEdit"
        @blur="saveSummary"
        @keyup.enter="saveSummary"
      />

      <div class="detail-content">
        <section class="metadata">
          <div class="section-heading">
            <h4>基本資訊</h4>
            <span v-if="auth.canEdit" class="autosave-note">
              <span class="muted">欄位變更後自動儲存</span>
          <span class="save-slot">
            <span v-if="saveFeedback !== 'idle'" class="save-feedback" :class="saveFeedback" role="status" aria-live="polite" data-testid="save-feedback"
              :title="saveFeedback === 'saving' ? '儲存中' : saveFeedback === 'saved' ? '已儲存' : '儲存失敗，已還原'">
              <svg class="save-icon" viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <circle v-if="saveFeedback === 'saving'" class="save-spinner" cx="8" cy="8" r="6" />
                <path v-else-if="saveFeedback === 'saved'" class="save-check" d="M3.5 8.5l3 3 6-6.5" />
                <path v-else class="save-cross" d="M4.5 4.5l7 7M11.5 4.5l-7 7" />
              </svg>
              <span class="save-text">{{ saveFeedback === 'saving' ? '儲存中' : saveFeedback === 'saved' ? '已儲存' : '儲存失敗' }}</span>
            </span>
          </span>
            </span>
          </div>
          <div class="fields">
            <div class="field-row">
              <label>狀態</label>
              <n-select
                :value="issue.status"
                :options="toOptions(STATUS_LABELS)"
                :render-label="renderStatusOption"
                :bordered="false"
                aria-label="工單狀態"
                :disabled="!auth.canEdit"
                @update:value="(v) => patch({ status: v })"
              />
            </div>
            <div class="field-row">
              <label>優先度</label>
              <n-select
                :value="issue.priority"
                :options="toOptions(PRIORITY_LABELS)"
                :render-label="renderPriorityOption"
                :bordered="false"
                aria-label="工單優先度"
                :disabled="!auth.canEdit"
                @update:value="(v) => patch({ priority: v })"
              />
            </div>
            <template v-if="hasStoryPoints(issue.type)">
              <div class="field-row">
                <label>點數</label>
                <n-input-number
                  :key="storyPointsSeq"
                  :value="issue.story_points"
                  :update-value-on-input="false"
                  :bordered="false"
                  clearable
                  placeholder="未估"
                  data-testid="story-points"
                  :disabled="!auth.canEdit"
                  @update:value="saveStoryPoints"
                />
              </div>
            </template>
            <div class="field-row">
              <label>Sprint</label>
              <n-select
                v-if="canSprint"
                :value="sprintValue"
                :options="sprintOptions"
                :bordered="false"
                aria-label="工單 Sprint"
                :disabled="!auth.canEdit || !sprintStore.loaded"
                :loading="!sprintStore.loaded"
                @update:value="(v: number | 'backlog') => patch({ sprint_id: toSprintId(v) })"
              />
              <span v-else-if="issue.type === 'epic'" class="sprint-note" data-testid="sprint-epic">Epic 不排 Sprint，底下的 Story 各自排</span>
              <span v-else class="sprint-note" data-testid="sprint-inherited">
                {{ parentSprintText }}
                <span class="note">Sub-task 跟著父層
                  <button v-if="issue.parent_key" type="button" class="link-key" @click="openRelated(issue.parent_key)">{{ issue.parent_key }}</button>
                  的 Sprint，要改請到父層</span>
              </span>
            </div>
            <div class="field-row">
              <label>負責人</label>
              <issue-assignee-select class="detail-assignee" :issue-key="issue.key" :assignee-id="issue.assignee_id" :saving="savingAssignee" @change="setAssignee" />
            </div>
            <div class="field-row">
              <label>回報人</label>
              <person-label :person-id="issue.reporter_id" />
            </div>
            <template v-if="issue.type !== 'epic'">
              <div class="field-row">
                <label>父層</label>
                <issue-search-menu :key="issue.key" :value="issue.parent_key" :options="parentOptions" label="父層"
                  :clearable="issue.type !== 'subtask'" :disabled="!auth.canEdit" :saving="saving"
                  @editing="loadParentCandidates" @change="(value) => patch({ parent_key: value })" />
              </div>
            </template>
            <div class="field-row">
              <label>到期日</label>
              <n-date-picker
                :formatted-value="issue.due_date"
                value-format="yyyy-MM-dd"
                type="date"
                :bordered="false"
                clearable
                :disabled="!auth.canEdit"
                @update:formatted-value="(v: string | null) => patch({ due_date: v })"
              />
            </div>
            <div v-if="issue.type !== 'epic' && issue.type !== 'subtask'" class="field-row">
              <label>部署環境</label>
              <issue-deployments :key="issue.key" :issue-key="issue.key" :status="issue.status" :parent-key="issue.parent_key" />
            </div>
            <div class="field-row">
              <label>標籤</label>
              <issue-labels-select :value="issue.labels" :disabled="!auth.canEdit" :saving="saving" @change="(labels) => patch({ labels })" @renamed="onLabelsRenamed" />
            </div>
          </div>
        </section>

        <div class="primary-content">
          <section v-if="issue.type === 'epic'">
            <deployment-environments :key="issue.key" :epic-key="issue.key" />
          </section>
          <section>
            <issue-section-heading title="描述">
              <template #action>
                <n-button v-if="!editingDescription && auth.canEdit" size="tiny" quaternary @click="startEditDescription">編輯</n-button>
              </template>
            </issue-section-heading>
            <div v-if="editingDescription" ref="descriptionEditor" data-editor @focusout="onDescriptionBlur" @mousedown="keepFocus">
              <issue-type-help :type="issue.type" />
              <mention-input
                v-show="!descriptionPreview"
                v-model:value="descriptionDraft"
                :min-rows="6"
                placeholder="支援 Markdown、@ 標記人，可直接貼上或拖進圖片、檔案"
                autofocus
                escape
                v-on="descriptionInput"
                @submit="saveDescription"
                @escape="editingDescription = false"
              />
              <markdown-preview v-if="descriptionPreview" :source="descriptionDraft" />
              <n-space style="margin-top: 8px" align="center">
                <n-button size="small" type="primary" :disabled="pasting > 0" @click="saveDescription">{{ pasting ? '上傳中…' : '儲存' }}</n-button>
                <n-button size="small" @click="editingDescription = false">取消</n-button>
                <n-button size="small" quaternary @click="togglePreview($event, descriptionPreview, (v: boolean) => (descriptionPreview = v))">{{ descriptionPreview ? '繼續編輯' : '預覽' }}</n-button>
                <span class="hint">點到別處自動儲存，Esc 取消</span>
              </n-space>
            </div>
            <!-- markdown-it 已跳脫原始 HTML，v-html 只會有它產生的標籤 -->
            <div v-else-if="issue.description" ref="descriptionEl" class="markdown" :class="{ 'click-to-edit': auth.canEdit }" @click="clickDescription" v-html="descriptionHtml" />
            <n-empty v-else description="沒有描述" size="small" :class="{ 'click-to-edit': auth.canEdit }" @click="clickDescription" />
          </section>

          <section v-if="issue.children.length || canAddChild" class="child-section" :class="{ 'child-section--empty': !issue.children.length }">
            <issue-section-heading :title="issue.type === 'epic' ? '底下的工單' : 'Sub-task'" :count="issue.children.length">
              <template #action>
                <n-button v-if="canAddChild" size="tiny" quaternary data-testid="add-child" @click="openChildCreate">＋ 新增{{ issue.type === 'epic' ? '工單' : ' Sub-task' }}</n-button>
              </template>
            </issue-section-heading>
            <n-alert v-if="childPoints" :type="childPoints.matches ? 'success' : 'warning'" :show-icon="false" class="child-points" data-testid="child-points">
              Sub-task 合計 {{ childPoints.total }} 點／本工單 {{ issue.story_points ?? '未估' }}{{ childPoints.matches ? '' : '，對不上' }}
            </n-alert>
            <issue-detail-row v-for="c in issue.children" :key="c.key" class="row child-row">
              <button type="button" class="child-open" @click="openRelated(c.key)"><span class="key">{{ c.key }}</span><span class="grow">{{ c.summary }}</span></button>
              <editable-points :points="c.story_points" :issue-key="c.key" :applicable="hasStoryPoints(c.type)" @updated="childUpdated" />
              <span class="child-status"><editable-status :issue-key="c.key" :status="c.status" @updated="childUpdated" /></span>
            </issue-detail-row>
          </section>

          <section class="attachment-section">
            <issue-attachments :issue-key="issue.key" :refresh="refreshSeq + attachmentsSeq" @preview="(id) => (viewerId = id)" />
          </section>

          <section>
            <h4>關聯</h4>
            <issue-detail-row v-for="l in issue.links" :key="l.id" class="row">
              <span class="muted">{{ LINK_LABELS[l.type][l.direction === 'outward' ? 0 : 1] }}</span>
              <button type="button" class="key link-key" @click="openRelated(l.issue.key)">{{ l.issue.key }}</button>
              <span class="grow">{{ l.issue.summary }}</span>
              <n-button v-if="auth.canEdit" size="tiny" quaternary @click="removeLink(l.id)">移除</n-button>
            </issue-detail-row>
            <n-space v-if="auth.canEdit" style="margin-top: 8px">
              <n-select v-model:value="newLink.type" :options="linkTypeOptions" size="small" style="width: 130px" />
              <issue-link-select v-model:value="newLink.target" :self-key="issue.key" :linked-keys="linkedKeys" />
              <n-button size="small" @click="addLink">新增關聯</n-button>
            </n-space>
          </section>

          <comment-thread :issue-key="issue.key" :refresh="refreshSeq" @uploaded="attachmentsSeq++" @preview="(id) => (viewerId = id)" />
          <attachment-viewer v-model:id="viewerId" :issue-key="issue.key" />
        </div>
      </div>
    </div>
    <issue-create-modal v-if="childParent" v-model:show="showChildCreate" :preset-type="childParent.types[0]" :types="childParent.types" :preset-parent="childParent.key" @created="onChildCreated" />
  </n-spin>
</template>

<style scoped>
.detail {
  display: flex;
  flex-direction: column;
  gap: 18px;
  width: 100%;
  max-width: 760px;
  margin: 0 auto;
}
.issue-return { align-self: flex-start; }
.detail.full-page { max-width: 1120px; }
.detail-header {
  min-height: 36px;
}
.header-label {
  color: var(--iini-text-muted);
  font-size: 12px;
}
.type-picker {
  width: 120px;
  border-radius: 8px;
}
.type-picker :deep(.n-base-selection-label) { background-color: transparent; }
.detail-content {
  display: flex;
  flex-direction: column;
  gap: 20px;
  border-top: 1px solid var(--iini-border);
  padding-top: 20px;
}
.metadata {
  border-bottom: 1px solid var(--iini-border);
  padding-bottom: 20px;
}
.primary-content {
  display: flex;
  flex-direction: column;
  gap: 24px;
  min-width: 0;
}
.primary-content > section + section {
  border-top: 1px solid var(--iini-border);
  padding-top: 24px;
}
.detail-content :deep(h4) {
  color: var(--iini-text-strong);
  font-size: 16px;
}
.full-page .detail-content {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 280px;
  gap: 32px;
  align-items: start;
}
.full-page .metadata {
  grid-column: 2;
  grid-row: 1;
  border-left: 1px solid var(--iini-border);
  border-bottom: 0;
  padding-left: 20px;
  padding-bottom: 0;
}
.full-page .primary-content {
  grid-column: 1;
  grid-row: 1;
}
.section-heading {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  gap: 12px;
  margin-bottom: 12px;
}
.section-heading h4 {
  margin: 0;
}
.issue-key {
  border: 0;
  padding: 0;
  background: none;
  color: var(--iini-text-key);
  font: inherit;
  font-weight: 600;
  cursor: pointer;
}
.issue-key:hover {
  color: var(--iini-accent);
  text-decoration: underline;
}
.side-view-icon {
  margin-right: 5px;
}

/* 儲存回饋放在「欄位變更後自動儲存」右邊；位置固定，圖示出現消失不會推動別的元件（只有失敗時多一段文字） */
.autosave-note {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}
.save-slot {
  display: inline-flex;
  align-items: center;
  min-width: 16px;
}
/* 儲存回饋：轉圈 → 打勾（描線動畫）→ 淡出；失敗是叉叉。文字只在失敗時顯示，其餘靠圖示與 title／aria-live */
.save-feedback {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  color: var(--iini-text-muted);
  font-size: 12px;
  white-space: nowrap;
  animation: save-fade-in 0.15s ease-out;
}
.save-feedback.saved { color: var(--iini-accent); animation: save-fade-in 0.15s ease-out, save-fade-out 0.4s ease-in 2s forwards; }
.save-feedback.error { color: var(--iini-error); }
.save-feedback:not(.error) .save-text {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip-path: inset(50%);
}
.save-spinner {
  stroke-dasharray: 22 16;
  transform-origin: 8px 8px;
  animation: save-spin 0.8s linear infinite;
}
.save-check {
  stroke-dasharray: 14;
  stroke-dashoffset: 14;
  animation: save-draw 0.3s ease-out forwards;
}
.save-cross {
  stroke-dasharray: 20;
  stroke-dashoffset: 20;
  animation: save-draw 0.25s ease-out forwards;
}
@keyframes save-spin { to { transform: rotate(360deg); } }
@keyframes save-draw { to { stroke-dashoffset: 0; } }
@keyframes save-fade-in { from { opacity: 0; } to { opacity: 1; } }
@keyframes save-fade-out { to { opacity: 0; } }
@media (prefers-reduced-motion: reduce) {
  .save-feedback, .save-spinner, .save-check, .save-cross { animation: none; stroke-dashoffset: 0; }
}
.summary :deep(input) {
  font-size: 24px;
  font-weight: 650;
  color: var(--iini-text-strong);
}
.summary {
  background-color: transparent;
  border-bottom: 1px solid transparent;
}
.summary:hover { border-bottom-color: var(--iini-border); }
.summary:focus-within { border-bottom-color: var(--iini-accent); }
.summary :deep(.n-input-wrapper) {
  padding: 0 2px;
}
.fields {
  display: flex;
  flex-direction: column;
}
.field-row {
  display: grid;
  grid-template-columns: 80px minmax(0, 1fr);
  align-items: center;
  gap: 16px;
  min-height: 42px;
  padding: 4px 8px;
  margin: 0 -8px;
  border-radius: 8px;
}
.field-row:hover { background: color-mix(in srgb, var(--iini-sunken) 60%, transparent); }
.field-row > label {
  color: var(--iini-text-muted);
  font-size: 12px;
}
.field-row > * { min-width: 0; }
/* 唯讀的 Sprint 提示（子任務跟著父層、大型工作不排 Sprint）：左起點跟其他欄位的值對齊 */
.sprint-note { display: flex; flex-direction: column; gap: 1px; font-size: 13px; color: var(--iini-text-strong); }
.sprint-note .note { font-size: 12px; color: var(--iini-text-muted); }
.fields { --field-action-inset: 5px; }
.field-row :deep(.n-base-selection-overlay),
.field-row :deep(.n-base-selection-input),
.field-row :deep(.n-input-wrapper) { padding-left: 0; }
.field-row :deep(.issue-menu-trigger),
.field-row :deep(.labels-trigger) { padding-left: 0; padding-right: var(--field-action-inset); }
.field-row :deep(.n-base-selection .n-base-suffix) { right: var(--field-action-inset); }
.field-row :deep(.n-input-wrapper) { padding-right: var(--field-action-inset); }
.field-row :deep(.n-base-selection-label),
.field-row :deep(.n-base-selection-tags),
.field-row :deep(.n-input) {
  background-color: transparent;
}
h4 {
  margin: 0 0 12px;
  color: var(--iini-text-strong);
  font-size: 16px;
}
.child-points {
  margin-bottom: 8px;
}
.child-section--empty :deep(.issue-section-heading) { margin-bottom: 0; }
.child-row {
  width: 100%;
  border: 0;
  background: transparent;
  color: inherit;
  font: inherit;
  text-align: left;
  cursor: pointer;
}
/* 狀態標籤寬度不一（IDEA／To Do／IN REVIEW），固定寬度讓前面的點數膠囊各列對齊 */
.child-status { display: flex; flex: 0 0 var(--iini-col-status); width: var(--iini-col-status); }
.child-row:hover { background: var(--iini-sunken); }
.child-row:focus-visible,
.link-key:focus-visible {
  outline: 2px solid var(--iini-accent);
  outline-offset: 2px;
}
.link-key {
  padding: 0;
  border: 0;
  background: none;
  color: var(--iini-text-key);
  font: inherit;
  cursor: pointer;
}
.link-key:hover {
  color: var(--iini-accent);
  text-decoration: underline;
}
.key {
  font-family: monospace;
  white-space: nowrap;
}
/* 子任務、關聯列的單號固定寬度（等寬字，9ch 放得下 IINI-1000）：位數不同（IINI-999、IINI-1000）標題的左邊才會對齊 */
.child-row .key,
.link-key.key { flex: 0 0 9ch; text-align: left; }
.grow {
  flex: 1;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.muted {
  color: var(--iini-text-muted);
  font-size: 13px;
  white-space: nowrap;
}
.markdown :deep(pre) {
  background: var(--iini-sunken);
  padding: 8px;
  overflow-x: auto;
}
/* 描述裡太長又不能換行的東西（長網址、很寬的內容）在欄位裡換行，不要蓋到右邊的基本資訊 */
.markdown { overflow-wrap: anywhere; min-width: 0; }
.markdown :deep(img) { max-width: 100%; }
.markdown :deep(img[data-attachment]) { cursor: zoom-in; }
/* 表格：瀏覽器預設沒框線，看起來像排版過的文字（2026-12-04 使用者回報）；太寬在表格內橫向捲動，樣式同 ApiDocsView */
.markdown :deep(table) { display: block; max-width: 100%; overflow-x: auto; border-collapse: collapse; margin: 8px 0 16px; }
.markdown :deep(th),
.markdown :deep(td) { border: 1px solid var(--iini-border); padding: 6px 10px; text-align: left; vertical-align: top; }
.markdown :deep(th) { background: var(--iini-sunken); }
.click-to-edit { cursor: text; border-radius: 4px; }
.click-to-edit:hover { background: var(--iini-sunken); }
@media (max-width: 520px) {
  .field-row { grid-template-columns: 1fr; gap: 2px; padding: 7px 6px; }
  .section-heading { flex-wrap: wrap; }
}
@media (min-width: 521px) {
  .full-page .field-row { grid-template-columns: 1fr; gap: 2px; }
  .full-page .section-heading { flex-wrap: wrap; }
}
@media (max-width: 900px) {
  .full-page .detail-content { display: flex; }
  .full-page .metadata { border-left: 0; padding-left: 0; }
}
</style>

<style scoped>
.detail-assignee { width: 100%; min-width: 0; flex-basis: auto; }
</style>

<style scoped>
.child-open { display: flex; align-items: center; gap: 16px; flex: 1; min-width: 0; padding: 0; border: 0; background: transparent; color: inherit; font: inherit; text-align: left; cursor: pointer; }
.child-open .grow { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.hint { color: var(--iini-text-muted); font-size: 12px; }
/* 任務清單（`- [ ]`）：勾選框取代項目符號 */
.markdown :deep(li.task-item) { list-style: none; }
.markdown :deep(input.task) { margin: 0 4px 0 -20px; vertical-align: middle; }
.markdown :deep(input.task:not([disabled])) { cursor: pointer; }
</style>
