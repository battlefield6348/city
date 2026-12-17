<script setup lang="ts">
import { computed, ref } from 'vue';
import { NButton, NModal, NSwitch, useMessage } from 'naive-ui';

import { AVATARS, SCOUT, SCOUT_BASE, avatarOf, avatarPreviewUrl, isScout } from '@/city/avatars';
import { useAuthStore } from '@/stores/auth';

const show = defineModel<boolean>('show', { required: true });
const auth = useAuthStore();
const message = useMessage();
const saving = ref(false);

// 目前用的角色（沒選過時是依 id 輪流到的那個）
const current = computed(() => (!auth.user ? null : isScout(auth.user) ? SCOUT : avatarOf(auth.user)));
const slayer = computed(() => !!auth.user?.titan_slayer); // 砍倒過巨人才解鎖調查兵團（S197）
const scoutChosen = computed(() => current.value === SCOUT); // 選了調查兵團角色：本來就穿制服

// 調查兵團制服開關（S237）：解鎖後任何角色都能穿；選調查兵團角色時本來就穿，開關停用
async function toggleUniform(on: boolean, cloud = false) {
  saving.value = true;
  try {
    if (cloud) {
      await auth.setCloudCloak(on);
      message.success(on ? '換上曉之披風了' : '脫下曉之披風了');
      return;
    }
    await auth.setScoutUniform(on);
    message.success(on ? '換上調查兵團制服了' : '脫下調查兵團制服了');
  } catch (e) {
    message.error((e as Error).message);
  } finally {
    saving.value = false;
  }
}

// 點了就存；null 是恢復預設
async function choose(avatar: string | null) {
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
    <button
      type="button"
      class="avatar-option avatar-scout"
      :class="{ 'avatar-option--on': current === SCOUT }"
      :aria-pressed="current === SCOUT"
      :disabled="saving || !slayer"
      data-testid="avatar-scout"
      @click="choose(SCOUT)"
    >
      <img :src="avatarPreviewUrl(SCOUT_BASE)" alt="" width="48" height="48" />
      <span>
        <strong>調查兵團</strong>
        <small>{{ slayer ? '砍倒過巨人的獎勵：一直穿著披風' : '🔒 在城市裡砍倒一隻巨人後解鎖' }}</small>
      </span>
    </button>
    <label class="avatar-uniform">
      <n-switch :value="!!auth.user?.cloud_cloak" :disabled="saving || !auth.user?.repulse_cast"
        data-testid="cloud-cloak" @update:value="toggleUniform($event, true)" />
      <span>曉之披風
        <small>{{ auth.user?.repulse_cast ? '穿上時取代調查兵團外觀，脫下後恢復' : '在魔法城成功施放一次神羅天征即可解鎖' }}</small>
      </span>
    </label>
    <label v-if="slayer" class="avatar-uniform">
      <n-switch
        :value="scoutChosen || !!auth.user?.scout_uniform"
        :disabled="saving || scoutChosen || !!auth.user?.cloud_cloak"
        data-testid="avatar-uniform"
        @update:value="toggleUniform"
      />
      <span>
        穿調查兵團制服
        <small>{{ scoutChosen ? '調查兵團角色本來就穿著' : '任何角色都套上制服與披風，別人也看得到' }}</small>
      </span>
    </label>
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
.avatar-scout {
  display: flex;
  align-items: center;
  gap: 10px;
  width: 100%;
  margin-bottom: 8px;
  text-align: left;
  color: inherit;
}
.avatar-scout img {
  width: 48px !important;
  flex: none;
}
.avatar-scout span {
  display: flex;
  flex-direction: column;
}
.avatar-scout small {
  color: var(--iini-text-muted);
}
.avatar-scout:disabled {
  cursor: not-allowed;
  opacity: 0.6;
}
.avatar-uniform {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-bottom: 8px;
}
.avatar-uniform span {
  display: flex;
  flex-direction: column;
}
.avatar-uniform small {
  color: var(--iini-text-muted);
}
.avatar-option img {
  display: block;
  width: 100%;
  height: auto;
}
</style>
