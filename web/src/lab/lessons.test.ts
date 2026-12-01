import { describe, expect, it } from 'vitest';
import { brokenRefs, isIso, project, sceneBounds } from './iso';
import { COURSE, LESSONS, isReady, lessonById, nextReady } from './lessons';

describe('實驗室課程資料', () => {
  it('每一步的場景引用都存在、id 不重複', () => {
    for (const l of LESSONS) l.steps.forEach((s, i) => { if (isIso(s.scene)) expect(brokenRefs(s.scene), `${l.id} 第 ${i + 1} 步`).toEqual([]); });
  });
  it('反白的行在程式碼範圍內、每課至少 3 步、課程 id 不重複', () => {
    for (const l of LESSONS.filter(isReady)) {
      expect(l.steps.length).toBeGreaterThanOrEqual(3);
      for (const s of l.steps) for (const n of s.hl ?? []) expect(n >= 1 && n <= l.code.length, `${l.id}「${s.title}」第 ${n} 行`).toBe(true);
    }
    expect(new Set(LESSONS.map((l) => l.id)).size).toBe(LESSONS.length);
    expect(COURSE.every((c) => c.lessons.length > 0)).toBe(true);
    expect(lessonById('nope')).toBeNull();
  });
  it('照分享 01～11 的順序排（使用者給的清單）、12 Scrum 另加在最後，下一課跳過準備中的', () => {
    expect(LESSONS.map((l) => l.no)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
    expect(LESSONS.filter(isReady).map((l) => l.id)).toEqual(['http', 'load-balance', 'nginx', 'sql', 'git-rebase', 'scrum']);
    expect(nextReady(lessonById('http')!)?.id).toBe('load-balance');
    expect(nextReady(lessonById('nginx')!)?.id).toBe('sql');
    expect(nextReady(lessonById('git-rebase')!)?.id).toBe('scrum');
    expect(nextReady(lessonById('scrum')!)).toBeNull();
  });
  it('斜角投影：往 x 是右下、往 y 是左下、往 z 是上；範圍包住所有方塊', () => {
    const o = project(0, 0), x = project(1, 0), y = project(0, 1), z = project(0, 0, 1);
    expect(x.px).toBeGreaterThan(o.px); expect(x.py).toBeGreaterThan(o.py);
    expect(y.px).toBeLessThan(o.px); expect(y.py).toBeGreaterThan(o.py);
    expect(z.py).toBeLessThan(o.py);
    const b = sceneBounds([{ blocks: [{ id: 'a', x: 0, y: 0 }, { id: 'b', x: 5, y: 0 }] }]);
    const far = project(5, 0);
    expect(far.px).toBeLessThan(b.x + b.w); expect(far.px).toBeGreaterThan(b.x);
  });
});
