<script setup lang="ts">
// 描述、留言的輸入框（S240）：打 @ 跳出成員選單，選了插入「@帳號 」；存檔時後端照 @帳號 通知被標記的人。
// 貼上、拖進檔案的 v-on 照樣傳下去（落在外層 div，textarea 的事件會冒泡上來）。
import { computed, onMounted, ref } from 'vue';
import { NMention, type MentionOption } from 'naive-ui';

import { usePeopleStore } from '@/stores/people';
import { mentionable } from './mention';

const value = defineModel<string>('value', { required: true });
// autofocus：一打開就把游標放進去（編輯留言、描述；S241 失焦自動存，沒聚焦過就不會存）
// escape：Esc 發 escape 並擋住不讓抽屜收到（不然連詳情一起關）；沒傳就照舊
const props = defineProps<{ placeholder?: string; minRows?: number; autofocus?: boolean; escape?: boolean }>();
// submit：Ctrl／⌘＋Enter
const emit = defineEmits<{ submit: []; escape: [] }>();
const people = usePeopleStore();
people.ensure().catch(() => {});
// 只列啟用中的人（停用的不會收到通知）
const options = computed(() =>
  people.people.filter((p) => p.active && !p.removed).map((p) => ({ label: `${p.display_name}（${p.username}）`, value: p.username }))
);

const root = ref<HTMLElement | null>(null);
const shown = ref(false);
// 游標前這個 @ 算不算標記（email、網址、@Override 這種 @ 前面是帳號字元的不算，跟後端規則一樣）
const active = ref(false);
const pattern = ref('');

// 名字任一段、帳號開頭都搜得到，不分大小寫（naive-ui 預設只比 label 開頭）
function filter(p: string, o: MentionOption) {
  if (!active.value) return false;
  const q = p.toLowerCase();
  return String(o.label).toLowerCase().includes(q) || String(o.value).startsWith(q);
}

function onSearch(p: string) {
  const ta = root.value?.querySelector('textarea');
  pattern.value = p;
  active.value = !!ta && mentionable(ta.value, (ta.selectionEnd ?? 0) - p.length - 1);
}

onMounted(() => {
  if (!props.autofocus) return;
  const ta = root.value?.querySelector('textarea');
  ta?.focus({ preventScroll: true });
  ta?.setSelectionRange(ta.value.length, ta.value.length);
});

// 選單開著而且有人可選（email 後面那種沒人可選的不算）
const picking = () => shown.value && options.value.some((o) => filter(pattern.value, o));

function onKey(e: KeyboardEvent) {
  // 選字中的 Esc 也要擋：抽屜看的是 e.code，不看 isComposing，會整個關掉
  if (e.key === 'Escape' && props.escape) e.stopPropagation();
  if (e.isComposing) return;
  if (e.key === 'Enter' && (e.ctrlKey || e.metaKey) && !picking()) {
    e.preventDefault();
    emit('submit');
  } else if (e.key === 'Escape' && props.escape && !picking()) {
    // 有人可選時 Esc 只當成不選人，不取消整個編輯
    emit('escape');
  }
}

// 選單開著但沒有可選的人時，Enter、上下鍵照一般輸入框走（NMention 會吃掉換行）：在外層 capture 擋住，不讓事件到它手上
function onKeydown(e: KeyboardEvent) {
  if (!shown.value || e.isComposing || !['Enter', 'ArrowUp', 'ArrowDown'].includes(e.key)) return;
  if (!picking()) e.stopPropagation();
}
</script>

<template>
  <div ref="root" @keydown.capture="onKeydown" @keydown="onKey">
    <n-mention
      v-model:value="value"
      type="textarea"
      :autosize="{ minRows: minRows ?? 2 }"
      :placeholder="placeholder"
      :options="options"
      :filter="filter"
      @search="onSearch"
      @update:show="shown = $event"
    >
      <template #empty><span /></template>
    </n-mention>
  </div>
</template>
