<script setup lang="ts">
import { MAX_STARS } from './wanted';

// 通緝星星（S56）：右上角、行走按鈕下面；警察看不到你時閃（躲過一陣子就消）
// red：魔法城擊破滿 50 名多出的紅星（噬光幽影），接在後面、不跟著閃
defineProps<{ stars: number; evading: boolean; red?: number }>();
</script>

<template>
  <div v-if="stars || red" class="wanted" :class="{ 'wanted--evading': evading }" role="status" :aria-label="`通緝 ${stars} 星${red ? `，紅星 ${red} 顆` : ''}${evading ? '，躲藏中' : ''}`" data-testid="city-wanted">
    <span v-for="i in MAX_STARS" :key="i" class="wanted-star" :class="{ 'wanted-star--on': i <= stars }" aria-hidden="true">★</span>
    <span v-for="i in red ?? 0" :key="`r${i}`" class="wanted-star wanted-star--red" aria-hidden="true">★</span>
  </div>
</template>

<style scoped>
/* HUD 固定深底（同擊殺通知），兩種主題同一個樣子 */
.wanted {
  position: absolute;
  z-index: 2;
  top: 60px;
  right: 12px;
  padding: 2px 10px;
  border-radius: 8px;
  background: rgba(16, 18, 24, 0.6);
  font-size: 26px;
  line-height: 1.2;
  letter-spacing: 2px;
  pointer-events: none;
}
.wanted-star {
  color: rgba(255, 255, 255, 0.25);
}
.wanted-star--red {
  color: #ff3b4e;
  text-shadow: 0 0 8px rgba(255, 59, 78, 0.85);
}
.wanted-star--on {
  color: #ffd23f;
  text-shadow: 0 0 6px rgba(255, 210, 63, 0.7);
}
.wanted--evading .wanted-star--on {
  animation: wanted-blink 0.8s steps(2, jump-none) infinite;
}
@keyframes wanted-blink {
  50% {
    opacity: 0.25;
  }
}
@media (prefers-reduced-motion: reduce) {
  .wanted--evading .wanted-star--on {
    animation: none;
    opacity: 0.55;
  }
}
</style>
