<script setup lang="ts">
import { computed, ref } from 'vue';
import { useRouter } from 'vue-router';
import { NButton, NDropdown } from 'naive-ui';

import AvatarModal from '@/components/AvatarModal.vue';
import { PLAY } from '@/play';
import ColorModal from '@/components/ColorModal.vue';
import ChangePasswordModal from '@/components/ChangePasswordModal.vue';
import { useAuthStore } from '@/stores/auth';

const auth = useAuthStore();
const router = useRouter();
const showPassword = ref(false);
const showAvatar = ref(false);
const showColor = ref(false);

const options = computed(() => [
  ...(auth.isAdmin ? [{ label: '成員管理', key: 'members' }] : []),
  { label: 'API Token', key: 'tokens' },
  // 角色只有走進城市才看得到，檢視者不能走進城市
  // 角色只在走進城市時看得到，遊玩模式關閉（S52）時不給選
  ...(PLAY && auth.canEdit ? [{ label: '選擇角色', key: 'avatar' }] : []),
  // 顏色是城市屋頂用的（S35）：檢視者不會被指派單，用不到
  ...(auth.canEdit ? [{ label: '選擇顏色', key: 'color' }] : []),
  { label: '修改密碼', key: 'password' },
  { label: '登出', key: 'logout' }
]);

async function onSelect(key: string) {
  switch (key) {
    case 'members':
      await router.push({ name: 'members' });
      break;
    case 'tokens':
      await router.push({ name: 'tokens' });
      break;
    case 'password':
      showPassword.value = true;
      break;
    case 'avatar':
      showAvatar.value = true;
      break;
    case 'color':
      showColor.value = true;
      break;
    case 'logout':
      await auth.logout();
      await router.replace({ name: 'login' });
      break;
  }
}
</script>

<template>
  <n-dropdown :options="options" trigger="click" @select="onSelect">
    <n-button quaternary>{{ auth.user?.display_name }}</n-button>
  </n-dropdown>
  <change-password-modal v-model:show="showPassword" />
  <avatar-modal v-model:show="showAvatar" />
  <color-modal v-model:show="showColor" />
</template>
