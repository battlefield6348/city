<script setup lang="ts">
import { computed, ref } from 'vue';
import { NSelect } from 'naive-ui';
import type { IssueType } from '@/api/issues';
import IssueTypeTag from '@/issues/IssueTypeTag.vue';
import { ISSUE_TYPE_ORDER, FEATURE_NOTE } from './issueTypes';
import { WORK_AREAS, workExample, type WorkArea } from './workExamples';
const props = defineProps<{ type?: IssueType; area?: WorkArea }>();
const selectedArea = ref<WorkArea>('design');
const area = computed(() => props.area ?? selectedArea.value);
const types = computed(() => props.type ? [props.type] : ISSUE_TYPE_ORDER);
const options = Object.entries(WORK_AREAS).map(([value, label]) => ({ value, label }));
</script>
<template>
  <div class="work-examples">
    <div v-if="!props.area" class="example-picker"><span>先看哪個面向的例子？</span><n-select v-model:value="selectedArea" :options="options" :to="false" aria-label="範例面向" /></div>
    <p v-if="!type" class="example-note">同一個面向也可能開不同類型的工單。下面是在不同情況下的寫法，不是照職務分類型。</p>
    <section v-for="kind in types" :key="kind" class="work-example" :data-example-type="kind">
      <issue-type-tag v-if="!type" :type="kind" />
      <p><strong>{{ workExample(area, kind).title }}</strong></p>
      <p v-if="workExample(area, kind).parent"><span class="example-label">父工單：</span>{{ workExample(area, kind).parent }}</p>
      <p><span class="example-label">要做的事：</span>{{ workExample(area, kind).work }}</p>
      <p><span class="example-label">怎樣算完成：</span>{{ workExample(area, kind).done }}</p>
      <p v-if="kind === 'feature' && !type" class="example-note">{{ FEATURE_NOTE }}</p>
    </section>
  </div>
</template>
<style scoped>
.work-examples { font-size: 13px; line-height: 1.75; }
.example-picker { display: grid; gap: 6px; margin: 8px 0 14px; max-width: 320px; }
.work-example { padding: 10px 12px; margin: 10px 0; border-radius: 6px; background: var(--iini-sunken); }
.work-example p { margin: 5px 0; }
.example-label { font-weight: 500; color: var(--iini-text-strong); }
.example-note { color: var(--iini-text-muted); }
</style>
