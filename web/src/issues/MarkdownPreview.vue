<script setup lang="ts">
import { computed, ref } from 'vue';

import { useAttachmentImages } from '@/issues/attachmentImages';
import { renderMarkdown } from '@/issues/markdown';

// 編輯描述、留言時按「預覽」換成這個，看存起來會長怎樣（2026-12-15 使用者要求，照 Jira 用按鈕切換）
const props = defineProps<{ source: string }>();
const html = computed(() => renderMarkdown(props.source));
const el = ref<HTMLElement | null>(null);
useAttachmentImages(el, () => html.value);
</script>

<template>
  <div class="preview" data-testid="markdown-preview">
    <!-- renderMarkdown 已跳脫原始 HTML -->
    <div v-if="source.trim()" ref="el" class="markdown" v-html="html" />
    <span v-else class="empty">沒有內容</span>
  </div>
</template>

<style scoped>
.preview {
  min-height: 54px;
  padding: 4px 12px;
  border: 1px dashed var(--iini-border);
  border-radius: 3px;
}
.empty {
  color: var(--iini-text-muted);
  font-size: 13px;
}
/* 樣式同 CommentThread／IssueDetail 的 .markdown */
.markdown { overflow-wrap: anywhere; min-width: 0; }
.markdown :deep(img) { max-width: 100%; }
.markdown :deep(table) { display: block; max-width: 100%; overflow-x: auto; border-collapse: collapse; margin: 8px 0 16px; }
.markdown :deep(th),
.markdown :deep(td) { border: 1px solid var(--iini-border); padding: 6px 10px; text-align: left; vertical-align: top; }
.markdown :deep(th) { background: var(--iini-sunken); }
.markdown :deep(pre) { background: var(--iini-card); padding: 8px; overflow-x: auto; }
/* 任務清單（`- [ ]`）：勾選框取代項目符號 */
.markdown :deep(li.task-item) { list-style: none; }
.markdown :deep(input.task) { margin: 0 4px 0 -20px; vertical-align: middle; }
.markdown :deep(input.task:not([disabled])) { cursor: pointer; }
</style>
