<script setup lang="ts">
// 績效評核（S149，只有管理員）：選年度看大家的狀態，打開某人看他的自評，填模板第 2～5 部分與 OEMI 主管評分。
// 規則（設計文件「狀態」）：成員送出後才能「開始評核」，開始後成員的自評鎖住；評核中才能填寫；
// 「完成面談」後成員看得到主管評分、目標、確認（主管準備、面談紀錄永遠只有管理員看得到）。不能評自己（列表也不列自己）。
import { computed, h, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { onBeforeRouteLeave } from 'vue-router';
import { NAlert, NButton, NCollapse, NCollapseItem, NDataTable, NDrawer, NDrawerContent, NInput, NSelect, NSpin, NTag, useMessage, type DataTableColumns } from 'naive-ui';
import PageHeading from '@/components/PageHeading.vue';
import OemiTag from '@/reviews/OemiTag.vue';
import OemiGuide from '@/reviews/OemiGuide.vue';
import ScoreSheet from '@/reviews/ScoreSheet.vue';
import OverallScore from '@/reviews/OverallScore.vue';
import SelfBasics from '@/reviews/SelfBasics.vue';
import SelfNotes from '@/reviews/SelfNotes.vue';
import ReviewAttachments from '@/reviews/ReviewAttachments.vue';
import GoalsTable from '@/reviews/GoalsTable.vue';
import ConfirmChecks from '@/reviews/ConfirmChecks.vue';
import { adminReviewBase, getAdminReview, listAdminReviews, reviewAction, saveManager, type AdminListItem, type AdminReview, type ManagerInput, type ReviewAction } from '@/api/reviews';
import { INTERVIEW_STAGES, REVIEW_STATUS_META, adminActions, currentYear, filledItems, managerForm, normalizeSelf, withoutBlankRows } from '@/reviews/review';
import { ApiError } from '@/api/client';
import { useAuthStore } from '@/stores/auth';

const message = useMessage();
const auth = useAuthStore();
const cur = currentYear();
const year = ref(cur);
const yearSelect = [cur + 1, cur, cur - 1, cur - 2, cur - 3].map(y => ({ label: `${y} 年度`, value: y }));

const items = ref<AdminListItem[]>([]);
const loading = ref(false);
const error = ref('');
let seq = 0;
async function load() {
  const request = ++seq;
  loading.value = true;
  error.value = '';
  try {
    const res = await listAdminReviews(year.value);
    if (request === seq) items.value = res.items;
  } catch (e) {
    if (request === seq) error.value = (e as Error).message;
  } finally {
    if (request === seq) loading.value = false;
  }
}
onMounted(load);
watch(year, load);

const summary = computed(() => {
  const count = (s: string) => items.value.filter(i => i.status === s).length;
  const notStarted = items.value.filter(i => i.status === null || i.status === 'draft').length;
  return `${items.value.length} 人 · 還沒送出 ${notStarted} · 已送出 ${count('submitted')} · 評核中 ${count('reviewing')} · 面談完成 ${count('done')}`;
});

const fmtDate = (s: string | null) => (s ? new Date(s).toLocaleDateString('zh-TW') : '—');
const columns: DataTableColumns<AdminListItem> = [
  {
    title: '成員', key: 'name',
    render: r => h('span', { class: 'ra-name' }, [
      r.name,
      r.role === 'admin' ? h(NTag, { size: 'small', bordered: false }, () => '管理員') : null,
      r.active ? null : h(NTag, { size: 'small', bordered: false, type: 'warning' }, () => '停用')
    ])
  },
  {
    title: '狀態', key: 'status', width: 130,
    render: r => r.status
      ? h(NTag, { size: 'small', bordered: false, type: REVIEW_STATUS_META[r.status].tag }, () => REVIEW_STATUS_META[r.status!].label)
      : h('span', { class: 'ra-muted' }, '還沒寫')
  },
  { title: '自評整體', key: 'self_overall', width: 120, render: r => h(OemiTag, { grade: r.self_overall }) },
  { title: '主管評分', key: 'manager_overall', width: 120, render: r => h(OemiTag, { grade: r.manager_overall }) },
  { title: '主管', key: 'reviewer_name', width: 120, render: r => r.reviewer_name ?? '—' },
  { title: '送出', key: 'submitted_at', width: 110, render: r => fmtDate(r.submitted_at) },
  { title: '成員確認', key: 'member_confirmed_at', width: 110, render: r => fmtDate(r.member_confirmed_at) }
];
// 還沒寫、草稿都打不開：送出前只顯示狀態（使用者 2026-11-16 決定，API 也擋）
const canOpen = (r: AdminListItem) => r.status !== null && r.status !== 'draft';
const rowProps = (r: AdminListItem) => ({
  class: canOpen(r) ? 'ra-row' : 'ra-row ra-row--empty',
  'data-testid': `review-row-${r.user_id}`,
  onClick: () => { if (canOpen(r)) void open(r.user_id); }
});

// 打開的那一份
const detail = ref<AdminReview | null>(null);
// 成員附件（S151，只能看）；草稿打不開詳情，不會走到這裡
const filesBase = computed(() => (detail.value ? adminReviewBase(detail.value.user_id, detail.value.year) : null));
const form = ref<ManagerInput | null>(null);
const savedJson = ref('');
const detailLoading = ref(false);
const busy = ref(false);
const drawerOpen = ref(false);
const dirty = computed(() => !!form.value && JSON.stringify(form.value) !== savedJson.value);
// 開始評核之後只有那位主管能填寫、退回、完成、重開，其他管理員只能看（使用者 2026-11-16 決定，API 也擋）
const isOwner = computed(() => !!detail.value && detail.value.reviewer_id === auth.user?.id);
const editable = computed(() => detail.value?.status === 'reviewing' && isOwner.value);
const actions = computed(() => adminActions(detail.value?.status ?? null).filter(a => a.action === 'start' || isOwner.value));
// 唯讀顯示：不留表單那列空白（成員沒列工作績效時，主管也沒有空白列可評）
const self = computed(() => {
  const s = normalizeSelf(detail.value?.self, detail.value?.year ?? year.value);
  return { ...s, items: filledItems(s.items) };
});

function apply(r: AdminReview) {
  detail.value = r;
  form.value = managerForm(r);
  savedJson.value = JSON.stringify(form.value);
}

let detailSeq = 0;
async function open(userId: number) {
  const request = ++detailSeq;
  drawerOpen.value = true;
  detailLoading.value = true;
  detail.value = null;
  form.value = null;
  try {
    const r = await getAdminReview(userId, year.value);
    if (request === detailSeq) apply(r);
  } catch (e) {
    if (request === detailSeq) { message.error((e as Error).message); drawerOpen.value = false; }
  } finally {
    if (request === detailSeq) detailLoading.value = false;
  }
}

function confirmDiscard() {
  return !dirty.value || window.confirm('有還沒儲存的修改，確定要放棄嗎？');
}
function closeDrawer() {
  if (!confirmDiscard()) return;
  drawerOpen.value = false;
  // 已經同意放棄：清掉表單，換頁時才不會再問一次
  form.value = null;
  ++detailSeq;
  void load();
}
onBeforeRouteLeave(() => confirmDiscard());
// 關分頁、重新整理時也提醒（面談紀錄是長文，跟我的績效一樣）
function onBeforeUnload(e: BeforeUnloadEvent) {
  if (dirty.value) e.preventDefault();
}
window.addEventListener('beforeunload', onBeforeUnload);
onBeforeUnmount(() => window.removeEventListener('beforeunload', onBeforeUnload));

async function save(): Promise<boolean> {
  if (!detail.value || !form.value) return false;
  busy.value = true;
  try {
    apply(await saveManager(detail.value.user_id, detail.value.year, withoutBlankRows(form.value)));
    return true;
  } catch (e) {
    message.error((e as Error).message);
    return false;
  } finally {
    busy.value = false;
  }
}
async function onSave() {
  if (await save()) message.success('已儲存');
}

const ACTION_CONFIRM: Record<ReviewAction, string> = {
  start: '開始評核後，成員的自評會鎖住不能再改。確定開始？',
  return: '退回後成員可以再修改自評，你填的內容會保留。確定退回？',
  complete: '完成面談後，成員會看到主管評分、目標與確認（看不到主管準備和面談紀錄）。確定完成？',
  reopen: '重開後成員會暫時看不到結果，成員的確認也會清掉。確定重開？'
};
async function doAction(action: ReviewAction) {
  if (!detail.value || !window.confirm(ACTION_CONFIRM[action])) return;
  // 評核中按退回／完成前，先把沒存的內容存起來
  if (dirty.value && editable.value && !(await save())) return;
  busy.value = true;
  try {
    apply(await reviewAction(detail.value.user_id, detail.value.year, action));
    message.success('已更新');
  } catch (e) {
    message.error((e as Error).message);
    // 409：別的管理員剛改了狀態，重新載入才看得到現在的狀態與按鈕
    if (e instanceof ApiError && e.status === 409) await open(detail.value.user_id);
  } finally {
    busy.value = false;
  }
}

const feedbackKinds = [{ label: '做得好', value: 'good' }, { label: '需要改進', value: 'improve' }];
function addFeedback() {
  form.value?.prep.feedback.push({ kind: 'good', example: '', impact: '' });
}
function removeFeedback(i: number) {
  form.value?.prep.feedback.splice(i, 1);
}
</script>

<template>
  <div class="ra-page">
    <page-heading title="績效評核">
      {{ summary }}
      <template #actions>
        <n-select v-model:value="year" class="ra-year" :options="yearSelect" data-testid="review-admin-year" />
      </template>
    </page-heading>
    <n-alert v-if="error" type="error" :show-icon="false">{{ error }}</n-alert>
    <n-data-table v-else :columns="columns" :data="items" :loading="loading" :row-props="rowProps" :row-key="(r: AdminListItem) => r.user_id" size="small" />
    <p class="ra-muted ra-note">點已送出的人打開評核（草稿送出前看不到內容）。自己的那份由其他管理員評核，不會出現在這裡。</p>

    <n-drawer :show="drawerOpen" :width="1080" placement="right" :mask-closable="true" @update:show="(v: boolean) => { if (!v) closeDrawer(); }">
      <n-drawer-content :native-scrollbar="false" closable>
        <template #header>
          <div class="ra-head">
            <span>{{ detail?.name ?? '' }} · {{ detail?.year ?? year }} 年度</span>
            <n-tag v-if="detail" size="small" :bordered="false" :type="REVIEW_STATUS_META[detail.status].tag">{{ REVIEW_STATUS_META[detail.status].label }}</n-tag>
            <span v-if="detail?.reviewer_name" class="ra-muted">主管：{{ detail.reviewer_name }}</span>
            <span class="ra-actions">
              <n-button v-if="editable" size="small" :loading="busy" :disabled="!dirty" data-testid="review-admin-save" @click="onSave">儲存</n-button>
              <n-button
                v-for="a in actions"
                :key="a.action"
                size="small"
                :type="a.action === 'start' || a.action === 'complete' ? 'primary' : 'default'"
                :loading="busy"
                :data-testid="`review-admin-${a.action}`"
                @click="doAction(a.action)"
              >{{ a.label }}</n-button>
            </span>
          </div>
        </template>
        <n-spin :show="detailLoading">
          <template v-if="detail && form">
            <n-alert v-if="detail.status === 'submitted'" type="info" :show-icon="false" class="ra-alert">按「開始評核」後才能填寫；開始後成員的自評會鎖住。</n-alert>
            <n-alert v-else-if="!isOwner" type="warning" :show-icon="false" class="ra-alert" data-testid="review-admin-readonly">由 {{ detail.reviewer_name ?? '其他管理員' }} 評核，只有這位主管能填寫、退回、完成或重開；你只能查看。</n-alert>
            <n-alert v-else-if="detail.status === 'done'" type="success" :show-icon="false" class="ra-alert">面談已完成，成員看得到主管評分、整體評價、成員提出的問題或意見、目標與確認。要修改請按「重開」。</n-alert>

            <self-basics :self="self" :name="detail.name" readonly />

            <section class="rv-section">
              <h3>OEMI 評分</h3>
              <p class="rv-hint">每列對照成員自評填主管評核，主管意見寫具體事例。主管評核與意見在面談完成後成員看得到。</p>
              <n-collapse class="ra-guide"><n-collapse-item title="等級定義" name="guide"><oemi-guide /></n-collapse-item></n-collapse>
              <score-sheet :self="self" :base="filesBase" v-model:manager="form.rating" :editable="editable ? 'manager' : null" />
              <review-attachments :base="filesBase" section="work" />
            </section>

            <section class="rv-section" data-testid="review-admin-overall">
              <h3>整體評分 <span class="ra-private">面談完成後成員看得到</span></h3>
              <p class="rv-hint">這次面談的整體評分；整體評價寫給成員看的總結。</p>
              <overall-score :self="self" v-model:manager="form.rating" v-model:comment="form.prep.overall" :editable="editable ? 'manager' : null" />
            </section>

            <self-notes :self="self" readonly>
              <review-attachments :base="filesBase" section="notes" />
            </self-notes>

            <section class="rv-section">
              <h3>2. 主管事前準備 <span class="ra-private">只有管理員看得到</span></h3>
              <p class="rv-hint">每個回饋都搭配一個具體事例，講行為、不講人格。</p>
              <table class="rv-table" data-testid="review-prep">
                <thead><tr><th class="ra-kind">類型</th><th>具體事例（時間、情境、結果）</th><th>影響</th><th v-if="editable" /></tr></thead>
                <tbody>
                  <tr v-for="(f, i) in form.prep.feedback" :key="i">
                    <td>
                      <span v-if="!editable">{{ f.kind === 'good' ? '做得好' : '需要改進' }}</span>
                      <n-select v-else v-model:value="f.kind" size="small" :options="feedbackKinds" />
                    </td>
                    <td><span v-if="!editable" class="rv-pre">{{ f.example || '—' }}</span><n-input v-else v-model:value="f.example" size="small" type="textarea" :autosize="{ minRows: 1, maxRows: 5 }" /></td>
                    <td><span v-if="!editable" class="rv-pre">{{ f.impact || '—' }}</span><n-input v-else v-model:value="f.impact" size="small" type="textarea" :autosize="{ minRows: 1, maxRows: 5 }" /></td>
                    <td v-if="editable"><n-button size="tiny" quaternary @click="removeFeedback(i)">刪除</n-button></td>
                  </tr>
                </tbody>
              </table>
              <n-button v-if="editable" size="small" class="ra-add" @click="addFeedback">新增回饋</n-button>
              <label class="rv-field">核心訊息（面談結束時希望對方記住的一句話）<n-input v-model:value="form.prep.core_message" :readonly="!editable" /></label>
              <label class="rv-field">不好談的回饋，第一句要怎麼說<n-input v-model:value="form.prep.opening" :readonly="!editable" /></label>
            </section>

            <section class="rv-section">
              <h3>3. 面談紀錄 <span class="ra-private">只有管理員看得到（成員提出的問題或意見除外）</span></h3>
              <p class="rv-hint">建議每人 30～45 分鐘，對方說話的時間佔一半以上。</p>
              <label class="rv-field ra-date">面談日期<n-input v-model:value="form.interview.date" placeholder="例如：2027/01/10" :readonly="!editable" /></label>
              <table class="rv-table" data-testid="review-interview">
                <thead><tr><th class="ra-stage">階段</th><th class="ra-time">時間</th><th>重點或可以問的問題</th><th>筆記</th></tr></thead>
                <tbody>
                  <tr v-for="s in INTERVIEW_STAGES" :key="s.key">
                    <td>{{ s.label }}</td>
                    <td>{{ s.time }}</td>
                    <td class="ra-muted">{{ s.hint }}</td>
                    <td><span v-if="!editable" class="rv-pre">{{ form.interview[s.key] || '—' }}</span><n-input v-else v-model:value="form.interview[s.key]" size="small" type="textarea" :autosize="{ minRows: 1, maxRows: 6 }" /></td>
                  </tr>
                </tbody>
              </table>
              <label class="rv-field">成員提出的問題或意見（面談完成後成員看得到）<n-input v-model:value="form.interview.questions" type="textarea" :autosize="{ minRows: 2 }" :readonly="!editable" /></label>
            </section>

            <section class="rv-section">
              <h3>4. 下一階段目標與支援</h3>
              <goals-table v-model:goals="form.goals" :readonly="!editable" />
            </section>

            <section class="rv-section">
              <h3>5. 面談後確認</h3>
              <confirm-checks v-model:confirm="form.confirm" :readonly="!editable" />
              <p class="rv-hint ra-confirmed">
                成員確認：{{ detail.member_confirmed_at ? new Date(detail.member_confirmed_at).toLocaleString('zh-TW') : '還沒確認（面談完成後成員可在「我的績效」按確認）' }}
              </p>
            </section>
          </template>
        </n-spin>
      </n-drawer-content>
    </n-drawer>
  </div>
</template>

<style scoped src="@/reviews/reviewForm.css"></style>
<style scoped>
.ra-page { display: flex; flex-direction: column; }
.ra-year { width: 130px; }
.ra-note { margin-top: 8px; }
.ra-muted { color: var(--iini-text-muted); font-size: 12px; }
.ra-name { display: inline-flex; align-items: center; gap: 6px; }
:deep(.ra-row) { cursor: pointer; }
:deep(.ra-row--empty) { cursor: default; }
.ra-head { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; width: 100%; }
.ra-actions { margin-left: auto; display: flex; gap: 8px; }
.ra-alert { margin-bottom: 12px; }
.ra-guide { margin-bottom: 12px; }
.ra-private { margin-left: 8px; font-size: 12px; font-weight: normal; color: var(--iini-text-muted); }
.ra-kind { width: 120px; }
.ra-stage { width: 80px; }
.ra-time { width: 90px; }
.ra-date { max-width: 240px; }
.ra-add { margin-bottom: 12px; }
.ra-confirmed { margin-top: 8px; }
</style>
