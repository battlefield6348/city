<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { NButton, NPopconfirm, NSpace, useMessage } from 'naive-ui';

import { api } from '@/api/client';
import { copyText } from '@/clipboard';
import MarkdownPreview from '@/issues/MarkdownPreview.vue';
import MentionInput from '@/issues/MentionInput.vue';
import { keepFocus, leftEditor, togglePreview } from '@/issues/blurSave';
import { clickedTask, renderMarkdown, toggleTask } from '@/issues/markdown';
import { handleAttachmentClick } from '@/issues/attachments';
import { useAttachmentImages } from '@/issues/attachmentImages';
import { useAttachmentInsert } from '@/issues/useAttachmentInsert';
import { useAuthStore } from '@/stores/auth';
import { usePeopleStore } from '@/stores/people';

interface Comment {
  id: number;
  author_id: number | null;
  body: string;
  created_at: string;
  updated_at: string;
}

// refresh：父層按「重新載入」時遞增，跟著重抓
const props = defineProps<{ issueKey: string; refresh?: number }>();
// uploaded：貼上、拖進留言的檔案已上傳成附件（附件區要重抓）；preview：點了留言裡的附件圖片
const emit = defineEmits<{ uploaded: []; preview: [id: number] }>();
const auth = useAuthStore();
const people = usePeopleStore();
const message = useMessage();

const comments = ref<Comment[]>([]);
const draft = ref('');
const posting = ref(false);
// 正在編輯的留言 id 與草稿；存檔失敗時保留草稿
const editingId = ref<number | null>(null);
const editDraft = ref('');
// 新留言、改留言各自的「預覽」切換
const draftPreview = ref(false);
const editPreview = ref(false);

async function load() {
  const key = props.issueKey;
  try {
    const list = await api<Comment[]>('GET', `/issues/${key}/comments`);
    if (key === props.issueKey) {
      comments.value = list;
      focusLinked();
    }
  } catch (e) {
    message.error((e as Error).message);
  }
}
watch(
  () => props.issueKey,
  () => {
    draft.value = '';
    draftPreview.value = false;
    editingId.value = null;
    load();
  },
  { immediate: true }
);
// 重新載入時保留正在打的留言與編輯中的草稿
watch(() => props.refresh, load);

async function post() {
  // Ctrl+Enter 繞過按鈕的停用：送出中、上傳中（佔位文字還在）都不送
  if (!draft.value.trim() || posting.value || uploading.value > 0) return;
  const key = props.issueKey;
  posting.value = true;
  try {
    const c = await api<Comment>('POST', `/issues/${key}/comments`, { body: draft.value });
    // 送出後已換到別張工單：留言已存在原本那張，不放進新單的留言串
    if (key !== props.issueKey) return;
    comments.value.push(c);
    draft.value = '';
    draftPreview.value = false;
  } catch (e) {
    message.error((e as Error).message);
  } finally {
    posting.value = false;
  }
}

async function startEdit(c: Comment) {
  // 改 A 時直接按 B 的「編輯」：A 失焦存檔先跑完；失敗就留在 A，草稿不被 B 蓋掉
  if (savingEdit) await savingEdit;
  if (editingId.value !== null) return;
  editingId.value = c.id;
  editDraft.value = c.body;
  editPreview.value = false;
}

// 沒改就直接結束編輯；儲存中不重送（失焦和按「儲存」可能接連觸發）；上傳中不存（佔位文字還在）
// 存的時候又繼續打字的話，回來時草稿跟送出的不一樣，留在編輯（不然新打的字會不見）
let savingEdit: Promise<void> | null = null;
function saveEdit(c: Comment) {
  if (editingId.value !== c.id || savingEdit || uploading.value > 0) return;
  const sent = editDraft.value;
  if (sent === c.body) {
    editingId.value = null;
    return;
  }
  savingEdit = (async () => {
    try {
      Object.assign(c, await api<Comment>('PATCH', `/comments/${c.id}`, { body: sent }));
      if (editingId.value === c.id && editDraft.value === sent) editingId.value = null;
    } catch (e) {
      message.error((e as Error).message);
    } finally {
      savingEdit = null;
    }
  })();
}

// 編輯中的留言失去焦點就存（S241，使用者要求不用捲到下面按儲存）；上傳中、內容清空時不存，留在編輯讓人處理
function onEditBlur(e: FocusEvent, c: Comment) {
  if (leftEditor(e) && editDraft.value.trim()) saveEdit(c);
}

// 自己留言裡的任務清單直接勾；存的時候不收下一個（同描述）
let togglingTask = false;
async function toggleCommentTask(c: Comment, line: number) {
  const next = toggleTask(c.body, line);
  if (togglingTask || next === null) return;
  togglingTask = true;
  try {
    Object.assign(c, await api<Comment>('PATCH', `/comments/${c.id}`, { body: next }));
  } catch (e) {
    message.error((e as Error).message);
  } finally {
    togglingTask = false;
  }
}

async function remove(c: Comment) {
  try {
    await api('DELETE', `/comments/${c.id}`);
    comments.value = comments.value.filter((x) => x.id !== c.id);
  } catch (e) {
    message.error((e as Error).message);
  }
}

// 留言也能貼上、拖進圖片與檔案（S87，跟描述同一套）；上傳中不能送出、存檔
const attach = useAttachmentInsert({
  issueKey: () => props.issueKey,
  onUploaded: () => emit('uploaded'),
  onError: (msg) => message.error(msg)
});
const uploading = attach.uploading;
const draftInput = attach.on(draft);
const editInput = attach.on(editDraft);
// 留言裡的附件圖片用 blob 補上（原本留言沒接、只顯示替代文字）；編輯完回到檢視時 div 是新的，所以 editingId 也要算
const root = ref<HTMLElement | null>(null);
// 上傳中點到別處沒存：傳完時焦點已經不在編輯區就補存
watch(uploading, (n) => {
  const box = root.value?.querySelector('[data-editing]');
  const c = comments.value.find((x) => x.id === editingId.value);
  if (n === 0 && c && box && !box.contains(document.activeElement) && editDraft.value.trim()) saveEdit(c);
});
useAttachmentImages(root, () => `${editingId.value}|${comments.value.map((c) => c.body).join('\u0000')}`);
const html = computed(() => new Map(comments.value.map((c) => [c.id, renderMarkdown(c.body, auth.canEdit && isMine(c))])));
// 自己的留言像描述一樣點了就編輯；點附件、連結、選取文字（要複製）時不進
function onBodyClick(e: MouseEvent, c: Comment) {
  const task = clickedTask(e);
  if (task !== null) return void toggleCommentTask(c, task);
  if (handleAttachmentClick(e, (id) => emit('preview', id), (err) => message.error(err.message))) return;
  if (!auth.canEdit || !isMine(c) || (e.target as HTMLElement).closest('a') || window.getSelection()?.toString()) return;
  startEdit(c);
}

// 留言連結（S245）：?comment=<id> 開工單後捲到那則並標亮
const route = useRoute();
const router = useRouter();
const linkedId = ref<number | null>(null);
function focusLinked() {
  const id = Number(route.query.comment);
  if (!id || !comments.value.some((c) => c.id === id)) return;
  linkedId.value = id;
  void nextTick(() => root.value?.querySelector(`[data-comment="${id}"]`)?.scrollIntoView({ block: 'center' }));
}
watch(() => route.query.comment, focusLinked);
async function copyCommentLink(c: Comment) {
  const href = router.resolve({ name: 'issue-full', params: { key: props.issueKey }, query: { comment: c.id } }).href;
  const url = new URL(href, window.location.origin).href;
  if (await copyText(url)) message.success('已複製留言連結');
  else window.prompt('請複製留言連結', url);
}

// 只有作者能改；本人或 admin 能刪（使用者決定）
const isMine = (c: Comment) => c.author_id !== null && c.author_id === auth.user?.id;
const fmt = (s: string) => new Date(s).toLocaleString('zh-TW', { hour12: false });
</script>

<template>
  <section ref="root" class="comments">
    <h4>留言（{{ comments.length }}）</h4>
    <div v-for="c in comments" :key="c.id" class="comment" :class="{ linked: linkedId === c.id }" :data-comment="c.id">
      <n-space justify="space-between" align="center">
        <span>
          <strong>{{ people.nameOf(c.author_id) }}</strong>
          <span class="muted">{{ fmt(c.created_at) }}<template v-if="c.updated_at !== c.created_at">（已編輯）</template></span>
        </span>
        <n-space v-if="editingId !== c.id" size="small">
          <n-button size="tiny" quaternary @click="copyCommentLink(c)">複製連結</n-button>
          <n-button v-if="auth.canEdit && isMine(c)" size="tiny" quaternary @click="startEdit(c)">編輯</n-button>
          <n-popconfirm v-if="auth.canEdit && (isMine(c) || auth.isAdmin)" @positive-click="remove(c)">
            <template #trigger>
              <n-button size="tiny" quaternary type="error">刪除</n-button>
            </template>
            確定刪除這則留言？刪除後無法救回
          </n-popconfirm>
        </n-space>
      </n-space>
      <div v-if="editingId === c.id" data-editing data-editor @focusout="onEditBlur($event, c)" @mousedown="keepFocus">
        <mention-input v-show="!editPreview" v-model:value="editDraft" autofocus escape v-on="editInput" @submit="saveEdit(c)" @escape="editingId = null" />
        <markdown-preview v-if="editPreview" :source="editDraft" />
        <n-space style="margin-top: 6px" align="center">
          <n-button size="small" type="primary" :disabled="uploading > 0" @click="saveEdit(c)">{{ uploading ? '上傳中…' : '儲存' }}</n-button>
          <n-button size="small" @click="editingId = null">取消</n-button>
          <n-button size="small" quaternary @click="togglePreview($event, editPreview, (v: boolean) => (editPreview = v))">{{ editPreview ? '繼續編輯' : '預覽' }}</n-button>
          <span class="muted">點到別處自動儲存，Esc 取消</span>
        </n-space>
      </div>
      <!-- renderMarkdown 已跳脫原始 HTML -->
      <div v-else class="markdown" :class="{ editable: auth.canEdit && isMine(c) }" @click="onBodyClick($event, c)" v-html="html.get(c.id)" />
    </div>
    <div v-if="auth.canEdit" data-editor>
      <mention-input
        v-show="!draftPreview"
        v-model:value="draft"
        @submit="post"
        placeholder="寫下留言（支援 Markdown、@ 標記人，可直接貼上或拖進圖片、檔案）"
        v-on="draftInput"
      />
      <markdown-preview v-if="draftPreview" :source="draft" />
      <n-space style="margin-top: 6px">
        <n-button size="small" type="primary" :loading="posting" :disabled="!draft.trim() || uploading > 0" @click="post">
          {{ uploading ? '上傳中…' : '送出留言' }}
        </n-button>
        <n-button size="small" quaternary @click="togglePreview($event, draftPreview, (v: boolean) => (draftPreview = v))">{{ draftPreview ? '繼續編輯' : '預覽' }}</n-button>
      </n-space>
    </div>
  </section>
</template>

<style scoped>
.comment {
  background: var(--iini-sunken);
  border-radius: 6px;
  padding: 10px 12px;
  margin-bottom: 10px;
}
.comment.linked {
  outline: 2px solid var(--iini-accent);
}
.markdown.editable {
  cursor: text;
}
.muted {
  color: var(--iini-text-muted);
  font-size: 12px;
  margin-left: 8px;
}
h4 {
  margin: 0 0 8px;
}
/* 留言裡的程式碼區塊（含框線字元畫的表格）太寬時在留言框裡橫向捲動，長網址在框裡換行，不要撐出去 */
.markdown { overflow-wrap: anywhere; min-width: 0; }
.markdown :deep(img) { max-width: 100%; }
.markdown :deep(img[data-attachment]) { cursor: zoom-in; }
/* 表格：瀏覽器預設沒框線，看起來像排版過的文字（2026-12-04 使用者回報）；太寬在表格內橫向捲動，樣式同 ApiDocsView */
.markdown :deep(table) { display: block; max-width: 100%; overflow-x: auto; border-collapse: collapse; margin: 8px 0 16px; }
.markdown :deep(th),
.markdown :deep(td) { border: 1px solid var(--iini-border); padding: 6px 10px; text-align: left; vertical-align: top; }
.markdown :deep(th) { background: var(--iini-sunken); }
.markdown :deep(pre) {
  background: var(--iini-card);
  padding: 8px;
  overflow-x: auto;
}
/* 任務清單（`- [ ]`）：勾選框取代項目符號 */
.markdown :deep(li.task-item) { list-style: none; }
.markdown :deep(input.task) { margin: 0 4px 0 -20px; vertical-align: middle; }
.markdown :deep(input.task:not([disabled])) { cursor: pointer; }
</style>
