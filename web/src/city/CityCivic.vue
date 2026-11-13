<script setup lang="ts">
import { NButton, NModal } from 'naive-ui';

// 市政大樓的功能選單（S130）：點大樓、走到大門口按 E、2D 點廣場都開這個。
// 以後要加功能就在 CIVIC_FEATURES 加一項，CityView 照 id 打開對應畫面；入口流程不用改。
export interface CivicFeature {
  id: 'guild';
  name: string;
  desc: string;
  icon: string;
}

const CIVIC_FEATURES: CivicFeature[] = [{ id: 'guild', name: '冒險者公會', desc: '8-bit 公會大廳：布告欄開委託、座位、驗收台、寶庫、檔案室、會議桌、酒館', icon: '⚔️' }];

const emit = defineEmits<{ close: []; open: [id: CivicFeature['id']] }>();
</script>

<template>
  <n-modal :show="true" preset="card" title="🏛 市政大樓" style="width: min(440px, calc(100vw - 32px))" data-testid="civic-menu" @update:show="(v: boolean) => !v && emit('close')">
    <p class="civic-sub">歡迎來到市政大樓，選一個要去的地方：</p>
    <div class="civic-list">
      <n-button v-for="f in CIVIC_FEATURES" :key="f.id" class="civic-item" size="large" :data-testid="`civic-${f.id}`" @click="emit('open', f.id)">
        <span class="civic-icon" aria-hidden="true">{{ f.icon }}</span>
        <span class="civic-text">
          <strong>{{ f.name }}</strong>
          <small>{{ f.desc }}</small>
        </span>
      </n-button>
    </div>
  </n-modal>
</template>

<style scoped>
.civic-sub {
  margin: 0 0 12px;
  color: var(--iini-text-muted);
}
.civic-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.civic-item {
  height: auto;
  padding: 10px 14px;
  justify-content: flex-start;
}
.civic-item :deep(.n-button__content) {
  display: flex;
  gap: 12px;
  align-items: center;
  white-space: normal;
  text-align: left;
}
.civic-icon {
  font-size: 28px;
}
.civic-text {
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.civic-text small {
  color: var(--iini-text-muted);
}
</style>
