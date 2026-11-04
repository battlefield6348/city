<script setup lang="ts">
import { ref, watch } from 'vue';
import { NButton, NInput, NPopconfirm, NSpace, useMessage } from 'naive-ui';

import { api } from '@/api/client';
import { renderMarkdown } from '@/issues/markdown';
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
const auth = useAuthStore();
const people = usePeopleStore();
const message = useMessage();

const comments = ref<Comment[]>([]);
const draft = ref('');
const posting = ref(false);
// 正在編輯的留言 id 與草稿；存檔失敗時保留草稿
const editingId = ref<number | null>(null);
const editDraft = ref('');

async function load() {
  const key = props.issueKey;
  try {
    const list = await api<Comment[]>('GET', `/issues/${key}/comments`);
    if (key === props.issueKey) comments.value = list;
  } catch (e) {
    message.error((e as Error).message);
  }
}
watch(
  () => props.issueKey,
  () => {
    draft.value = '';
    editingId.value = null;
    load();
  },
  { immediate: true }
);
// 重新載入時保留正在打的留言與編輯中的草稿
watch(() => props.refresh, load);

async function post() {
  if (!draft.value.trim()) return;
  const key = props.issueKey;
  posting.value = true;
  try {
    const c = await api<Comment>('POST', `/issues/${key}/comments`, { body: draft.value });
    // 送出後已換到別張單：留言已存在原本那張，不放進新單的留言串
    if (key !== props.issueKey) return;
    comments.value.push(c);
    draft.value = '';
  } catch (e) {
    message.error((e as Error).message);
  } finally {
    posting.value = false;
  }
}

function startEdit(c: Comment) {
  editingId.value = c.id;
  editDraft.value = c.body;
}

async function saveEdit(c: Comment) {
  try {
    Object.assign(c, await api<Comment>('PATCH', `/comments/${c.id}`, { body: editDraft.value }));
    editingId.value = null;
  } catch (e) {
    message.error((e as Error).message);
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

// 只有作者能改；本人或 admin 能刪（使用者決定）
const isMine = (c: Comment) => c.author_id !== null && c.author_id === auth.user?.id;
const fmt = (s: string) => new Date(s).toLocaleString('zh-TW', { hour12: false });
</script>

<template>
  <section class="comments">
    <h4>留言（{{ comments.length }}）</h4>
    <div v-for="c in comments" :key="c.id" class="comment" :data-comment="c.id">
      <n-space justify="space-between" align="center">
        <span>
          <strong>{{ people.nameOf(c.author_id) }}</strong>
          <span class="muted">{{ fmt(c.created_at) }}<template v-if="c.updated_at !== c.created_at">（已編輯）</template></span>
        </span>
        <n-space v-if="editingId !== c.id && auth.canEdit" size="small">
          <n-button v-if="isMine(c)" size="tiny" quaternary @click="startEdit(c)">編輯</n-button>
          <n-popconfirm v-if="isMine(c) || auth.isAdmin" @positive-click="remove(c)">
            <template #trigger>
              <n-button size="tiny" quaternary type="error">刪除</n-button>
            </template>
            確定刪除這則留言？刪除後無法救回
          </n-popconfirm>
        </n-space>
      </n-space>
      <template v-if="editingId === c.id">
        <n-input v-model:value="editDraft" type="textarea" :autosize="{ minRows: 2 }" />
        <n-space style="margin-top: 6px">
          <n-button size="small" type="primary" @click="saveEdit(c)">儲存</n-button>
          <n-button size="small" @click="editingId = null">取消</n-button>
        </n-space>
      </template>
      <!-- renderMarkdown 已跳脫原始 HTML -->
      <div v-else class="markdown" v-html="renderMarkdown(c.body)" />
    </div>
    <template v-if="auth.canEdit">
      <n-input v-model:value="draft" type="textarea" :autosize="{ minRows: 2 }" placeholder="寫下留言（支援 Markdown）" />
      <n-button size="small" type="primary" style="margin-top: 6px" :loading="posting" :disabled="!draft.trim()" @click="post">
        送出留言
      </n-button>
    </template>
  </section>
</template>

<style scoped>
.comment {
  background: var(--iini-sunken);
  border-radius: 6px;
  padding: 10px 12px;
  margin-bottom: 10px;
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
.markdown :deep(pre) {
  background: var(--iini-card);
  padding: 8px;
  overflow-x: auto;
}
</style>
