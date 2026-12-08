<script setup lang="ts">
// PS5 開賣搶購賽（S180）的畫面：只有在賣場裡的人看得到。集合時倒數、比賽中名次與道具、結束時冠軍與自己的名次。
import { computed } from 'vue';
import type { RushHud } from './cityEvents';
import type { KnockCause } from './ps5Rush';

const props = defineProps<{ info: RushHud; hit: { cause: KnockCause; n: number } | null; nameOf: (conn: number) => string }>();

// 被打回起點的特效：每種原因一個圖示、一句話、一個顏色（畫面中央跳出來、四周閃那個顏色）
const HIT_FX: Record<KnockCause, { icon: string; text: string; color: string }> = {
  punch: { icon: '👊', text: '被揍飛了！', color: '#f97316' },
  tp: { icon: '🧻', text: '被衛生紙砲彈打中！', color: '#e2e8f0' },
  cart: { icon: '🛒', text: '被暴衝購物車撞飛！', color: '#94a3b8' },
  oil: { icon: '🛢️', text: '踩到沙拉油滑倒！', color: '#facc15' },
  pendulum: { icon: '🪀', text: '被擺錘甩飛！', color: '#60a5fa' },
  sweeper: { icon: '🌀', text: '被旋轉桿掃到！', color: '#f87171' },
  warp: { icon: '🧾', text: '被退貨單請回起點！', color: '#a3e635' },
  call: { icon: '📢', text: '你是第一名，被店長廣播叫回去！', color: '#e879f9' },
  rifle: { icon: '🔫', text: '被拿著 PS5 的人掃射！', color: '#ef4444' },
  grenade: { icon: '💣', text: '被拿著 PS5 的人炸飛！', color: '#f97316' },
  rocket: { icon: '🚀', text: '被拿著 PS5 的人用火箭轟飛！', color: '#dc2626' }
};
const holderName = computed(() => {
  const h = props.info.holder;
  if (h === null) return null;
  return h < 0 ? `搶購阿姨 #${-h}` : props.nameOf(h);
});
const fx = computed(() => (props.hit ? HIT_FX[props.hit.cause] : null));

const winnerName = computed(() => {
  const w = props.info.winner;
  if (w === null) return null;
  if (w === props.info.me) return '你';
  return w < 0 ? `搶購阿姨 #${-w}` : props.nameOf(w);
});
const mmss = (n: number) => `${Math.floor(n / 60)}:${String(n % 60).padStart(2, '0')}`;
</script>

<template>
  <div v-if="hit && fx" :key="hit.n" class="rush-hit" :style="{ '--hit': fx.color }" data-testid="city-rush-hit" aria-hidden="true">
    <div class="rush-hit-card">
      <div class="rush-hit-icon">{{ fx.icon }}</div>
      <div class="rush-hit-text">{{ fx.text }}</div>
      <div class="rush-hit-sub">傳回起點</div>
    </div>
  </div>
  <div class="rush" role="status" aria-live="polite" data-testid="city-rush">
    <template v-if="info.phase === 'call'">
      <div class="rush-title">📣 PS5 限量 1 台 · {{ info.left }} 秒後開賣</div>
      <div class="rush-sub">到起跑線後面集合 · 開跑後衝到最裡面搶 · 左鍵用撿到的道具 · 小心擺錘、旋轉桿和紙箱牆</div>
    </template>
    <template v-else-if="info.phase === 'run' && info.holder === info.me">
      <div class="rush-title">🎮 你拿著 PS5！再撐 {{ info.holdLeft }} 秒 · 血 {{ info.holderHp }}／10</div>
      <div class="rush-sub"><span class="rush-item">步槍、手榴彈、火箭筒（Tab 換）</span> · 打中的人傳回起點 · 你慢一成 · 不能離開賣場</div>
    </template>
    <template v-else-if="info.phase === 'run' && info.holder !== null">
      <div class="rush-title">⚔️ {{ holderName }} 拿著 PS5 · {{ info.holdLeft }} 秒後他就贏了 · 血 {{ info.holderHp }}／10</div>
      <div class="rush-sub">
        其他人都是盟友（互相打不到、速度快一成）· 圍毆他、丟道具扣他的血，打死他就換你拿
        <span v-if="info.item" class="rush-item"> · 手上：{{ info.item }}（左鍵用）</span>
      </div>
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
/* 被打回起點：四周閃顏色、中間卡片彈出來，2.2 秒淡掉（換 key 重播） */
.rush-hit {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  pointer-events: none;
  z-index: 4;
  box-shadow: inset 0 0 120px 30px var(--hit);
  animation: rush-hit-fade 2.2s ease-out forwards;
}
.rush-hit-card {
  padding: 14px 28px;
  border-radius: 12px;
  background: rgba(15, 23, 42, 0.85);
  border: 2px solid var(--hit);
  color: #fff;
  text-align: center;
  animation: rush-hit-pop 0.35s ease-out;
}
.rush-hit-icon {
  font-size: 56px;
  line-height: 1.1;
}
.rush-hit-text {
  font-size: 22px;
  font-weight: 700;
}
.rush-hit-sub {
  font-size: 13px;
  opacity: 0.85;
}
@keyframes rush-hit-fade {
  0%,
  60% {
    opacity: 1;
  }
  100% {
    opacity: 0;
  }
}
@keyframes rush-hit-pop {
  from {
    transform: scale(0.4);
  }
  70% {
    transform: scale(1.15);
  }
  to {
    transform: scale(1);
  }
}
@media (prefers-reduced-motion: reduce) {
  .rush-hit-card {
    animation: none;
  }
  .rush-hit {
    animation: rush-hit-fade 2.2s steps(1, end) forwards;
  }
}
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
