<script setup lang="ts">
// 績效附件區（S151）：「一、工作績效」與「三、困難、自評與發展方向」各放一個，掛在區塊底下（不是逐列）。
// base 是附件 API 前綴（自己的 /reviews/me/:year、管理員看別人的 /reviews/admin/:userId/:year）；null 代表這一年還沒存過，沒有東西可列。
// editable 時能上傳（按鈕或拖檔案進來）、刪除；base 是 null 時上傳會先呼叫 beforeUpload（頁面存草稿），回 false 就不傳。
// 下載要帶 token：圖片抓成 blob 當縮圖、點了放大；PDF 開新分頁；其他下載（共用 issues/attachments.ts）。
import { nextTick, onBeforeUnmount, ref, watch } from 'vue';
import { NButton, NModal, useMessage } from 'naive-ui';
import { apiBlob } from '@/api/client';
import {
  deleteReviewAttachment, listReviewAttachments, reviewAttachmentPath, uploadReviewAttachment,
  type AttachmentSection, type ReviewAttachment
} from '@/api/reviews';
import { MAX_SIZE, downloadFrom, isPdf, openPdfFrom } from '@/issues/attachments';

const props = defineProps<{ base: string | null; section: AttachmentSection; editable?: boolean; beforeUpload?: () => Promise<boolean> }>();
const message = useMessage();

const list = ref<ReviewAttachment[]>([]);
const thumbs = ref<Record<number, string>>({});
const uploading = ref(false);
const pendingDelete = ref<ReviewAttachment | null>(null);
const deleting = ref(false);
const preview = ref<ReviewAttachment | null>(null);
const fileInput = ref<HTMLInputElement | null>(null);
let seq = 0;

function releaseThumbs() {
  Object.values(thumbs.value).forEach(u => URL.revokeObjectURL(u));
  thumbs.value = {};
}

async function loadThumb(base: string, a: ReviewAttachment, request: number) {
  try {
    const url = URL.createObjectURL(await apiBlob(`${reviewAttachmentPath(base, a.id)}?inline=1`));
    // 回來時已換年度／換人或已卸載：不放進 thumbs（放了就沒人 revoke）
    if (request !== seq) return URL.revokeObjectURL(url);
    thumbs.value[a.id] = url;
  } catch {
    // 縮圖抓不到就只顯示檔名
  }
}

async function load() {
  const request = ++seq;
  releaseThumbs();
  list.value = [];
  // 換年度／換人時關掉預覽與刪除確認：縮圖已釋放，刪除也會拿新的 base 配舊 id
  preview.value = null;
  pendingDelete.value = null;
  const base = props.base;
  if (!base) return;
  try {
    const all = await listReviewAttachments(base);
    if (request !== seq) return;
    list.value = all.filter(a => a.section === props.section);
    list.value.filter(a => a.previewable).forEach(a => loadThumb(base, a, request));
  } catch (e) {
    if (request === seq) message.error((e as Error).message);
  }
}
watch(() => props.base, load, { immediate: true });
onBeforeUnmount(() => {
  seq++;
  releaseThumbs();
});

function onPick(e: Event) {
  const input = e.target as HTMLInputElement;
  const files = [...(input.files ?? [])];
  input.value = '';
  void upload(files);
}

// 拖檔案進來上傳（跟工單附件區一樣）：dragenter／dragleave 會在子元素之間反覆觸發，用計數判斷還在不在區內
const dragDepth = ref(0);
const hasFiles = (e: DragEvent) => !!e.dataTransfer?.types.includes('Files');
function onDragEnter(e: DragEvent) {
  if (!props.editable || !hasFiles(e)) return;
  e.preventDefault();
  dragDepth.value++;
}
function onDragOver(e: DragEvent) {
  if (!props.editable || !hasFiles(e)) return;
  e.preventDefault();
  e.dataTransfer!.dropEffect = 'copy';
}
function onDragLeave() {
  if (dragDepth.value > 0) dragDepth.value--;
}
function onDrop(e: DragEvent) {
  dragDepth.value = 0;
  if (!props.editable || !hasFiles(e)) return;
  e.preventDefault();
  if (uploading.value) return message.warning('上一批還在上傳，等一下再拖');
  void upload([...e.dataTransfer!.files]);
}

async function upload(files: File[]) {
  if (!files.length) return;
  uploading.value = true;
  // 這一年還沒存過：先存草稿（後端要有那份自評才收附件）。base 要等父層重新渲染才會換，等一個 tick；
  // 那時 watch 已在重抓清單，傳完再整個重抓一次，免得清單被較早的那次結果蓋掉
  const creating = !props.base;
  try {
    if (creating) {
      if (!props.beforeUpload || !(await props.beforeUpload())) return;
      await nextTick();
    }
    const base = props.base;
    if (!base) return;
    const request = seq;
    for (const f of files) {
      if (f.size > MAX_SIZE) {
        message.error(`${f.name} 超過 20MB，無法上傳`);
        continue;
      }
      try {
        const a = await uploadReviewAttachment(base, props.section, f);
        if (creating || base !== props.base || request !== seq) continue;
        list.value.push(a);
        if (a.previewable) void loadThumb(base, a, request);
      } catch (err) {
        message.error(`${f.name}：${(err as Error).message}`);
      }
    }
    if (creating && base === props.base) await load();
  } finally {
    uploading.value = false;
  }
}

async function open(a: ReviewAttachment) {
  if (a.previewable && thumbs.value[a.id]) {
    preview.value = a;
    return;
  }
  const path = reviewAttachmentPath(props.base!, a.id);
  try {
    await (isPdf(a.filename, a.content_type) ? openPdfFrom(path, a.filename) : downloadFrom(path, a.filename));
  } catch (e) {
    message.error((e as Error).message);
  }
}

async function confirmDelete() {
  const a = pendingDelete.value;
  const base = props.base;
  if (!a || !base || deleting.value) return;
  deleting.value = true;
  try {
    await deleteReviewAttachment(base, a.id);
    list.value = list.value.filter(x => x.id !== a.id);
    const url = thumbs.value[a.id];
    if (url) URL.revokeObjectURL(url);
    delete thumbs.value[a.id];
    pendingDelete.value = null;
  } catch (e) {
    message.error((e as Error).message);
  } finally {
    deleting.value = false;
  }
}

function fileType(a: ReviewAttachment) {
  return (a.filename.includes('.') ? a.filename.split('.').pop()!.toUpperCase() : 'FILE').slice(0, 5);
}
function size(n: number) {
  if (n < 1024) return `${n} B`;
  if (n < 1 << 20) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / (1 << 20)).toFixed(1)} MB`;
}
</script>

<template>
  <div
    class="ra-files"
    :class="{ dropping: dragDepth > 0 }"
    :data-testid="`review-files-${section}`"
    @dragenter="onDragEnter"
    @dragover="onDragOver"
    @dragleave="onDragLeave"
    @drop="onDrop"
  >
    <div class="ra-files-head">
      <span>附件<template v-if="list.length">（{{ list.length }}）</template></span>
      <n-button v-if="editable" size="tiny" quaternary :loading="uploading" :disabled="uploading" :data-testid="`review-files-upload-${section}`" @click="fileInput?.click()">＋ 上傳圖片或檔案</n-button>
      <span v-if="editable" class="ra-files-hint">也可以把檔案拖進來，單檔 20MB 以內</span>
    </div>
    <input ref="fileInput" type="file" multiple hidden :data-testid="`review-files-input-${section}`" @change="onPick" />
    <div v-if="list.length" class="ra-files-list">
      <div v-for="a in list" :key="a.id" class="ra-file" :data-file="a.filename">
        <button type="button" class="ra-file-thumb" :aria-label="`打開 ${a.filename}`" @click="open(a)">
          <img v-if="thumbs[a.id]" :src="thumbs[a.id]" :alt="a.filename" />
          <span v-else>{{ fileType(a) }}</span>
        </button>
        <div class="ra-file-info">
          <a href="#" class="ra-file-name" :title="a.filename" @click.prevent="open(a)">{{ a.filename }}</a>
          <span class="ra-file-size">{{ size(a.size) }}</span>
        </div>
        <n-button v-if="editable" size="tiny" quaternary :aria-label="`刪除 ${a.filename}`" @click="pendingDelete = a">刪除</n-button>
      </div>
    </div>
    <div v-else class="ra-files-empty">{{ editable ? '還沒有附件' : '沒有附件' }}</div>
    <div v-if="dragDepth > 0" class="ra-files-drop">放開即可上傳</div>
  </div>

  <n-modal :show="preview !== null" preset="card" :title="preview?.filename" :bordered="false" style="width: auto; max-width: calc(100vw - 32px)" @update:show="(v: boolean) => { if (!v) preview = null; }">
    <img v-if="preview && thumbs[preview.id]" :src="thumbs[preview.id]" :alt="preview.filename" class="ra-preview" />
  </n-modal>
  <n-modal :show="pendingDelete !== null" preset="card" title="刪除附件" size="small" :bordered="false" :mask-closable="!deleting" :closable="!deleting" style="width: 420px; max-width: calc(100vw - 32px)" @update:show="(v: boolean) => { if (!v && !deleting) pendingDelete = null; }">
    <p class="ra-delete-name">{{ pendingDelete?.filename }}</p>
    <p class="ra-files-hint">確定刪除此附件？刪除後無法復原。</p>
    <template #footer>
      <div class="ra-delete-actions">
        <n-button size="small" :disabled="deleting" @click="pendingDelete = null">取消</n-button>
        <n-button size="small" type="error" :loading="deleting" @click="confirmDelete">刪除附件</n-button>
      </div>
    </template>
  </n-modal>
</template>

<style scoped>
.ra-files { position: relative; margin-top: 10px; padding: 8px 10px; border: 1px dashed var(--iini-border); border-radius: 6px; }
.ra-files.dropping { outline: 2px dashed var(--iini-accent); outline-offset: 2px; }
.ra-files-head { display: flex; align-items: center; gap: 8px; font-size: 13px; font-weight: 600; color: var(--iini-text-strong); }
.ra-files-hint { font-size: 12px; font-weight: normal; color: var(--iini-text-muted); }
.ra-files-empty { padding: 4px 0; font-size: 12px; color: var(--iini-text-muted); }
.ra-files-list { display: grid; grid-template-columns: repeat(auto-fill, minmax(220px, 1fr)); gap: 6px; margin-top: 6px; }
.ra-file { display: flex; align-items: center; gap: 8px; min-width: 0; padding: 4px; border-radius: 6px; }
.ra-file:hover, .ra-file:focus-within { background: var(--iini-sunken); }
.ra-file-thumb {
  display: flex; align-items: center; justify-content: center; flex: none; width: 40px; height: 40px; padding: 0;
  border: 1px solid var(--iini-border); border-radius: 4px; background: var(--iini-card); cursor: pointer;
  font-size: 10px; font-weight: 600; color: var(--iini-text-muted); overflow: hidden;
}
.ra-file-thumb img { width: 100%; height: 100%; object-fit: cover; }
.ra-file-thumb:focus-visible { outline: 2px solid var(--iini-accent); outline-offset: 2px; }
.ra-file-info { display: flex; flex-direction: column; gap: 2px; min-width: 0; flex: 1; }
.ra-file-name { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 13px; color: var(--iini-text); text-decoration: none; }
.ra-file-name:hover { color: var(--iini-accent); }
.ra-file-size { font-size: 12px; color: var(--iini-text-muted); }
.ra-files-drop {
  position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; border-radius: 6px;
  background: color-mix(in srgb, var(--iini-card) 85%, transparent); color: var(--iini-accent); font-weight: 500; pointer-events: none;
}
.ra-preview { display: block; max-width: min(1000px, calc(100vw - 80px)); max-height: calc(100vh - 160px); margin: 0 auto; object-fit: contain; }
.ra-delete-name { margin: 0 0 8px; overflow-wrap: anywhere; }
.ra-delete-actions { display: flex; justify-content: flex-end; gap: 8px; }
</style>
