<script setup lang="ts">
import { computed, h, ref, watch } from 'vue';
import { NDropdown, NTag, useThemeVars } from 'naive-ui';
import IssueMenuTrigger from './IssueMenuTrigger.vue';
import './issueMenu.css';
const props = defineProps<{ value: number[]; allowNotRequired?: boolean; notRequired?: boolean; options: { value: number; label: string }[]; label: string; editable?: boolean; disabled?: boolean; saving?: boolean; loading?: boolean; times?: Record<number, string> }>();
const emit = defineEmits<{ change: [value: number[]] }>();
const open = ref(false);
const themeVars = useThemeVars();
let selecting = false;
const selected = computed(() => props.notRequired ? [{ value: 0, label: '不需部署' }] : props.options.filter(o => props.value.includes(o.value)));
const options = computed(() => (props.allowNotRequired ? [{ value: 0, label: '不需部署' }, ...props.options] : props.options).map(o => ({ key: o.value, label: o.label, disabled: props.saving || props.loading })));
// 滑鼠停在 Tag 上看加上時間；沒給 times 就不顯示
function tagTitle(id: number) { if (!props.times || id === 0) return undefined; const t = props.times[id]; return t ? `加上於 ${new Date(t).toLocaleString('zh-TW', { hour12: false })}` : '加上時間未記錄'; }
function setOpen(value: boolean) { if (!value && selecting) return; open.value = value; }
function select(key: string | number) {
  const id = Number(key);
  if (!props.editable || props.disabled || props.saving || props.loading || !(id === 0 && props.allowNotRequired) && !props.options.some(o => o.value === id)) return;
  selecting = true;
  emit('change', id === 0 ? (props.notRequired ? [] : [0]) : props.value.includes(id) ? props.value.filter(v => v !== id) : [...props.value, id]);
  queueMicrotask(() => { selecting = false; });
}
function renderLabel(option: { key?: string | number; label?: unknown }) {
  return h('span', { style: 'display:flex;align-items:center;justify-content:space-between;width:100%;line-height:1;gap:12px' }, [
    h(NTag, { size: 'small' }, () => String(option.label ?? '')),
    (Number(option.key) === 0 ? props.notRequired : props.value.includes(Number(option.key))) ? h('span', { style: 'font-size:13px;opacity:.65', 'aria-label': '已選擇' }, '✓') : null
  ]);
}
watch(() => props.disabled, disabled => { if (disabled) open.value = false; });
</script>
<template>
  <n-dropdown v-if="editable" :show="open" :options="options" :render-label="renderLabel" :node-props="() => ({ class: 'issue-status-option' })" :disabled="disabled" :width="184" trigger="click" placement="bottom-start" @update:show="setOpen" @select="select">
    <issue-menu-trigger :disabled="disabled || saving || loading" :open="open" :label="label">
      <span class="multi-value"><span v-if="notRequired" class="multi-empty">不需部署</span><n-tag v-for="option in (notRequired ? [] : selected.slice(0, 5))" :key="option.value" size="small" :title="tagTitle(option.value)">{{ option.label }}</n-tag><n-tag v-if="selected.length > 5" size="small">+{{ selected.length - 5 }}</n-tag><span v-if="!selected.length && loading" class="multi-empty">讀取中…</span><span v-else-if="!selected.length" :style="{ color: themeVars.warningColor }">尚未選擇</span></span>
    </issue-menu-trigger>
  </n-dropdown>
  <span v-else class="multi-value"><span v-if="notRequired" class="multi-empty">不需部署</span><n-tag v-for="option in (notRequired ? [] : selected)" :key="option.value" size="small" :title="tagTitle(option.value)">{{ option.label }}</n-tag><span v-if="!selected.length" :style="{ color: themeVars.warningColor }">尚未選擇</span></span>
</template>
<style scoped>
.multi-value { display: inline-flex; align-items: center; gap: 4px; min-width: 0; max-width: 100%; overflow: hidden; }
.multi-value :deep(.n-tag) { flex: none; max-width: 140px; }
.multi-value :deep(.n-tag__content) { overflow: hidden; text-overflow: ellipsis; }
.multi-empty { color: var(--iini-text-muted); }
</style>
