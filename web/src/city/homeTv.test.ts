import { describe, expect, it } from 'vitest';
import { newerTv, packTv, parseTv, parseYouTube, tvPause, tvPlay, tvPosition, tvResume, tvStop, TV_OFF } from './homeTv';

describe('住家電視 YouTube（2026-11-20）', () => {
  it('認得各種 YouTube 網址', () => {
    const id = 'dQw4w9WgXcQ';
    for (const u of [
      `https://www.youtube.com/watch?v=${id}`,
      `https://youtube.com/watch?v=${id}&t=30s`,
      `https://youtu.be/${id}?si=abc`,
      `https://www.youtube.com/live/${id}?feature=share`,
      `https://www.youtube.com/shorts/${id}`,
      `https://m.youtube.com/watch?v=${id}`,
      `youtube.com/embed/${id}`,
      id
    ]) expect(parseYouTube(u)).toBe(id);
    expect(parseYouTube('https://example.com/watch?v=dQw4w9WgXcQ')).toBeNull();
    expect(parseYouTube('不是網址')).toBeNull();
  });

  it('播放、暫停、繼續的進度', () => {
    const s = tvPlay('dQw4w9WgXcQ', 1000);
    expect(tvPosition(s, 11000)).toBe(10);
    const p = tvPause(s, 11000);
    expect(tvPosition(p, 99999)).toBe(10);
    const r = tvResume(p, 20000);
    expect(tvPosition(r, 25000)).toBe(15);
    expect(tvStop(30000).id).toBeNull();
  });

  it('線上格式來回一樣、壞資料不收、取比較新的', () => {
    const s = tvPause(tvPlay('dQw4w9WgXcQ', 1000), 4000);
    expect(parseTv(packTv(s))).toEqual(s);
    expect(parseTv(['<script>', 1, 0, 0, 0])).toBeNull();
    expect(parseTv(['', 2, 0, 0, 0])).toBeNull();
    expect(parseTv('x')).toBeNull();
    expect(newerTv(TV_OFF, s)).toBe(s);
    expect(newerTv(s, { ...TV_OFF, t: 1 })).toBe(s);
  });
});

describe('舞廳燈開關同步', () => {
  it('打包拆開一樣，壞資料不收', async () => {
    const { packDisco, parseDisco } = await import('./homeTv');
    expect(parseDisco(packDisco({ mode: 'ballad', t: 1234 }))).toEqual({ mode: 'ballad', t: 1234 });
    for (const bad of [null, [3, 1], [-1, 1], [1.5, 1], [1, 0], [1, 'x'], [1]]) expect(parseDisco(bad)).toBeNull();
  });
});
