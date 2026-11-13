<script setup lang="ts">
// 手機的「我的車」分頁（S131）：挑一款自己的車，走路時按 C 叫到身旁
import { MY_VEHICLES, SUMMON_COOLDOWN, type MyVehicle } from './myVehicle';

defineProps<{ selected: MyVehicle }>();
const emit = defineEmits<{ pick: [v: MyVehicle] }>();
</script>

<template>
  <div class="garage" data-testid="phone-garage">
    <p class="garage-help">走路時按 <kbd>C</kbd> 把你的車叫到身旁；同時只會有一台，再叫一次舊的會收走（{{ SUMMON_COOLDOWN }} 秒叫一次）。</p>
    <div class="garage-list" role="radiogroup" aria-label="我的車">
      <button
        v-for="v in MY_VEHICLES"
        :key="v.name"
        type="button"
        role="radio"
        class="garage-car"
        :class="{ picked: v.name === selected }"
        :aria-checked="v.name === selected"
        :data-testid="`garage-${v.name}`"
        @click="emit('pick', v.name)"
      >
        {{ v.label }}<span v-if="v.name === selected" class="garage-mark">✓</span>
      </button>
    </div>
  </div>
</template>

<style scoped>
.garage-help { margin: 0 0 12px; font-size: 13px; color: var(--iini-text-muted); line-height: 1.5; }
.garage-help kbd { padding: 0 5px; border: 1px solid var(--iini-border); border-radius: 4px; font-family: inherit; }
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
