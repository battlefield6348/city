<script setup lang="ts">
import { computed, ref } from 'vue';

import { useAttachmentImages } from '@/issues/attachmentImages';
import { renderMarkdown } from '@/issues/markdown';

// 編輯描述、留言時下方即時預覽存起來會長怎樣（2026-12-15 使用者要求，避免存了才發現格式壞掉）；空白不顯示
const props = defineProps<{ source: string }>();
const html = computed(() => renderMarkdown(props.source));
const el = ref<HTMLElement | null>(null);
useAttachmentImages(el, () => html.value);
</script>

<template>
  <div v-if="source.trim()" class="preview" data-testid="markdown-preview">
    <div class="label">預覽</div>
    <!-- renderMarkdown 已跳脫原始 HTML -->
    <div ref="el" class="markdown" v-html="html" />
  </div>
</template>

<style scoped>
.preview {
  margin-top: 6px;
  padding: 6px 10px;
  border: 1px dashed var(--iini-border);
  border-radius: 6px;
}
.label {
  color: var(--iini-text-muted);
  font-size: 12px;
}
/* 樣式同 CommentThread／IssueDetail 的 .markdown */
.markdown { overflow-wrap: anywhere; min-width: 0; }
.markdown :deep(img) { max-width: 100%; }
.markdown :deep(table) { display: block; max-width: 100%; overflow-x: auto; border-collapse: collapse; margin: 8px 0 16px; }
.markdown :deep(th),
.markdown :deep(td) { border: 1px solid var(--iini-border); padding: 6px 10px; text-align: left; vertical-align: top; }
.markdown :deep(th) { background: var(--iini-sunken); }
.markdown :deep(pre) { background: var(--iini-card); padding: 8px; overflow-x: auto; }
</style>
