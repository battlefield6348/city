import { expect, it } from 'vitest';
import { demoDeploymentRecord, demoSprintProgress, DEMO_ENVIRONMENTS } from './demoTracking';
import { articles } from './articles';
import { searchArticles } from './search';
import { operationDemos } from './operationDemos';

it('進度用點數加權，不把兩張中的一張當 50%，無點數不產生百分比', () => {
  expect(demoSprintProgress([{ points: 3, done: false }, { points: 2, done: true }])).toEqual({ total: 5, done: 2, percentage: 40 });
  expect(demoSprintProgress([{ points: 3, done: true }, { points: 2, done: true }]).percentage).toBe(100);
  expect(demoSprintProgress([{ points: null, done: true }]).percentage).toBeNull();
  expect(demoSprintProgress([]).percentage).toBeNull();
});
it('示範能區分有時間、舊紀錄、沒紀錄；環境多於五個而不是刪掉其餘紀錄', () => {
  expect(demoDeploymentRecord('範例-001', 'env-test', true)).toBe('2026/11/12 10:30');
  expect(demoDeploymentRecord('範例-004', 'env-test', true)).toBeNull();
  expect(demoDeploymentRecord('範例-001', 'env-prod', true)).toBeUndefined();
  expect(demoDeploymentRecord('範例-001', 'env-test', false)).toBeUndefined();
  expect(demoDeploymentRecord('範例-004', '不存在的環境', true)).toBeUndefined();
  expect(DEMO_ENVIRONMENTS).toHaveLength(7);
  expect(operationDemos['deployment-tags'].steps.some(s => s.hover)).toBe(true);
  expect(operationDemos.deployment.steps.map(s => s.target)).toEqual(expect.arrayContaining(['matrix-time', 'matrix-legacy', 'matrix-empty', 'matrix-not-required']));
});
it('新手可以用部署時間、+N、進度條找到說明，不把補紀錄時間當真正上線時間', () => {
  for (const term of ['部署時間', '+N', '加入時間']) expect(searchArticles(term).some(a => a.id === 'deployment')).toBe(true);
  expect(searchArticles('進度條').some(a => a.id === 'planning')).toBe(true);
  const article = articles.find(a => a.id === 'deployment')!;
  expect(article.body).toContain('加入時間不等於實際上線時間');
  expect(article.body).toContain('唯讀畫面會列出全部標籤');
});
