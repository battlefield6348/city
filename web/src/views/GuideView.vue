<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { NButton, NInput, NSelect, NEmpty, NDropdown } from 'naive-ui';
import PageHeading from '@/components/PageHeading.vue';
import GuideOperationDemo from '@/guide/GuideOperationDemo.vue';
import { articleDemo } from '@/guide/operationDemos';
import WorkExamples from '@/guide/WorkExamples.vue';
import { WORK_AREAS, type WorkArea } from '@/guide/workExamples';
import IssueTypeTag from '@/issues/IssueTypeTag.vue';
import { renderMarkdown } from '@/issues/markdown';
import { articleForRole, articlesForRole } from '@/guide/access';
import { useAuthStore } from '@/stores/auth';
import { searchArticles } from '@/guide/search';
import { ISSUE_HELP, ISSUE_TYPE_ORDER, parentHelp, FEATURE_NOTE } from '@/guide/issueTypes';
import { requestIntroduction, requestTutorial, type Tutorial } from '@/guide/tourState';
const auth = useAuthStore();
const role = computed(() => auth.user?.role ?? 'viewer');
const visibleArticles = computed(() => articlesForRole(role.value));
const route = useRoute();
const router = useRouter();
const query = ref('');
const exampleArea = ref<WorkArea>('design');
const exampleOptions = Object.entries(WORK_AREAS).map(([value, label]) => ({ value, label }));
const category = ref<string | null>(null);
const moreTutorials = computed(() => [
  { label: '工單排序與拖曳', key: 'issues' },
  { label: 'Backlog 排序與拖曳', key: 'backlog' },
  { label: '部署追蹤教學', key: 'deployment' },
  ...visibleArticles.value.filter(a => ['reviews-self', 'reviews-admin', 'reviews-token', 'city-sea'].includes(a.id)).map(a => ({ label: a.title, key: `article:${a.id}` }))
]);
function openTutorial(key: string) { if (key.startsWith('article:')) void router.push(`/guide/${key.slice(8)}`); else requestTutorial(key as Tutorial); }
const categories = computed(() => [...new Set(visibleArticles.value.map(a => a.category))].map(label => ({ label, value: label })));
const matches = computed(() => searchArticles(query.value, category.value ?? '', role.value));
const selected = computed(() => articleForRole(String(route.params.article ?? 'start'), role.value));
const activeDemos = computed(() => articleDemo[selected.value?.id ?? ''] ?? []);
const html = computed(() => renderMarkdown(selected.value?.body ?? ''));
// 點目錄一律捲到文章開頭：點的是目前這篇時網址不變、watch 不會觸發，所以連結的 click 也要呼叫
function showArticle() { void nextTick(() => document.querySelector('.guide-article')?.scrollIntoView({ block: 'start' })); }
watch(() => route.params.article, showArticle);
watch(role, () => { category.value = null; });
</script>
<template>
  <div class="guide-page">
    <page-heading title="工作指南">不用先懂敏捷開發，從手上的工作開始。</page-heading>
    <section class="guide-lessons" aria-label="新手教學">
      <h3>新手教學</h3><p>選一個主題，跟著畫面看一次。隨時都能結束或重看。</p>
      <div class="lesson-buttons">
        <n-button type="primary" @click="requestIntroduction">開始新手導覽</n-button>
        <n-button @click="router.push('/guide/pickup')">怎麼接單？</n-button>
        <n-button @click="router.push('/guide/glossary')">名詞解釋</n-button>
        <!-- 只放新人最需要的三個（使用者 2026-11-09：按鈕太多看不出重點）；排序、部署的互動導覽沒有文章可點，收進下拉 -->
        <n-dropdown trigger="click" :options="moreTutorials" @select="openTutorial">
          <n-button quaternary>更多教學 ▾</n-button>
        </n-dropdown>
      </div>
    </section>
    <div class="guide-layout">
      <aside aria-label="指南目錄" class="guide-menu">
        <n-input v-model:value="query" placeholder="想找什麼？例如：Sub-task" :input-props="{ 'aria-label': '搜尋工作指南' }" clearable />
        <n-select v-model:value="category" :options="categories" placeholder="所有分類" aria-label="指南分類" clearable />
        <p v-if="query" class="guide-muted" role="status">找到 {{ matches.length }} 篇</p>
        <nav aria-label="指南文章">
          <template v-for="group in categories" :key="group.value">
            <template v-if="matches.some(a => a.category === group.value)">
              <h3>{{ group.label }}</h3>
              <router-link v-for="article in matches.filter(a => a.category === group.value)" :key="article.id" :to="{ name: 'guide-article', params: { article: article.id } }" :aria-current="selected?.id === article.id ? 'page' : undefined" @click="showArticle">
                <strong>{{ article.title }}</strong><span>{{ article.summary }}</span>
              </router-link>
            </template>
          </template>
        </nav>
        <n-empty v-if="!matches.length" size="small" description="找不到文章，試試別的字或清除分類。" />
      </aside>
      <article class="guide-article" data-tour="guide-article">
        <template v-if="selected">
          <span class="guide-muted">{{ selected.category }}</span><h1>{{ selected.title }}</h1>
          <guide-operation-demo v-for="demo in activeDemos" :key="demo" :demo="demo" />
          <div class="guide-markdown" v-html="html" />
          <div v-if="selected.id === 'types'" class="type-example-picker"><span>先看哪個面向的例子？</span><n-select v-model:value="exampleArea" :options="exampleOptions" aria-label="範例面向" /></div>
          <work-examples v-if="selected.id === 'examples'" />
          <div v-if="selected.id === 'types'" class="type-cards">
            <section v-for="type in ISSUE_TYPE_ORDER" :key="type" class="type-card">
              <h3><issue-type-tag :type="type" /></h3>
              <p>{{ ISSUE_HELP[type].meaning }}</p>
              <p class="guide-muted">先問自己：</p><ul><li v-for="question in ISSUE_HELP[type].questions" :key="question">{{ question }}</li></ul>
              <work-examples :type="type" :area="exampleArea" />
              <p class="guide-muted">{{ parentHelp(type) }}</p><p v-if="type === 'feature'" class="guide-muted">{{ FEATURE_NOTE }}</p>
            </section>
          </div>
          <p v-if="selected.id === 'start' && auth.canEdit" class="guide-footer">也要填年度自評嗎？看 <router-link to="/guide/reviews-self">怎麼填我的績效？</router-link>。</p>
          <p class="guide-footer">隨時點右上角的書本圖示回來查詢，也可以重新開始教學。</p>
        </template>
        <n-empty v-else description="找不到這篇文章，請從目錄選一篇。" />
      </article>
    </div>
  </div>
</template>
<style scoped>
.guide-lessons { padding: 16px; margin: 0 0 24px; border: 1px solid var(--iini-border); border-radius: 8px; }
.guide-lessons h3 { margin: 0; font-size: 16px; }
.guide-lessons p { margin: 4px 0 12px; color: var(--iini-text-muted); font-size: 13px; }
.lesson-buttons { display: flex; flex-wrap: wrap; gap: 8px; }
.guide-page { max-width: 1280px; margin: 0 auto; }
.guide-layout { display: grid; grid-template-columns: 280px minmax(0, 1fr); gap: 32px; }
.guide-menu { display: flex; flex-direction: column; gap: 10px; }
.guide-menu h3 { font-size: 12px; color: var(--iini-text-muted); margin: 18px 0 6px; }
.guide-menu a { display: block; padding: 9px 10px; border-radius: 6px; color: var(--iini-text-strong); text-decoration: none; }
.guide-menu a:hover, .guide-menu a[aria-current] { background: var(--iini-sunken); }
.guide-menu a[aria-current] { box-shadow: inset 3px 0 var(--iini-accent); }
.guide-menu a span { display: block; font-size: 12px; color: var(--iini-text-muted); margin-top: 3px; }
.guide-article { min-width: 0; line-height: 1.8; scroll-margin-top: 20px; }
h1 { font-size: 25px; line-height: 1.4; margin: 4px 0 20px; }
.guide-muted, .guide-footer { color: var(--iini-text-muted); font-size: 13px; }
.guide-markdown :deep(h2) { font-size: 19px; margin-top: 26px; }
.guide-markdown :deep(h3) { font-size: 16px; }
.guide-markdown :deep(a) { color: var(--iini-accent); }
.guide-markdown { overflow-x: auto; }
.guide-markdown :deep(table) { border-collapse: collapse; width: 100%; font-size: 14px; }
.guide-markdown :deep(th), .guide-markdown :deep(td) { border: 1px solid var(--iini-border); padding: 8px 10px; text-align: left; vertical-align: top; }
.guide-markdown :deep(th) { background: var(--iini-sunken); }
.type-example-picker { display: grid; gap: 6px; max-width: 320px; margin-top: 20px; }
.type-cards { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 16px; margin-top: 20px; }
.type-card { padding: 16px; border: 1px solid var(--iini-border); border-radius: 8px; }
.type-card h3 { margin: 0 0 8px; }
.type-card p { margin: 8px 0; }
.type-card ul { margin: 0; padding-left: 20px; }
.guide-footer { margin-top: 32px; padding-top: 12px; border-top: 1px solid var(--iini-border); }
@media (max-width: 760px) { .guide-layout { grid-template-columns: minmax(0, 1fr); gap: 24px; } .guide-menu nav { max-height: 210px; overflow-y: auto; } .type-cards { grid-template-columns: minmax(0, 1fr); } h1 { font-size: 22px; } }
</style>
