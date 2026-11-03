<script setup lang="ts">
import { onBeforeUnmount, ref, watch } from 'vue';
import { NButton, NPopconfirm, NSpace, useMessage } from 'naive-ui';

import { api, apiBlob, apiUpload } from '@/api/client';
import { useAuthStore } from '@/stores/auth';

interface Attachment {
  id: number;
  uploader_id: number | null;
  filename: string;
  content_type: string;
  size: number;
  created_at: string;
  url: string;
  previewable: boolean;
}

// 跟後端 attachment.MaxSize 一致；先在前端擋，省得傳完 20MB 才被拒
const MAX_SIZE = 20 << 20;

// refresh：父層按「重新載入」時遞增，跟著重抓
const props = defineProps<{ issueKey: string; refresh?: number }>();
const auth = useAuthStore();
const message = useMessage();

const list = ref<Attachment[]>([]);
const uploading = ref(false);
const fileInput = ref<HTMLInputElement | null>(null);
// 下載要帶 token，所以圖片預覽先 fetch 成 blob 再產生 object URL；換單或卸載時釋放
const thumbs = ref<Record<number, string>>({});
let unmounted = false;

// 後端回的 url 帶 /api 前綴，api 函式會自己補上
function pathOf(a: Attachment) {
  return a.url.replace(/^\/api/, '');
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
watch(() => props.issueKey, load, { immediate: true });
watch(() => props.refresh, load);
onBeforeUnmount(() => {
  unmounted = true;
  releaseThumbs();
});

// 一次選多個檔時，中途換單也照樣傳到選檔當下那張單；換單後回來的結果不放進新單的清單
async function onPick(e: Event) {
  const input = e.target as HTMLInputElement;
  const files = [...(input.files ?? [])];
  input.value = '';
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

// 用 blob 下載，瀏覽器才不會因為沒帶 token 拿到 401
async function download(a: Attachment) {
  try {
    const url = URL.createObjectURL(await apiBlob(pathOf(a)));
    const link = document.createElement('a');
    link.href = url;
    link.download = a.filename;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  } catch (e) {
    message.error((e as Error).message);
  }
}

async function remove(a: Attachment) {
  try {
    await api('DELETE', pathOf(a));
    list.value = list.value.filter((x) => x.id !== a.id);
    if (thumbs.value[a.id]) {
      URL.revokeObjectURL(thumbs.value[a.id]!);
      delete thumbs.value[a.id];
    }
  } catch (e) {
    message.error((e as Error).message);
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
  <section>
    <n-space justify="space-between" align="center">
      <h4>附件（{{ list.length }}）</h4>
      <n-button v-if="auth.canEdit" size="tiny" :loading="uploading" :disabled="uploading" @click="fileInput?.click()">上傳</n-button>
    </n-space>
    <input ref="fileInput" type="file" multiple hidden data-testid="attachment-input" @change="onPick" />
    <div v-for="a in list" :key="a.id" class="item" :data-attachment="a.id">
      <img v-if="thumbs[a.id]" :src="thumbs[a.id]" :alt="a.filename" class="thumb" />
      <a class="name" @click="download(a)">{{ a.filename }}</a>
      <span class="muted">{{ size(a.size) }}</span>
      <n-popconfirm v-if="canDelete(a)" @positive-click="remove(a)">
        <template #trigger>
          <n-button size="tiny" quaternary type="error">刪除</n-button>
        </template>
        確定刪除 {{ a.filename }}？刪除後無法救回
      </n-popconfirm>
    </div>
  </section>
</template>

<style scoped>
h4 {
  margin: 0 0 8px;
}
.item {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 0;
}
.item + .item { border-top: 1px solid var(--iini-border); }
.thumb {
  width: 48px;
  height: 48px;
  object-fit: cover;
  border-radius: 4px;
  border: 1px solid var(--iini-border);
}
.name {
  cursor: pointer;
  flex: 1;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.muted {
  color: var(--iini-text-muted);
  font-size: 12px;
}
</style>
