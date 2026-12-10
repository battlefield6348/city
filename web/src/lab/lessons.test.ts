import { describe, expect, it } from 'vitest';
import { brokenRefs, isIso, project, sceneBounds, tryUrl } from './iso';
import { COURSE, LESSONS, isReady, lessonById, nextReady } from './lessons';
import { L, U } from './aiExplorer/source';
import { AI_CHAPTERS } from './aiExplorer/lessons';

describe('實驗室課程資料', () => {
  it('每一步的場景引用都存在、id 不重複', () => {
    for (const l of LESSONS) l.steps.forEach((s, i) => { if (isIso(s.scene)) expect(brokenRefs(s.scene), `${l.id} 第 ${i + 1} 步`).toEqual([]); });
  });
  it('反白的行在程式碼範圍內、每課至少 3 步、課程 id 不重複', () => {
    for (const l of LESSONS.filter(isReady)) {
      if (!l.id.startsWith('ai-')) expect(l.steps.length).toBeGreaterThanOrEqual(3); // 第六章照原教材，有的課只有 2 步
      for (const s of l.steps) for (const n of s.hl ?? []) expect(n >= 1 && n <= l.code.length, `${l.id}「${s.title}」第 ${n} 行`).toBe(true);
    }
    expect(new Set(LESSONS.map((l) => l.id)).size).toBe(LESSONS.length);
    expect(COURSE.every((c) => c.lessons.length > 0)).toBe(true);
    expect(lessonById('nope')).toBeNull();
  });
  it('照分享 01～11 的順序排（使用者給的清單）、12 Scrum、13 多團隊 Scrum、14 LeSS、15 AI 技術另加在最後，下一課跳過準備中的', () => {
    expect(LESSONS.filter((l) => !l.id.startsWith('ai-')).map((l) => l.no)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14]);
    expect(LESSONS.filter((l) => l.id.startsWith('ai-')).every((l) => l.no === 15)).toBe(true);
    expect(LESSONS.filter(isReady).map((l) => l.id).filter((id) => !id.startsWith('ai-'))).toEqual(['http', 'load-balance', 'nginx', 'docker', 'sql', 'cicd', 'git-rebase', 'scrum', 'scrum-teams', 'less']);
    expect(nextReady(lessonById('http')!)?.id).toBe('load-balance');
    expect(nextReady(lessonById('nginx')!)?.id).toBe('docker');
    expect(nextReady(lessonById('docker')!)?.id).toBe('sql');
    expect(nextReady(lessonById('sql')!)?.id).toBe('cicd');
    expect(nextReady(lessonById('cicd')!)?.id).toBe('git-rebase');
    expect(nextReady(lessonById('git-rebase')!)?.id).toBe('scrum');
    expect(nextReady(lessonById('scrum')!)?.id).toBe('scrum-teams');
    expect(nextReady(lessonById('scrum-teams')!)?.id).toBe('less');
    expect(nextReady(lessonById('less')!)?.id).toBe('ai-0');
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

describe('網址列互動 tryUrl', () => {
  const d = 'a.example.com';
  it('沒填埠號照協定給預設、可以省略', () => {
    expect(tryUrl('https', 'domain', '', d)).toMatchObject({ href: 'https://a.example.com/', port: { text: ':443', ghost: true }, warn: '', lock: true });
    expect(tryUrl('http', 'domain', '', d)).toMatchObject({ href: 'http://a.example.com/', port: { text: ':80', ghost: true }, lock: false });
  });
  it('填預設值一樣省略、非預設要寫進網址', () => {
    expect(tryUrl('https', 'domain', '443', d).href).toBe('https://a.example.com/');
    expect(tryUrl('http', 'domain', '8080', d)).toMatchObject({ href: 'http://a.example.com:8080/', port: { ghost: false } });
  });
  it('協定跟埠對不上、https 用 IP、埠號亂填都會警告', () => {
    expect(tryUrl('https', 'domain', '80', d).warn).toContain('https 連 80');
    expect(tryUrl('http', 'domain', '443', d).warn).toContain('http 連 443');
    expect(tryUrl('https', 'ip', '', d).warn).toContain('ERR_CERT_COMMON_NAME_INVALID');
    expect(tryUrl('http', 'ip', '', d).warn).toBe('');
    for (const bad of ['0', '70000', 'abc', '8.5']) expect(tryUrl('http', 'domain', bad, d).warn, bad).toContain('埠號不對');
  });
});

describe('第六章 AI 技術（原教材照搬）', () => {
  it('一章「AI技術」（不加編號），底下照原教材單元分主題，00 叫介紹；課與步驟的字跟原教材一模一樣（使用者審核過，不能改）', () => {
    expect(AI_CHAPTERS.map((c) => [c.title, c.plain])).toEqual([['AI技術', true]]);
    const ch = AI_CHAPTERS[0]!;
    expect(ch.groups!.map((g) => g.title)).toEqual(U.map((u) => (u.id === 'u0' ? '00 介紹' : u.name)));
    expect(ch.lessons.map((l) => l.id)).toEqual(L.map((_, i) => `ai-${i}`));
    for (const g of ch.groups!) {
      const src = L.map((l, i) => [l, i] as const).filter(([l]) => l.u === g.id);
      expect(g.lessons.map((l) => l.id)).toEqual(src.map(([, i]) => `ai-${i}`));
      g.lessons.forEach((l, k) => {
        const [o, i] = src[k]!;
        expect(l.title).toBe(o.title);
        expect(l.summary).toBe(o.sub);
        expect(l.steps.map((s) => [s.title, s.text.join('')])).toEqual(o.steps);
        l.steps.forEach((s, j) => expect(s.scene).toEqual({ kind: 'ai', lesson: i, step: j }));
      });
    }
  });
  it('原教材 9 個單元、30 課都在', () => {
    expect(U.length).toBe(9);
    expect(L.length).toBe(30);
    expect(L.every((l) => l.html && l.steps.length > 0)).toBe(true);
  });
});
