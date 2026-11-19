<script setup lang="ts">
// 我的績效（S148）：成員寫年度自評，只看得到自己的。S150 起是考核表：工作績效一項一列自評、核心職能、整體，加不評分的條列。
// 能新增今年、明年；已寫過的在主管開始評核前都能改（不管哪一年）。規則在 reviews/review.ts，後端也擋。
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { onBeforeRouteLeave } from 'vue-router';
import { NAlert, NButton, NCollapse, NCollapseItem, NSelect, NSpin, NTag, useMessage } from 'naive-ui';
import PageHeading from '@/components/PageHeading.vue';
import OemiGuide from '@/reviews/OemiGuide.vue';
import ScoreSheet from '@/reviews/ScoreSheet.vue';
import OverallScore from '@/reviews/OverallScore.vue';
import SelfBasics from '@/reviews/SelfBasics.vue';
import SelfNotes from '@/reviews/SelfNotes.vue';
import GoalsTable from '@/reviews/GoalsTable.vue';
import ConfirmChecks from '@/reviews/ConfirmChecks.vue';
import ReviewAttachments from '@/reviews/ReviewAttachments.vue';
import { ApiError } from '@/api/client';
import { confirmMyReview, getMyReview, listMyReviews, myReviewBase, saveMyReview, submitMyReview, type MyReview, type ReviewSelf } from '@/api/reviews';
import { REVIEW_STATUS_META, canEditSelf, currentYear, normalizeConfirm, normalizeGoals, filledItems, normalizeRatings, normalizeSelf, withoutBlankSelf, yearOptions } from '@/reviews/review';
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
// 附件 API 前綴（S151）；這一年還沒存過是 null，第一次上傳時先存草稿（save）
const filesBase = computed(() => (review.value ? myReviewBase(review.value.year) : null));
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
    const saved = await saveMyReview(year.value, withoutBlankSelf(form.value));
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

// 工作績效項目上傳、替換、刪除圖片後同步存回後端，不蓋掉畫面上還沒填完的空白列
async function persistImages() {
  if (!review.value) return;
  try {
    const saved = await saveMyReview(year.value, withoutBlankSelf(form.value));
    if (saved.year === year.value) {
      review.value = saved;
      savedJson.value = JSON.stringify(form.value);
    }
  } catch (e) {
    message.error((e as Error).message);
    if (e instanceof ApiError && e.status === 409) await load();
  }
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

// 模板第 5 部分「成員回覆確認內容無誤」（S149），面談完成後才能按
async function onConfirm() {
  saving.value = true;
  try {
    apply(await confirmMyReview(year.value));
    message.success('已確認');
  } catch (e) {
    message.error((e as Error).message);
  } finally {
    saving.value = false;
  }
}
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

      <self-basics v-model:self="form" :name="auth.user?.display_name ?? ''" :readonly="!editable" />

      <!-- 面談完成後下面的「面談結果」已並排自評與主管評分，這裡不再重複 -->
      <section v-if="review?.status !== 'done'" class="rv-section">
        <h3>OEMI 自評</h3>
        <p class="rv-hint">工作績效一項一列，寫做了什麼、成果或數據，後面選自評；按「＋ 新增項目」再加一列。主管面談前填主管評核，面談時一起對照落差。</p>
        <n-collapse class="review-guide" :default-expanded-names="['guide']">
          <n-collapse-item title="等級定義" name="guide"><oemi-guide /></n-collapse-item>
        </n-collapse>
        <score-sheet v-model:self="form" :base="filesBase" :editable="editable ? 'self' : null" :before-upload="save" @persist="persistImages" />
        <review-attachments :base="filesBase" section="work" :editable="editable" :before-upload="save" />
      </section>

      <!-- 整體評分獨立一區（S160），一眼看得出是這次的整體評分 -->
      <section v-if="review?.status !== 'done'" class="rv-section">
        <h3>整體評分</h3>
        <overall-score v-model:self="form" :editable="editable ? 'self' : null" />
      </section>

      <self-notes v-model:self="form" :readonly="!editable">
        <review-attachments :base="filesBase" section="notes" :editable="editable" :before-upload="save" />
      </self-notes>

      <!-- 面談完成後才看得到主管評分、目標、確認（S149）；主管準備、面談紀錄只給整體評價與你提出的問題或意見（S160） -->
      <template v-if="review?.status === 'done'">
        <section class="rv-section" data-testid="review-result">
          <h3>面談結果</h3>
          <p class="rv-hint">主管：{{ review.reviewer_name ?? '—' }}<template v-if="review.completed_at"> · 面談完成 {{ new Date(review.completed_at).toLocaleDateString('zh-TW') }}</template></p>
          <score-sheet :self="{ ...form, items: filledItems(form.items) }" :base="filesBase" :manager="normalizeRatings(review.rating, filledItems(form.items).length)" />
          <review-attachments :base="filesBase" section="work" />
        </section>
        <section class="rv-section" data-testid="review-overall">
          <h3>面談整體評分</h3>
          <overall-score :self="form" :manager="normalizeRatings(review.rating)" :comment="review.overall_comment ?? ''" />
        </section>
        <section class="rv-section" data-testid="review-questions">
          <h3>面談中提出的問題或意見</h3>
          <p class="rv-hint">面談時你提出的問題或意見，主管記下來方便之後追蹤。</p>
          <p class="rv-pre review-questions">{{ review.member_questions || '—' }}</p>
        </section>
        <section class="rv-section">
          <h3>下一階段目標與支援</h3>
          <goals-table :goals="normalizeGoals(review.goals)" readonly />
        </section>
        <section class="rv-section">
          <h3>面談後確認</h3>
          <confirm-checks :confirm="normalizeConfirm(review.confirm)" readonly />
          <div class="review-confirm">
            <span v-if="review.member_confirmed_at" data-testid="review-confirmed">你已在 {{ new Date(review.member_confirmed_at).toLocaleString('zh-TW') }} 確認內容無誤</span>
            <n-button v-else type="primary" :loading="saving" data-testid="review-confirm-btn" @click="onConfirm">確認內容無誤</n-button>
          </div>
        </section>
      </template>
    </n-spin>
  </div>
</template>

<style scoped src="@/reviews/reviewForm.css"></style>
<style scoped>
.review-page { display: flex; flex-direction: column; max-width: 960px; }
.review-year { width: 130px; }
.review-note { margin-bottom: 12px; }
.review-guide { margin-bottom: 12px; }
.review-questions { margin: 0; font-size: 13px; color: var(--iini-text-strong); }
.review-confirm { margin-top: 12px; font-size: 13px; color: var(--iini-text-muted); }
</style>
