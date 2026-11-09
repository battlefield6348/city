<script setup lang="ts">
import { onBeforeUnmount } from 'vue';
import { NModal } from 'naive-ui';
import { completionPrompt, finishCompletion } from './confirmCompletion';
import StatusTag from './StatusTag.vue';
onBeforeUnmount(() => finishCompletion(false));
</script>
<template>
  <n-modal :show="completionPrompt !== null" preset="dialog" title="還有 Sub-task 尚未完成" type="warning"
    positive-text="仍設為 Done" negative-text="取消" :mask-closable="false"
    @positive-click="finishCompletion(true)" @negative-click="finishCompletion(false)"
    @update:show="(show: boolean) => { if (!show) finishCompletion(false); }">
    <template v-if="completionPrompt">
      <p>{{ completionPrompt.key }} 還有 {{ completionPrompt.children.length }} 張 Sub-task 尚未完成，確定要將本工單設為 Done？</p>
      <ul class="unfinished-children">
        <li v-for="child in completionPrompt.children" :key="child.key">
          <div><span class="child-key">{{ child.key }}</span> {{ child.summary }}</div>
          <status-tag :status="child.status" size="tiny" />
        </li>
      </ul>
      <p class="completion-note">Sub-task 的狀態不會隨之變更。</p>
    </template>
  </n-modal>
</template>
<style scoped>
.unfinished-children { list-style: none; padding: 0; margin: 12px 0; max-height: 240px; overflow-y: auto; }
.unfinished-children li { display: flex; align-items: flex-start; justify-content: space-between; gap: 12px; padding: 9px 0; border-bottom: 1px solid var(--iini-border); }
.unfinished-children li > div { overflow-wrap: anywhere; }
.child-key, .completion-note { color: var(--iini-text-muted); font-size: 12px; }
</style>
