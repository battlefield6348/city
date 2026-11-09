<script setup lang="ts">
// 圖片放大檢視（S87，像 Jira）：附件區的縮圖、描述與留言裡的附件圖片點了都開這個。
// 整個畫面暗下來、圖片置中（不超過視窗），左右鍵或兩側按鈕切換同一張工單的其他圖片，Esc、點背景、× 關閉。
// 用 Teleport 放到 body：詳情面板在 n-drawer 裡（有 transform，fixed 會被框在抽屜裡）。
// Esc 在 window 的捕獲階段先攔下（stopImmediatePropagation），不然 n-drawer 也會收到 Esc、連詳情一起關掉。
import { computed, onBeforeUnmount, ref, watch } from 'vue';
import { useMessage } from 'naive-ui';

import { api, apiBlob } from '@/api/client';
import { attachmentPath, downloadAttachment, type Attachment } from './attachments';

const props = defineProps<{ issueKey: string }>();
/** 正在看的附件 id；null 是關著 */
const id = defineModel<number | null>('id', { required: true });
const message = useMessage();

const images = ref<Pick<Attachment, 'id' | 'filename'>[]>([]);
const urls = ref<Record<number, string>>({});
const failed = ref<Record<number, boolean>>({});
const pending = new Set<number>();
let listSeq = 0;

const index = computed(() => images.value.findIndex((a) => a.id === id.value));
const current = computed(() => images.value[index.value] ?? null);

function release() {
  Object.values(urls.value).forEach((u) => URL.revokeObjectURL(u));
  urls.value = {};
  failed.value = {};
  pending.clear();
}

async function load(aid: number) {
  if (urls.value[aid] || pending.has(aid)) return;
  pending.add(aid);
  try {
    const u = URL.createObjectURL(await apiBlob(`${attachmentPath(aid)}?inline=1`));
    // 已關掉或已換單（release 清過 pending）就不要了
    if (!pending.has(aid)) return URL.revokeObjectURL(u);
    urls.value[aid] = u;
  } catch {
    if (pending.has(aid)) failed.value[aid] = true;
  } finally {
    pending.delete(aid);
  }
}

// 打開時抓這張工單的附件清單，只留圖片（切換用）；點到的那張不在清單裡（剛被刪）就只看它自己
watch(
  () => id.value !== null,
  async (open) => {
    if (!open) {
      release();
      images.value = [];
      return;
    }
    const seq = ++listSeq;
    const start = id.value!;
    images.value = [{ id: start, filename: '' }];
    try {
      const list = await api<Attachment[]>('GET', `/issues/${props.issueKey}/attachments`);
      if (seq !== listSeq || id.value === null) return;
      const imgs = list.filter((a) => a.previewable).map(({ id, filename }) => ({ id, filename }));
      images.value = imgs.some((a) => a.id === start) ? imgs : [{ id: start, filename: '' }, ...imgs];
    } catch {
      // 清單抓不到也照樣看點到的這張
    }
  }
);
// 目前這張與前後各一張先載入，切換時不用等
watch([current, images], () => {
  const i = index.value;
  if (i < 0) return;
  for (const j of [i, i + 1, i - 1]) {
    const a = images.value[(j + images.value.length) % images.value.length];
    if (a) void load(a.id);
  }
});
watch(() => props.issueKey, () => (id.value = null));

function step(d: number) {
  const n = images.value.length;
  if (n < 2 || index.value < 0) return;
  id.value = images.value[(index.value + d + n) % n]!.id;
}
function close() {
  id.value = null;
}
async function download() {
  if (!current.value) return;
  try {
    await downloadAttachment(current.value.id, current.value.filename || `attachment-${current.value.id}`);
  } catch (e) {
    message.error((e as Error).message);
  }
}

function onKey(e: KeyboardEvent) {
  if (id.value === null) return;
  if (e.key === 'Escape') close();
  else if (e.key === 'ArrowLeft') step(-1);
  else if (e.key === 'ArrowRight') step(1);
  else return;
  e.preventDefault();
  e.stopImmediatePropagation();
}
window.addEventListener('keydown', onKey, true);
onBeforeUnmount(() => {
  window.removeEventListener('keydown', onKey, true);
  release();
});
</script>

<template>
  <teleport to="body">
    <div v-if="id !== null" class="viewer" role="dialog" aria-modal="true" aria-label="圖片檢視" data-testid="attachment-viewer" @click.self="close">
      <div class="bar">
        <span class="name">{{ current?.filename }}</span>
        <span v-if="images.length > 1" class="count">{{ index + 1 }} / {{ images.length }}</span>
        <span class="spacer" />
        <button type="button" class="tool" @click="download">下載</button>
        <button type="button" class="tool" aria-label="關閉（Esc）" @click="close">✕</button>
      </div>
      <button v-if="images.length > 1" type="button" class="nav prev" aria-label="上一張（←）" @click="step(-1)">‹</button>
      <img v-if="current && urls[current.id]" :src="urls[current.id]" :alt="current.filename" class="image" @click.self="close" />
      <div v-else-if="current && failed[current.id]" class="hint">圖片載入失敗，可能已被刪除</div>
      <div v-else class="hint">載入中…</div>
      <button v-if="images.length > 1" type="button" class="nav next" aria-label="下一張（→）" @click="step(1)">›</button>
    </div>
  </teleport>
</template>

<style scoped>
/* 檢視器固定是深色（看圖的慣例），不跟深淺色主題 */
.viewer {
  position: fixed;
  inset: 0;
  z-index: 3000;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgba(10, 10, 14, 0.88);
  color: #f2f2f2;
}
.bar {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px 16px;
}
.name { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 14px; }
.count { color: #b8b8b8; font-size: 13px; font-variant-numeric: tabular-nums; }
.spacer { flex: 1; }
.image {
  max-width: calc(100vw - 144px);
  max-height: calc(100vh - 120px);
  object-fit: contain;
  border-radius: 4px;
  box-shadow: 0 8px 32px rgba(0, 0, 0, 0.5);
}
.hint { color: #b8b8b8; }
/* 檢視器固定深色，naive-ui 按鈕會跟著淺色主題變成深字、看不到，所以自己畫 */
.tool {
  padding: 4px 12px;
  border: 1px solid rgba(255, 255, 255, 0.25);
  border-radius: 4px;
  background: rgba(255, 255, 255, 0.08);
  color: #f2f2f2;
  font: inherit;
  font-size: 13px;
  cursor: pointer;
}
.tool:hover { background: rgba(255, 255, 255, 0.18); }
.tool:focus-visible { outline: 2px solid #fff; }
.nav {
  position: absolute;
  top: 50%;
  width: 48px;
  height: 64px;
  margin-top: -32px;
  border: 0;
  border-radius: 8px;
  background: rgba(255, 255, 255, 0.08);
  color: #f2f2f2;
  font-size: 36px;
  line-height: 1;
  cursor: pointer;
}
.nav:hover { background: rgba(255, 255, 255, 0.18); }
.nav:focus-visible { outline: 2px solid #fff; }
.prev { left: 16px; }
.next { right: 16px; }
@media (max-width: 700px) {
  .image { max-width: calc(100vw - 24px); }
  .nav { width: 40px; background: rgba(0, 0, 0, 0.35); }
  .prev { left: 4px; }
  .next { right: 4px; }
}
</style>
