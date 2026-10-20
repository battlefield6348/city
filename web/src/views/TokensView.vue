<script setup lang="ts">
import { h, onMounted, reactive, ref } from 'vue';
import { useRouter } from 'vue-router';
import {
  NAlert,
  NButton,
  NDataTable,
  NForm,
  NFormItem,
  NInput,
  NModal,
  NPopconfirm,
  NRadioButton,
  NRadioGroup,
  NSelect,
  NSpace,
  NTag,
  useMessage,
  type DataTableColumns
} from 'naive-ui';

import { api } from '@/api/client';
import type { ApiToken } from '@/api/types';
import { useAuthStore } from '@/stores/auth';

const auth = useAuthStore();
const router = useRouter();
// 對話框裡的連結開新分頁用；照路由解析，部署到子路徑時也對
const docsHref = router.resolve({ name: 'api-docs' }).href;
const message = useMessage();

const tokens = ref<ApiToken[]>([]);
const loading = ref(false);

async function load() {
  loading.value = true;
  try {
    tokens.value = await api<ApiToken[]>('GET', '/tokens');
  } catch (e) {
    message.error((e as Error).message);
  } finally {
    loading.value = false;
  }
}

// 效期選項跟後端 tokenLifetimes 一致；選 NEVER 時送 null（不過期）
const NEVER = 0;
const lifetimeOptions = [
  { label: '30 天', value: 30 },
  { label: '90 天', value: 90 },
  { label: '365 天', value: 365 },
  { label: '不過期', value: NEVER }
];

const showForm = ref(false);
const form = reactive({ name: '', read_only: true, days: 90 });
const saving = ref(false);
// 剛建立的原文，只顯示這一次
const created = ref<string | null>(null);

function openCreate() {
  Object.assign(form, { name: '', read_only: true, days: 90 });
  created.value = null;
  showForm.value = true;
}

async function save() {
  saving.value = true;
  try {
    const res = await api<{ token: string }>('POST', '/tokens', {
      name: form.name,
      // 檢視者只能建唯讀的
      read_only: auth.canEdit ? form.read_only : true,
      expires_in_days: form.days === NEVER ? null : form.days
    });
    created.value = res.token;
    await load();
  } catch (e) {
    message.error((e as Error).message);
  } finally {
    saving.value = false;
  }
}

async function copy() {
  try {
    // http 部署（非 localhost）沒有 clipboard API，退回手動選取
    await navigator.clipboard.writeText(created.value!);
    message.success('已複製');
  } catch {
    message.warning('無法自動複製，請手動選取上面的 token 複製');
  }
}

async function revoke(t: ApiToken) {
  try {
    await api('DELETE', `/tokens/${t.id}`);
    message.success(`已撤銷 ${t.name}`);
    await load();
  } catch (e) {
    message.error((e as Error).message);
  }
}

const fmt = (s: string | null) => (s ? new Date(s).toLocaleString('zh-TW', { hour12: false }) : '—');

const columns: DataTableColumns<ApiToken> = [
  { title: '名稱', key: 'name' },
  { title: 'Token', key: 'prefix', render: (t) => h('code', `${t.prefix}…`) },
  {
    title: '權限',
    key: 'read_only',
    render: (t) => h(NTag, { type: t.read_only ? 'default' : 'warning', size: 'small' }, () => (t.read_only ? '唯讀' : '可讀寫'))
  },
  { title: '建立', key: 'created_at', render: (t) => fmt(t.created_at) },
  { title: '最後使用', key: 'last_used_at', render: (t) => fmt(t.last_used_at) },
  { title: '到期', key: 'expires_at', render: (t) => (t.expires_at ? fmt(t.expires_at) : '不過期') },
  {
    title: '',
    key: 'actions',
    render: (t) =>
      h(
        NPopconfirm,
        { onPositiveClick: () => revoke(t) },
        { trigger: () => h(NButton, { size: 'small', type: 'error', ghost: true }, () => '撤銷'), default: () => `撤銷 ${t.name}？用它的服務會立刻失效` }
      )
  }
];

onMounted(load);
</script>

<template>
  <n-space vertical>
    <n-space justify="space-between" align="center">
      <h2 style="margin: 0">API Token</h2>
      <n-button type="primary" @click="openCreate">建立 token</n-button>
    </n-space>
    <p class="muted">
      給自己的 AI 或服務呼叫 API 用，請求帶 <code>Authorization: Bearer &lt;token&gt;</code>；權限跟你本人一樣（不能做管理動作），用法見
      <router-link :to="{ name: 'api-docs' }">API 說明</router-link>。
    </p>
    <n-data-table :columns="columns" :data="tokens" :loading="loading" :row-key="(t: ApiToken) => t.id" />
  </n-space>

  <!-- 關掉後清掉原文，不留在記憶體 -->
  <n-modal v-model:show="showForm" preset="card" @after-leave="created = null" :title="created ? 'Token 已建立' : '建立 token'" style="max-width: 480px">
    <template v-if="created">
      <n-alert type="warning" :show-icon="false" style="margin-bottom: 12px">這是唯一一次顯示，關掉後就查不到了，請先存好。怎麼用見
        <!-- 開新分頁：在這裡跳頁會讓還沒存的 token 消失 -->
        <a :href="docsHref" target="_blank" rel="noopener">API 說明</a>。</n-alert
      >
      <n-input :value="created" readonly data-testid="created-token" @focus="(e: FocusEvent) => (e.target as HTMLInputElement).select()" />
      <n-space justify="end" style="margin-top: 12px">
        <n-button type="primary" @click="copy">複製</n-button>
        <n-button @click="showForm = false">完成</n-button>
      </n-space>
    </template>
    <n-form v-else @submit.prevent="save">
      <n-form-item label="名稱">
        <n-input v-model:value="form.name" maxlength="100" placeholder="例如 Claude Code、報表服務" />
      </n-form-item>
      <n-form-item label="權限">
        <n-radio-group v-model:value="form.read_only" :disabled="!auth.canEdit">
          <n-radio-button :value="true">唯讀</n-radio-button>
          <n-radio-button :value="false">可讀寫</n-radio-button>
        </n-radio-group>
      </n-form-item>
      <n-form-item label="效期">
        <n-select v-model:value="form.days" :options="lifetimeOptions" />
      </n-form-item>
      <n-button type="primary" attr-type="submit" block :loading="saving" :disabled="!form.name.trim()">建立</n-button>
    </n-form>
  </n-modal>
</template>

<style scoped>
.muted {
  color: var(--iini-text-muted);
  margin: 0;
}
</style>
