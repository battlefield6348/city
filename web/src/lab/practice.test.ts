import { describe, expect, it } from 'vitest';
import { HTTP_PRACTICE, runCommand, type Site } from './practice';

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
  it('練習題每題剛好一個正解、每個選項都有解釋', () => {
    for (const q of [...HTTP_PRACTICE.quiz, ...HTTP_PRACTICE.cases.map((c) => c.quiz)]) {
      expect(q.choices.filter((c) => c.ok).length, q.q).toBe(1);
      expect(q.choices.every((c) => c.why), q.q).toBe(true);
    }
  });
});
