<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue';
import { NInput, NPopover, type InputInst } from 'naive-ui';
import IssueMenuTrigger from './IssueMenuTrigger.vue';
export interface ChoiceOption { label: string; value: string | number | null; disabled?: boolean }
const props = defineProps<{ value: string | number | null; options: ChoiceOption[]; shortcuts?: ChoiceOption[]; label: string; disabled?: boolean; saving?: boolean; loading?: boolean; clearable?: boolean; clearLabel?: string; keepOrder?: boolean }>();
const emit = defineEmits<{ change: [value: string | number | null]; editing: [open: boolean] }>();
const open = ref(false);
const search = ref('');
const input = ref<InputInst | null>(null);
// 預設把目前選項排最前；keepOrder 照 options 原順序（負責人選單依名字排，S100 使用者決定）
const matches = computed(() => {
  const q = search.value.trim().toLocaleLowerCase();
  const found = props.options.filter(option => option.label.toLocaleLowerCase().includes(q));
  return props.keepOrder ? found : found.sort((a, b) => Number(b.value === props.value) - Number(a.value === props.value));
});
async function setOpen(value: boolean) {
  open.value = value;
  emit('editing', value);
  // 第一次打開時浮層還沒定位好（在頁面最上方），一般 focus 會讓瀏覽器捲過去、整頁跳到頂（使用者回報，2026-11-05）
  if (value) { search.value = ''; await nextTick(); input.value?.inputElRef?.focus({ preventScroll: true }); }
}
function select(value: string | number | null) {
  if (props.disabled || props.saving) return;
  if (value !== props.value) emit('change', value);
  void setOpen(false);
}
watch(() => props.disabled, value => { if (value) void setOpen(false); });
</script>
<template>
  <n-popover :show="open" :disabled="disabled || saving" trigger="click" placement="bottom-start" :show-arrow="false" raw @update:show="setOpen">
    <template #trigger>
      <span class="choice-control" :class="{ 'choice-control--clearable': clearable && value !== null && !disabled && !saving }">
        <issue-menu-trigger :disabled="disabled || saving" :open="open" :label="label" class="choice-trigger" @click="setOpen(!open)">
          <span class="choice-value"><slot>{{ options.find(option => option.value === value)?.label ?? '無' }}</slot></span>
        </issue-menu-trigger>
        <button v-if="clearable && value !== null && !disabled && !saving" type="button" class="choice-clear"
          :aria-label="`清除${label}`" :title="`清除${label}`" @click.stop="select(null)">
          <svg viewBox="0 0 16 16" aria-hidden="true"><path d="m5 5 6 6M11 5l-6 6" /></svg>
        </button>
      </span>
    </template>
    <div class="choice-menu" role="dialog" :aria-label="label" @keydown.esc.stop="setOpen(false)">
      <div class="choice-search"><n-input ref="input" v-model:value="search" size="small" clearable :placeholder="`搜尋${label}`" :aria-label="`搜尋${label}`" /></div>
      <div v-if="shortcuts?.length" class="choice-shortcuts">
        <button v-for="shortcut in shortcuts" :key="String(shortcut.value)" type="button" class="choice-shortcut"
          :disabled="shortcut.disabled || saving" @click="select(shortcut.value)">{{ shortcut.label }}</button>
      </div>
      <div v-if="loading" class="choice-hint">載入中…</div>
      <div class="choice-options">
        <button v-for="option in matches" :key="String(option.value)" type="button" class="choice-option" :disabled="option.disabled || saving" :aria-pressed="value === option.value" :title="option.label" @click="select(option.value)">
          <span class="choice-option-label"><slot name="option" :option="option">{{ option.label }}</slot></span>
          <span v-if="value === option.value" class="choice-check">✓</span>
        </button>
        <div v-if="!loading && !matches.length && search.trim()" class="choice-hint">沒有符合的選項</div>
      </div>
    </div>
  </n-popover>
</template>
<style scoped>
.choice-control { display: flex; position: relative; width: 100%; min-width: 0; }
.choice-trigger { width: 100%; min-width: 0; justify-content: space-between; }
.choice-clear { position: absolute; top: 50%; right: 5px; transform: translateY(-50%); display: flex; align-items: center; justify-content: center; width: 16px; height: 16px; padding: 0; border: 0; border-radius: 50%; background: var(--iini-border); color: var(--iini-text-muted); cursor: pointer; opacity: 0; pointer-events: none; }
.choice-clear svg { width: 14px; height: 14px; fill: none; stroke: currentColor; stroke-width: 1.5; }
.choice-control:hover .choice-clear, .choice-control:focus-within .choice-clear { opacity: 1; pointer-events: auto; }
.choice-control--clearable:hover :deep(.chevron), .choice-control--clearable:focus-within :deep(.chevron) { visibility: hidden; }
.choice-clear:focus-visible { outline: 2px solid var(--iini-accent); }
@media (hover: none) { .choice-clear { opacity: 1; pointer-events: auto; } .choice-control--clearable :deep(.chevron) { visibility: hidden; } }
.choice-value { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.choice-menu { width: 300px; max-width: calc(100vw - 48px); padding: 6px; border: 1px solid var(--iini-border); border-radius: 8px; background: var(--iini-card); color: var(--iini-text-strong); box-shadow: 0 6px 24px rgb(0 0 0 / 14%); }
.choice-search { padding: 2px; margin-bottom: 4px; }
.choice-shortcuts { display: flex; gap: 8px; padding: 2px 8px 6px; }
.choice-shortcut { width: 100%; min-height: 32px; padding: 5px 0; border: 0; background: transparent; color: inherit; font: inherit; text-align: left; cursor: pointer; }
.choice-shortcut:disabled { opacity: .5; cursor: default; }
.choice-shortcut:hover:not(:disabled) { color: var(--iini-accent); }
.choice-shortcut:focus-visible { outline: 2px solid var(--iini-accent); }
.choice-hint { padding: 8px; font-size: 12px; color: var(--iini-text-muted); }
.choice-options { max-height: 240px; overflow-y: auto; }
.choice-option { display: flex; align-items: center; gap: 8px; width: 100%; min-height: 32px; padding: 5px 8px; border: 0; border-radius: 4px; background: transparent; color: inherit; font: inherit; text-align: left; cursor: pointer; }
.choice-option:hover { background: var(--iini-sunken); }
.choice-option:focus-visible { outline: 2px solid var(--iini-accent); outline-offset: -2px; }
.choice-option:disabled { opacity: .5; cursor: default; }
.choice-option-label { min-width: 0; flex: 1; overflow-wrap: anywhere; }
.choice-option-label :deep(.person-label) { display: flex; }
.choice-check { margin-left: auto; color: var(--iini-text-muted); }
.choice-empty { color: var(--iini-text-muted); }
</style>
