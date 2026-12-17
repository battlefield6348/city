<script setup lang="ts">
import { computed, h, onMounted, reactive, ref } from 'vue';
import {
  NButton,
  NDataTable,
  NForm,
  NFormItem,
  NInput,
  NModal,
  NPopconfirm,
  NSelect,
  NSpace,
  NSwitch,
  NTag,
  useMessage,
  type DataTableColumns
} from 'naive-ui';

import { api } from '@/api/client';
import type { Role, Team, TeamTheme, Track, User } from '@/api/types';
import { useAuthStore } from '@/stores/auth';
import { usePeopleStore } from '@/stores/people';

const auth = useAuthStore();
const people = usePeopleStore();
// 名下的未刪除單數（/users 沒有，從 /people 取），移除前提示用
const assignedCount = (u: User) => people.people.find((p) => p.id === u.id)?.assigned_count ?? 0;
const message = useMessage();

const users = ref<User[]>([]);
const loading = ref(false);
const ROLE_LABELS: Record<Role, string> = { admin: '管理員', member: '成員', viewer: '檢視者', newcomer: '新人' };
const ROLE_TAG_TYPES: Record<Role, 'warning' | 'info' | 'default' | 'success'> = { admin: 'warning', member: 'default', viewer: 'info', newcomer: 'success' };
const roleOptions = (['member', 'admin', 'viewer', 'newcomer'] as const).map((r) => ({ label: ROLE_LABELS[r], value: r }));
// 新人職類（S246）：角色選新人才出現；必修課照職類（後端 api/internal/user/training.json）
const TRACK_LABELS: Record<Track, string> = { frontend: '前端', backend: '後端', app: 'App', ops: '維運', uiux: 'UIUX', ai: 'AI' };
const trackOptions = (Object.keys(TRACK_LABELS) as Track[]).map((t) => ({ label: TRACK_LABELS[t], value: t }));
const roleText = (u: User) => (u.role === 'newcomer' && u.track ? `${ROLE_LABELS[u.role]}・${TRACK_LABELS[u.track]}` : ROLE_LABELS[u.role]);

// 團隊（S225）：照人分，每隊一座城市
const teams = ref<Team[]>([]);
const THEME_LABELS: Record<TeamTheme, string> = { default: '一般', cyberpunk: '賽博龐克', titan: '巨人', magic: '魔法學院城' };
const themeOptions = (Object.keys(THEME_LABELS) as TeamTheme[]).map((t) => ({ label: THEME_LABELS[t], value: t }));
const teamOptions = computed(() => [{ label: '沒有團隊', value: 0 }, ...teams.value.map((t) => ({ label: t.name, value: t.id }))]);
const teamName = (id: number | null) => teams.value.find((t) => t.id === id)?.name ?? '—';

async function load() {
  loading.value = true;
  try {
    [users.value, teams.value] = await Promise.all([api<User[]>('GET', '/users'), api<Team[]>('GET', '/teams')]);
  } catch (e) {
    message.error((e as Error).message);
  } finally {
    loading.value = false;
  }
}

// 新增與編輯共用同一個表單；editing 為 null 代表新增
const showForm = ref(false);
const editing = ref<User | null>(null);
const form = reactive({ username: '', display_name: '', email: '', password: '', role: 'member' as Role, active: true, team_id: 0, track: null as Track | null });
const saving = ref(false);

function openCreate() {
  editing.value = null;
  Object.assign(form, { username: '', display_name: '', email: '', password: '', role: 'member', active: true, team_id: 0, track: null });
  showForm.value = true;
}

function openEdit(u: User) {
  editing.value = u;
  Object.assign(form, {
    username: u.username,
    display_name: u.display_name,
    email: u.email ?? '',
    password: '',
    role: u.role,
    active: u.active,
    team_id: u.team_id ?? 0,
    track: u.track ?? null
  });
  showForm.value = true;
}

async function save() {
  saving.value = true;
  // 清空時送空字串，後端存成 NULL（送 null 會被當成「沒給」而不改）
  const email = form.email.trim();
  try {
    if (editing.value) {
      await api('PATCH', `/users/${editing.value.id}`, {
        display_name: form.display_name,
        email,
        role: form.role,
        active: form.active,
        team_id: form.team_id,
        // 職類只在新人時送（空字串清掉）；改回成員時保留原本的職類
        ...(form.role === 'newcomer' ? { track: form.track ?? '' } : {}),
        // 留空代表不重設密碼
        ...(form.password ? { password: form.password } : {})
      });
      message.success('已更新');
    } else {
      const created = await api<User>('POST', '/users', {
        username: form.username,
        display_name: form.display_name,
        email,
        password: form.password,
        role: form.role,
        ...(form.role === 'newcomer' && form.track ? { track: form.track } : {})
      });
      if (form.team_id) await api('PATCH', `/users/${created.id}`, { team_id: form.team_id });
      message.success('已建立帳號');
    }
    showForm.value = false;
    people.refresh();
    await load();
  } catch (e) {
    message.error((e as Error).message);
  } finally {
    saving.value = false;
  }
}

const columns: DataTableColumns<User> = [
  { title: '帳號', key: 'username' },
  { title: '顯示名稱', key: 'display_name' },
  { title: 'Email', key: 'email', render: (u) => u.email ?? '—' },
  {
    title: '角色',
    key: 'role',
    render: (u) => h(NTag, { type: ROLE_TAG_TYPES[u.role], size: 'small' }, () => roleText(u))
  },
  { title: '團隊', key: 'team_id', render: (u) => teamName(u.team_id) },
  {
    title: '狀態',
    key: 'active',
    render: (u) => h(NTag, { type: u.active ? 'success' : 'error', size: 'small' }, () => (u.active ? '啟用' : '停用'))
  },
  {
    title: '',
    key: 'actions',
    render: (u) =>
      h(NSpace, { size: 'small' }, () => [
        h(NButton, { size: 'small', onClick: () => openEdit(u) }, () => '編輯'),
        // 只能移除停用中的帳號（後端也擋）；資料保留，只是不再出現在清單與篩選
        !u.active && u.id !== auth.user?.id
          ? h(
              NPopconfirm,
              { onPositiveClick: () => remove(u) },
              {
                trigger: () => h(NButton, { size: 'small', type: 'error', ghost: true }, () => '移除'),
                default: () =>
                  `移除 ${u.display_name}？${assignedCount(u) ? `名下還有 ${assignedCount(u)} 張工單，移除後無法用負責人篩選找到；` : ''}不會再出現在成員清單與篩選，舊單、留言仍顯示名字；無法從網頁復原`
              }
            )
          : null
      ])
  }
];

async function remove(u: User) {
  try {
    await api('DELETE', `/users/${u.id}`);
    message.success(`已移除 ${u.display_name}`);
    // 自己造成的即時通知會被忽略，篩選用的成員清單要自己重抓
    people.refresh();
    await load();
  } catch (e) {
    message.error((e as Error).message);
  }
}

// 團隊管理：清單直接改名、換主題（失焦或選了就存），新增一列、刪除
const showTeams = ref(false);
const newTeam = ref('');
async function saveTeam(t: Team, patch: Partial<Team>) {
  try {
    Object.assign(t, await api<Team>('PATCH', `/teams/${t.id}`, patch));
  } catch (e) {
    message.error((e as Error).message);
    await load();
  }
}
async function addTeam() {
  try {
    await api('POST', '/teams', { name: newTeam.value });
    newTeam.value = '';
    await load();
  } catch (e) {
    message.error((e as Error).message);
  }
}
async function removeTeam(t: Team) {
  try {
    await api('DELETE', `/teams/${t.id}`);
    people.refresh();
    await load();
  } catch (e) {
    message.error((e as Error).message);
  }
}

onMounted(() => {
  load();
  people.ensure().catch(() => {});
});
</script>

<template>
  <n-space vertical>
    <n-space justify="space-between" align="center">
      <h2 style="margin: 0">成員管理</h2>
      <n-space>
        <n-button @click="showTeams = true">團隊</n-button>
        <n-button type="primary" @click="openCreate">新增成員</n-button>
      </n-space>
    </n-space>
    <n-data-table :columns="columns" :data="users" :loading="loading" :row-key="(u: User) => u.id" />
  </n-space>

  <n-modal v-model:show="showForm" preset="card" :title="editing ? `編輯 ${editing.username}` : '新增成員'" style="max-width: 420px">
    <n-form @submit.prevent="save">
      <n-form-item label="帳號">
        <n-input v-model:value="form.username" :disabled="!!editing" placeholder="小寫英數字，例如 ruby.chen" />
      </n-form-item>
      <n-form-item label="顯示名稱">
        <n-input v-model:value="form.display_name" />
      </n-form-item>
      <n-form-item label="Email（選填）">
        <n-input v-model:value="form.email" />
      </n-form-item>
      <!-- 改自己的密碼走頁首的「修改密碼」（需要舊密碼，也不會把自己登出） -->
      <n-form-item v-if="editing?.id !== auth.user?.id" :label="editing ? '重設密碼（留空不改）' : '初始密碼'">
        <n-input v-model:value="form.password" type="password" show-password-on="click" placeholder="至少 8 個字元" />
      </n-form-item>
      <n-form-item label="角色">
        <n-select v-model:value="form.role" :options="roleOptions" :disabled="editing?.id === auth.user?.id" />
      </n-form-item>
      <n-form-item v-if="form.role === 'newcomer'" label="職類（決定要上哪些必修課，完成後自動改回成員）">
        <n-select v-model:value="form.track" :options="trackOptions" clearable placeholder="沒選只上共同必修" data-testid="member-track" />
      </n-form-item>
      <n-form-item label="團隊（決定他的工單蓋在哪座城市）">
        <n-select v-model:value="form.team_id" :options="teamOptions" />
      </n-form-item>
      <n-form-item v-if="editing" label="啟用">
        <n-switch v-model:value="form.active" :disabled="editing.id === auth.user?.id" />
      </n-form-item>
      <n-button type="primary" attr-type="submit" block :loading="saving">儲存</n-button>
    </n-form>
  </n-modal>

  <n-modal v-model:show="showTeams" preset="card" title="團隊" style="max-width: 480px">
    <n-space vertical>
      <n-space v-for="t in teams" :key="t.id" :wrap="false" align="center">
        <n-input :default-value="t.name" @change="(v: string) => saveTeam(t, { name: v })" />
        <n-select :value="t.theme" :options="themeOptions" style="width: 130px" @update:value="(v: TeamTheme) => saveTeam(t, { theme: v })" />
        <n-popconfirm @positive-click="removeTeam(t)">
          <template #trigger><n-button type="error" ghost>刪除</n-button></template>
          刪除「{{ t.name }}」？成員會變成沒有團隊，他們的工單改蓋在預設城市
        </n-popconfirm>
      </n-space>
      <n-space :wrap="false">
        <n-input v-model:value="newTeam" placeholder="新團隊名稱" @keyup.enter="addTeam" />
        <n-button type="primary" :disabled="!newTeam.trim()" @click="addTeam">新增</n-button>
      </n-space>
    </n-space>
  </n-modal>
</template>
