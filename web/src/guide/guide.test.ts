import { describe, expect, it, vi, afterEach } from 'vitest';
import { readFileSync } from 'node:fs';
import { WORK_AREAS, workExample, type WorkArea } from './workExamples';
import { articles } from './articles';
import { articlesForRole } from './access';
import { searchArticles } from './search';
import { ISSUE_HELP, ISSUE_TYPE_ORDER, parentHelp } from './issueTypes';
import { TYPE_LABELS, STATUS_LABELS } from '@/api/issues';
import { BOARD_COLUMNS } from '@/api/sprints';
import { stepsForRole, deploymentSteps } from './tours';
import { newPracticeSession, practiceEnvironments } from './practiceSession';
import { articleDemo, operationDemos, PASTED_IMAGE } from './operationDemos';
import { readProgress, saveProgress } from './useGuidePrefs';

afterEach(() => vi.unstubAllGlobals());
describe('工作指南與開票提示', () => {
  it('涵蓋系統全部票種，每種都有用途、問題、範例與完成條件提示', () => {
    expect(ISSUE_TYPE_ORDER).toEqual(Object.keys(TYPE_LABELS));
    for (const type of ISSUE_TYPE_ORDER) {
      expect(ISSUE_HELP[type].meaning.length).toBeGreaterThan(10);
      expect(ISSUE_HELP[type].questions).toHaveLength(3);
      expect(ISSUE_HELP[type].example).toBeTruthy();
      expect(ISSUE_HELP[type].template).toContain('##');
    }
    expect(parentHelp('subtask')).toContain('必須');
    expect(parentHelp('epic')).toContain('不能');
  });
  it('各工作面向都有可交付與可確認的例子，PM／QA 的內容也能搜尋', () => {
    for (const area of Object.keys(WORK_AREAS) as WorkArea[]) {
      for (const type of ISSUE_TYPE_ORDER) {
        const example = workExample(area, type);
        expect(example.title).toBeTruthy();
        expect(example.work).toBeTruthy();
        expect(example.done).toBeTruthy();
        if (type === 'subtask') expect(example.parent).toBeTruthy();
      }
    }
    expect(searchArticles('上線範圍').some(a => a.id === 'examples')).toBe(true);
    expect(searchArticles('訂單消失').some(a => a.id === 'types')).toBe(true);
    expect(workExample('qa', 'epic')).toEqual(workExample('pm', 'epic'));
  });
  it('能用正文與共用票種內容搜尋，並與分類一起篩選', () => {
    expect(searchArticles('電子郵件').some(a => a.id === 'types')).toBe(true);
    expect(searchArticles('環境').some(a => a.id === 'examples')).toBe(true);
    // 畫面改叫 Sub-task（S115），舊叫法「子任務」仍要搜得到
    const old = searchArticles('子任務', '參考');
    expect(old).not.toHaveLength(0);
    expect(old.every(a => a.category === '參考')).toBe(true);
    expect(searchArticles('Sub-task').some(a => a.id === 'splitting')).toBe(true);
    expect(searchArticles('完全不存在的搜尋字串')).toEqual([]);
    expect(searchArticles('')).toHaveLength(articlesForRole('viewer').length);
    expect(new Set(articles.map(a => a.id)).size).toBe(articles.length);
  });
});
describe('導覽權限與儲存', () => {
  it('檢視者不會進入建立或修改練習', () => {
    const viewer = stepsForRole('viewer');
    expect(viewer.some(s => s.practice === 'create' || s.practice === 'update')).toBe(false);
    expect(viewer.some(s => s.id === 'read-only')).toBe(true);
    for (const role of ['admin', 'member'] as const) {
      expect(stepsForRole(role).some(s => s.practice === 'create')).toBe(true);
      expect(stepsForRole(role).some(s => s.practice === 'update')).toBe(true);
    }
  });
  it('保留 S109 完成紀錄，隔離帳號並安全處理毀損或不可用的儲存', () => {
    const data = new Map<string, string>();
    vi.stubGlobal('localStorage', { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => data.set(k, v) });
    data.set('old', '1');
    expect(readProgress('old')?.status).toBe('completed');
    saveProgress('account-1', 'skipped', 2);
    expect(readProgress('account-1')).toEqual({ status: 'skipped', step: 2 });
    expect(readProgress('account-2')).toBeNull();
    data.set('broken', '{'); expect(readProgress('broken')).toBeNull();
    data.set('invalid', '{"status":"completed","step":-1}'); expect(readProgress('invalid')).toBeNull();
    vi.stubGlobal('localStorage', { getItem: () => { throw Error('blocked'); }, setItem: () => { throw Error('blocked'); } });
    expect(readProgress('x')).toBeNull();
    expect(() => saveProgress('x', 'completed', 1)).not.toThrow();
  });
});

describe('完整流程、搜尋與部署教學', () => {
  it('新手問法與常見同義字能找到對應文章，分類限制仍有效', () => {
    for (const word of ['找不到工單', '未分類', '已完成不見', '儲存失敗']) {
      expect(searchArticles(word).some(a => a.id === 'troubleshooting')).toBe(true);
    }
    for (const word of ['上線', '部屬', '推版', '不用部署']) {
      expect(searchArticles(word).some(a => a.id === 'deployment')).toBe(true);
    }
    expect(searchArticles('完整流程').some(a => a.id === 'journey')).toBe(true);
    for (const word of ['改錯', '救回', '忘記密碼', '上傳失敗']) expect(searchArticles(word).some(a => a.id === 'troubleshooting')).toBe(true);
    for (const word of ['接單', '認領', '指派給我']) expect(searchArticles(word).some(a => a.id === 'pickup')).toBe(true);
    expect(searchArticles('部屬', '從這裡開始')).toEqual([]);
    for (const id of Object.keys(articleDemo)) expect(articles.some(a => a.id === id)).toBe(true);
  });
  it('部署教學依角色分流，檢視者不做紀錄練習', () => {
    for (const role of ['admin', 'member', 'viewer'] as const) {
      const steps = deploymentSteps.filter(s => !s.roles || s.roles.includes(role));
      expect(steps.some(s => s.practice === 'deployment')).toBe(role !== 'viewer');
      expect(steps.some(s => s.id === 'deployment-read-only')).toBe(role === 'viewer');
      expect(stepsForRole(role).some(s => s.id === 'deployment')).toBe(true);
    }
  });
  it('不同教學不共用草稿，不需部署與環境選擇互斥', () => {
    const first = newPracticeSession(); first.summary = '整理訪談'; first.environments.push(1);
    const second = newPracticeSession();
    expect(second.summary).toBe(''); expect(second.environments).toEqual([]);
    expect(practiceEnvironments([1, 2], [1, 2, 0])).toEqual([0]);
    expect(practiceEnvironments([0], [0, 1])).toEqual([1]);
    expect(practiceEnvironments([1], [1, 2])).toEqual([1, 2]);
    expect(practiceEnvironments([0], [])).toEqual([]);
  });
});

describe('操作示範的完成畫面', () => {
  it('建立與更新進度最後回到列表，清楚保留剛修改的結果', () => {
    const last = (steps: typeof operationDemos.create.steps) => steps[steps.length - 1]!;
    const created = last(operationDemos.create.steps);
    expect(created.screen).toBe('list'); expect(created.saved).toBe(true);
    const updated = last(operationDemos.progress.steps);
    expect(updated.screen).toBe('list'); expect(updated.status).toBe('In Progress');
    expect(updated.assignee).toBe('合作夥伴（範例）');
    expect(last(operationDemos.description.steps).screen).toBe('detail');
    expect(last(operationDemos.subtasks.steps).screen).toBe('children');
    for (const demo of Object.values(operationDemos)) expect(last(demo.steps).menu).toBeUndefined();
  });
});

describe('操作示範的步驟資料', () => {
  // 打錯 target 不會報錯，只會讓游標默默消失，所以對照元件原始碼裡寫死的 data-demo-target
  const source = readFileSync(new URL('./GuideOperationDemo.vue', import.meta.url), 'utf-8');
  const staticTargets = new Set([...source.matchAll(/data-demo-target="([^"]+)"/g)].map(m => m[1]));
  // 看板的欄位目標由 BOARD_COLUMNS 產生（`col-${狀態}`）
  const dynamicTargets = ['drag-source', 'drag-destination', 'menu-choice', 'sprint-destination', ...BOARD_COLUMNS.map(col => `col-${col}`)];
  const steps = Object.entries(operationDemos).flatMap(([id, demo]) => demo.steps.map((step, index) => ({ at: `${id}#${index + 1}`, step })));

  it('每一步的游標目標與選單錨點都在畫面上', () => {
    for (const { at, step } of steps) {
      expect(staticTargets.has(step.target) || dynamicTargets.includes(step.target), `${at} target ${step.target}`).toBe(true);
      if (step.menu) {
        expect(staticTargets.has(step.menu.anchor), `${at} anchor ${step.menu.anchor}`).toBe(true);
        expect(step.menu.options, at).toContain(step.menu.choice);
      }
    }
  });

  it('狀態用的是現行的狀態名稱，對不到不會被靜靜當成 To Do', () => {
    const labels = Object.values(STATUS_LABELS);
    for (const { at, step } of steps) {
      if (step.status) expect(labels, at).toContain(step.status);
      if (step.menu?.anchor === 'status') for (const option of step.menu.options) expect(labels, at).toContain(option);
    }
  });

  it('附件示範的游標目標只在畫得出來的步驟上', () => {
    // 附件列與貼上的圖片是有條件才畫的，目標寫在原始碼裡不代表那一步畫得出來
    for (const { at, step } of steps) {
      if (step.target === 'attachment-file') expect(step.attachments?.length, at).toBeTruthy();
      if (step.target === 'pasted-image') { expect(step.screen, at).toBe('detail'); expect(step.paste, at).toBe('done'); }
    }
  });

  it('貼上截圖：上傳中的下一步就傳完，圖片同時列進附件', () => {
    const list = operationDemos.attachments.steps;
    list.forEach((step, index) => {
      if (step.paste !== 'uploading') return;
      const next = list[index + 1];
      expect(next?.paste, `attachments#${index + 2}`).toBe('done');
      expect(next?.attachments, `attachments#${index + 2}`).toContain(PASTED_IMAGE);
    });
  });

  it('打字的步驟在要打的那一格上，而且有字可打', () => {
    const field = { title: 'title', content: 'content', comment: 'comment', query: 'search', 'env-name': 'env-name', 'env-url': 'env-url' } as const;
    for (const { at, step } of steps) {
      if (!step.typing) continue;
      expect(step.target, at).toBe(field[step.typing]);
      if (step.typing === 'title' || step.typing === 'content') expect(step.filled, at).toBe(true);
      if (step.typing === 'comment') expect(step.comment, at).toBeTruthy();
      if (step.typing === 'query') expect(step.query, at).toBeTruthy();
    }
  });
});
