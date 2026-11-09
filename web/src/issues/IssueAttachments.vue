<script setup lang="ts">
import IssueSectionHeading from './IssueSectionHeading.vue';
import { onBeforeUnmount, ref, watch } from 'vue';
import { NButton, NDropdown, NModal, useMessage } from 'naive-ui';

import { api, apiBlob, apiUpload } from '@/api/client';
import { useAuthStore } from '@/stores/auth';
import { MAX_SIZE, downloadAttachment, openFile, type Attachment } from './attachments';

// refresh：父層按「重新載入」時遞增，跟著重抓
const props = defineProps<{ issueKey: string; refresh?: number }>();
// preview：點圖片（縮圖或檔名）要放大檢視，由父層開 AttachmentViewer
const emit = defineEmits<{ preview: [id: number] }>();
const auth = useAuthStore();
const message = useMessage();

const list = ref<Attachment[]>([]);
const uploading = ref(false);
const pendingDelete = ref<Attachment | null>(null);
const deleting = ref(false);
const fileInput = ref<HTMLInputElement | null>(null);
// 下載要帶 token，所以圖片預覽先 fetch 成 blob 再產生 object URL；換單或卸載時釋放
const thumbs = ref<Record<number, string>>({});
let unmounted = false;

// 後端回的 url 帶 /api 前綴，api 函式會自己補上
function fileType(a: Attachment) {
  const ext = a.filename.includes('.') ? a.filename.split('.').pop()!.toUpperCase() : 'FILE';
  return ext.slice(0, 5);
}

function pathOf(a: Attachment) {
  return a.url.replace(/^\/api/, '');
}

function discardThumb(id: number) {
  const url = thumbs.value[id];
  if (url) URL.revokeObjectURL(url);
  delete thumbs.value[id];
}

function releaseThumbs() {
  Object.values(thumbs.value).forEach((u) => URL.revokeObjectURL(u));
  thumbs.value = {};
}

async function loadThumb(a: Attachment) {
  const key = props.issueKey;
  try {
    const blob = await apiBlob(`${pathOf(a)}?inline=1`);
    // 回來時已換單或面板已關：不放進 thumbs（放了就沒人 revoke）
    if (unmounted || key !== props.issueKey) return;
    thumbs.value[a.id] = URL.createObjectURL(blob);
  } catch {
    // 預覽失敗就只顯示檔名
  }
}

async function load() {
  const key = props.issueKey;
  try {
    const loaded = await api<Attachment[]>('GET', `/issues/${key}/attachments`);
    if (key !== props.issueKey) return;
    releaseThumbs();
    list.value = loaded;
    loaded.filter((a) => a.previewable).forEach(loadThumb);
  } catch (e) {
    message.error((e as Error).message);
  }
}
watch(() => props.issueKey, () => { pendingDelete.value = null; void load(); }, { immediate: true });
watch(() => props.refresh, load);
onBeforeUnmount(() => {
  unmounted = true;
  releaseThumbs();
});

// 一次選多個檔時，中途換單也照樣傳到選檔當下那張工單；換單後回來的結果不放進新單的清單
function onPick(e: Event) {
  const input = e.target as HTMLInputElement;
  const files = [...(input.files ?? [])];
  input.value = '';
  void upload(files);
}

// 拖檔案進附件區上傳（S87）：拖進來時整區畫虛線框。dragenter／dragleave 會在子元素之間反覆觸發，用計數判斷還在不在區內
const dragDepth = ref(0);
const hasFiles = (e: DragEvent) => !!e.dataTransfer?.types.includes('Files');
function onDragEnter(e: DragEvent) {
  if (!auth.canEdit || !hasFiles(e)) return;
  e.preventDefault();
  dragDepth.value++;
}
function onDragOver(e: DragEvent) {
  if (!auth.canEdit || !hasFiles(e)) return;
  e.preventDefault();
  e.dataTransfer!.dropEffect = 'copy';
}
function onDragLeave() {
  if (dragDepth.value > 0) dragDepth.value--;
}
function onDrop(e: DragEvent) {
  dragDepth.value = 0;
  if (!auth.canEdit || !hasFiles(e)) return;
  e.preventDefault();
  if (uploading.value) return message.warning('上一批還在上傳，等一下再拖');
  void upload([...e.dataTransfer!.files]);
}

async function upload(files: File[]) {
  const key = props.issueKey;
  uploading.value = true;
  try {
    for (const f of files) {
      if (f.size > MAX_SIZE) {
        message.error(`${f.name} 超過 20MB，無法上傳`);
        continue;
      }
      try {
        const a = await apiUpload<Attachment>(`/issues/${key}/attachments`, f);
        if (key !== props.issueKey) continue;
        list.value.push(a);
        if (a.previewable) loadThumb(a);
      } catch (err) {
        message.error(`${f.name}：${(err as Error).message}`);
      }
    }
  } finally {
    uploading.value = false;
  }
}

// 點檔名：圖片放大檢視、PDF 開新分頁、其他下載（S87；原本一律下載）
async function open(a: Attachment) {
  if (a.previewable) return emit('preview', a.id);
  try {
    await openFile(a.id, a.filename, a.content_type);
  } catch (e) {
    message.error((e as Error).message);
  }
}
async function download(a: Attachment) {
  try {
    await downloadAttachment(a.id, a.filename);
  } catch (e) {
    message.error((e as Error).message);
  }
}
function actions(a: Attachment) {
  return [{ label: '下載', key: 'download' }, ...(canDelete(a) ? [{ label: '刪除', key: 'delete' }] : [])];
}
function selectAction(key: string, a: Attachment) {
  if (deleting.value) return;
  if (key === 'download') void download(a);
  if (key === 'delete' && canDelete(a)) pendingDelete.value = a;
}
async function confirmDelete() {
  const a = pendingDelete.value;
  if (!a || !canDelete(a) || deleting.value) return;
  deleting.value = true;
  try {
    if (await remove(a)) pendingDelete.value = null;
  } finally {
    deleting.value = false;
  }
}

async function remove(a: Attachment) {
  const issueKey = props.issueKey;
  try {
    await api('DELETE', pathOf(a));
    if (props.issueKey !== issueKey) return true;
    list.value = list.value.filter((x) => x.id !== a.id);
    if (thumbs.value[a.id]) {
      URL.revokeObjectURL(thumbs.value[a.id]!);
      delete thumbs.value[a.id];
    }
    return true;
  } catch (e) {
    message.error((e as Error).message);
    return false;
  }
}

// 上傳者或 admin 能刪（使用者決定）
const canDelete = (a: Attachment) =>
  auth.canEdit && (auth.isAdmin || (a.uploader_id !== null && a.uploader_id === auth.user?.id));
function size(n: number) {
  if (n < 1024) return `${n} B`;
  if (n < 1 << 20) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / (1 << 20)).toFixed(1)} MB`;
}
</script>

<template>
  <section
    class="attachments"
    :class="{ dropping: dragDepth > 0 }"
    data-testid="attachments"
    @dragenter="onDragEnter"
    @dragover="onDragOver"
    @dragleave="onDragLeave"
    @drop="onDrop"
  >
    <issue-section-heading title="附件" :count="list.length">
      <template #action>
        <n-button v-if="auth.canEdit" size="tiny" quaternary :loading="uploading" :disabled="uploading" @click="fileInput?.click()">＋ 上傳</n-button>
      </template>
    </issue-section-heading>
    <input ref="fileInput" type="file" multiple hidden data-testid="attachment-input" @change="onPick" />
    <div v-for="a in list" :key="a.id" class="item" :data-attachment="a.id">
      <button v-if="thumbs[a.id]" type="button" class="thumb-button" :aria-label="`放大檢視 ${a.filename}`" @click="open(a)">
        <img :src="thumbs[a.id]" :alt="a.filename" class="thumb" @error="discardThumb(a.id)" />
      </button>
      <span v-if="!thumbs[a.id]" class="file-icon" aria-hidden="true">
        <svg v-if="a.previewable" viewBox="0 0 32 38" fill="none"><rect x="3" y="5" width="26" height="28" rx="3" stroke="currentColor"/><circle cx="12" cy="14" r="3" stroke="currentColor"/><path d="m5 29 8-9 5 5 4-5 5 9" stroke="currentColor" stroke-linejoin="round"/></svg>
        <svg v-else viewBox="0 0 32 38" fill="none"><path d="M6 1h13l9 9v26H6z" fill="currentColor" fill-opacity=".06" stroke="currentColor"/><path d="M19 1v9h9" stroke="currentColor"/></svg>
        <span v-if="!a.previewable">{{ fileType(a) }}</span>
      </span>
      <div class="file-info">
        <a class="name" href="#" :title="a.filename" @click.prevent="open(a)">{{ a.filename }}</a>
        <span class="muted">{{ fileType(a) }} · {{ size(a.size) }}</span>
      </div>
      <n-dropdown trigger="click" :options="actions(a)" @select="key => selectAction(key, a)">
        <n-button size="small" quaternary class="more-button" :aria-label="`${a.filename} 的更多操作`">⋯</n-button>
      </n-dropdown>
    </div>
    <div v-if="auth.canEdit && !list.length" class="drop-hint">把檔案拖到這裡上傳</div>
    <div v-if="dragDepth > 0" class="drop-overlay">放開即可上傳</div>
  </section>
  <n-modal :show="pendingDelete !== null" preset="card" title="刪除附件" size="small" :bordered="false" :mask-closable="!deleting" :closable="!deleting" :close-on-esc="!deleting" style="width: 420px; max-width: calc(100vw - 32px)" @update:show="show => { if (!show && !deleting) pendingDelete = null; }">
    <p class="delete-filename">{{ pendingDelete?.filename }}</p>
    <p class="delete-note">確定刪除此附件？刪除後無法復原。</p>
    <template #footer>
      <div class="delete-actions">
        <n-button size="small" :disabled="deleting" @click="pendingDelete = null">取消</n-button>
        <n-button size="small" type="error" :loading="deleting" @click="confirmDelete">刪除附件</n-button>
      </div>
    </template>
  </n-modal>
</template>

<style scoped>
.delete-filename { margin: 0 0 8px; color: var(--iini-text); overflow-wrap: anywhere; }
.delete-note { margin: 0; color: var(--iini-text-muted); font-size: 13px; }
.delete-actions { display: flex; justify-content: flex-end; gap: 8px; }
.attachments { position: relative; border-radius: 6px; }
/* 拖檔案進來時：虛線框加提示，蓋在附件區上面（pointer-events: none，不然 dragleave 會一直觸發） */
.attachments.dropping { outline: 2px dashed var(--iini-accent); outline-offset: 4px; }
.drop-overlay {
  position: absolute;
  inset: -4px;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 6px;
  background: color-mix(in srgb, var(--iini-card) 85%, transparent);
  color: var(--iini-accent);
  font-weight: 500;
  pointer-events: none;
}
.drop-hint { padding: 6px 0; color: var(--iini-text-muted); font-size: 12px; }
.thumb-button { display: flex; align-items: center; justify-content: center; width: 40px; height: 44px; flex: none; padding: 0; border: 0; background: none; cursor: zoom-in; line-height: 0; }
.thumb-button:focus-visible { outline: 2px solid var(--iini-accent); outline-offset: 2px; border-radius: 4px; }
h4 {
  margin: 0;
}
.item {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 4px 12px;
  border-radius: 6px;
  min-width: 0;
}

.item:hover, .item:focus-within { background: var(--iini-sunken); }
.file-icon { position: relative; width: 40px; height: 44px; flex: none; color: var(--iini-text-muted); }
.file-icon svg { height: 38px; width: 32px; margin-left: 4px; }
.file-icon span { position: absolute; left: 0; right: 0; top: 19px; text-align: center; font-size: 9px; font-weight: 600; letter-spacing: .3px; color: var(--iini-text); }
.more-button { flex: none; font-size: 20px; }
.file-info { display: flex; flex-direction: column; gap: 3px; min-width: 0; flex: 1; }
.thumb {
  width: 32px;
  height: 38px;
  object-fit: contain;
  background-color: var(--iini-card);
  background-image: linear-gradient(45deg, var(--iini-sunken) 25%, transparent 25%, transparent 75%, var(--iini-sunken) 75%), linear-gradient(45deg, var(--iini-sunken) 25%, transparent 25%, transparent 75%, var(--iini-sunken) 75%);
  background-size: 10px 10px;
  background-position: 0 0, 5px 5px;
  border-radius: 4px;
  border: 1px solid var(--iini-border);
}
.name {
  cursor: pointer;
  color: var(--iini-text);
  text-decoration: none;
  font-size: 13px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.name:hover { color: var(--iini-accent); }
.name:focus-visible { outline: 2px solid var(--iini-accent); outline-offset: 2px; border-radius: 2px; }
.muted {
  color: var(--iini-text-muted);
  font-size: 12px;
}
</style>
