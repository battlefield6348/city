<script setup lang="ts">
import WorkExamples from './WorkExamples.vue';
import { computed } from 'vue';
import { NCollapse, NCollapseItem } from 'naive-ui';
import type { IssueType } from '@/api/issues';
import { ISSUE_HELP, parentHelp, FEATURE_NOTE } from './issueTypes';
const props = defineProps<{ type: IssueType; expanded?: boolean; mode?: 'choice' | 'writing' }>();
const help = computed(() => ISSUE_HELP[props.type]);
</script>
<template>
  <div class="type-help" data-testid="issue-type-help">
    <p>{{ help.meaning }}</p>
    <n-collapse v-if="mode !== 'choice'" :default-expanded-names="expanded ? ['writing'] : []">
      <n-collapse-item title="怎麼寫？看提示與範例" name="writing">
        <ul><li v-for="question in help.questions" :key="question">{{ question }}</li></ul>
        <work-examples :type="type" />
        <p>{{ parentHelp(type) }}</p>
        <p v-if="type === 'feature'">{{ FEATURE_NOTE }}</p>
        <router-link :to="{ name: 'guide-article', params: { article: 'types' } }" target="_blank" rel="noopener">查看完整工作指南（另開分頁）</router-link>
      </n-collapse-item>
    </n-collapse>
  </div>
</template>
<style scoped>
.type-help { margin: 0 0 16px; padding: 10px 12px; border-radius: 6px; background: var(--iini-sunken); color: var(--iini-text-muted); font-size: 13px; line-height: 1.65; }
p { margin: 0 0 8px; } p:last-child { margin-bottom: 0; }
ul { padding-left: 20px; margin: 0 0 8px; }
a { color: var(--iini-accent); }
</style>
