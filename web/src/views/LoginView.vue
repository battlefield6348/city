<script setup lang="ts">
import { ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { NButton, NCard, NForm, NFormItem, NInput, NAlert } from 'naive-ui';

import { useAuthStore } from '@/stores/auth';

const auth = useAuthStore();
const route = useRoute();
const router = useRouter();

const username = ref('');
const password = ref('');
const error = ref('');
const loading = ref(false);

async function submit() {
  error.value = '';
  loading.value = true;
  try {
    await auth.login(username.value, password.value);
    const redirect = typeof route.query.redirect === 'string' ? route.query.redirect : '/';
    await router.replace(redirect);
  } catch (e) {
    error.value = e instanceof Error ? e.message : '登入失敗';
  } finally {
    loading.value = false;
  }
}
</script>

<template>
  <div class="login">
    <n-card title="登入 IINI City" style="max-width: 360px">
      <n-form @submit.prevent="submit">
        <n-form-item label="帳號">
          <n-input v-model:value="username" autofocus :input-props="{ autocomplete: 'username' }" />
        </n-form-item>
        <n-form-item label="密碼">
          <n-input
            v-model:value="password"
            type="password"
            show-password-on="click"
            :input-props="{ autocomplete: 'current-password' }"
          />
        </n-form-item>
        <n-alert v-if="error" type="error" :show-icon="false" style="margin-bottom: 16px">{{ error }}</n-alert>
        <n-button type="primary" attr-type="submit" block :loading="loading">登入</n-button>
      </n-form>
    </n-card>
  </div>
</template>

<style scoped>
.login {
  display: flex;
  justify-content: center;
  padding-top: 10vh;
}
</style>
