import { computed, ref } from 'vue';
import { defineStore } from 'pinia';

import { api } from '@/api/client';
import type { User } from '@/api/types';

const TOKEN_KEY = 'iini.token';

function readToken(): string | null {
  try {
    return localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

function writeToken(token: string | null) {
  try {
    if (token) localStorage.setItem(TOKEN_KEY, token);
    else localStorage.removeItem(TOKEN_KEY);
  } catch {
    // 無痕模式等情況存不了，只是重新整理後要再登入
  }
}

export const useAuthStore = defineStore('auth', () => {
  // 展示版（VITE_STATIC）直接當已登入
  const token = ref<string | null>(import.meta.env.VITE_STATIC === 'on' ? 'demo' : readToken());
  const user = ref<User | null>(null);
  const isAdmin = computed(() => user.value?.role === 'admin');
  // 檢視者只能看，所有修改入口都要藏起來或停用（後端也會擋）
  const canEdit = computed(() => !!user.value && user.value.role !== 'viewer');

  function clear() {
    token.value = null;
    user.value = null;
    writeToken(null);
  }

  async function login(username: string, password: string) {
    const res = await api<{ token: string; user: User }>('POST', '/auth/login', { username, password });
    token.value = res.token;
    user.value = res.user;
    writeToken(res.token);
  }

  async function logout() {
    try {
      await api('POST', '/auth/logout');
    } finally {
      clear();
    }
  }

  // 有 token 但還沒載入使用者時（例如重新整理頁面）向後端確認。
  // token 失效（401）會被 api() 清掉；API 暫時連不上等其他錯誤保留 token，下次換頁再試
  async function ensureUser() {
    if (token.value && !user.value) {
      try {
        user.value = await api<User>('GET', '/me');
      } catch {
        // 401 已由 api() 處理
      }
    }
  }

  // 重新讀一次自己的資料（S225：進城市頁時用——頁面開著時被分進團隊，不重讀會一直進預設城市）；失敗就沿用舊的
  async function refreshUser() {
    if (!token.value) return;
    try {
      user.value = await api<User>('GET', '/me');
    } catch {
      // 401 已由 api() 處理
    }
  }

  // 選城市角色；null 清回預設（依 id 輪流）
  async function setAvatar(avatar: string | null) {
    user.value = await api<User>('PUT', '/me/avatar', { avatar });
  }

  // 選自己的顏色（#rrggbb）；null 清回預設（依 id 從色盤輪流）
  async function setColor(color: string | null) {
    user.value = await api<User>('PUT', '/me/color', { color });
  }

  // 夜店年齡確認（S195）：null 回到尚未確認
  async function setAgeGate(ageGate: 'adult' | 'minor' | null) {
    user.value = await api<User>('PUT', '/me/age-gate', { age_gate: ageGate });
  }

  async function unlockCloudCloak() {
    user.value = await api<User>('POST', '/me/repulse-cast');
  }
  async function setCloudCloak(on: boolean) {
    user.value = await api<User>('PUT', '/me/cloud-cloak', { cloud_cloak: on });
  }
  // 城市裡砍倒巨人（S197）：記下來，角色多一個調查兵團可以選
  async function titanSlain() {
    user.value = await api<User>('POST', '/me/titan-slain');
  }

  // 調查兵團制服開關（S237）：砍倒過巨人才能打開
  async function setScoutUniform(on: boolean) {
    user.value = await api<User>('PUT', '/me/scout-uniform', { scout_uniform: on });
  }

  return { token, user, isAdmin, canEdit, clear, login, logout, ensureUser,
    refreshUser, setAvatar, setColor, setAgeGate, titanSlain, setScoutUniform, unlockCloudCloak, setCloudCloak };
});
