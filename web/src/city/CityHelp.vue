<script setup lang="ts">
import { NModal } from 'naive-ui';
import PageHeading from '@/components/PageHeading.vue';
import { renderMarkdown } from '@/issues/markdown';
import { seaHelp } from './help';
const show=defineModel<boolean>('show',{default:false});
const html=renderMarkdown(seaHelp.body);
</script>
<template>
 <n-modal v-model:show="show" preset="card" title="城市玩法" style="width:min(720px,calc(100vw - 32px));max-height:85vh;overflow:auto" aria-label="城市玩法">
  <page-heading :title="seaHelp.title" />
  <div class="city-help" v-html="html" />
 </n-modal>
</template>
<style scoped>
.city-help{line-height:1.8}.city-help :deep(h2){font-size:18px;margin-top:24px}
</style>
