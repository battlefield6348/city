<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref } from 'vue';
import { NInput, NPopover, NTag, useMessage, type InputInst } from 'naive-ui';
import { api } from '@/api/client';
import type { IssueSummary } from '@/api/issues';
import { labelColor } from './issueLabelColors';

const props = defineProps<{ value: string[]; disabled?: boolean; saving?: boolean }>();
const emit = defineEmits<{ change: [labels: string[]] }>();
const message = useMessage();
const available = ref<string[]>([]);
const loading = ref(false);
const open = ref(false);
const search = ref('');
const input = ref<InputInst | null>(null);
let disposed = false;
onBeforeUnmount(() => { disposed = true; });
const allLabels = computed(() => [...new Set([...available.value, ...props.value])].sort((a, b) => a.localeCompare(b)));
const query = computed(() => search.value.trim());
const matches = computed(() => allLabels.value.filter(label => label.toLocaleLowerCase().includes(query.value.toLocaleLowerCase())));
const canCreate = computed(() => query.value.length > 0 && !allLabels.value.includes(query.value));
async function updateOpen(show: boolean) {
  open.value = show;
  if (!show) return;
  search.value = '';
  await nextTick();
  input.value?.focus();
  if (loading.value) return;
  loading.value = true;
  try {
    // 不帶列表篩選，取得所有未刪除工單上使用中的標籤，包含其他成員建立的標籤。
    const issues = await api<IssueSummary[]>('GET', '/issues');
    if (!disposed) available.value = [...new Set(issues.flatMap(issue => issue.labels))];
  } catch (error) {
    if (!disposed) message.error(`無法載入既有標籤：${(error as Error).message}`);
  } finally {
    if (!disposed) loading.value = false;
  }
}
function toggle(label: string) {
  if (props.disabled || props.saving) return;
  if (props.value.includes(label)) {
    emit('change', props.value.filter(value => value !== label));
    return;
  }
  if (props.value.length >= 20) { message.warning('標籤最多 20 個'); return; }
  if ([...label].length > 50) { message.warning('每個標籤最多 50 個字'); return; }
  emit('change', [...props.value, label]);
}
// Enter：沒有同名標籤就建立；已有同名標籤就切換它（選取或取消）
function create() {
  if (!query.value || props.saving) return;
  if (!canCreate.value && !allLabels.value.includes(query.value)) return;
  toggle(query.value);
}
</script>

<template>
  <n-popover :show="open" :disabled="disabled" trigger="click" placement="bottom-start" :show-arrow="false"
    raw @update:show="updateOpen">
    <template #trigger>
      <button type="button" class="labels-trigger" :disabled="disabled" aria-label="工單標籤"
        aria-haspopup="dialog" :aria-expanded="open">
        <n-tag v-for="label in value" :key="label" size="small" :type="labelColor(label)" :bordered="false">{{ label }}</n-tag>
        <span v-if="!value.length" class="labels-placeholder">{{ disabled ? '無' : '＋ 新增標籤' }}</span>
        <span v-else-if="!disabled" class="labels-add" aria-hidden="true">＋</span>
      </button>
    </template>
    <div class="labels-menu" role="dialog" aria-label="選擇工單標籤" :aria-busy="saving">
      <div class="labels-search">
        <n-input ref="input" v-model:value="search" size="small" clearable placeholder="搜尋或建立標籤"
          aria-label="搜尋或建立標籤" @keydown.enter.prevent="create" @keydown.esc.stop="updateOpen(false)" />
      </div>
      <div class="labels-hint">{{ saving ? '儲存中…' : loading ? '載入既有標籤…' : '選取標籤，可複選' }}</div>
      <div class="labels-options">
        <button v-for="label in matches" :key="label" type="button" class="label-option"
          :aria-pressed="value.includes(label)" :disabled="saving" @click="toggle(label)">
          <n-tag size="small" :type="labelColor(label)" :bordered="false">{{ label }}</n-tag>
          <span v-if="value.includes(label)" class="label-check" aria-hidden="true">✓</span>
        </button>
        <div v-if="!loading && !matches.length && !canCreate" class="labels-empty">尚無標籤，輸入名稱即可建立</div>
        <button v-if="canCreate" type="button" class="label-option label-create" :disabled="saving" @click="create">
          <span>建立</span><n-tag size="small" :type="labelColor(query)" :bordered="false">{{ query }}</n-tag>
        </button>
      </div>
    </div>
  </n-popover>
</template>

<style scoped>
.labels-trigger { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; width: 100%; min-height: 34px; padding: 5px 8px; border: 0; border-radius: 6px; background: transparent; color: inherit; font: inherit; text-align: left; cursor: pointer; }
.labels-trigger:hover:not(:disabled), .labels-trigger[aria-expanded="true"] { background: var(--iini-sunken); }
.labels-trigger:focus-visible, .label-option:focus-visible { outline: 2px solid var(--iini-accent); outline-offset: -2px; }
.labels-trigger:disabled { cursor: default; }
.labels-placeholder, .labels-add, .labels-hint, .labels-empty { color: var(--iini-text-muted); font-size: 12px; }
.labels-menu { width: 300px; max-width: calc(100vw - 48px); padding: 6px; border: 1px solid var(--iini-border); border-radius: 8px; background: var(--iini-card); color: var(--iini-text-strong); box-shadow: 0 6px 24px rgb(0 0 0 / 14%); }
.labels-search { padding: 2px; }
.labels-hint { padding: 8px 8px 5px; }
.labels-options { max-height: 240px; overflow-y: auto; }
.label-option { display: flex; align-items: center; gap: 8px; width: 100%; min-height: 34px; padding: 5px 8px; border: 0; border-radius: 4px; background: transparent; color: inherit; font: inherit; text-align: left; cursor: pointer; }
.label-option:hover, .label-option:focus-visible { background: var(--iini-sunken); }
.label-option:disabled { cursor: wait; }
.label-check { margin-left: auto; color: var(--iini-text-muted); }
.label-create { border-top: 1px solid var(--iini-border); border-radius: 0; }
.labels-empty { padding: 8px; }
.labels-menu :deep(.n-tag), .labels-trigger :deep(.n-tag) { max-width: 100%; }
.labels-menu :deep(.n-tag__content), .labels-trigger :deep(.n-tag__content) { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
</style>
