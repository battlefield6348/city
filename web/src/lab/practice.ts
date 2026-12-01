// 實驗室：看完課的練習（使用者 2026-12-01：問答＋模擬終端機）。純資料與純函式，畫面在 LabPractice.vue。
// 模擬終端機不連網：照 Site 表（網域 → IP、憑證狀態、狀態碼）產生 nslookup／dig／curl 的輸出，學員打錯網域、加 -k、用 IP 連都會得到對應的結果。

// 說明的 **粗體** 與 `程式碼`；先跳脫再換標記，內容是寫死的課程文字（課程步驟卡與練習共用）
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
export const rich = (s: string) => esc(s).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>').replace(/`(.+?)`/g, '<code>$1</code>');

export interface Choice { text: string; ok?: boolean; why: string }
export interface Quiz { q: string; code?: string[]; choices: Choice[] }
/** 模擬的網站：沒有 ip＝DNS 查不到；cert 沒寫＝ok；status 沒寫＝200。 */
export interface Site { host: string; ip?: string; cert?: 'ok' | 'expired'; status?: number }
export interface Case { title: string; brief: string; sites: Site[]; quiz: Quiz }
export interface Practice { quiz: Quiz[]; cases: Case[] }

const REASON: Record<number, string> = { 200: 'OK', 301: 'Moved Permanently', 401: 'Unauthorized', 404: 'Not Found', 502: 'Bad Gateway', 504: 'Gateway Time-out' };
const DNS = '10.0.0.2';
export const HELP = [
  '可以用的指令：',
  '  nslookup <網域>        查網域的 IP',
  '  dig [+short] <網域>    同上，另一種寫法',
  '  curl [-v] [-I] [-k] <網址>   送請求；-v 看過程、-I 只看回應標頭、-k 不檢查憑證',
  '  clear                  清畫面',
];

const isIp = (h: string) => /^\d{1,3}(\.\d{1,3}){3}$/.test(h);
const find = (sites: Site[], host: string) => sites.find((s) => s.host === host || (isIp(host) && s.ip === host));

function lookup(sites: Site[], host: string, short: boolean, dig: boolean): string[] {
  const s = find(sites, host);
  const ip = isIp(host) ? host : s?.ip;
  if (short) return ip ? [ip] : [];
  if (dig) return [`;; ->>HEADER<<- opcode: QUERY, status: ${ip ? 'NOERROR' : 'NXDOMAIN'}`, ...(ip ? [';; ANSWER SECTION:', `${host}.\t300\tIN\tA\t${ip}`] : [])];
  return [`Server:\t\t${DNS}`, `Address:\t${DNS}#53`, '', ...(ip ? ['Non-authoritative answer:', `Name:\t${host}`, `Address: ${ip}`] : [`** server can't find ${host}: NXDOMAIN`])];
}

function curl(sites: Site[], args: string[]): string[] {
  const v = args.includes('-v'), head = args.includes('-I'), k = args.includes('-k');
  const target = args.find((a) => !a.startsWith('-'));
  if (!target) return ['curl: 少了網址，例如 curl -v https://example.iini.test/'];
  let u: URL;
  try { u = new URL(/^[a-z]+:\/\//i.test(target) ? target : `http://${target}`); } catch { return [`curl: (3) URL rejected: Malformed input to a URL function`]; }
  if (u.protocol !== 'http:' && u.protocol !== 'https:') return [`curl: (1) Protocol "${u.protocol.slice(0, -1)}" not supported`];
  const tls = u.protocol === 'https:';
  const port = Number(u.port || (tls ? 443 : 80));
  const host = u.hostname;
  const site = find(sites, host);
  const ip = isIp(host) ? host : site?.ip;
  const out: string[] = [];
  const say = (s: string) => { if (v) out.push(s); };
  if (!ip) return [`curl: (6) Could not resolve host: ${host}`];
  say(`* Host ${host}:${port} was resolved.`);
  say(`*   Trying ${ip}:${port}...`);
  if (!site || (port !== 80 && port !== 443)) return [...out, `curl: (7) Failed to connect to ${host} port ${port}: Connection refused`];
  say(`* Connected to ${host} (${ip}) port ${port}`);
  if (tls !== (port === 443)) return [...out, tls ? 'curl: (35) OpenSSL/3.0: error:0A00010B:SSL routines::wrong version number' : '* Empty reply from server', ...(tls ? [] : ['curl: (52) Empty reply from server'])];
  if (tls) {
    say('* SSL connection using TLSv1.3 / …');
    say('* Server certificate:');
    say(`*  subject: CN=${site.host}`);
    say(`*  expire date: ${site.cert === 'expired' ? '2025-03-01（已過期）' : '…'}`);
    const err = site.cert === 'expired' ? 'SSL certificate problem: certificate has expired'
      : isIp(host) ? `SSL: no alternative certificate subject name matches target host name '${host}'` : '';
    if (err && !k) { say(`* ${err}`); return [...out, `curl: (60) ${err}`]; }
    say(err ? `* ${err}（-k：不檢查，照樣連）` : '*  SSL certificate verify ok.');
  }
  const status = tls ? site.status ?? 200 : 301;
  say(`> ${head ? 'HEAD' : 'GET'} ${u.pathname} HTTP/1.1`);
  say(`> Host: ${host}`);
  say('>');
  const headers = [`HTTP/1.1 ${status} ${REASON[status] ?? ''}`.trim(), ...(status === 301 ? [`Location: https://${host}${u.pathname}`] : [])];
  if (v) out.push(...headers.map((h) => `< ${h}`));
  else if (head) out.push(...headers);
  if (head) return out;
  if (v) out.push('<');
  out.push(status === 200 ? '<!doctype html><title>OK</title>…' : `<html><body><h1>${status} ${REASON[status] ?? ''}</h1></body></html>`);
  return out;
}

/** 跑一行指令，回傳要印的行；clear 由畫面處理。 */
export function runCommand(sites: Site[], line: string): string[] {
  const [cmd, ...args] = line.trim().split(/\s+/);
  if (!cmd) return [];
  if (cmd === 'help') return HELP;
  if (cmd === 'nslookup' || cmd === 'dig') {
    const host = args.find((a) => !a.startsWith('+') && !a.startsWith('-'));
    if (!host) return [`${cmd}: 少了網域，例如 ${cmd} example.iini.test`];
    return lookup(sites, host.replace(/^https?:\/\//, '').replace(/[/:].*$/, ''), args.includes('+short'), cmd === 'dig');
  }
  if (cmd === 'curl') return curl(sites, args);
  return [`${cmd}: command not found（打 help 看可以用的指令）`];
}

// 分享 01 網域與存取。網域用 .test（保留給測試的頂級網域，不會連到真的網站）、IP 用 10.20.x.x 內網位址，都是虛構的
export const HTTP_PRACTICE: Practice = {
  quiz: [
    { q: '網址 `https://wiki.iini.test/` 沒寫埠號，瀏覽器實際連到哪個埠？', choices: [
      { text: '443', ok: true, why: 'https 沒寫埠號就是 443；http 才是 80。' },
      { text: '80', why: '80 是 http 的預設，這個網址是 https。' },
      { text: '8080', why: '8080 常拿來開發用，但不是任何協定的預設，要用的話網址上一定要寫。' },
    ] },
    { q: '同事 curl 之後只看到這行，問題卡在哪一站？', code: ['curl: (6) Could not resolve host: wiki.iini.test'], choices: [
      { text: 'DNS：名字換不成 IP', ok: true, why: '`resolve host` 就是查 IP 失敗，連線根本還沒開始。先檢查網域有沒有打錯、電腦是不是在內網。' },
      { text: '憑證', why: '憑證要連上之後才會檢查；這裡連 IP 都還沒拿到。' },
      { text: 'VM 上的程式', why: '連 IP 都查不到，請求不可能送到 VM。' },
    ] },
    { q: 'Chrome 顯示 `NET::ERR_CERT_DATE_INVALID`，該找誰？', choices: [
      { text: '管反向代理（櫃台）的人換憑證', ok: true, why: '看到 CERT 就是憑證問題；憑證放在櫃台（反向代理），VM 不用管憑證。' },
      { text: '後端工程師改程式', why: '憑證過期跟程式碼無關，改程式修不好。' },
      { text: '清瀏覽器快取就好', why: '憑證是伺服器給的，過期了換哪台電腦都一樣。' },
    ] },
    { q: '網站回 `502 Bad Gateway`，問題最可能在哪？', choices: [
      { text: '代理到 VM 這段，或 VM 本身', ok: true, why: '502 是代理（櫃台）連不上後端、或後端回應壞掉；DNS 和憑證都已經過了。' },
      { text: '我的電腦網路', why: '能拿到 502 代表已經連到代理了，你的網路沒問題。' },
      { text: '沒登入', why: '沒登入是 401。' },
    ] },
    { q: 'API 回 `401`，最可能是？', choices: [
      { text: '沒登入，或 token 失效', ok: true, why: '401 是「我不知道你是誰」，重新登入或換新的 token。' },
      { text: '網址打錯', why: '路徑錯通常是 404。' },
      { text: '後端掛了', why: '後端掛了通常是 502 或 504。' },
    ] },
    { q: '改了 web-admin 的 `VITE_API_BASE_URL`，重新整理網頁還是打到舊網址，為什麼？', choices: [
      { text: 'VITE_ 開頭的設定 build 時就寫死了，要重新 build、部署', ok: true, why: '前端的 VITE_ 設定在 build 那一刻就寫進檔案，改 .env 不會影響已經部署的版本。' },
      { text: 'DNS 還沒更新', why: '這跟 DNS 無關，是前端打出去的網址本身沒變。' },
      { text: '瀏覽器快取，按 Ctrl+F5 就好', why: '強制重新整理拿到的還是同一份 build 出來的檔案，裡面寫的仍是舊網址。' },
    ] },
  ],
  cases: [
    {
      title: '網站打不開',
      brief: '同事說 `https://crm.iini.test/` 完全打不開，你用指令查查看卡在哪一站。（打 help 看可以用的指令）',
      sites: [{ host: 'wiki.iini.test', ip: '10.20.0.8' }],
      quiz: { q: '卡在哪一站？', choices: [
        { text: 'DNS', ok: true, why: '`nslookup` 回 NXDOMAIN、curl 是 `Could not resolve host`：這個網域查不到 IP。' },
        { text: '憑證', why: '連 IP 都查不到，還沒走到檢查憑證那步。' },
        { text: '代理到 VM', why: '沒有 IP 就連不到代理，更到不了 VM。' },
      ] },
    },
    {
      title: '不安全的警告',
      brief: '使用者回報打開 `https://pay.iini.test/` 時，瀏覽器跳出「你的連線不是私人連線」。用 curl -v 找原因。',
      sites: [{ host: 'pay.iini.test', ip: '10.20.0.21', cert: 'expired' }],
      quiz: { q: '原因與該找誰？', choices: [
        { text: '憑證過期，找管反向代理的人換', ok: true, why: 'curl 停在 `certificate has expired`；憑證放在櫃台（反向代理）。' },
        { text: 'DNS 設錯', why: 'nslookup 查得到 IP，curl 也連上了，DNS 沒問題。' },
        { text: '後端程式出錯', why: '憑證檢查失敗時請求根本還沒送出去，跟程式無關。' },
      ] },
    },
    {
      title: '錯誤頁',
      brief: '`https://report.iini.test/` 打得開，但只看到一個錯誤頁。看看回應的狀態碼。',
      sites: [{ host: 'report.iini.test', ip: '10.20.0.33', status: 502 }],
      quiz: { q: '問題在哪一段？', choices: [
        { text: '代理到 VM 這段，或 VM 本身', ok: true, why: 'DNS、憑證都過了，回 `502 Bad Gateway`：櫃台聯絡不上後面的辦公室。' },
        { text: '憑證', why: '`SSL certificate verify ok`，憑證沒問題。' },
        { text: '我的電腦', why: '能收到 502，代表已經一路連到代理了。' },
      ] },
    },
    {
      title: '用 IP 連',
      brief: '同事為了省事直接打 `https://10.20.0.8/`，結果連不上；但 `https://wiki.iini.test/` 是好的（兩個是同一台）。試試看兩種差在哪。',
      sites: [{ host: 'wiki.iini.test', ip: '10.20.0.8' }],
      quiz: { q: '為什麼用 IP 不行？', choices: [
        { text: '憑證上寫的是網域，跟 IP 對不上', ok: true, why: 'curl 報 `no alternative certificate subject name matches`：瀏覽器會顯示 ERR_CERT_COMMON_NAME_INVALID。https 要用網域連。' },
        { text: '這個 IP 是錯的', why: 'nslookup wiki.iini.test 查到的就是 10.20.0.8，IP 沒錯。' },
        { text: 'IP 不能用 https', why: '技術上可以，只是憑證要有寫這個 IP；一般憑證只寫網域。' },
      ] },
    },
  ],
};
