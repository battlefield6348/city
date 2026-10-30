<script setup lang="ts">
// 武器店（S35，使用者要求：拿掉撿槍，改成市中心的武器店買槍與彈藥，暫時免費）：E 打開；資料與購買都交給 CityView／場景
import { NButton } from 'naive-ui';

import { GUN_LABELS, GUNS, PICKUP, type Gun } from './combat';

defineProps<{
  // 身上每種槍彈匣、備彈幾發（同畫面下方的武器標籤）
  ammo: Partial<Record<Gun, number>>;
  reserve: Partial<Record<Gun, number>>;
}>();
const emit = defineEmits<{ buy: [gun: Gun]; close: [] }>();
const owned = (ammo: Partial<Record<Gun, number>>, reserve: Partial<Record<Gun, number>>, g: Gun) => (ammo[g] ?? 0) + (reserve[g] ?? 0) > 0;
</script>

<template>
  <div class="shop" role="dialog" aria-label="武器店" data-testid="city-shop">
    <div class="shop-head">
      <span class="shop-title">武器店</span>
      <NButton size="small" quaternary @click="emit('close')">關閉（Esc）</NButton>
    </div>
    <p class="shop-note">暫時免費。已經有的槍按「補彈藥」，加進備彈。</p>
    <ul class="shop-list">
      <li v-for="g in GUNS" :key="g" class="shop-item" :data-testid="`shop-${g}`">
        <div>
          <div class="shop-name">{{ GUN_LABELS[g] }}</div>
          <div class="shop-meta">
            {{ owned(ammo, reserve, g) ? `身上 ${ammo[g] ?? 0} / ${reserve[g] ?? 0} 發` : '還沒有' }} · 一次 {{ PICKUP[g] }} 發
          </div>
        </div>
        <NButton size="small" :type="owned(ammo, reserve, g) ? 'default' : 'primary'" @click="emit('buy', g)">
          {{ owned(ammo, reserve, g) ? '補彈藥' : '購買' }}（免費）
        </NButton>
      </li>
    </ul>
  </div>
</template>

<style scoped>
/* 畫面中央的櫃台面板；不擋整個畫面，旁邊還看得到城市 */
.shop {
  position: absolute;
  z-index: 4;
  top: 50%;
  left: 50%;
  width: min(360px, calc(100% - 32px));
  transform: translate(-50%, -50%);
  background: var(--iini-card);
  border: 1px solid var(--iini-border);
  border-radius: 12px;
  box-shadow: 0 10px 30px var(--iini-shadow);
  padding: 12px 16px 16px;
}
.shop-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
}
.shop-title {
  font-weight: 600;
  font-size: 16px;
}
.shop-note {
  margin: 6px 0 10px;
  font-size: 12px;
  color: var(--iini-text-muted);
}
.shop-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.shop-item {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 12px;
  padding: 8px 10px;
  border-radius: 8px;
  background: var(--iini-sunken);
}
.shop-name {
  font-weight: 600;
}
.shop-meta {
  font-size: 12px;
  color: var(--iini-text-muted);
}
</style>
