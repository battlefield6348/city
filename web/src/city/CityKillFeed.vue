<script setup lang="ts">
import { onBeforeUnmount, ref } from 'vue';

import { CYBER_LABELS } from './cyberArms';
import { KILL_LABELS, type KillHow } from './kills';

// 一則擊殺：killer 是 null 時沒有兇手（被車流撞、摔死、墜機、炸到自己）；mine 是跟自己有關（自己殺的或自己死的，CS 那樣框起來）
export interface KillLine {
  id: number;
  killer: string | null;
  victim: string;
  how: KillHow;
  mine: boolean;
  at: number; // performance.now()
}

// neon：AI 城，武器照賽博龐克名稱（其他死法不變）
// wand：S229 魔法城，手槍顯示成魔杖
const props = defineProps<{ lines: KillLine[]; neon?: boolean; wand?: boolean }>();
const label = (how: KillHow) => (props.wand && how === 'pistol' ? '魔杖' : props.neon && Object.prototype.hasOwnProperty.call(CYBER_LABELS, how) ? CYBER_LABELS[how as keyof typeof CYBER_LABELS] : KILL_LABELS[how]);

const SHOW_MS = 6000; // 一則顯示多久
const now = ref(performance.now());
const tick = setInterval(() => (now.value = performance.now()), 500);
onBeforeUnmount(() => clearInterval(tick));
</script>

<template>
  <div class="kill-feed" role="log" aria-live="polite" aria-label="擊殺通知" data-testid="city-kill-feed">
    <template v-for="l in lines" :key="l.id">
      <div v-if="now - l.at < SHOW_MS" class="kill-line" :class="{ 'kill-line--mine': l.mine }">
        <span v-if="l.killer" class="kill-name">{{ l.killer }}</span>
        <span class="kill-how">{{ label(l.how) }}</span>
        <span class="kill-name kill-victim">{{ l.victim }}</span>
      </div>
    </template>
  </div>
</template>

<style scoped>
/* 疊在城市右上角、行走按鈕下面；不擋點擊。HUD 固定深底白字（跟狙擊鏡、死亡畫面一樣，兩種主題同一個樣子） */
.kill-feed {
  position: absolute;
  z-index: 2;
  top: 104px; /* 通緝星星（S56）在上面 */
  right: 12px;
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 4px;
  pointer-events: none;
}
.kill-line {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 3px 10px;
  border: 2px solid transparent;
  border-radius: 4px;
  background: rgba(0, 0, 0, 0.6);
  color: #fff;
  font-size: 14px;
  white-space: nowrap;
  animation: kill-in 0.2s ease-out;
}
.kill-line--mine {
  border-color: #e5484d;
}
.kill-name {
  font-weight: 600;
}
.kill-victim {
  color: #ffb4b4;
}
.kill-how {
  padding: 0 6px;
  border-radius: 3px;
  background: rgba(255, 255, 255, 0.18);
  font-size: 12px;
}
@keyframes kill-in {
  from {
    opacity: 0;
    transform: translateX(12px);
  }
}
@media (prefers-reduced-motion: reduce) {
  .kill-line {
    animation: none;
  }
}
</style>
