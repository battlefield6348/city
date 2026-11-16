<script setup lang="ts">
// 我的績效（S148）：成員寫年度自評（模板第 1 部分＋OEMI 自評與依據），只看得到自己的。
// 能新增今年、明年；已寫過的在主管開始評核前都能改（不管哪一年）。規則在 reviews/review.ts，後端也擋。
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { onBeforeRouteLeave } from 'vue-router';
import { NAlert, NButton, NCollapse, NCollapseItem, NInput, NSelect, NSpin, NTag, useMessage } from 'naive-ui';
import PageHeading from '@/components/PageHeading.vue';
import OemiGuide from '@/reviews/OemiGuide.vue';
import RatingTable from '@/reviews/RatingTable.vue';
import { ApiError } from '@/api/client';
import { getMyReview, listMyReviews, saveMyReview, submitMyReview, type MyReview, type ReviewSelf } from '@/api/reviews';
import { REVIEW_STATUS_META, canEditSelf, currentYear, normalizeSelf, yearOptions } from '@/reviews/review';
import { useAuthStore } from '@/stores/auth';

const auth = useAuthStore();
const message = useMessage();
const cur = currentYear();

const years = ref<number[]>([]);
const year = ref(cur);
const review = ref<MyReview | null>(null);
const form = ref<ReviewSelf>(normalizeSelf(null, cur));
// 上次存檔（或載入）時的內容，用來判斷有沒有沒存的修改
const savedJson = ref(JSON.stringify(form.value));
const loading = ref(false);
const saving = ref(false);
const error = ref('');

const dirty = computed(() => JSON.stringify(form.value) !== savedJson.value);
const status = computed(() => review.value?.status ?? null);
const editable = computed(() => canEditSelf(status.value, year.value, cur));
const yearSelect = computed(() => yearOptions(years.value, cur).map(y => ({ label: `${y} 年度`, value: y })));

// 回傳 false 代表這份回應是別的年度的（存檔途中切了年度），丟掉不套用，免得把別年的內容存進現在這年
function apply(r: MyReview | null): boolean {
  if (r && r.year !== year.value) return false;
  review.value = r;
  form.value = normalizeSelf(r?.self, year.value);
  savedJson.value = JSON.stringify(form.value);
  return true;
}

let seq = 0;
async function load() {
  const request = ++seq;
  loading.value = true;
  error.value = '';
  try {
    const list = await listMyReviews();
    if (request !== seq) return;
    years.value = list.map(r => r.year);
    let r: MyReview | null = null;
    if (years.value.includes(year.value)) r = await getMyReview(year.value);
    if (request === seq) apply(r);
  } catch (e) {
    if (request === seq) error.value = (e as Error).message;
  } finally {
    if (request === seq) loading.value = false;
  }
}
onMounted(load);

function pickYear(y: number) {
  if (dirty.value && !window.confirm('這一年有還沒儲存的修改，確定要切換年度嗎？')) return;
  year.value = y;
}
watch(year, load);

// 離開頁面或關分頁時，有沒存的修改先確認（自評是長文，直接消失很傷）
const LEAVE_CONFIRM = '有還沒儲存的修改，確定要離開嗎？';
onBeforeRouteLeave(() => !dirty.value || window.confirm(LEAVE_CONFIRM));
function onBeforeUnload(e: BeforeUnloadEvent) {
  if (dirty.value) e.preventDefault();
}
window.addEventListener('beforeunload', onBeforeUnload);
onBeforeUnmount(() => window.removeEventListener('beforeunload', onBeforeUnload));

async function save(): Promise<boolean> {
  saving.value = true;
  try {
    const saved = await saveMyReview(year.value, form.value);
    if (!years.value.includes(saved.year)) years.value = [...years.value, saved.year];
    return apply(saved);
  } catch (e) {
    message.error((e as Error).message);
    // 409：主管剛好開始評核，重新載入變成唯讀
    if (e instanceof ApiError && e.status === 409) await load();
    return false;
  } finally {
    saving.value = false;
  }
}

async function onSave() {
  if (await save()) message.success('已儲存');
}

async function onSubmit() {
  if (!(await save())) return;
  saving.value = true;
  try {
    apply(await submitMyReview(year.value));
    message.success('已送出，主管開始評核前都還能修改');
  } catch (e) {
    message.error((e as Error).message);
  } finally {
    saving.value = false;
  }
}

const textFields: { key: 'achievements' | 'difficulties'; label: string }[] = [
  { key: 'achievements', label: '這段期間最有成就感的 2～3 件事（盡量附上成果或數據）' },
  { key: 'difficulties', label: '遇到的困難或卡關的地方，需要什麼支援' }
];
</script>

<template>
  <div class="review-page">
    <page-heading title="我的績效">
      <template v-if="review">
        <n-tag size="small" :type="REVIEW_STATUS_META[review.status].tag" :bordered="false">{{ REVIEW_STATUS_META[review.status].label }}</n-tag>
        最後儲存 {{ new Date(review.updated_at).toLocaleString('zh-TW') }}
      </template>
      <template v-else>這一年還沒寫</template>
      <template #actions>
        <n-select class="review-year" :value="year" :options="yearSelect" :disabled="saving" data-testid="review-year" @update:value="pickYear" />
        <template v-if="editable">
          <n-button :loading="saving" :disabled="loading" @click="onSave">儲存草稿</n-button>
          <n-button type="primary" :loading="saving" :disabled="loading" @click="onSubmit">{{ status === 'submitted' ? '儲存並重新送出' : '送出' }}</n-button>
        </template>
      </template>
    </page-heading>

    <n-alert v-if="error" type="error" :show-icon="false">{{ error }}</n-alert>
    <n-spin v-else :show="loading">
      <n-alert v-if="status === 'reviewing'" type="warning" :show-icon="false" class="review-note">主管已開始評核，自評已鎖住。需要修改請找主管退回。</n-alert>
      <n-alert v-else-if="status === 'done'" type="success" :show-icon="false" class="review-note">這一年的面談已完成。</n-alert>
      <n-alert v-else-if="!editable" type="default" :show-icon="false" class="review-note">往年沒有自評，不能補寫；只能新增今年和明年的。</n-alert>
      <n-alert v-else-if="status === 'submitted'" type="info" :show-icon="false" class="review-note">已送出。主管開始評核前，你都還能修改。</n-alert>

      <section class="review-section">
        <h3>基本資訊</h3>
        <div class="review-grid">
          <label>成員姓名<n-input :value="auth.user?.display_name ?? ''" readonly /></label>
          <label>職稱／團隊<n-input v-model:value="form.title" :readonly="!editable" placeholder="例如：後端工程師／平台組" /></label>
          <label>評核期間<n-input v-model:value="form.period" :readonly="!editable" /></label>
        </div>
      </section>

      <section class="review-section">
        <h3>1. 成員事前準備</h3>
        <p class="review-hint">條列即可，約 15～20 分鐘。</p>
        <label v-for="f in textFields" :key="f.key" class="review-field">
          {{ f.label }}
          <n-input v-model:value="form[f.key]" type="textarea" :autosize="{ minRows: 3 }" :readonly="!editable" />
        </label>
        <div class="review-field">自評：哪裡做得好、哪裡可以更好</div>
        <div class="review-two">
          <label>做得好的地方<n-input v-model:value="form.did_well" type="textarea" :autosize="{ minRows: 3 }" :readonly="!editable" /></label>
          <label>可以更好的地方<n-input v-model:value="form.could_improve" type="textarea" :autosize="{ minRows: 3 }" :readonly="!editable" /></label>
        </div>
        <label class="review-field">
          接下來想發展的方向（技能、任務、職涯想法）
          <n-input v-model:value="form.direction" type="textarea" :autosize="{ minRows: 3 }" :readonly="!editable" />
        </label>
      </section>

      <section class="review-section">
        <h3>OEMI 自評</h3>
        <p class="review-hint">成員先填自評，主管面談前填主管評分，面談時一起對照落差。每個評分都要寫依據。</p>
        <n-collapse class="review-guide">
          <n-collapse-item title="等級定義" name="guide"><oemi-guide /></n-collapse-item>
        </n-collapse>
        <rating-table v-model:self="form.ratings" :editable="editable ? 'self' : null" />
      </section>
    </n-spin>
  </div>
</template>

<style scoped>
.review-page { display: flex; flex-direction: column; max-width: 960px; }
.review-year { width: 130px; }
.review-note { margin-bottom: 12px; }
.review-section { margin-bottom: 20px; }
.review-section h3 { margin: 0 0 8px; font-size: 16px; padding-bottom: 6px; border-bottom: 1px solid var(--iini-border); }
.review-hint { margin: 0 0 8px; font-size: 12px; color: var(--iini-text-muted); }
.review-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 12px; }
.review-grid label, .review-two label, .review-field { display: flex; flex-direction: column; gap: 4px; font-size: 13px; color: var(--iini-text-strong); }
.review-field { margin-bottom: 12px; }
.review-two { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; margin-bottom: 12px; }
.review-guide { margin-bottom: 12px; }
@media (max-width: 720px) { .review-grid, .review-two { grid-template-columns: 1fr; } }
</style>
