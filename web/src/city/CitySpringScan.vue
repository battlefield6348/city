<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue';
import { springBoardPattern } from './springBoard';
const emit = defineEmits<{ arrive: []; done: [] }>();
const phase = ref<'raise' | 'scan' | 'fade'>('raise');
const cells = springBoardPattern().flatMap((row, y) => row.flatMap((on, x) => on ? [{ x, y }] : []));
const timers: ReturnType<typeof setTimeout>[] = [];
onMounted(() => {
  timers.push(setTimeout(() => { phase.value = 'scan'; }, 500));
  timers.push(setTimeout(() => { phase.value = 'fade'; }, 1600));
  timers.push(setTimeout(() => emit('arrive'), 1900));
  timers.push(setTimeout(() => emit('done'), 2500));
});
onBeforeUnmount(() => timers.forEach(clearTimeout));
</script>
<template>
  <div class="spring-scan" :class="`spring-scan--${phase}`" role="status" aria-live="polite" aria-label="拿出手機掃描告示牌">
    <div class="spring-scan-phone">
      <div class="spring-scan-hand" />
      <div class="spring-scan-device">
        <div class="spring-scan-speaker" />
        <div class="spring-scan-screen">
          <span class="spring-scan-caption">{{ phase === 'raise' ? '拿出手機…' : '掃描中…' }}</span>
          <div class="spring-scan-finder">
            <svg viewBox="-3 -3 31 31" aria-hidden="true"><rect x="-3" y="-3" width="31" height="31" fill="#f7f3df" /><rect v-for="cell in cells" :key="`${cell.x}:${cell.y}`" :x="cell.x" :y="cell.y" width="1" height="1" fill="#314a3e" /></svg>
            <div class="spring-scan-line" />
          </div>
          <span class="spring-scan-dot" />
        </div>
      </div>
    </div>
    <div class="spring-scan-fade" />
  </div>
</template>
<style scoped>
.spring-scan { position: absolute; inset: 0; z-index: 25; overflow: hidden; pointer-events: auto; }
.spring-scan-phone { position: absolute; left: 50%; bottom: -32px; width: 230px; height: 410px; transform: translateX(-50%) rotate(-4deg); animation: phone-raise .6s ease-out both; }
.spring-scan-device { position: relative; height: 370px; padding: 19px 12px 22px; border: 5px solid #253838; border-radius: 26px; background: #374947; box-shadow: 0 12px 50px #0005; }
.spring-scan-speaker { width: 42px; height: 5px; margin: -9px auto 12px; border-radius: 4px; background: #152824; }
.spring-scan-screen { position: relative; height: 100%; background: #86aaa1dd; border-radius: 10px; display: flex; flex-direction: column; align-items: center; justify-content: space-evenly; }
.spring-scan-caption { color: #fffde8; font-size: 16px; letter-spacing: 2px; }
.spring-scan-finder { position: relative; width: 170px; height: 170px; border: 3px solid #ecf5bc; }
.spring-scan-finder svg { width: 100%; height: 100%; image-rendering: pixelated; }
.spring-scan-line { position: absolute; inset: 0 0 auto; height: 3px; box-shadow: 0 0 10px #bceab3; background: #bceab3; opacity: 0; }
.spring-scan--scan .spring-scan-line { opacity: 1; animation: scan-sweep .85s ease-in-out infinite alternate; }
.spring-scan-dot { width: 26px; height: 26px; border: 3px solid #e5eed8; border-radius: 50%; }
.spring-scan-hand { position: absolute; width: 115px; height: 210px; background: #d9a783; border: 7px solid #bb876a; border-radius: 45px 45px 0 0; right: -46px; top: 198px; transform: rotate(-15deg); }
.spring-scan-fade { position: absolute; inset: 0; background: #14201b; opacity: 0; transition: opacity .3s ease; }
.spring-scan--fade .spring-scan-fade { opacity: 1; }
@keyframes phone-raise { from { transform: translate(-50%, 115%) rotate(16deg); } to { transform: translate(-50%, 0) rotate(-4deg); } }
@keyframes scan-sweep { from { top: 0; } to { top: calc(100% - 3px); } }
@media (prefers-reduced-motion: reduce) { .spring-scan-phone, .spring-scan-line { animation: none; } .spring-scan-fade { transition: none; } }
</style>
