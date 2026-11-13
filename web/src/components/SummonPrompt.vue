<script setup lang="ts">
// 管理員在冒險者公會召回所有人（S136）：不在城市頁的人跳一則通知，按「前往」進城市並直接打開公會（CityView 照 ?guild=1 開）；
// 在城市頁的人由 CityView 自己直接打開公會，這裡不管。自己召回的、檢視者（進不了城市）不跳。App.vue 掛在 n-message-provider 裡面。
import { h, onBeforeUnmount } from 'vue';
import { useRouter } from 'vue-router';
import { NButton, useMessage } from 'naive-ui';
import { onSummon } from '@/realtime';
import { useAuthStore } from '@/stores/auth';

const router = useRouter();
const message = useMessage();
const auth = useAuthStore();
const off = onSummon((by) => {
  if (by === auth.user?.id || !auth.canEdit || router.currentRoute.value.name === 'city') return;
  const m = message.info(
    () =>
      h('span', { 'data-testid': 'summon-prompt' }, [
        '管理員召集大家到冒險者公會 ',
        h(NButton, { size: 'tiny', type: 'primary', onClick: () => { m.destroy(); router.push({ name: 'city', query: { guild: '1' } }); } }, () => '前往')
      ]),
    { duration: 15000, closable: true }
  );
});
onBeforeUnmount(off);
</script>

<template>
  <span hidden />
</template>
