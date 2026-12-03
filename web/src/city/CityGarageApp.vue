<script setup lang="ts">
// 手機的「我的車」分頁（S131）：挑一款自己的車，走路時按 C 叫到身旁
// S226：分「我的車」「我的機車」兩區，機車由 C 輪盤「🏍️ 我的機車」叫
import { MY_CARS, MY_MOTOS, SUMMON_COOLDOWN, type MyVehicle } from './myVehicle';

defineProps<{ selected: MyVehicle; moto: MyVehicle }>();
const emit = defineEmits<{ pick: [v: MyVehicle]; pickMoto: [v: MyVehicle] }>();
const groups = [
  { title: '我的車', list: MY_CARS, moto: false },
  { title: '我的機車', list: MY_MOTOS, moto: true }
];
</script>

<template>
  <div class="garage" data-testid="phone-garage">
    <p class="garage-help">走路時點一下 <kbd>C</kbd> 叫我的車；按住 <kbd>C</kbd> 拖到「🏍️ 我的機車」叫機車。同時只會有一台，再叫一次舊的會收走（{{ SUMMON_COOLDOWN }} 秒叫一次）。</p>
    <template v-for="g in groups" :key="g.title">
      <h4 class="garage-title">{{ g.title }}</h4>
      <div class="garage-list" role="radiogroup" :aria-label="g.title">
        <button
          v-for="v in g.list"
          :key="v.name"
          type="button"
          role="radio"
          class="garage-car"
          :class="{ picked: v.name === (g.moto ? moto : selected) }"
          :aria-checked="v.name === (g.moto ? moto : selected)"
          :data-testid="`garage-${v.name}`"
          @click="g.moto ? emit('pickMoto', v.name) : emit('pick', v.name)"
        >
          {{ v.label }}<span v-if="v.name === (g.moto ? moto : selected)" class="garage-mark">✓</span>
        </button>
      </div>
    </template>
  </div>
</template>

<style scoped>
.garage-help { margin: 0 0 12px; font-size: 13px; color: var(--iini-text-muted); line-height: 1.5; }
.garage-help kbd { padding: 0 5px; border: 1px solid var(--iini-border); border-radius: 4px; font-family: inherit; }
.garage-title { margin: 12px 0 6px; font-size: 13px; font-weight: 600; }
.garage-list { display: grid; grid-template-columns: repeat(2, 1fr); gap: 8px; }
.garage-car {
  display: flex; justify-content: space-between; align-items: center;
  padding: 10px 12px; border: 1px solid var(--iini-border); border-radius: 8px;
  background: var(--iini-card); color: inherit; font: inherit; cursor: pointer; text-align: left;
}
.garage-car:focus-visible { outline: 2px solid var(--iini-accent); outline-offset: 1px; }
.garage-car.picked { border-color: var(--iini-accent); color: var(--iini-accent); font-weight: 600; }
.garage-mark { margin-left: 6px; }
</style>
