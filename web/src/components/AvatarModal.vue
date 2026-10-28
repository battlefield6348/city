<script setup lang="ts">
import { computed, ref } from 'vue';
import { NButton, NModal, useMessage } from 'naive-ui';

import { AVATARS, avatarOf, avatarPreviewUrl, type Avatar } from '@/city/avatars';
import { useAuthStore } from '@/stores/auth';

const show = defineModel<boolean>('show', { required: true });
const auth = useAuthStore();
const message = useMessage();
const saving = ref(false);

// 目前用的角色（沒選過時是依 id 輪流到的那個）
const current = computed(() => (auth.user ? avatarOf(auth.user) : null));

// 點了就存；null 是恢復預設
async function choose(avatar: Avatar | null) {
  saving.value = true;
  try {
    await auth.setAvatar(avatar);
    message.success('角色已更新，走進城市按 V 切第三人稱就看得到');
  } catch (e) {
    message.error((e as Error).message);
  } finally {
    saving.value = false;
  }
}
</script>

<template>
  <n-modal v-model:show="show" preset="card" title="選擇角色" style="max-width: 460px">
    <p class="avatar-hint">走進城市後按 V 切到第三人稱，看到的就是這個角色。</p>
    <div class="avatar-grid">
      <button
        v-for="a in AVATARS"
        :key="a"
        type="button"
        class="avatar-option"
        :class="{ 'avatar-option--on': a === current }"
        :aria-pressed="a === current"
        :aria-label="a"
        :disabled="saving"
        :data-testid="`avatar-${a}`"
        @click="choose(a)"
      >
        <img :src="avatarPreviewUrl(a)" :alt="a" width="64" height="64" />
      </button>
    </div>
    <n-button v-if="auth.user?.avatar" size="small" quaternary :disabled="saving" @click="choose(null)">
      恢復預設（依帳號分配）
    </n-button>
  </n-modal>
</template>

<style scoped>
.avatar-hint {
  margin: 0 0 12px;
  color: var(--iini-text-muted);
  font-size: 13px;
}
.avatar-grid {
  display: grid;
  grid-template-columns: repeat(6, 1fr);
  gap: 8px;
  margin-bottom: 8px;
}
.avatar-option {
  padding: 4px;
  border: 2px solid var(--iini-border);
  border-radius: 8px;
  background: var(--iini-sunken);
  cursor: pointer;
}
.avatar-option:focus-visible {
  outline: 2px solid var(--iini-accent);
  outline-offset: 2px;
}
.avatar-option--on {
  border-color: var(--iini-accent);
}
.avatar-option img {
  display: block;
  width: 100%;
  height: auto;
}
</style>
