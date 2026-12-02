<script setup lang="ts">
// 車庫改裝面板（S201）：開車停在住家車庫改裝區按 E 打開。點顏色馬上預覽在車上（只有自己看得到），
// 儲存後存成「我的車」的改裝（carMod.ts，存在這台電腦），正在開的這台變成我的車；取消或 Esc 不存
import { ref, watch } from 'vue';
import { MY_VEHICLES } from './myVehicle';
import { NEONS, PAINTS, sameMod, type CarMod } from './carMod';

const props = defineProps<{ current: CarMod; vehicle: string }>();
const emit = defineEmits<{ preview: [mod: CarMod]; save: [mod: CarMod]; close: [] }>();

const draft = ref<CarMod>({ ...props.current });
watch(draft, (m) => emit('preview', { ...m }), { deep: true });

const label = MY_VEHICLES.find((v) => v.name === props.vehicle)?.label ?? null;
</script>

<template>
  <div class="car-mod" role="dialog" aria-label="車庫改裝" data-testid="car-mod">
    <h3 class="car-mod-title">🔧 改裝我的車</h3>
    <p class="car-mod-help">
      <template v-if="label">儲存後這台<strong>{{ label }}</strong>就是你的車，按 C 叫出來也是這個樣子。</template>
      <template v-else>這台不能當「我的車」，改裝會存起來套在你手機選的車上。</template>
      只有你自己看得到。
    </p>

    <div class="car-mod-group">
      <div class="car-mod-label">車身烤漆</div>
      <div class="car-mod-swatches" role="radiogroup" aria-label="車身烤漆">
        <button type="button" class="swatch stock" :class="{ picked: !draft.paint }" role="radio" :aria-checked="!draft.paint" data-testid="car-mod-paint-stock" @click="draft.paint = null">原廠</button>
        <button
          v-for="p in PAINTS"
          :key="p.hex"
          type="button"
          class="swatch"
          :class="{ picked: draft.paint === p.hex }"
          role="radio"
          :aria-checked="draft.paint === p.hex"
          :title="p.name"
          :aria-label="p.name"
          :style="{ background: p.hex }"
          :data-testid="`car-mod-paint-${p.hex.slice(1)}`"
          @click="draft.paint = p.hex"
        />
      </div>
    </div>

    <div class="car-mod-group">
      <div class="car-mod-label">底盤霓虹燈</div>
      <div class="car-mod-swatches" role="radiogroup" aria-label="底盤霓虹燈">
        <button type="button" class="swatch stock" :class="{ picked: !draft.neon }" role="radio" :aria-checked="!draft.neon" data-testid="car-mod-neon-off" @click="draft.neon = null">關</button>
        <button
          v-for="n in NEONS"
          :key="n.hex"
          type="button"
          class="swatch neon"
          :class="{ picked: draft.neon === n.hex }"
          role="radio"
          :aria-checked="draft.neon === n.hex"
          :title="n.name"
          :aria-label="n.name"
          :style="{ background: n.hex, boxShadow: `0 0 8px ${n.hex}` }"
          :data-testid="`car-mod-neon-${n.hex.slice(1)}`"
          @click="draft.neon = n.hex"
        />
      </div>
    </div>

    <div class="car-mod-actions">
      <button type="button" class="btn" data-testid="car-mod-cancel" @click="emit('close')">取消（Esc）</button>
      <button type="button" class="btn primary" :disabled="sameMod(draft, current) && !label" data-testid="car-mod-save" @click="emit('save', { ...draft })">儲存</button>
    </div>
  </div>
</template>

<style scoped>
/* 城市 HUD：固定深底白字（不跟深淺主題），放右邊不擋車子 */
.car-mod {
  position: absolute;
  right: 16px;
  top: 50%;
  transform: translateY(-50%);
  width: 280px;
  max-width: calc(100% - 32px);
  padding: 16px;
  border-radius: 10px;
  background: rgba(16, 18, 24, 0.88);
  color: #f3f4f6;
  z-index: 5;
  box-shadow: 0 6px 24px rgba(0, 0, 0, 0.4);
}
.car-mod-title { margin: 0 0 6px; font-size: 16px; }
.car-mod-help { margin: 0 0 12px; font-size: 12px; line-height: 1.5; color: #cbd5e1; }
.car-mod-group { margin-bottom: 12px; }
.car-mod-label { font-size: 13px; margin-bottom: 6px; color: #e5e7eb; }
.car-mod-swatches { display: flex; flex-wrap: wrap; gap: 6px; }
.swatch {
  width: 28px;
  height: 28px;
  border-radius: 6px;
  border: 2px solid rgba(255, 255, 255, 0.25);
  cursor: pointer;
  padding: 0;
}
.swatch.stock { width: auto; padding: 0 8px; background: #374151; color: #f3f4f6; font-size: 12px; }
.swatch.picked { border-color: #fbbf24; outline: 2px solid #fbbf24; outline-offset: 1px; }
.swatch:focus-visible { outline: 2px solid #93c5fd; outline-offset: 1px; }
.car-mod-actions { display: flex; justify-content: flex-end; gap: 8px; }
.btn { padding: 6px 12px; border-radius: 6px; border: 1px solid rgba(255, 255, 255, 0.3); background: transparent; color: #f3f4f6; cursor: pointer; font-size: 13px; }
.btn.primary { background: #2563eb; border-color: #2563eb; }
.btn:disabled { opacity: 0.5; cursor: default; }
</style>
