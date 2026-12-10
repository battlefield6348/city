import { describe, expect, it } from 'vitest';
import { LESSONS } from './lessons';
import { practiceTotal, summarize } from './progress';

const http = LESSONS.find((l) => l.id === 'http')!;
const rec = (lesson: string, max_step: number, done: boolean, solved: string[], at: string) =>
  ({ lesson, max_step, done_at: done ? at : null, solved, first_seen_at: at, last_seen_at: at });

describe('summarize', () => {
  it('只算有內容的課，步數與題數不超過總數，最後觀看取最新', () => {
    const s = summarize([rec('http', 99, true, ['q0', 'q1'], '2026-12-02T00:00:00Z'), rec('sql', 0, false, [], '2026-12-05T00:00:00Z'), rec('soon', 0, false, [], '2026-12-01T00:00:00Z')], [...LESSONS, { ...http, id: 'soon', steps: [] }]);
    expect(s.rows.some((r) => r.lesson.id === 'soon')).toBe(false); // 準備中（假課，不依賴真實課表哪課還沒寫）
    const h = s.rows.find((r) => r.lesson.id === 'http')!;
    expect(h.seen).toBe(http.steps.length);
    expect(h.solved).toBe(2);
    expect(h.practice).toBe(practiceTotal(http));
    expect(s.done).toBe(1);
    expect(s.lessons).toBe(LESSONS.filter((l) => l.steps.length).length);
    expect(s.last).toBe('2026-12-05T00:00:00Z');
  });
  it('沒有紀錄：全部 0、最後觀看是 null', () => {
    const s = summarize([], LESSONS);
    expect([s.done, s.solved, s.last]).toEqual([0, 0, null]);
    expect(s.rows.every((r) => r.seen === 0 && r.record === null)).toBe(true);
  });
});
