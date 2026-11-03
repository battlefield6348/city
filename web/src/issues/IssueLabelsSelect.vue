<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref } from 'vue';
import { NInput, NPopover, NTag, useMessage, type InputInst } from 'naive-ui';
import { api } from '@/api/client';
import type { IssueSummary } from '@/api/issues';
import { NEEDS_CONFIRM } from '@/sprints/filter';
import { useLabelColorsStore } from '@/stores/labelColors';
import IssueLabelTag from './IssueLabelTag.vue';
import { LABEL_COLOR_NAMES, LABEL_PALETTE, labelColorVars } from './issueLabelColors';

const props = defineProps<{ value: string[]; disabled?: boolean; saving?: boolean }>();
const emit = defineEmits<{ change: [labels: string[]] }>();
const message = useMessage();
const available = ref<string[]>([]);
const loading = ref(false);
const open = ref(false);
const colorStore = useLabelColorsStore();
// 正在選顏色的標籤（展開那一列下方的色票）；savingColor 防止連點
const colorEditing = ref<string | null>(null);
const savingColor = ref(false);
// 色點＝該標籤實際的底色加字色外框，跟旁邊的標籤一樣的顏色；待確認沒有色點（不給選）
function dotStyle(label: string) {
  const id = colorStore.colorOf(label);
  if (!id) return {};
  const v = labelColorVars(id);
  return { background: v.color, borderColor: v.textColor };
}
async function setColor(label: string, color: string | null) {
  if (savingColor.value) return;
  savingColor.value = true;
  try {
    await colorStore.set(label, color);
    colorEditing.value = null;
  } catch (error) {
    message.error(`無法儲存標籤顏色：${(error as Error).message}`);
  } finally {
    savingColor.value = false;
  }
}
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
  colorEditing.value = null;
  if (!show) return;
  colorStore.ensure().catch(() => {});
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
        <issue-label-tag v-for="label in value" :key="label" :label="label" />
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
        <div v-for="label in matches" :key="label" class="label-row">
          <div class="label-line">
            <button type="button" class="label-option" :aria-pressed="value.includes(label)" :disabled="saving" @click="toggle(label)">
              <issue-label-tag :label="label" />
              <span class="label-check" aria-hidden="true">{{ value.includes(label) ? '✓' : '' }}</span>
            </button>
            <span v-if="label === NEEDS_CONFIRM" class="label-color-btn label-color-slot" aria-hidden="true" />
            <button v-else type="button" class="label-color-btn" :aria-expanded="colorEditing === label"
              :aria-label="`設定「${label}」的顏色`" :title="`設定「${label}」的顏色`" @click="colorEditing = colorEditing === label ? null : label">
              <span class="label-dot" :style="dotStyle(label)" />
            </button>
          </div>
          <div v-if="colorEditing === label" class="label-swatches" role="group" :aria-label="`「${label}」的顏色，全站同名標籤共用`">
            <button v-for="id in LABEL_PALETTE" :key="id" type="button" class="swatch" :class="{ on: colorStore.colors[label] === id }"
              :style="{ background: labelColorVars(id).textColor }" :aria-label="LABEL_COLOR_NAMES[id]" :title="LABEL_COLOR_NAMES[id]"
              :aria-pressed="colorStore.colors[label] === id" :disabled="savingColor" @click="setColor(label, id)" />
            <button type="button" class="swatch-auto" :disabled="savingColor || !colorStore.colors[label]" @click="setColor(label, null)">預設</button>
          </div>
        </div>
        <div v-if="!loading && !matches.length && !canCreate" class="labels-empty">尚無標籤，輸入名稱即可建立</div>
        <button v-if="canCreate" type="button" class="label-option label-create" :disabled="saving" @click="create">
          <span>建立</span><issue-label-tag :label="query" />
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
.label-row { display: flex; flex-direction: column; }
.label-line { display: flex; align-items: center; }
.label-line .label-option { flex: 1; min-width: 0; }
.label-color-btn { opacity: 0; display: inline-flex; align-items: center; justify-content: center; flex: none; width: 28px; height: 28px; border: 0; border-radius: 4px; background: transparent; cursor: pointer; }
.label-color-slot { pointer-events: none; }
.label-color-btn:hover:not(.label-color-slot), .label-color-btn[aria-expanded="true"] { background: var(--iini-sunken); }
.label-color-btn:focus-visible, .swatch:focus-visible, .swatch-auto:focus-visible { outline: 2px solid var(--iini-accent); outline-offset: 1px; }
.label-line:hover .label-color-btn, .label-line:focus-within .label-color-btn, .label-color-btn[aria-expanded="true"] { opacity: 1; }
@media (hover: none) { .label-color-btn { opacity: 1; } }
.label-dot { box-sizing: border-box; width: 14px; height: 14px; border: 2px solid var(--iini-text-muted); border-radius: 50%; }
.label-swatches { display: flex; flex-wrap: nowrap; align-items: center; gap: 5px; padding: 4px 8px 8px; }
.swatch { flex: none; width: 17px; height: 17px; padding: 0; border: 2px solid transparent; border-radius: 50%; cursor: pointer; }
.swatch.on { border-color: var(--iini-card); box-shadow: 0 0 0 2px var(--iini-text-strong); }
.swatch:disabled, .swatch-auto:disabled { cursor: default; opacity: .5; }
.swatch-auto { flex: none; height: 22px; margin-left: auto; padding: 0 8px; white-space: nowrap; border: 1px solid var(--iini-border); border-radius: 11px; background: transparent; color: var(--iini-text-muted); font: inherit; font-size: 12px; cursor: pointer; }
.label-check { flex: none; width: 20px; margin-left: auto; text-align: center; color: var(--iini-text-muted); }
.label-create { border-top: 1px solid var(--iini-border); border-radius: 0; }
.labels-empty { padding: 8px; }
.labels-menu :deep(.n-tag), .labels-trigger :deep(.n-tag) { max-width: 100%; }
.labels-menu :deep(.n-tag__content), .labels-trigger :deep(.n-tag__content) { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
</style>
