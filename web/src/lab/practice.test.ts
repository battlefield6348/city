import { describe, expect, it } from 'vitest';
import { HTTP_PRACTICE, LB_PRACTICE, checkAnswer, isAsk, runCommand, shuffled, type Site } from './practice';

const sites: Site[] = [{ host: 'ok.iini.test', ip: '10.20.0.1' }, { host: 'old.iini.test', ip: '10.20.0.2', cert: 'expired' }, { host: 'bad.iini.test', ip: '10.20.0.3', status: 502 }];
const run = (l: string) => runCommand(sites, l).join('\n');

describe('模擬終端機 runCommand', () => {
  it('nslookup／dig 查得到給 IP、查不到 NXDOMAIN', () => {
    expect(run('nslookup ok.iini.test')).toContain('Address: 10.20.0.1');
    expect(run('nslookup nope.iini.test')).toContain('NXDOMAIN');
    expect(run('dig +short ok.iini.test')).toBe('10.20.0.1');
    expect(run('dig nope.iini.test')).toContain('status: NXDOMAIN');
    expect(run('nslookup https://ok.iini.test/')).toContain('Address: 10.20.0.1');
  });
  it('curl 照 DNS → 憑證 → 狀態碼停在出事的那站', () => {
    expect(run('curl https://nope.iini.test/')).toBe('curl: (6) Could not resolve host: nope.iini.test');
    expect(run('curl -v https://old.iini.test/')).toMatch(/certificate has expired$/);
    expect(run('curl -v -k https://old.iini.test/')).toContain('< HTTP/1.1 200 OK');
    expect(run('curl -I https://bad.iini.test/')).toBe('HTTP/1.1 502 Bad Gateway');
    expect(run('curl -v https://ok.iini.test/')).toContain('SSL certificate verify ok.');
  });
  it('用 IP 連 https 憑證對不上、http 轉 https、埠配錯', () => {
    expect(run('curl https://10.20.0.1/')).toContain('no alternative certificate subject name');
    expect(run('curl -I http://ok.iini.test/')).toContain('Location: https://ok.iini.test/');
    expect(run('curl https://ok.iini.test:80/')).toContain('wrong version number');
    expect(run('curl https://ok.iini.test:8080/')).toContain('Connection refused');
    expect(run('curl')).toContain('少了網址');
    expect(run('ls')).toContain('command not found');
    expect(run('help')).toContain('nslookup');
  });
  it('選擇題剛好一個正解、每個選項都有解釋', () => {
    for (const q of [HTTP_PRACTICE, LB_PRACTICE].flatMap((p) => [...p.quiz, ...p.cases.flatMap((c) => c.asks)])) {
      if (isAsk(q)) continue;
      expect(q.choices.filter((c) => c.ok).length, q.q).toBe(1);
      expect(q.choices.every((c) => c.why), q.q).toBe(true);
    }
  });
  it('填答題的答案都查得到：出現在這個任務的指令輸出裡（不會出查不到的題）', () => {
    for (const c of HTTP_PRACTICE.cases) {
      const hosts = [...new Set((c.brief + c.asks.map((a) => a.q).join()).match(/[a-z0-9-]+\.iini\.test|10\.20\.\d+\.\d+/g) ?? [])];
      const out = ['help', ...hosts.flatMap((h) => [`nslookup ${h}`, `curl -v https://${h}/`, `curl -I http://${h}/`])].map((l) => runCommand(c.sites, l).join('\n')).join('\n');
      for (const a of c.asks.filter(isAsk)) expect(out, `${c.title}：${a.q}`).toContain(a.answers[0]);
    }
  });
  it('填答比對忽略大小寫、空白、反引號與結尾斜線', () => {
    const a = { q: '', answers: ['https://a.iini.test/'], hint: '', why: '' };
    for (const ok of ['https://a.iini.test', ' HTTPS://A.iini.test/ ', '`https://a.iini.test/`']) expect(checkAnswer(a, ok), ok).toBe(true);
    for (const bad of ['', 'http://a.iini.test/', 'a.iini.test']) expect(checkAnswer(a, bad), bad).toBe(false);
  });
});

describe('選項打亂 shuffled', () => {
  it('是 0..n-1 的排列，而且會換順序', () => {
    const seq = [0.1, 0.9, 0.4, 0.7]; let k = 0;
    const a = shuffled(4, () => seq[k++ % seq.length]!);
    expect([...a].sort()).toEqual([0, 1, 2, 3]);
    expect(a).not.toEqual([0, 1, 2, 3]);
    expect(new Set(Array.from({ length: 50 }, () => shuffled(3)[0])).size).toBeGreaterThan(1);
  });
});
