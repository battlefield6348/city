// 實驗室：看完課的練習（使用者 2026-12-01：問答＋模擬終端機）。純資料與純函式，畫面在 LabPractice.vue。
// 模擬終端機不連網：照 Site 表（網域 → IP、憑證狀態、狀態碼）產生 nslookup／dig／curl 的輸出，學員打錯網域、加 -k、用 IP 連都會得到對應的結果。

// 說明的 **粗體** 與 `程式碼`；先跳脫再換標記，內容是寫死的課程文字（課程步驟卡與練習共用）
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
export const rich = (s: string) => esc(s).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>').replace(/`(.+?)`/g, '<code>$1</code>');

export interface Choice { text: string; ok?: boolean; why: string }
export interface Quiz { q: string; code?: string[]; choices: Choice[] }
/** 模擬的網站：沒有 ip＝DNS 查不到；cert 沒寫＝ok；status 沒寫＝200。 */
export interface Site { host: string; ip?: string; cert?: 'ok' | 'expired'; status?: number }
/** 填答題：從指令輸出找答案打進去（題組用，使用者 2026-12-01 要「目前網域指向哪個 IP」這種題）。answers 任一個對就算對。 */
export interface Ask { q: string; answers: string[]; hint: string; why: string }
export type Question = Quiz | Ask;
export const isAsk = (q: Question): q is Ask => 'answers' in q;
// 比對時不分大小寫、忽略空白、前後的反引號與結尾斜線（https://a/ 跟 https://a 都算）
const norm = (s: string) => s.trim().toLowerCase().replace(/^`+|`+$/g, '').replace(/\s+/g, '').replace(/\/+$/, '');
export const checkAnswer = (a: Ask, input: string) => norm(input) !== '' && a.answers.some((x) => norm(x) === norm(input));
/** 終端機任務：一個情境（brief）、這個任務的網站表、查完回答的題組。 */
export interface Case { title: string; brief: string; sites: Site[]; asks: Question[] }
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

/** 0..n-1 打亂（Fisher–Yates）：選項顯示順序用，題目資料裡正解都寫在第一個（使用者 2026-12-01 發現答案都是 1）。 */
export function shuffled(n: number, rand: () => number = Math.random): number[] {
  const a = Array.from({ length: n }, (_, i) => i);
  for (let i = n - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [a[i], a[j]] = [a[j]!, a[i]!]; }
  return a;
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

// 分享 01 網域與存取。網域用 .test（保留給測試的頂級網域，不會連到真的網站）、IP 用 10.20.x.x 內網位址，都是虛構的。
// 問答只考觀念（終端機查不到的）；要看指令輸出判斷的（DNS 查不到、憑證過期、502…）放終端機題組，兩邊不重複（使用者 2026-12-01）
export const HTTP_PRACTICE: Practice = {
  quiz: [
    { q: '網址 `https://wiki.iini.test/` 沒寫埠號，瀏覽器實際連到哪個埠？', choices: [
      { text: '443', ok: true, why: 'https 沒寫埠號就是 443；http 才是 80。' },
      { text: '80', why: '80 是 http 的預設，這個網址是 https。' },
      { text: '8080', why: '8080 常拿來開發用，但不是任何協定的預設，要用的話網址上一定要寫。' },
    ] },
    { q: '下面哪個網址裡的埠號**可以省略不寫**，意思完全一樣？', choices: [
      { text: '`https://wiki.iini.test:443/`', ok: true, why: 'https 預設就是 443，寫不寫都一樣。' },
      { text: '`https://wiki.iini.test:80/`', why: 'https 預設是 443；寫了 80 就是指定連 80，拿掉會變成連 443。' },
      { text: '`http://wiki.iini.test:8080/`', why: '8080 不是預設埠，拿掉會變成連 80，是另一個地方。' },
    ] },
    { q: '在咖啡廳的公共 Wi-Fi 用 `http://`（不是 https）登入一個網站，可能發生什麼事？', choices: [
      { text: '同一個網路上的人有機會看到帳號密碼', ok: true, why: 'http 是明文，路上每一站都看得到內容；https 才會加密。' },
      { text: '瀏覽器會自動幫你加密', why: '網址是 http 就不加密；除非網站把你轉到 https。' },
      { text: '連不上，http 只能在內網用', why: 'http 哪裡都能用，問題是內容沒加密。' },
    ] },
    { q: '在我們院內的架構裡，HTTPS 憑證放在哪裡？', choices: [
      { text: '醫院的反向代理（櫃台）', ok: true, why: '代理在 443 用憑證解密，再用 http 轉給 VM 的 80；憑證過期要換的是代理上的。' },
      { text: '每台 VM 上各放一份', why: 'VM 只收代理轉過來的 http，不用管憑證。' },
      { text: '使用者的瀏覽器裡', why: '瀏覽器只負責檢查憑證，憑證是伺服器那端出示的。' },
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
      brief: '同事說 `https://crm.iini.test/` 完全打不開，但 `https://wiki.iini.test/` 是好的。',
      sites: [{ host: 'wiki.iini.test', ip: '10.20.0.8' }],
      asks: [
        { q: '`wiki.iini.test` 目前指向哪個 IP？', answers: ['10.20.0.8'], hint: '打 `nslookup wiki.iini.test`，看最後一行 `Address`。', why: '`Address` 就是 DNS 查到的 IP。' },
        { q: '查 `crm.iini.test` 的 IP 時，回的是哪個字？', answers: ['NXDOMAIN'], hint: '打 `nslookup crm.iini.test`，看 `server can\'t find` 後面那個字。', why: 'NXDOMAIN＝這個網域不存在（Non-Existent Domain）。' },
        { q: '那 crm 卡在哪一站？', choices: [
          { text: 'DNS：名字換不成 IP', ok: true, why: '查不到 IP，連線根本還沒開始；先檢查網域有沒有打錯、電腦是不是在內網。' },
          { text: '憑證', why: '憑證要連上之後才會檢查；這裡連 IP 都還沒拿到。' },
          { text: '代理到 VM', why: '沒有 IP 就連不到代理，更到不了 VM。' },
        ] },
      ],
    },
    {
      title: '不安全的警告',
      brief: '使用者回報打開 `https://pay.iini.test/` 時，瀏覽器跳出「你的連線不是私人連線」。',
      sites: [{ host: 'pay.iini.test', ip: '10.20.0.21', cert: 'expired' }],
      asks: [
        { q: '`pay.iini.test` 指向哪個 IP？', answers: ['10.20.0.21'], hint: '`nslookup pay.iini.test`，或看 curl -v 的 `Trying` 那行。', why: 'DNS 查得到，這站沒問題。' },
        { q: '憑證的到期日是哪一天？（照輸出打，例如 2026-01-31）', answers: ['2025-03-01'], hint: '`curl -v https://pay.iini.test/`，找 `expire date` 那行。', why: '到期日已經過了，所以瀏覽器不信任它。' },
        { q: '想先略過憑證檢查、看看網站內容，curl 要加哪個參數？', answers: ['-k', '--insecure'], hint: '打 `help` 看看哪個參數是「不檢查憑證」。', why: '`-k` 只適合排查時用；平常略過檢查等於不驗證對方是誰。' },
        { q: '原因與該找誰？', choices: [
          { text: '憑證過期，找管反向代理的人換', ok: true, why: 'curl 停在 `certificate has expired`；憑證放在櫃台（反向代理）。' },
          { text: 'DNS 設錯，找管 DNS 的人', why: '查得到 IP、也連上了，DNS 沒問題。' },
          { text: '後端程式出錯，找後端工程師', why: '憑證檢查失敗時請求根本還沒送出去，跟程式無關。' },
        ] },
      ],
    },
    {
      title: '錯誤頁',
      brief: '`https://report.iini.test/` 打得開，但只看到一個錯誤頁。',
      sites: [{ host: 'report.iini.test', ip: '10.20.0.33', status: 502 }],
      asks: [
        { q: '回應的狀態碼是多少？', answers: ['502'], hint: '`curl -I https://report.iini.test/`，看第一行 `HTTP/1.1` 後面的數字。', why: '502 Bad Gateway。' },
        { q: '這次憑證檢查有過嗎？', choices: [
          { text: '有，憑證檢查通過', ok: true, why: '`curl -v` 裡有 `SSL certificate verify ok`：憑證沒問題，請求已經送到代理了。' },
          { text: '沒有，憑證有問題', why: '用 `curl -v` 看過程；而且憑證沒過的話根本拿不到狀態碼。' },
        ] },
        { q: '問題在哪一段？', choices: [
          { text: '代理到 VM 這段，或 VM 本身', ok: true, why: 'DNS、憑證都過了，回 502：櫃台聯絡不上後面的辦公室。' },
          { text: '我的電腦', why: '能收到 502，代表已經一路連到代理了。' },
          { text: '沒登入', why: '沒登入是 401。' },
        ] },
      ],
    },
    {
      title: '用 IP 連',
      brief: '同事為了省事直接打 `https://10.20.0.40/`，結果連不上；他說 `https://docs.iini.test/` 是好的。',
      sites: [{ host: 'docs.iini.test', ip: '10.20.0.40' }],
      asks: [
        { q: '`docs.iini.test` 指向哪個 IP？', answers: ['10.20.0.40'], hint: '`nslookup docs.iini.test`。', why: '跟同事打的 IP 一樣，是同一台。' },
        { q: '用 IP 連時，錯誤代碼是幾號？', answers: ['60', '(60)'], hint: '`curl https://10.20.0.40/`，看 `curl: (數字)` 括號裡的數字。', why: '60 是憑證相關的錯誤，跟過期那題一樣是憑證。' },
        { q: '同一台機器，為什麼用 IP 不行？', choices: [
          { text: '憑證上寫的是網域，跟 IP 對不上', ok: true, why: '`no alternative certificate subject name matches`：瀏覽器會顯示 ERR_CERT_COMMON_NAME_INVALID。https 要用網域連。' },
          { text: '這個 IP 是錯的', why: 'nslookup 查到的就是這個 IP。' },
          { text: 'IP 不能用 https', why: '技術上可以，只是憑證要有寫這個 IP；一般憑證只寫網域。' },
        ] },
      ],
    },
    {
      title: 'http 被轉走',
      brief: '有人在網址列打 `http://shop.iini.test/`（少了 s），結果還是打開了 https 的頁面。',
      sites: [{ host: 'shop.iini.test', ip: '10.20.0.52' }],
      asks: [
        { q: '連 `http://shop.iini.test/` 時，伺服器回的狀態碼是多少？', answers: ['301'], hint: '`curl -I http://shop.iini.test/`，看第一行 `HTTP/1.1` 後面的數字。', why: '301 Moved Permanently：叫你改去另一個網址。' },
        { q: '伺服器叫瀏覽器改去哪個網址？', answers: ['https://shop.iini.test/'], hint: '看 `Location:` 那行。', why: '瀏覽器看到 301 會自動照 `Location` 再連一次，所以使用者感覺不到。' },
      ],
    },
  ],
};
