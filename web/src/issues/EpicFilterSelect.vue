<script setup lang="ts">
import { computed } from 'vue';
import { NSelect } from 'naive-ui';
import { epicOptions, type EpicRef } from './epicFilter';

// 「專案」篩選的下拉（S76，單清單、Backlog、看板共用）：選項是目前的大型工作加「未分類」，多選。
// 寬度用 class（`filter-select`，由 FilterBar 決定）；看板沒有 FilterBar，自己傳 style。
const props = defineProps<{ epics: readonly EpicRef[] }>();
const value = defineModel<string[]>('value', { required: true });
const options = computed(() => epicOptions(props.epics));
</script>

<template>
  <n-select v-model:value="value" :options="options" multiple clearable filterable max-tag-count="responsive"
    placeholder="專案（大型工作）" aria-label="篩選專案（大型工作）" data-testid="epic-filter" />
</template>
