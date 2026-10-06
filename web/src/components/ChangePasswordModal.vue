<script setup lang="ts">
import { reactive, ref, watch } from 'vue';
import { NButton, NForm, NFormItem, NInput, NModal, useMessage } from 'naive-ui';

import { api } from '@/api/client';

const show = defineModel<boolean>('show', { required: true });
const message = useMessage();

const form = reactive({ old_password: '', new_password: '', confirm: '' });
const saving = ref(false);

watch(show, (v) => {
  if (v) Object.assign(form, { old_password: '', new_password: '', confirm: '' });
});

async function save() {
  if (form.new_password !== form.confirm) {
    message.error('兩次輸入的新密碼不一致');
    return;
  }
  saving.value = true;
  try {
    await api('PUT', '/me/password', { old_password: form.old_password, new_password: form.new_password });
    message.success('密碼已更新，其他裝置需重新登入');
    show.value = false;
  } catch (e) {
    message.error((e as Error).message);
  } finally {
    saving.value = false;
  }
}
</script>

<template>
  <n-modal v-model:show="show" preset="card" title="修改密碼" style="max-width: 380px">
    <n-form @submit.prevent="save">
      <n-form-item label="舊密碼">
        <n-input v-model:value="form.old_password" type="password" :input-props="{ autocomplete: 'current-password' }" />
      </n-form-item>
      <n-form-item label="新密碼">
        <n-input
          v-model:value="form.new_password"
          type="password"
          placeholder="至少 8 個字元"
          :input-props="{ autocomplete: 'new-password' }"
        />
      </n-form-item>
      <n-form-item label="再輸入一次新密碼">
        <n-input v-model:value="form.confirm" type="password" :input-props="{ autocomplete: 'new-password' }" />
      </n-form-item>
      <n-button type="primary" attr-type="submit" block :loading="saving">更新密碼</n-button>
    </n-form>
  </n-modal>
</template>
