<script setup lang="ts">
// 選自己的顏色（S35）：城市裡指派給自己的工單，屋頂用這個顏色；自由選色（使用者決定），也能恢復預設（依帳號分配）
import { computed, ref, watch } from 'vue';
import { NButton, NColorPicker, NModal, useMessage } from 'naive-ui';

import { colorOf } from '@/city/userColors';
import { useAuthStore } from '@/stores/auth';
import { usePeopleStore } from '@/stores/people';

const show = defineModel<boolean>('show', { required: true });
const auth = useAuthStore();
const people = usePeopleStore();
const message = useMessage();
const saving = ref(false);

// 目前用的顏色（沒選過時是依 id 分配到的那個）
const current = computed(() => (auth.user ? colorOf(auth.user) : '#888888'));
const picked = ref(current.value);
watch(show, (open) => open && (picked.value = current.value));

// 自己造成的即時通知會被忽略，存完要自己重抓成員名單，城市才會馬上換顏色
async function save(color: string | null) {
  saving.value = true;
  try {
    await auth.setColor(color);
    await people.refresh();
    message.success('顏色已更新，城市裡指派給你的工單屋頂會換成這個顏色');
    show.value = false;
  } catch (e) {
    message.error((e as Error).message);
  } finally {
    saving.value = false;
  }
}
</script>

<template>
  <n-modal v-model:show="show" preset="card" title="選擇顏色" style="max-width: 360px">
    <p class="color-hint">城市裡指派給你的工單，屋頂會用這個顏色；沒指派的工單照舊用類型色。</p>
    <n-color-picker v-model:value="picked" :modes="['hex']" :show-alpha="false" data-testid="color-picker" />
    <div class="color-actions">
      <n-button v-if="auth.user?.color" size="small" quaternary :disabled="saving" @click="save(null)">恢復預設（依帳號分配）</n-button>
      <n-button type="primary" size="small" :loading="saving" data-testid="color-save" @click="save(picked.toLowerCase())">儲存</n-button>
    </div>
  </n-modal>
</template>

<style scoped>
.color-hint {
  margin: 0 0 12px;
  color: var(--iini-text-muted);
  font-size: 13px;
}
.color-actions {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
  margin-top: 12px;
}
</style>
