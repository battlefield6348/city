<script setup lang="ts">
// 描述、留言的輸入框（S240）：打 @ 跳出成員選單，選了插入「@帳號 」；存檔時後端照 @帳號 通知被標記的人。
// 貼上、拖進檔案的 v-on 照樣傳下去（落在外層，textarea 的事件會冒泡上來）。
import { computed } from 'vue';
import { NMention } from 'naive-ui';

import { usePeopleStore } from '@/stores/people';

const value = defineModel<string>('value', { required: true });
defineProps<{ placeholder?: string; minRows?: number }>();
const people = usePeopleStore();
people.ensure().catch(() => {});
// 只列啟用中的人（停用的不會收到通知）；名字和帳號都搜得到
const options = computed(() =>
  people.people.filter((p) => p.active && !p.removed).map((p) => ({ label: `${p.display_name}（${p.username}）`, value: p.username }))
);
</script>

<template>
  <n-mention v-model:value="value" type="textarea" :autosize="{ minRows: minRows ?? 2 }" :placeholder="placeholder" :options="options" />
</template>
