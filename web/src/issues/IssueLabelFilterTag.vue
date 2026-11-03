<script setup lang="ts">
import { NTag } from 'naive-ui';
import { NEEDS_CONFIRM } from '@/sprints/filter';
import { labelColor } from './issueLabelColors';
defineProps<{ label: string }>();
const emit = defineEmits<{ select: [label: string] }>();
</script>
<template>
  <button type="button" class="label-filter-tag" :aria-label="`篩選標籤：${label}`" :title="`篩選標籤：${label}`"
    @click.stop="emit('select', label)" @mousedown.stop @dragstart.prevent>
    <n-tag size="tiny" :type="labelColor(label)" :bordered="false" :strong="label === NEEDS_CONFIRM">{{ label }}</n-tag>
  </button>
</template>
<style scoped>
.label-filter-tag { display: inline-flex; align-items: center; max-width: 160px; padding: 0; border: 0; border-radius: 3px; background: transparent; cursor: pointer; vertical-align: middle; }
.label-filter-tag:hover { filter: brightness(.93); }
.label-filter-tag:focus-visible { outline: 2px solid var(--iini-accent); outline-offset: 2px; }
.label-filter-tag :deep(.n-tag) { max-width: 100%; cursor: pointer; }
.label-filter-tag :deep(.n-tag__content) { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
</style>
