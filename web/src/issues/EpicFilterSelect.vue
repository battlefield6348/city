<script setup lang="ts">
import { computed } from 'vue';
import { NSelect, type SelectProps } from 'naive-ui';
import { epicOptions, NO_EPIC, type EpicRef } from './epicFilter';

const props = defineProps<{ epics: readonly EpicRef[]; single?: boolean; renderLabel?: SelectProps['renderLabel'] }>();
const value = defineModel<string[]>('value', { default: () => [] });
const selected = defineModel<string | null>('selected', { default: null });
const options = computed(() => epicOptions(props.epics).filter(o => !props.single || o.value !== NO_EPIC));
</script>

<template>
  <n-select v-if="single" v-model:value="selected" :options="options" :render-label="renderLabel" clearable filterable
    :consistent-menu-width="false" :menu-props="{ style: { width: 'min(420px, calc(100vw - 32px))' } }"
    class="epic-filter-select" placeholder="專案（Epic）" aria-label="選擇專案（Epic）" data-testid="epic-filter" />
  <n-select v-else v-model:value="value" :options="options" multiple clearable filterable max-tag-count="responsive"
    :consistent-menu-width="false" :menu-props="{ style: { width: 'min(420px, calc(100vw - 32px))' } }"
    class="epic-filter-select" placeholder="專案（Epic）" aria-label="篩選專案（Epic）" data-testid="epic-filter" />
</template>

<style>
.epic-filter-select { width: 280px; }
</style>
