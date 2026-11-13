<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue';
import { springBoardPattern } from './springBoard';
const props = withDefaults(defineProps<{ pixel?: boolean }>(), { pixel: false });
const emit = defineEmits<{ arrive: []; done: [] }>();
const phase = ref<'raise' | 'scan' | 'success' | 'fade' | 'reveal'>('raise');
const cells = springBoardPattern().flatMap((row, y) => row.flatMap((on, x) => on ? [{ x, y }] : []));
const timers: ReturnType<typeof setTimeout>[] = [];
onMounted(() => {
  const after = (ms: number, action: () => void) => timers.push(setTimeout(action, ms));
  if (props.pixel) {
    after(300, () => { phase.value = 'scan'; });
    after(1100, () => { phase.value = 'success'; });
    after(1750, () => { phase.value = 'fade'; });
    after(2100, () => emit('arrive'));
    after(2400, () => { phase.value = 'reveal'; });
    after(4400, () => emit('done'));
  } else {
    after(500, () => { phase.value = 'scan'; });
    after(1600, () => { phase.value = 'fade'; });
    after(1900, () => emit('arrive'));
    after(2500, () => emit('done'));
  }
});
onBeforeUnmount(() => timers.forEach(clearTimeout));
</script>
<template>
  <div class="spring-scan" :class="[`spring-scan--${phase}`, { 'spring-scan--pixel': pixel }]" role="status" aria-live="polite" aria-label="拿出手機掃描告示牌">
    <div class="spring-scan-phone">
      <div class="spring-scan-hand" />
      <div class="spring-scan-device">
        <div class="spring-scan-speaker" />
        <div class="spring-scan-screen">
          <span class="spring-scan-caption">{{ phase === 'success' ? '原來，入口在這裡。' : phase === 'raise' ? '拿出手機…' : '掃描中…' }}</span>
          <div class="spring-scan-finder">
            <svg viewBox="-3 -3 31 31" aria-hidden="true"><rect x="-3" y="-3" width="31" height="31" fill="#f7f3df" /><rect v-for="cell in cells" :key="`${cell.x}:${cell.y}`" :x="cell.x" :y="cell.y" width="1" height="1" fill="#314a3e" /></svg>
            <div class="spring-scan-line" />
          </div>
          <span class="spring-scan-dot" />
        </div>
      </div>
    </div>
    <div v-if="pixel" class="spring-pixel-steam" aria-hidden="true"><i v-for="i in 7" :key="i" :style="{ '--i': i }" /></div>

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
.spring-scan--pixel { background: #132f28e8; transition: background .5s; }
.spring-scan--pixel .spring-scan-phone { top: 50%; bottom: auto; width: min(330px, calc(100vw - 48px)); height: 330px; transform: translate(-50%, -50%); animation: none; }
.spring-scan--pixel .spring-scan-hand, .spring-scan--pixel .spring-scan-speaker, .spring-scan--pixel .spring-scan-dot { display: none; }
.spring-scan--pixel .spring-scan-device { height: 100%; box-sizing: border-box; border: 2px solid #8ca98a; border-radius: 0; padding: 16px; background: #203f34; box-shadow: 8px 8px 0 #0b201c; }
.spring-scan--pixel .spring-scan-screen { border-radius: 0; background: transparent; }
.spring-scan--pixel .spring-scan-caption { font-size: 15px; letter-spacing: 1px; }
.spring-scan--pixel.spring-scan--success .spring-scan-finder { border-color: #f4e5a8; box-shadow: 0 0 0 5px #e6d89a38; }
.spring-scan--pixel.spring-scan--fade .spring-scan-phone, .spring-scan--pixel.spring-scan--reveal .spring-scan-phone { opacity: 0; transition: opacity .2s; }
.spring-scan--pixel .spring-scan-fade { background: #d6e5cf; }
.spring-scan--pixel.spring-scan--reveal { background: transparent; }
.spring-pixel-steam { position: absolute; inset: 0; z-index: 2; pointer-events: none; overflow: hidden; }
.spring-pixel-steam i { position: absolute; left: calc((var(--i) - 1) * 17% - 12%); bottom: -45%; width: 32%; height: 60%; background: #d6e5cf; box-shadow: -24px -24px 0 #d6e5cf, 24px -48px 0 #d6e5cf, 48px 24px 0 #d6e5cf; opacity: 0; transform: translateY(0); }
.spring-scan--pixel.spring-scan--fade .spring-pixel-steam i { opacity: 1; transform: translateY(-180%); transition: transform .7s ease-out, opacity .2s; transition-delay: calc(var(--i) * .025s); }
.spring-scan--pixel.spring-scan--reveal .spring-pixel-steam i { opacity: .16; transform: translateY(-60%); transition: transform 2s ease-out, opacity 1.2s; }
.spring-reveal { position: absolute; inset: auto 0 10%; z-index: 3; text-align: center; color: #fff5cf; text-shadow: 2px 2px 0 #203b31; animation: spring-title-in .6s ease-out both; pointer-events: none; }
.spring-reveal span { display: block; font-size: 12px; letter-spacing: 6px; }
.spring-reveal strong { display: block; margin: 10px 0; font-size: clamp(28px, 5vw, 42px); font-weight: 600; letter-spacing: 8px; }
.spring-reveal p { font-size: 13px; letter-spacing: 2px; }
@keyframes spring-title-in { from { opacity: 0; transform: translateY(8px); } to { opacity: 1; transform: translateY(0); } }
@media (prefers-reduced-motion: reduce) { .spring-pixel-steam i, .spring-reveal { animation: none; transition: none !important; } }
@keyframes phone-raise { from { transform: translate(-50%, 115%) rotate(16deg); } to { transform: translate(-50%, 0) rotate(-4deg); } }
@keyframes scan-sweep { from { top: 0; } to { top: calc(100% - 3px); } }
@media (prefers-reduced-motion: reduce) { .spring-scan-phone, .spring-scan-line { animation: none; } .spring-scan-fade { transition: none; } }
</style>
