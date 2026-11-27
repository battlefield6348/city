import { describe, expect, it } from 'vitest';
import { mediaKind, newerTv, packTv, parseMedia, parseTv, parseYouTube, tvAdvance, tvKey, tvOn, tvPause, tvPlay, tvPosition, tvResume, tvStop, TV_OFF } from './homeTv';

const one = (id: string) => ({ id, list: null, idx: -1 });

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
    ]) expect(parseYouTube(u)).toEqual(one(id));
    expect(parseYouTube('https://example.com/watch?v=dQw4w9WgXcQ')).toBeNull();
    expect(parseYouTube('不是網址')).toBeNull();
  });

  it('播放、暫停、繼續的進度', () => {
    const s = tvPlay(one('dQw4w9WgXcQ'), 1000);
    expect(tvPosition(s, 11000)).toBe(10);
    const p = tvPause(s, 11000);
    expect(tvPosition(p, 99999)).toBe(10);
    const r = tvResume(p, 20000);
    expect(tvPosition(r, 25000)).toBe(15);
    expect(tvStop(30000).id).toBeNull();
  });

  it('線上格式來回一樣、壞資料不收、取比較新的', () => {
    const s = tvPause(tvPlay(one('dQw4w9WgXcQ'), 1000), 4000);
    expect(parseTv(packTv(s))).toEqual(s);
    expect(parseTv(['<script>', 1, 0, 0, 0])).toBeNull();
    expect(parseTv(['', 2, 0, 0, 0])).toBeNull();
    expect(parseTv('x')).toBeNull();
    expect(newerTv(TV_OFF, s)).toBe(s);
    expect(newerTv(s, { ...TV_OFF, t: 1 })).toBe(s);
  });

  // S184：整套歌單原本被當成看不懂的連結
  const L = 'PLyORnIW1xT6xu8M0BYUiP2vub8n8KI_-G';
  it('認得歌單網址：只貼歌單從第一首、帶 index 從那首（網址從 1 算）、帶影片沒 index 從那支開始', () => {
    expect(parseYouTube(`https://www.youtube.com/playlist?list=${L}`)).toEqual({ id: null, list: L, idx: 0 });
    expect(parseYouTube(`https://music.youtube.com/playlist?list=${L}&si=x`)).toEqual({ id: null, list: L, idx: 0 });
    expect(parseYouTube(`https://www.youtube.com/watch?v=dQw4w9WgXcQ&list=${L}&index=3`)).toEqual({ id: 'dQw4w9WgXcQ', list: L, idx: 2 });
    expect(parseYouTube(`https://youtu.be/dQw4w9WgXcQ?list=${L}`)).toEqual({ id: 'dQw4w9WgXcQ', list: L, idx: -1 });
    expect(parseYouTube(`https://www.youtube.com/embed/videoseries?list=${L}`)).toEqual({ id: null, list: L, idx: 0 });
    expect(parseYouTube('https://www.youtube.com/playlist?list=<x>')).toBeNull();
    // 自動合輯、按讚、稍後觀看：當單支影片
    for (const l of ['RDdQw4w9WgXcQ', 'LL', 'WL']) expect(parseYouTube(`https://www.youtube.com/watch?v=dQw4w9WgXcQ&list=${l}`)).toEqual(one('dQw4w9WgXcQ'));
    expect(parseYouTube('https://www.youtube.com/playlist?list=WL')).toBeNull();
  });

  it('歌單：開著、換歌不換播放器、線上格式帶歌單；舊版 5 格照收', () => {
    const s = tvPlay({ id: null, list: L, idx: 0 }, 1000);
    expect(tvOn(s)).toBe(true);
    expect(tvOn(TV_OFF)).toBe(false);
    expect(tvKey({ ...s, idx: 5 })).toBe(tvKey(s));
    expect(tvKey({ ...s, id: 'dQw4w9WgXcQ', idx: -1 })).not.toBe(tvKey(s)); // 同一份歌單貼另一支影片要換片
    expect(packTv(tvPlay(one('dQw4w9WgXcQ'), 1))).toHaveLength(5); // 單支影片照舊 5 格，推版前的分頁收得到
    expect(parseTv(packTv({ ...s, idx: 4 }))).toEqual({ ...s, idx: 4 });
    expect(parseTv(['dQw4w9WgXcQ', 1, 5, 0, 9])).toEqual({ ...TV_OFF, id: 'dQw4w9WgXcQ', playing: true, base: 5, t: 9 });
    expect(parseTv(['', 1, 0, 0, 1, '<x>', 0])).toBeNull();
    expect(parseTv(['', 1, 0, 0, 1, L, 1.5])).toBeNull();
    expect(parseTv(['', 1, 0, 0, 1, L, -2])).toBeNull();
  });

  it('歌單往後換首：只收往後的或第一次補上第幾首，進度改從新那首算', () => {
    const s = tvPlay({ id: null, list: L, idx: 2 }, 1000);
    const n = tvAdvance(s, 3, 1, 60000)!;
    expect(n).toMatchObject({ idx: 3, t: 60000 });
    expect(tvPosition(n, 62000)).toBe(3);
    expect(tvAdvance(s, 2, 50, 60000)).toBeNull(); // 同一首
    expect(tvAdvance(s, 1, 0, 60000)).toBeNull(); // 慢半拍的舊回報
    expect(tvAdvance(s, 5, 2, 60000)).toMatchObject({ idx: 5, base: 58000 }); // 中間有不能播的影片，一次跳好幾首
    expect(tvAdvance(tvPause(s, 2000), 3, 0, 60000)).toBeNull();
    expect(tvAdvance(tvPlay(one('dQw4w9WgXcQ'), 0), 1, 0, 9)).toBeNull(); // 單支影片
    const from = tvPlay({ id: 'dQw4w9WgXcQ', list: L, idx: -1 }, 1000);
    expect(tvAdvance(from, 7, 4, 3000)).toEqual({ ...from, idx: 7, t: 3000 });
  });

  it('支援多平台網址：Bilibili、SoundCloud、直接音檔與線上打包還原', () => {
    const bili = parseMedia('https://www.bilibili.com/video/BV1GJ411x7h7/?p=1');
    expect(bili).toEqual(one('bili:BV1GJ411x7h7'));
    expect(mediaKind(bili!.id)).toEqual({ kind: 'bilibili', bvid: 'BV1GJ411x7h7' });
    expect(parseMedia('BV1GJ411x7h7')).toEqual(one('bili:BV1GJ411x7h7'));

    const sc = parseMedia('https://soundcloud.com/lofi-girl/lofi-beats?si=abc');
    expect(sc).toEqual(one('sc:https://soundcloud.com/lofi-girl/lofi-beats'));
    expect(mediaKind(sc!.id)).toEqual({ kind: 'soundcloud', url: 'https://soundcloud.com/lofi-girl/lofi-beats' });

    const aud = parseMedia('https://cdn.example.com/music/chill.mp3');
    expect(aud).toEqual(one('aud:https://cdn.example.com/music/chill.mp3'));
    expect(mediaKind(aud!.id)).toEqual({ kind: 'audio', url: 'https://cdn.example.com/music/chill.mp3' });

    for (const src of [bili!, sc!, aud!]) {
      const s = tvPlay(src, 2000);
      expect(parseTv(packTv(s))).toEqual(s);
    }
  });

  it('分享文字擷取影片名稱、還原原始網址與同步標題', async () => {
    const { mediaUrl, mediaTitleFallback } = await import('./homeTv');
    const shared = parseMedia('【周杰倫-半島鐵盒】 https://www.bilibili.com/video/BV1GJ411x7h7/');
    expect(shared).toEqual({ id: 'bili:BV1GJ411x7h7', list: null, idx: -1, title: '周杰倫-半島鐵盒' });
    const s = tvPlay(shared!, 3000);
    expect(parseTv(packTv(s))).toEqual(s);
    expect(mediaUrl(s)).toBe('https://www.bilibili.com/video/BV1GJ411x7h7');
    expect(mediaUrl({ id: 'dQw4w9WgXcQ', list: null })).toBe('https://www.youtube.com/watch?v=dQw4w9WgXcQ');
    expect(mediaTitleFallback({ id: 'bili:BV1GJ411x7h7', list: null })).toContain('BV1GJ411x7h7');
  });
});

describe('舞廳燈開關同步', () => {
  it('打包拆開一樣，壞資料不收', async () => {
    const { packDisco, parseDisco } = await import('./homeTv');
    expect(parseDisco(packDisco({ mode: 'ballad', t: 1234 }))).toEqual({ mode: 'ballad', t: 1234 });
    for (const bad of [null, [3, 1], [-1, 1], [1.5, 1], [1, 0], [1, 'x'], [1]]) expect(parseDisco(bad)).toBeNull();
  });
});

describe('夜店銀幕開關同步（S185）', () => {
  it('打包拆開一樣，壞資料不收', async () => {
    const { packScreen, parseScreen } = await import('./homeTv');
    expect(parseScreen(packScreen({ on: false, t: 99 }))).toEqual({ on: false, t: 99 });
    for (const bad of [null, [2, 1], [1, 0], [1, 'x'], [1], [true, 5]]) expect(parseScreen(bad)).toBeNull();
  });
});
