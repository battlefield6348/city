<script setup lang="ts">
defineProps<{ label: string; field: string; active?: string; descending?: boolean }>();
const emit = defineEmits<{ sort: [field: string] }>();
</script>
<template>
  <button type="button" class="work-sort-header" :aria-label="`${label}，${active === field ? descending ? '目前降冪' : '目前升冪' : '點擊排序'}`" @click="emit('sort', field)">
    <span class="work-sort-label">{{ label }}</span><svg class="work-sort-arrow" viewBox="0 0 16 16" aria-hidden="true"><path v-if="active !== field || !descending" d="M5 12V3m-3 3 3-3 3 3" /><path v-if="active !== field || descending" d="M11 4v9m-3-3 3 3 3-3" /></svg>
  </button>
</template>
<style scoped>
.work-sort-header { display: flex; align-items: center; gap: 3px; min-width: 0; padding: 0; border: 0; background: transparent; color: inherit; font: inherit; line-height: 20px; text-align: left; white-space: nowrap; cursor: pointer; }
.work-sort-header:focus-visible { outline: 2px solid var(--iini-accent); outline-offset: 2px; }
.work-sort-label { overflow: hidden; text-overflow: ellipsis; }
.work-sort-arrow { display: block; flex: 0 0 12px; width: 12px; height: 12px; fill: none; stroke: currentColor; stroke-width: 1.25; stroke-linecap: round; stroke-linejoin: round; }
</style>
