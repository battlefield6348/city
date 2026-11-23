<script setup lang="ts">
// PS5 開賣搶購賽（S180）的畫面：只有在賣場裡的人看得到。集合時倒數、比賽中名次與道具、結束時冠軍與自己的名次。
import { computed } from 'vue';
import type { RushHud } from './CityScene';

const props = defineProps<{ info: RushHud; nameOf: (conn: number) => string }>();

const winnerName = computed(() => {
  const w = props.info.winner;
  if (w === null) return null;
  if (w === props.info.me) return '你';
  return w < 0 ? `搶購阿姨 #${-w}` : props.nameOf(w);
});
const mmss = (n: number) => `${Math.floor(n / 60)}:${String(n % 60).padStart(2, '0')}`;
</script>

<template>
  <div class="rush" role="status" aria-live="polite" data-testid="city-rush">
    <template v-if="info.phase === 'call'">
      <div class="rush-title">📣 PS5 限量 1 台 · {{ info.left }} 秒後開賣</div>
      <div class="rush-sub">到起跑線後面集合 · 開跑後衝到最裡面搶 · 左鍵用撿到的道具 · 小心擺錘、旋轉桿和紙箱牆</div>
    </template>
    <template v-else-if="info.phase === 'run'">
      <div class="rush-title">🏃 搶購中 · 第 {{ info.rank }} / {{ info.total }} 名 · 離 PS5 {{ info.dist }} 公尺</div>
      <div class="rush-sub">
        <span v-if="info.item" class="rush-item">手上：{{ info.item }}（左鍵用）</span>
        <span v-else>撿地上發光的道具 · 打中的人會被傳回起點</span>
        · 剩 {{ mmss(info.left) }}
      </div>
    </template>
    <template v-else>
      <div class="rush-title">{{ winnerName ? `🏆 ${winnerName}搶到 PS5 了！` : '⌛ 時間到，這批流標' }}</div>
      <div v-if="info.winner !== info.me && info.rank" class="rush-sub">你是第 {{ info.rank }} / {{ info.total }} 名 · 下一批 10 分鐘後開賣</div>
      <div v-else class="rush-sub">下一批 10 分鐘後開賣</div>
    </template>
  </div>
</template>

<style scoped>
/* HUD 固定深底白字（同通緝、擊殺通知） */
.rush {
  position: absolute;
  top: 56px;
  left: 50%;
  transform: translateX(-50%);
  max-width: calc(100% - 32px);
  padding: 8px 16px;
  border-radius: 8px;
  background: rgba(15, 23, 42, 0.82);
  border: 1px solid #c8102e;
  color: #fff;
  text-align: center;
  pointer-events: none;
  z-index: 3;
}
.rush-title {
  font-size: 18px;
  font-weight: 700;
}
.rush-sub {
  margin-top: 2px;
  font-size: 13px;
  opacity: 0.9;
}
.rush-item {
  color: #fde047;
  font-weight: 700;
}
</style>
