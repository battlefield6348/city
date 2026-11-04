<script setup lang="ts">
import { computed, onMounted } from 'vue';
import { NTag } from 'naive-ui';
import { NEEDS_CONFIRM } from '@/sprints/filter';
import { useLabelColorsStore } from '@/stores/labelColors';
import { labelColorVars } from './issueLabelColors';

// 標籤的統一外觀：顏色照 `labelColors` store（有人設過用設的，否則預設灰色）；待確認是 S42 既有的醒目標籤（warning 加粗），不走色票
const props = defineProps<{ label: string; size?: 'tiny' | 'small' }>();
const store = useLabelColorsStore();
onMounted(() => { store.ensure().catch(() => {}); });
const id = computed(() => store.colorOf(props.label));
const confirm = computed(() => props.label === NEEDS_CONFIRM);
// 全站 Tag 圓角在 App.vue 的 themeOverrides 設成 5px，只有 tiny 尺寸要小一點；常數，不要每個實例各建一個物件
const TINY_OVERRIDES = { borderRadius: '4px' };
</script>

<template>
  <n-tag class="issue-label-tag" :size="size ?? 'small'" :bordered="false" :strong="confirm" :type="confirm ? 'warning' : undefined"
    :color="id ? labelColorVars(id) : undefined" :theme-overrides="size === 'tiny' ? TINY_OVERRIDES : undefined">{{ label }}</n-tag>
</template>

<style scoped>
/* 標籤比容器長時不要撐破容器（使用端是浮層、清單列、篩選標籤）：截斷成省略號，完整名稱靠使用端的 title／浮層看 */
.issue-label-tag { max-width: 100%; }
.issue-label-tag :deep(.n-tag__content) { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
</style>
