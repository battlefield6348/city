import { describe, expect, it } from 'vitest';
import { HTTP_PRACTICE, LB_PRACTICE, checkAnswer, isAsk, runCommand, shuffled, type Site } from './practice';
import { CI_PRACTICE } from './practiceCi';
import { DOCKER_PRACTICE, runDocker, type Box } from './practiceDocker';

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
    for (const q of [HTTP_PRACTICE, LB_PRACTICE, DOCKER_PRACTICE, CI_PRACTICE].flatMap((p) => [...p.quiz, ...p.cases.flatMap((c) => c.asks)])) {
      if (isAsk(q)) continue;
      expect(q.choices.filter((c) => c.ok).length, q.q).toBe(1);
      expect(q.choices.every((c) => c.why), q.q).toBe(true);
    }
  });
  it('填答題的答案都查得到：出現在這個任務的指令輸出裡（不會出查不到的題）', () => {
    for (const c of HTTP_PRACTICE.cases) {
      const hosts = [...new Set((c.brief + c.asks.map((a) => a.q).join()).match(/[a-z0-9-]+\.iini\.test|10\.20\.\d+\.\d+/g) ?? [])];
      const out = ['help', ...hosts.flatMap((h) => [`nslookup ${h}`, `curl -v https://${h}/`, `curl -I http://${h}/`])].map((l) => runCommand(c.sites ?? [], l).join('\n')).join('\n');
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

describe('模擬 docker 指令 runDocker（S246）', () => {
  const boxes: Box[] = [
    { name: 'web', image: 'web-admin:dev', status: 'Up 2 days', ports: '0.0.0.0:60066->80/tcp', logs: ['a', 'b', 'c'], files: { '/usr/share/nginx/html/index.html': ['<html>'], '/etc/x.conf': ['listen 80;', 'root /usr;'] } },
    { name: 'db', image: 'postgres:18', status: 'Exited (0) 1 hour ago', logs: ['shut down'] },
  ];
  const run = (l: string) => runDocker(boxes, l).join('\n');
  it('ps 只列在跑的、-a 連停掉的，欄位對齊', () => {
    expect(run('docker ps')).toContain('web');
    expect(run('docker ps')).not.toContain('db');
    expect(run('docker ps -a')).toContain('Exited (0) 1 hour ago');
    const [head, row] = runDocker(boxes, 'docker ps');
    expect(row!.indexOf('web-admin:dev')).toBe(head!.indexOf('IMAGE'));
  });
  it('logs 支援 --tail、-n、-f，找不到容器照 docker 的錯誤', () => {
    expect(run('docker logs web')).toBe('a\nb\nc');
    expect(run('docker logs --tail 1 web')).toBe('c');
    expect(run('docker logs -n 2 web')).toBe('b\nc');
    expect(run('docker logs -f web')).toContain('Ctrl+C');
    expect(run('docker logs nope')).toBe('Error response from daemon: No such container: nope');
    expect(run('docker logs')).toContain('少了容器名稱');
  });
  it('exec：ls、cat、grep、bash 找不到、停掉的容器進不去', () => {
    expect(run('docker exec web ls /usr/share/nginx/html')).toBe('index.html');
    expect(run('docker exec -it web cat /etc/x.conf')).toBe('listen 80;\nroot /usr;');
    expect(run('docker exec web grep listen /etc/x.conf')).toBe('listen 80;');
    expect(run('docker exec web cat /nope')).toContain('No such file or directory');
    expect(run('docker exec -it web bash')).toContain('"bash": executable file not found');
    expect(run('docker exec -it web sh')).toContain('一次跑一個指令');
    expect(run('docker exec db ls /')).toMatch(/^Error response from daemon: container [0-9a-f]{12} is not running$/);
    expect(run('kubectl get pods')).toContain('command not found');
    expect(run('docker images')).toContain('只有 ps、logs、exec');
  });
  it('Docker 任務的填答答案都查得到（ps -a、每個容器的 log、容器裡的檔案）', () => {
    for (const c of DOCKER_PRACTICE.cases) {
      const bx = c.boxes!;
      const cmds = ['help', 'docker ps -a', ...bx.flatMap((b) => [`docker logs ${b.name}`, ...Object.keys(b.files ?? {}).flatMap((f) => [`docker exec ${b.name} cat ${f}`, `docker exec ${b.name} ls ${f.slice(0, f.lastIndexOf('/'))}`])])];
      const out = cmds.map((l) => runDocker(bx, l).join('\n')).join('\n') + '\n' + cmds.join('\n');
      for (const a of c.asks.filter(isAsk)) expect(out, `${c.title}：${a.q}`).toContain(a.answers[0]);
    }
  });
});

describe('分享 06 CI/CD 的 pipeline 任務（S247）', () => {
  it('每個任務都有 pipeline、每格點了都有東西看（log 或說明），填答答案都出現在畫面或 log 裡', () => {
    for (const c of CI_PRACTICE.cases) {
      const jobs = c.pipeline!.stages.flatMap((s) => s.jobs);
      for (const j of jobs) expect(j.log?.length || j.info, `${c.title}：${j.name}`).toBeTruthy();
      const seen = [c.pipeline!.ref, ...jobs.flatMap((j) => [j.name, ...(j.log ?? []), j.info ?? ''])].join('\n');
      for (const a of c.asks.filter(isAsk)) for (const ans of a.answers) expect(seen, `${c.title}：${a.q}`).toContain(ans.replace(/^"|"$/g, ''));
    }
  });
});
