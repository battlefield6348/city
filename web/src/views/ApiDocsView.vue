<script setup lang="ts">
import { NButton, NSpace, useMessage } from 'naive-ui';

import { renderMarkdown } from '@/issues/markdown';
// 內容只維護 repo 的 docs/api.md 這一份，build 時讀進來（正式環境的 build context 是 repo 根目錄，見 deploy/web.Dockerfile）
import raw from '../../../docs/api.md?raw';

const message = useMessage();

// 範例的網址換成目前這個網站，複製下來就能用
const source = raw.replace(/^export IINI_URL=.*$/m, `export IINI_URL=${window.location.origin}`);
// markdown-it 已跳脫原始 HTML（html: false），v-html 只會有它產生的標籤
const html = renderMarkdown(source);

// 網址打開的是前端頁面，AI 抓不到內容；要給 AI 就複製或下載 Markdown 原文
async function copy() {
  try {
    // http 部署（非 localhost）沒有 clipboard API
    await navigator.clipboard.writeText(source);
    message.success('已複製全文，可以直接貼給 AI');
  } catch {
    message.warning('無法自動複製，請改用「下載」');
  }
}

function download() {
  const url = URL.createObjectURL(new Blob([source], { type: 'text/markdown;charset=utf-8' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = 'iini-api.md';
  a.click();
  // 跟附件下載一樣延後釋放，部分瀏覽器在下載開始前就 revoke 會下載失敗
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
</script>

<template>
  <n-space justify="end" class="actions">
    <n-button size="small" @click="copy">複製全文</n-button>
    <n-button size="small" @click="download">下載 Markdown</n-button>
  </n-space>
  <article class="markdown" data-testid="api-docs" v-html="html" />
</template>

<style scoped>
.actions {
  margin-bottom: 8px;
}
.markdown {
  max-width: 960px;
  line-height: 1.7;
}
.markdown :deep(pre) {
  background: var(--iini-sunken);
  padding: 12px;
  border-radius: 6px;
  overflow-x: auto;
}
.markdown :deep(code) {
  font-size: 13px;
}
.markdown :deep(table) {
  border-collapse: collapse;
  margin: 8px 0 16px;
}
.markdown :deep(th),
.markdown :deep(td) {
  border: 1px solid var(--iini-border);
  padding: 6px 10px;
  text-align: left;
  vertical-align: top;
}
.markdown :deep(th) {
  background: var(--iini-sunken);
}
</style>
