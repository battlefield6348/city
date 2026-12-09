/// <reference types="node" />
// 架構測試（S66）：檢查「寫法」有沒有違反共用元件的規矩，不是跑畫面。
// 例如狀態標籤一律用 <StatusTag>，不准在頁面裡自己對應顏色；違反就紅燈，commit 前就會被擋下。
//
// 每條規則：pattern 是不該出現的寫法；allowedIn 是「本來就該用這個寫法」的檔案（共用元件本身，或刻意的例外，寫明原因）；
// baseline 是「還沒整理、已知違規」的檔案，只能縮短不能變長（新違規一律失敗；整理好了沒從名單移除也會失敗，逼名單變短）。
// 城市的 3D 畫面（懸停提示框等）不納入共用元件的範圍，例外寫在 allowedIn。
//
// 限制：這是用文字比對的防呆，不是保證。抓得到常見的繞過（新增一處自己對應顏色、在模板裡直接印點數），
// 抓不到刻意的繞過（例如點數印在跨行的 {{ }} 或 render function 裡、字串裡含 // 的那一行後半會被當成註解）。
// 發現漏網的寫法就把規則補上。
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const SRC = fileURLToPath(new URL('.', import.meta.url));

interface Rule {
  name: string;
  /** 不該出現的寫法 */
  pattern: RegExp;
  /** 出現了怎麼改 */
  fix: string;
  /** 本來就該用這個寫法的檔案（相對 src，附原因） */
  allowedIn: Record<string, string>;
  /** 已知還沒整理的違規（相對 src），只能縮短 */
  baseline: string[];
}

const RULES: Rule[] = [
  {
    name: '狀態與優先度的標籤要用 <StatusTag>／<PriorityTag>',
    pattern: /\b(STATUS_META|PRIORITY_META|STATUS_TAG|priorityTag)\b/,
    fix: '改用 <StatusTag :status="…" /> 或 <PriorityTag :priority="…" />（顏色與名稱在 issues/issueMeta.ts）；只要名稱用 STATUS_LABELS／PRIORITY_LABELS',
    allowedIn: {
      'issues/issueMeta.ts': '單一事實來源',
      'issues/StatusTag.vue': '共用元件本身',
      'issues/PriorityTag.vue': '共用元件本身'
    },
    baseline: []
  },
  {
    name: '點數要用 <PointsBadge>，不要自己在模板裡印 story_points',
    pattern: /\{\{[^}]*story_points/,
    fix: '改用 <points-badge :points="…" :applicable="hasStoryPoints(type)" />',
    allowedIn: {
      'issues/PointsBadge.vue': '共用元件本身',
      'issues/IssueDetail.vue': '「Sub-task 合計 X 點／本單 Y」是對照說明的整句文字，不是單一點數的呈現',
      'views/CityView.vue': '城市 3D 懸停提示框：浮在 3D 畫面上的一行小字，刻意維持文字'
    },
    baseline: []
  },
  {
    name: '標籤的顏色要用 <IssueLabelTag>',
    pattern: /\b(labelColorVars|resolveLabelColor|DEFAULT_LABEL_COLOR|LABEL_PALETTE)\b/,
    fix: '改用 <issue-label-tag :label="…" />（顏色邏輯在 issues/issueLabelColors.ts 與 stores/labelColors.ts）',
    allowedIn: {
      'issues/issueLabelColors.ts': '單一事實來源',
      'issues/IssueLabelTag.vue': '共用元件本身',
      'issues/IssueLabelsSelect.vue': '標籤選單裡的色票選擇器需要列出全部色票',
      'stores/labelColors.ts': '顏色設定的 store'
    },
    baseline: []
  },
  {
    name: '篩選列的版面要用 <FilterBar>，不要各頁自己寫一份 CSS',
    pattern: /\.(search-filter|select-filter|assignee-filter|filter-fields|filter-shortcuts)\b/,
    fix: '改用 <filter-bar>（components/FilterBar.vue），搜尋框加 class filter-search、下拉加 filter-select（負責人再加 filter-select--wide）',
    allowedIn: { 'components/FilterBar.vue': '共用元件本身' },
    baseline: []
  },
  {
    name: '頁面標題要用 <PageHeading>（標題一行、說明在下一行、按鈕靠右）',
    pattern: /<h2[\s>]/,
    fix: '改用 <page-heading title="…">說明<template #actions>按鈕</template></page-heading>（components/PageHeading.vue），看板、Backlog、單的標題排法與間距才會一致',
    allowedIn: {
      'components/PageHeading.vue': '共用元件本身',
      'city/CityCookingHud.vue': '城市烹飪結算卡片標題',
      'city/CityDoraemonModal.vue': '城市玩法對話框標題',
      'city/CityOffboardingScroll.vue': '住家互動卷軸的內容標題',
      'guild/ui.ts': '城市冒險者公會面板內的信件標題'
    },
    baseline: ['views/MembersView.vue', 'views/TokensView.vue']
  },
  {
    name: '篩選條件存 localStorage 要用 useFilterPrefs',
    pattern: /iini\.(issues|backlog)\.filters|\.filters\.\$\{/,
    fix: '改用 useFilterPrefs(scope, userId, parse)（issues/useFilterPrefs.ts），還原邏輯寫成純函式放旁邊並加測試',
    allowedIn: { 'issues/useFilterPrefs.ts': '共用 composable 本身' },
    baseline: []
  },
  {
    name: '複製到剪貼簿要用 copyText',
    pattern: /navigator\.clipboard|execCommand\s*\(\s*['"]copy['"]/,
    fix: '改用 copyText(text)（@/clipboard）：內網 HTTP 沒有 Clipboard API，自己呼叫 navigator.clipboard 會整個失敗，自己寫舊式複製又很容易「提示成功但其實沒複製」',
    allowedIn: { 'clipboard.ts': '共用函式本身' },
    baseline: []
  },
  {
    name: '列的欄寬要用共用變數 var(--iini-col-*)，不要在各頁寫死 px',
    // 選擇器是這幾個欄位 class，區塊裡有寫死 px 的 width、flex-basis 或 flex 簡寫（min-width／max-width 不算，那是別的用途）
    pattern: /\.(status|points|child-status|priority-editor|assignee)\s*\{[^}]*(?:(?<![-\w])(?:width|flex-basis)\s*:\s*\d+px|\bflex\s*:\s*\d+\s+\d+\s+\d+px)/,
    fix: '改用 App.vue 定義的 var(--iini-col-status)、var(--iini-col-priority)、var(--iini-col-points)、var(--iini-col-assignee)；需要新的欄寬就加一個 --iini-col-* 變數',
    allowedIn: {},
    baseline: []
  },
  {
    name: 'OEMI 等級的名稱與顏色要用 <OemiTag>／reviews/review.ts（S148）',
    pattern: /\b(OEMI_META|OEMI_GRADES)\b/,
    fix: '畫等級用 <OemiTag :grade="…" />、等級定義表用 <OemiGuide />、考核表用 <ScoreSheet>（都在 reviews/）',
    allowedIn: {
      'reviews/review.ts': '單一事實來源',
      'reviews/OemiTag.vue': '共用元件本身',
      'reviews/OemiGuide.vue': '共用元件本身',
      'reviews/ScoreSheet.vue': '共用元件本身（等級下拉選項）',
      'reviews/OverallScore.vue': '共用元件本身（整體評分的等級下拉選項，S161）'
    },
    baseline: []
  },
  {
    name: 'Sub-task 的一列要用 <SubtaskRow>，不要在頁面裡另畫一份（S100）',
    // ↳ 是子任務列的記號；Backlog 依負責人分區塊曾自己仿一份 CSS，跟展開子任務的列對不齊
    pattern: /↳/,
    fix: '改用 <subtask-row :issue="…" variant="row">；要可編輯就把選單塞進它的 #status／#points／#assignee slot',
    allowedIn: { 'issues/SubtaskRow.vue': '共用元件本身' },
    baseline: []
  }
];

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) return name === 'node_modules' ? [] : walk(full);
    return /\.(vue|ts)$/.test(name) && !/\.test\.ts$/.test(name) ? [full] : [];
  });
}

/** 去掉註解再比對，免得註解裡提到舊寫法被誤判。 */
function stripComments(text: string): string {
  return text.replace(/<!--[\s\S]*?-->/g, '').replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"`])\/\/.*$/gm, '$1');
}

const files = walk(SRC).map((full) => ({ rel: relative(SRC, full).split('\\').join('/'), text: stripComments(readFileSync(full, 'utf-8')) }));

describe('架構：依賴方向', () => {
  it('issues/issueMeta.ts 只能 import type api/issues（api/issues 會 re-export 它，一般 import 會形成執行期循環）', () => {
    const meta = files.find((f) => f.rel === 'issues/issueMeta.ts');
    expect(meta).toBeDefined();
    const bad = (meta?.text.match(/^import\s+(?!type\b)[^;]*from\s+['"]@\/api\/[^'"]+['"]/gm)) ?? [];
    expect(bad, '改成 import type，或把共用的型別拆到獨立檔案').toEqual([]);
  });
});

describe('架構：naive-ui 元件要 import', () => {
  // 沒有全域註冊（src/CLAUDE.md）：模板裡寫了 <n-switch> 卻忘了 import NSwitch，Vue 只會當成不認得的 HTML 標籤，
  // 畫面上什麼都沒有，建置與型別檢查都不會報錯（S78 的「子任務負責人也算」開關在 Backlog 就踩過）
  it('每個 .vue 模板用到的 <n-xxx> 都有 import 對應的 NXxx', () => {
    const missing: string[] = [];
    for (const f of files.filter((x) => x.rel.endsWith('.vue'))) {
      const template = f.text.match(/<template[\s>][\s\S]*<\/template>/)?.[0] ?? '';
      const used = new Set([...template.matchAll(/<(n-[a-z0-9-]+)[\s>/]/g)].map((m) => m[1]!));
      for (const tag of used) {
        const name = tag.split('-').map((s) => s[0]!.toUpperCase() + s.slice(1)).join('');
        if (!new RegExp(`\\b${name}\\b`).test(f.text.replace(template, ''))) missing.push(`${f.rel} 缺 ${name}`);
      }
    }
    expect(missing, '模板裡用了但沒有 import 的 naive-ui 元件').toEqual([]);
  });
});

describe('架構：共用元件', () => {
  for (const rule of RULES) {
    describe(rule.name, () => {
      const violators = files.filter((f) => rule.pattern.test(f.text) && !(f.rel in rule.allowedIn)).map((f) => f.rel);

      it('沒有新的違規', () => {
        const fresh = violators.filter((rel) => !rule.baseline.includes(rel));
        expect(fresh, `${rule.name}\n  違規的檔案：${fresh.join('、')}\n  → ${rule.fix}`).toEqual([]);
      });

      it('白名單裡的檔案都還有違規（整理好了就從名單移除）', () => {
        const stale = rule.baseline.filter((rel) => !violators.includes(rel));
        expect(stale, `已經整理好、卻還在白名單：${stale.join('、')}`).toEqual([]);
      });

      it('例外的檔案都還存在（改名或刪除了就更新例外）', () => {
        const missing = Object.keys(rule.allowedIn).filter((rel) => !files.some((f) => f.rel === rel));
        expect(missing).toEqual([]);
      });
    });
  }
});
