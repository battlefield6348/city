<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref } from 'vue';
import { NInput, NPopover, NTag, useMessage, type InputInst } from 'naive-ui';
import { api } from '@/api/client';
import { notifyLocalChange } from '@/realtime';
import type { IssueSummary } from '@/api/issues';
import { NEEDS_CONFIRM } from '@/sprints/filter';
import { useLabelColorsStore } from '@/stores/labelColors';
import IssueLabelTag from './IssueLabelTag.vue';
import { LABEL_COLOR_NAMES, LABEL_PALETTE, labelColorVars } from './issueLabelColors';

const props = defineProps<{ value: string[]; disabled?: boolean; saving?: boolean }>();
const emit = defineEmits<{ change: [labels: string[]]; renamed: [from: string, to: string] }>();
const message = useMessage();
const available = ref<string[]>([]);
const loading = ref(false);
const open = ref(false);
const colorStore = useLabelColorsStore();
// 正在選顏色的標籤（展開那一列下方的色票）；savingColor 防止連點
const menuLabel = ref<string | null>(null);
const savingColor = ref(false);
// 改名（S60）：選項選單裡的名稱輸入。改名會一次改掉所有工單上的同名標籤，所以送出前要確認
const nameDraft = ref('');
const renameError = ref('');
const confirmRename = ref(false);
const renaming = ref(false);
const counts = ref(new Map<string, number>());
// 選單在捲動清單底部展開時會被裁掉：展開或出現確認區後，把那一列（含選單）捲到看得見
let menuRow: HTMLElement | null = null;
async function revealMenu() {
  await nextTick();
  menuRow?.scrollIntoView({ block: 'nearest' });
}
function openMenu(label: string, event: MouseEvent) {
  if (menuLabel.value === label) { menuLabel.value = null; return; }
  menuRow = (event.currentTarget as HTMLElement).closest('.label-row');
  void revealMenu();
  menuLabel.value = label;
  nameDraft.value = label;
  renameError.value = '';
  confirmRename.value = false;
}
function askRename(label: string) {
  const to = nameDraft.value.trim();
  renameError.value = '';
  confirmRename.value = false;
  if (!to || to === label) return;
  if ([...to].length > 50) { renameError.value = '每個標籤最多 50 個字'; return; }
  if (allLabels.value.includes(to)) { renameError.value = `已經有「${to}」這個標籤，請改用別的名稱`; return; }
  confirmRename.value = true;
  void revealMenu();
}
async function doRename(from: string) {
  const to = nameDraft.value.trim();
  if (renaming.value || !to) return;
  renaming.value = true;
  try {
    const updated = await colorStore.rename(from, to);
    available.value = available.value.map((l) => (l === from ? to : l));
    const next = new Map(counts.value);
    next.set(to, next.get(from) ?? updated);
    next.delete(from);
    counts.value = next;
    menuLabel.value = null;
    emit('renamed', from, to);
    notifyLocalChange('issues');
    message.success(`已改名，更新了 ${updated} 張單`);
  } catch (error) {
    renameError.value = (error as Error).message;
    confirmRename.value = false;
  } finally {
    renaming.value = false;
  }
}
async function setColor(label: string, color: string | null) {
  if (savingColor.value) return;
  savingColor.value = true;
  try {
    await colorStore.set(label, color);
    menuLabel.value = null;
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
  menuLabel.value = null;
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
    if (!disposed) {
      available.value = [...new Set(issues.flatMap(issue => issue.labels))];
      const map = new Map<string, number>();
      for (const issue of issues) for (const l of issue.labels) map.set(l, (map.get(l) ?? 0) + 1);
      counts.value = map;
    }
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
            <button v-else type="button" class="label-color-btn" :aria-expanded="menuLabel === label"
              :aria-label="`編輯「${label}」的名稱與顏色`" :title="`編輯「${label}」的名稱與顏色`" @click="openMenu(label, $event)">
              <svg class="label-more" viewBox="0 0 16 16" width="16" height="16" fill="currentColor" aria-hidden="true">
                <circle cx="3" cy="8" r="1.4" /><circle cx="8" cy="8" r="1.4" /><circle cx="13" cy="8" r="1.4" />
              </svg>
            </button>
          </div>
          <div v-if="menuLabel === label" class="label-menu" role="group" :aria-label="`編輯標籤「${label}」`">
            <n-input v-model:value="nameDraft" size="small" maxlength="50" :disabled="renaming" :aria-label="`「${label}」的名稱`"
              placeholder="標籤名稱，Enter 改名" @keydown.enter.prevent="askRename(label)" @keydown.esc.stop="menuLabel = null" />
            <div v-if="renameError" class="rename-error" role="alert">{{ renameError }}</div>
            <div v-if="confirmRename" class="rename-confirm" role="alertdialog">
              <span>要把 {{ counts.get(label) ?? 0 }} 張單上的「{{ label }}」改成「{{ nameDraft.trim() }}」嗎？所有人都會看到；Jira 重新匯入時，匯入進來的單會被還原。</span>
              <span class="rename-actions">
                <button type="button" class="rename-ok" :disabled="renaming" @click="doRename(label)">確定改名</button>
                <button type="button" class="swatch-auto" :disabled="renaming" @click="confirmRename = false">取消</button>
              </span>
            </div>
            <div class="label-swatches" role="group" :aria-label="`「${label}」的顏色，全站同名標籤共用`">
              <button v-for="id in LABEL_PALETTE" :key="id" type="button" class="swatch" :class="{ on: colorStore.colors[label] === id }"
                :style="{ background: labelColorVars(id).textColor }" :aria-label="LABEL_COLOR_NAMES[id]" :title="LABEL_COLOR_NAMES[id]"
                :aria-pressed="colorStore.colors[label] === id" :disabled="savingColor" @click="setColor(label, id)" />
              <button type="button" class="swatch-auto" :disabled="savingColor || !colorStore.colors[label]" @click="setColor(label, null)">預設</button>
            </div>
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
.label-more { color: var(--iini-text-muted); }
.label-menu { display: flex; flex-direction: column; gap: 6px; padding: 4px 8px 8px; }
.label-menu .label-swatches { padding: 2px 0 0; }
.rename-error { color: var(--iini-error); font-size: 12px; }
.rename-confirm { display: flex; flex-direction: column; gap: 6px; padding: 6px 8px; border: 1px solid var(--iini-border); border-radius: 6px; background: var(--iini-sunken); font-size: 12px; line-height: 1.5; }
.rename-actions { display: flex; gap: 8px; justify-content: flex-end; }
.rename-ok { height: 22px; padding: 0 10px; border: 0; border-radius: 11px; background: var(--iini-accent); color: var(--iini-card); font: inherit; font-size: 12px; cursor: pointer; }
.rename-ok:disabled { opacity: .5; cursor: wait; }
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
