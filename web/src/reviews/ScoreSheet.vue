<script setup lang="ts">
// OEMI 考核表（S150，取代 RatingTable）：使用者要像考核表一樣一列一項。
//   一、工作績效：成員自己列考核內容（寫做了什麼、成果或數據），每列後面自評；成員編輯時可按 ＋ 新增、可刪除；
//     每列可上傳多張圖片（縮圖點了放大、可單獨替換或移除，刪除該列時連圖片一起刪除）
//   二、核心職能：固定三項；最後一列整體評分
// 給了 manager 就多「主管評核」「主管意見」兩欄（主管意見就是 Rating.evidence）；
// editable 指哪一邊能改（'self'／'manager'），改動用 update:self／update:manager 回傳整份。
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue';
import { NButton, NInput, NModal, NSelect, useMessage } from 'naive-ui';
import { apiBlob } from '@/api/client';
import {
  deleteReviewAttachment, reviewAttachmentPath, uploadReviewAttachment,
  type OemiGrade, type Rating, type RatingKey, type Ratings, type ReviewSelf, type WorkItem
} from '@/api/reviews';
import { MAX_SIZE } from '@/issues/attachments';
import OemiTag from './OemiTag.vue';
import { CORE_ITEMS, OEMI_GRADES, OEMI_META } from './review';

const IMAGE_TYPES = ['image/png', 'image/jpeg', 'image/gif', 'image/webp'];

const props = defineProps<{
  self: ReviewSelf;
  manager?: Ratings | null;
  editable?: 'self' | 'manager' | null;
  base?: string | null;
  beforeUpload?: () => Promise<boolean>;
}>();
const emit = defineEmits<{
  'update:self': [ReviewSelf];
  'update:manager': [Ratings];
  persist: [];
}>();

const message = useMessage();
const options = [{ label: '未評', value: '' }, ...OEMI_GRADES.map(g => ({ label: `${g} ${OEMI_META[g].label}`, value: g }))];
const fixedRows: { key: RatingKey; label: string }[] = [...CORE_ITEMS, { key: 'overall', label: '整體評分' }];
// 段落標題列橫跨整張表：自評三欄＋主管兩欄或成員編輯時的刪除欄
const sectionSpan = computed(() => {
  if (props.manager) return 5;
  return props.editable === 'self' ? 4 : 3;
});

const thumbs = ref<Record<number, string>>({});
const loadingIds = new Set<number>();
const uploadingRow = ref<number | null>(null);
const busy = ref(false);
const previewId = ref<number | null>(null);
const uploadInput = ref<HTMLInputElement | null>(null);
const replaceInput = ref<HTMLInputElement | null>(null);
const targetRow = ref<number>(0);
const replaceTarget = ref<{ row: number; id: number } | null>(null);
let seq = 0;

function releaseThumbs() {
  Object.values(thumbs.value).forEach(u => URL.revokeObjectURL(u));
  thumbs.value = {};
  loadingIds.clear();
}

async function loadThumb(base: string, id: number, request: number) {
  if (thumbs.value[id] || loadingIds.has(id)) return;
  loadingIds.add(id);
  try {
    const url = URL.createObjectURL(await apiBlob(`${reviewAttachmentPath(base, id)}?inline=1`));
    if (request !== seq) {
      URL.revokeObjectURL(url);
      return;
    }
    thumbs.value[id] = url;
  } catch {
    // 縮圖抓不到時維持顯示預設字樣
  } finally {
    loadingIds.delete(id);
  }
}

function syncThumbs() {
  const base = props.base;
  if (!base) return;
  const request = seq;
  for (const it of props.self.items) {
    for (const id of it.images ?? []) {
      void loadThumb(base, id, request);
    }
  }
}

watch(
  () => props.base,
  () => {
    seq++;
    previewId.value = null;
    releaseThumbs();
    syncThumbs();
  },
  { immediate: true }
);
watch(() => props.self.items, syncThumbs, { deep: true });
onBeforeUnmount(() => {
  seq++;
  releaseThumbs();
});

function setItem(i: number, patch: Partial<WorkItem>) {
  emit(
    'update:self',
    {
      ...props.self,
      items: props.self.items.map((it, j) => {
        if (j !== i) return it;
        const next: WorkItem = { ...it, ...patch };
        if (!next.images?.length) delete next.images;
        return next;
      })
    }
  );
}
function addItem() {
  emit('update:self', { ...props.self, items: [...props.self.items, { content: '', grade: '' }] });
}
function canRemoveItem(it: WorkItem): boolean {
  return props.self.items.length > 1 || !!(it.content || it.grade || it.images?.length);
}
async function removeItem(i: number) {
  if (busy.value) return;
  const item = props.self.items[i];
  if (!item) return;
  const ids = [...(item.images ?? [])];
  busy.value = true;
  try {
    if (props.base && ids.length) {
      for (const id of ids) {
        try {
          await deleteReviewAttachment(props.base, id);
        } catch {
          // 後端存檔時 cleanOrphanItems 也會清理
        }
        const u = thumbs.value[id];
        if (u) URL.revokeObjectURL(u);
        delete thumbs.value[id];
      }
    }
    const nextItems =
      props.self.items.length > 1
        ? props.self.items.filter((_, j) => j !== i)
        : [{ content: '', grade: '' as OemiGrade }];
    emit('update:self', { ...props.self, items: nextItems });
    if (ids.length) {
      await nextTick();
      emit('persist');
    }
  } finally {
    busy.value = false;
  }
}

function checkImageFile(f: File): boolean {
  if (f.type && !IMAGE_TYPES.includes(f.type)) {
    message.error(`${f.name} 只能上傳 PNG、JPEG、GIF、WebP 圖片`);
    return false;
  }
  if (f.size > MAX_SIZE) {
    message.error(`${f.name} 超過 20MB，無法上傳`);
    return false;
  }
  return true;
}

async function ensureBase(): Promise<string | null> {
  if (props.base) return props.base;
  if (!props.beforeUpload) return null;
  const snapshot = props.self.items.map(it => ({ ...it, ...(it.images?.length ? { images: [...it.images] } : {}) }));
  if (!(await props.beforeUpload())) return null;
  await nextTick();
  if (props.self.items.length < snapshot.length) {
    emit('update:self', { ...props.self, items: snapshot });
    await nextTick();
  }
  return props.base ?? null;
}

function triggerUpload(i: number) {
  if (busy.value) return;
  targetRow.value = i;
  uploadInput.value?.click();
}

async function onPickUpload(e: Event) {
  const input = e.target as HTMLInputElement;
  const files = [...(input.files ?? [])].filter(checkImageFile);
  input.value = '';
  if (!files.length) return;
  const rowIdx = targetRow.value;
  uploadingRow.value = rowIdx;
  busy.value = true;
  try {
    const base = await ensureBase();
    if (!base) return;
    const request = seq;
    const added: number[] = [];
    for (const f of files) {
      try {
        const a = await uploadReviewAttachment(base, 'item', f);
        if (request !== seq) continue;
        added.push(a.id);
        void loadThumb(base, a.id, request);
      } catch (err) {
        message.error(`${f.name}：${(err as Error).message}`);
      }
    }
    if (added.length && request === seq) {
      const cur = props.self.items[rowIdx]?.images ?? [];
      setItem(rowIdx, { images: [...cur, ...added] });
      await nextTick();
      emit('persist');
    }
  } finally {
    uploadingRow.value = null;
    busy.value = false;
  }
}

function triggerReplace(row: number, id: number) {
  if (busy.value) return;
  replaceTarget.value = { row, id };
  replaceInput.value?.click();
}

async function onPickReplace(e: Event) {
  const input = e.target as HTMLInputElement;
  const f = input.files?.[0];
  input.value = '';
  const target = replaceTarget.value;
  replaceTarget.value = null;
  if (!f || !target || !checkImageFile(f)) return;
  busy.value = true;
  try {
    const base = await ensureBase();
    if (!base) return;
    const request = seq;
    const a = await uploadReviewAttachment(base, 'item', f);
    if (request !== seq) return;
    void loadThumb(base, a.id, request);
    const cur = props.self.items[target.row]?.images ?? [];
    setItem(target.row, { images: cur.map(x => (x === target.id ? a.id : x)) });
    try {
      await deleteReviewAttachment(base, target.id);
    } catch {
      // 後端存檔時 cleanOrphanItems 也會清理
    }
    const oldUrl = thumbs.value[target.id];
    if (oldUrl) URL.revokeObjectURL(oldUrl);
    delete thumbs.value[target.id];
    await nextTick();
    emit('persist');
  } catch (err) {
    message.error((err as Error).message);
  } finally {
    busy.value = false;
  }
}

async function removeImage(row: number, id: number) {
  if (busy.value) return;
  busy.value = true;
  try {
    if (props.base) {
      await deleteReviewAttachment(props.base, id);
    }
    const u = thumbs.value[id];
    if (u) URL.revokeObjectURL(u);
    delete thumbs.value[id];
    const cur = props.self.items[row]?.images ?? [];
    setItem(row, { images: cur.filter(x => x !== id) });
    await nextTick();
    emit('persist');
  } catch (err) {
    message.error((err as Error).message);
  } finally {
    busy.value = false;
  }
}

function setSelfFixed(key: RatingKey, grade: OemiGrade) {
  emit('update:self', { ...props.self, ratings: { ...props.self.ratings, [key]: { ...props.self.ratings[key], grade } } });
}
// 主管那邊：逐項（照工作績效的順序）或固定項
function managerCell(key: RatingKey | number): Rating {
  const m = props.manager!;
  return typeof key === 'number' ? (m.items?.[key] ?? { grade: '', evidence: '' }) : m[key];
}
function setManager(key: RatingKey | number, patch: Partial<Rating>) {
  const m = props.manager!;
  if (typeof key === 'number') {
    const items = props.self.items.map((_, i) => ({ grade: '' as OemiGrade, evidence: '', ...(m.items?.[i] ?? {}) }));
    items[key] = { ...items[key]!, ...patch };
    emit('update:manager', { ...m, items });
  } else {
    emit('update:manager', { ...m, [key]: { ...m[key], ...patch } });
  }
}
</script>

<template>
  <input ref="uploadInput" type="file" accept="image/png,image/jpeg,image/gif,image/webp" multiple hidden data-testid="score-item-upload-input" @change="onPickUpload" />
  <input ref="replaceInput" type="file" accept="image/png,image/jpeg,image/gif,image/webp" hidden data-testid="score-item-replace-input" @change="onPickReplace" />

  <table class="score-sheet" :class="{ 'with-manager': !!manager }">
    <thead>
      <tr>
        <th class="ss-no">#</th>
        <th>考核內容</th>
        <th class="ss-grade">自評</th>
        <template v-if="manager"><th class="ss-grade">主管評核</th><th class="ss-comment">主管意見</th></template>
        <th v-if="editable === 'self'" class="ss-op" />
      </tr>
    </thead>
    <tbody>
      <tr class="ss-section"><td :colspan="sectionSpan">一、工作績效 <span class="ss-hint">（每項寫做了什麼、成果或數據）</span></td></tr>
      <tr v-if="!self.items.length" class="ss-empty"><td :colspan="sectionSpan">沒有列工作績效</td></tr>
      <tr v-for="(it, i) in self.items" :key="`i${i}`" :data-testid="`score-item-${i}`">
        <td class="ss-no">{{ i + 1 }}</td>
        <td>
          <n-input v-if="editable === 'self'" size="small" type="textarea" :autosize="{ minRows: 1, maxRows: 5 }" placeholder="例如：部署追蹤上線，提前一週" :value="it.content" @update:value="(v: string) => setItem(i, { content: v })" />
          <span v-else class="ss-text">{{ it.content || '—' }}</span>
          <div v-if="editable === 'self' || it.images?.length" class="ss-item-images">
            <div v-for="imgId in it.images ?? []" :key="imgId" class="ss-item-img" :data-testid="`score-item-${i}-img-${imgId}`">
              <button type="button" class="ss-img-thumb" aria-label="放大檢視圖片" @click=" thumbs[imgId] && (previewId = imgId)">
                <img v-if="thumbs[imgId]" :src="thumbs[imgId]" alt="工作績效圖片" />
                <span v-else>圖片</span>
              </button>
              <div v-if="editable === 'self'" class="ss-img-actions">
                <n-button size="tiny" quaternary :disabled="busy" :data-testid="`score-item-${i}-replace-${imgId}`" @click="triggerReplace(i, imgId)">替換</n-button>
                <n-button size="tiny" quaternary :disabled="busy" :data-testid="`score-item-${i}-remove-${imgId}`" @click="removeImage(i, imgId)">移除</n-button>
              </div>
            </div>
            <n-button v-if="editable === 'self'" size="tiny" dashed :loading="uploadingRow === i" :disabled="busy" :data-testid="`score-item-${i}-upload`" @click="triggerUpload(i)">＋ 上傳圖片</n-button>
          </div>
        </td>
        <td>
          <n-select v-if="editable === 'self'" size="small" :options="options" :value="it.grade" @update:value="(v: OemiGrade) => setItem(i, { grade: v })" />
          <oemi-tag v-else :grade="it.grade" />
        </td>
        <template v-if="manager">
          <td>
            <n-select v-if="editable === 'manager'" size="small" :options="options" :value="managerCell(i).grade" @update:value="(v: OemiGrade) => setManager(i, { grade: v })" />
            <oemi-tag v-else :grade="managerCell(i).grade" />
          </td>
          <td>
            <n-input v-if="editable === 'manager'" size="small" type="textarea" :autosize="{ minRows: 1, maxRows: 5 }" placeholder="主管意見" :value="managerCell(i).evidence" @update:value="(v: string) => setManager(i, { evidence: v })" />
            <span v-else class="ss-text">{{ managerCell(i).evidence || '—' }}</span>
          </td>
        </template>
        <td v-if="editable === 'self'" class="ss-op"><n-button size="tiny" quaternary :disabled="busy || !canRemoveItem(it)" :data-testid="`score-item-${i}-delete`" @click="removeItem(i)">刪除</n-button></td>
      </tr>
      <tr v-if="editable === 'self'" class="ss-add-row">
        <td :colspan="4"><n-button size="small" dashed data-testid="score-add-item" @click="addItem">＋ 新增項目</n-button></td>
      </tr>
      <tr class="ss-section"><td :colspan="sectionSpan">二、核心職能</td></tr>
      <tr v-for="row in fixedRows" :key="row.key" :class="{ 'ss-overall': row.key === 'overall' }" :data-testid="`score-${row.key}`">
        <td class="ss-no" />
        <td>{{ row.label }}</td>
        <td>
          <n-select v-if="editable === 'self'" size="small" :options="options" :value="self.ratings[row.key].grade" @update:value="(v: OemiGrade) => setSelfFixed(row.key, v)" />
          <oemi-tag v-else :grade="self.ratings[row.key].grade" />
        </td>
        <template v-if="manager">
          <td>
            <n-select v-if="editable === 'manager'" size="small" :options="options" :value="managerCell(row.key).grade" @update:value="(v: OemiGrade) => setManager(row.key, { grade: v })" />
            <oemi-tag v-else :grade="managerCell(row.key).grade" />
          </td>
          <td>
            <n-input v-if="editable === 'manager'" size="small" type="textarea" :autosize="{ minRows: 1, maxRows: 5 }" placeholder="主管意見" :value="managerCell(row.key).evidence" @update:value="(v: string) => setManager(row.key, { evidence: v })" />
            <span v-else class="ss-text">{{ managerCell(row.key).evidence || '—' }}</span>
          </td>
        </template>
        <td v-if="editable === 'self'" class="ss-op" />
      </tr>
    </tbody>
  </table>

  <n-modal :show="previewId !== null" preset="card" title="圖片預覽" :bordered="false" style="width: auto; max-width: calc(100vw - 32px)" @update:show="(v: boolean) => { if (!v) previewId = null; }">
    <img v-if="previewId && thumbs[previewId]" :src="thumbs[previewId]" alt="工作績效圖片預覽" class="ss-preview" />
  </n-modal>
</template>

<style scoped>
.score-sheet { width: 100%; border-collapse: collapse; font-size: 13px; }
.score-sheet th, .score-sheet td { border: 1px solid var(--iini-border); padding: 6px 8px; text-align: left; vertical-align: middle; }
.score-sheet th { background: var(--iini-sunken); font-weight: 600; }
.ss-no { width: 36px; text-align: center !important; color: var(--iini-text-muted); }
.ss-grade { width: 150px; }
.ss-comment { width: 28%; }
.ss-op { width: 56px; }
.ss-section td { background: var(--iini-sunken); font-weight: 600; color: var(--iini-text-strong); }
.ss-hint { font-weight: normal; font-size: 12px; color: var(--iini-text-muted); }
.ss-overall td { font-weight: 600; }
.ss-text { white-space: pre-wrap; color: var(--iini-text-strong); }
.ss-add-row td { border-style: dashed; }
.ss-empty td { color: var(--iini-text-muted); }
.ss-item-images { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; margin-top: 6px; }
.ss-item-img { display: flex; align-items: center; gap: 4px; padding: 2px 4px; border: 1px solid var(--iini-border); border-radius: 4px; background: var(--iini-sunken); }
.ss-img-thumb {
  display: flex; align-items: center; justify-content: center; width: 44px; height: 44px; padding: 0;
  border: 1px solid var(--iini-border); border-radius: 4px; background: var(--iini-card); cursor: pointer;
  font-size: 11px; color: var(--iini-text-muted); overflow: hidden;
}
.ss-img-thumb img { width: 100%; height: 100%; object-fit: cover; }
.ss-img-thumb:focus-visible { outline: 2px solid var(--iini-accent); outline-offset: 2px; }
.ss-img-actions { display: flex; flex-direction: column; gap: 2px; }
.ss-preview { display: block; max-width: min(1000px, calc(100vw - 80px)); max-height: calc(100vh - 160px); margin: 0 auto; object-fit: contain; }
</style>
