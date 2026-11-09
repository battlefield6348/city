<script setup lang="ts">
import { computed, h, onBeforeUnmount, ref, watch } from 'vue';
import { NSelect, type SelectOption } from 'naive-ui';
import { api } from '@/api/client';
import type { IssueSummary } from '@/api/issues';
import IssueTypeTag from './IssueTypeTag.vue';
import { hiddenCandidates, linkCandidates } from './linkSearch';

// 新增關聯時挑對象的搜尋選單（S82）：打標題關鍵字或單號就列出符合的工單，選一張，不用自己記單號。
// 走清單 API 的 `q`（標題或單號，不分大小寫），停 300ms 才查；沒打字時列最新的幾張。
// selfKey：這張工單自己（不能關聯自己）；linkedKeys：已經用目前選的關聯類型連著的工單（列出但停用）。
const props = defineProps<{ selfKey: string; linkedKeys: ReadonlySet<string>; disabled?: boolean }>();
const value = defineModel<string | null>('value', { required: true });

const found = ref<IssueSummary[]>([]);
const picked = ref<IssueSummary | null>(null); // 選了之後那張要留在選項裡，不然輸入框顯示不出它的名稱；值被清掉（送出、換單、換關聯類型）就跟著清
const loading = ref(false);
const failed = ref(false);
let seq = 0;
let timer: ReturnType<typeof setTimeout> | undefined;

async function search(q: string) {
  const mine = ++seq;
  loading.value = true;
  try {
    const list = await api<IssueSummary[]>('GET', `/issues?q=${encodeURIComponent(q.trim())}`);
    if (mine !== seq) return;
    found.value = list;
    failed.value = false;
  } catch {
    if (mine === seq) failed.value = true;
  } finally {
    if (mine === seq) loading.value = false;
  }
}
watch(value, (v) => { if (v === null) picked.value = null; });
const onSearch = (q: string) => {
  seq++; // 還在路上的上一次搜尋作廢，它回來時不能把 loading 關掉
  loading.value = true; // 停頓 300ms 的期間也算搜尋中：不然選單會閃「找不到符合的工單」或停在上一次的結果
  clearTimeout(timer);
  timer = setTimeout(() => void search(q), 300);
};
// 打開時（還沒打字）先列最新的，讓人知道這裡可以搜
const onFocus = () => { if (!found.value.length && !loading.value) void search(''); };
onBeforeUnmount(() => clearTimeout(timer));

const options = computed<SelectOption[]>(() => {
  const list = linkCandidates(found.value, { selfKey: props.selfKey, linkedKeys: props.linkedKeys });
  const opts: SelectOption[] = list.map(({ issue, disabled }) => ({ value: issue.key, label: `${issue.key} ${issue.summary}`, disabled, issue }));
  // 選中的那張只在「現在的值就是它」時補進來（輸入框要顯示名稱），已經清掉的值不留
  const p = picked.value;
  if (p && value.value === p.key && !opts.some((o) => o.value === p.key)) opts.unshift({ value: p.key, label: `${p.key} ${p.summary}`, issue: p });
  const hidden = hiddenCandidates(found.value, { selfKey: props.selfKey });
  if (hidden) opts.push({ value: '__more', label: `還有 ${hidden} 筆，請輸入更精確的關鍵字`, disabled: true, more: true });
  return opts;
});

function change(key: string | null) {
  // 從目前的選項取那張工單（不要從 found 找：選的瞬間 found 可能剛被新的搜尋結果換掉）
  picked.value = key ? ((options.value.find((o) => o.value === key)?.issue as IssueSummary | undefined) ?? null) : null;
  value.value = key;
}
const renderLabel = (o: SelectOption) => {
  if (o.more) return h('span', { class: 'link-option-note' }, o.label as string);
  const issue = o.issue as IssueSummary;
  return h('span', { class: 'link-option' }, [
    h(IssueTypeTag, { type: issue.type }),
    h('span', { class: 'link-option-key' }, issue.key),
    h('span', { class: 'link-option-summary' }, issue.summary),
    o.disabled ? h('span', { class: 'link-option-note' }, '已關聯') : null
  ]);
};
</script>

<template>
  <n-select
    :value="value"
    :options="options"
    :render-label="renderLabel"
    :loading="loading"
    :disabled="disabled"
    :filter="() => true"
    :consistent-menu-width="false"
    filterable
    remote
    clearable
    size="small"
    placeholder="搜尋標題或單號"
    aria-label="關聯對象"
    class="link-select"
    @update:value="change"
    @search="onSearch"
    @focus="onFocus"
  >
    <template #empty>{{ failed ? '搜尋失敗，請再試一次' : loading ? '搜尋中…' : '找不到符合的工單' }}</template>
  </n-select>
</template>

<style scoped>
.link-select { width: 260px; }
:global(.link-option) { display: flex; align-items: center; gap: 8px; min-width: 0; max-width: 460px; }
:global(.link-option-key) { flex: none; color: var(--iini-text-key); font-family: monospace; font-size: 12px; }
:global(.link-option-summary) { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
:global(.link-option-note) { flex: none; color: var(--iini-text-muted); font-size: 12px; }
</style>
