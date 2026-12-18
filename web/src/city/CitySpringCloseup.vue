<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue';
const emit=defineEmits<{close:[]}>();
const button=ref<HTMLButtonElement|null>(null);
const base=import.meta.env.BASE_URL;
function onKey(e:KeyboardEvent){if(e.code==='Escape'){e.preventDefault();e.stopImmediatePropagation();emit('close');}}
onMounted(()=>{button.value?.focus({preventScroll:true});window.addEventListener('keydown',onKey,true);});
onBeforeUnmount(()=>window.removeEventListener('keydown',onKey,true));
</script>
<template>
  <div class="spring-closeup" role="dialog" aria-modal="true" aria-label="溫泉大姊近景" data-testid="spring-host-closeup">
    <div class="spring-closeup-water" aria-hidden="true" />
    <img class="spring-closeup-host" :src="`${base}sprites/spring-pixel/host-closeup-pixel.png`" alt="大姊頭包白毛巾，笑著靠在溫泉池邊比 V" draggable="false" />
    <div class="spring-closeup-actions"><button ref="button" type="button" @click="emit('close')">繼續泡湯 <span aria-hidden="true">→</span></button></div>
  </div>
</template>
<style scoped>
.spring-closeup { position: absolute; inset: 0; z-index: 24; overflow: hidden; background: linear-gradient(#173b35e6, #3f7167e8 65%, #61968b); display: flex; justify-content: center; align-items: flex-end; }
.spring-closeup-water { position: absolute; inset: 65% 0 0; background: repeating-linear-gradient(0deg, #88b4a126 0 3px, transparent 3px 24px); }
.spring-closeup-host { position: relative; display: block; width: auto; height: min(92%, 920px); max-width: 100%; object-fit: contain; object-position: center bottom; image-rendering: pixelated; user-select: none; }
.spring-closeup-actions { position: absolute; inset: auto 20px 20px; display: flex; justify-content: flex-end; }
button { padding: 10px 18px; border: 2px solid #e0d9ae; border-radius: 2px; background: #203f35ee; color: #fff3c9; box-shadow: 3px 3px 0 #102d28; font: inherit; font-size: 14px; cursor: pointer; }
button:hover { background: #315b49; }
button:focus-visible { outline: 2px solid #fff4c5; outline-offset: 4px; }
@media(max-width:600px){.spring-closeup-host { width: 100%; height: auto; max-height: 90%; }.spring-closeup-actions { bottom: max(18px,env(safe-area-inset-bottom)); }}
</style>
