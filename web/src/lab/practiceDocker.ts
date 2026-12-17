// 分享 04 Docker 的練習（S246，使用者 2026-12-10：練習題目也要做完）。問答只考基礎觀念；終端機任務模擬 docker ps／logs／exec，
// 照任務的 boxes（這台主機上有哪些容器、各自的狀態、log、檔案）產生輸出，不連真的 docker。輸出格式照 2026-12-10 本機 docker 28.4 實跑（ps 欄位節錄）。
// 容器名字、映像檔都是虛構的；log 內容取自實跑（nginx 設定打錯字、admin-api 連不上 DB）。
import type { Practice } from './practice';

export interface Box {
  name: string;
  image: string;
  status: string; // 'Up 2 hours'＝在跑；'Exited (1) 3 minutes ago'＝停了
  ports?: string; // docker ps 的 PORTS 欄，例如 0.0.0.0:60066->80/tcp
  logs: string[];
  files?: Record<string, string[]>; // 容器裡的檔案（exec cat／ls／grep 用），key 是完整路徑
}

export const DOCKER_HELP = [
  '可以用的指令：',
  '  docker ps [-a]                     看正在跑的容器；-a 連停掉的也列出來',
  '  docker logs [--tail N] <名稱>      看容器的 log；--tail 只看最後 N 行',
  '  docker exec <名稱> <指令>          在容器裡跑一個指令（cat、ls、grep、date）',
  '  clear                              清畫面',
];

const up = (b: Box) => b.status.startsWith('Up');
/** 照名字算一個固定的 12 碼容器 ID（看起來像真的，每次一樣）。 */
const idOf = (name: string) => {
  let h = 2166136261;
  for (const c of name) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return ((h >>> 0).toString(16) + (Math.imul(h, 31) >>> 0).toString(16)).padEnd(12, '0').slice(0, 12);
};
const cols = (cells: string[], widths: number[]) => cells.map((c, i) => (i < cells.length - 1 ? c.padEnd(widths[i]!) : c)).join('   ').trimEnd();

function ps(boxes: Box[], all: boolean): string[] {
  const rows = boxes.filter((b) => all || up(b)).map((b) => [idOf(b.name), b.image, b.status, b.ports ?? '', b.name]);
  const head = ['CONTAINER ID', 'IMAGE', 'STATUS', 'PORTS', 'NAMES'];
  const w = head.map((h, i) => Math.max(h.length, ...rows.map((r) => r[i]!.length)));
  return [cols(head, w), ...rows.map((r) => cols(r, w))];
}

function exec(b: Box, cmd: string[]): string[] {
  const [c, ...args] = cmd;
  const files = b.files ?? {};
  const path = args.find((a) => a.startsWith('/'));
  if (c === 'sh' || c === 'bash') {
    if (c === 'bash') return [`OCI runtime exec failed: exec failed: unable to start container process: exec: "bash": executable file not found in $PATH: unknown`];
    return [`（練習終端機不能進到容器裡打字；改成一次跑一個指令，例如 docker exec ${b.name} ls /）`];
  }
  if (c === 'date') return ['Thu Dec 10 15:09:18 CST 2026'];
  if (c === 'cat' || c === 'grep') {
    if (!path) return [`${c}: 少了檔案路徑，例如 docker exec ${b.name} cat /etc/hosts`];
    const body = files[path];
    if (!body) return [`${c}: can't open '${path}': No such file or directory`];
    if (c === 'cat') return body;
    const word = args.find((a) => !a.startsWith('-') && a !== path);
    return word ? body.filter((l) => l.includes(word)) : ['grep: 少了要找的字，例如 grep address <檔案>'];
  }
  if (c === 'ls') {
    const dir = (path ?? '/').replace(/\/+$/, '') + '/';
    const names = [...new Set(Object.keys(files).filter((p) => p.startsWith(dir)).map((p) => p.slice(dir.length).split('/')[0]!))].sort();
    return names.length ? [names.join('  ')] : [`ls: ${path ?? '/'}: No such file or directory`];
  }
  return [`OCI runtime exec failed: exec failed: unable to start container process: exec: "${c}": executable file not found in $PATH: unknown`];
}

/** 跑一行指令，回傳要印的行；clear 由畫面處理。 */
export function runDocker(boxes: Box[], line: string): string[] {
  const [cmd, sub, ...args] = line.trim().split(/\s+/);
  if (!cmd) return [];
  if (cmd === 'help') return DOCKER_HELP;
  if (cmd !== 'docker') return [`${cmd}: command not found（打 help 看可以用的指令）`];
  if (sub === 'ps') return ps(boxes, args.includes('-a') || args.includes('--all'));
  const name = (a: string[]) => a.find((x, i) => !x.startsWith('-') && !/^-(n|-tail|-since)$/.test(a[i - 1] ?? ''));
  const notFound = (n: string) => [`Error response from daemon: No such container: ${n}`];
  if (sub === 'logs') {
    const n = name(args);
    if (!n) return ['docker logs: 少了容器名稱，例如 docker logs web'];
    const b = boxes.find((x) => x.name === n);
    if (!b) return notFound(n);
    const t = args.indexOf('--tail') >= 0 ? args[args.indexOf('--tail') + 1] : args.indexOf('-n') >= 0 ? args[args.indexOf('-n') + 1] : undefined;
    const out = Number(t) > 0 ? b.logs.slice(-Number(t)) : b.logs;
    return args.includes('-f') || args.includes('--follow') ? [...out, '（-f 會一直等新的 log；練習終端機到這裡就停，真的終端機按 Ctrl+C 離開）'] : out;
  }
  if (sub === 'exec') {
    const rest = args.filter((a, i) => !(a.startsWith('-') && args.slice(0, i).every((x) => x.startsWith('-'))));
    const [n, ...cmdline] = rest;
    if (!n || !cmdline.length) return ['docker exec: 要給容器名稱和指令，例如 docker exec web ls /'];
    const b = boxes.find((x) => x.name === n);
    if (!b) return notFound(n);
    if (!up(b)) return [`Error response from daemon: container ${idOf(b.name)} is not running`];
    return exec(b, cmdline);
  }
  return [`docker ${sub ?? ''}: 練習終端機只有 ps、logs、exec（打 help 看說明）`];
}

const NGINX_BOOT = ['/docker-entrypoint.sh: Configuration complete; ready for start up'];
const webFiles = { '/usr/share/nginx/html/index.html': ['<!DOCTYPE html>'], '/usr/share/nginx/html/50x.html': ['<!DOCTYPE html>'], '/usr/share/nginx/html/favicon.ico': [''], '/usr/share/nginx/html/assets/index.js': [''] };
const apiConfig = ['[server]', 'address = ":62003"', '', '[database.default]', 'link = "pgsql:test:test@tcp(postgres:5432)/test?sslmode=disable"', '', '[redis.default]', 'address = "redis:6379"'];

// 問答只考觀念（看指令輸出才答得出來的放終端機任務）；對象有非工程師，白話問、不考 Dockerfile（使用者 2026-12-10：那是進階）
export const DOCKER_PRACTICE: Practice = {
  quiz: [
    { q: 'image 和 container 的差別是？', choices: [
      { text: 'image 是打包好的檔案，container 是用它跑起來的程式', ok: true, why: 'image 做好就不變；同一個 image 可以跑好幾個 container。' },
      { text: '同一個東西的兩種叫法', why: 'container 刪掉了 image 還在，兩個是不同的東西。' },
      { text: 'image 是程式碼，container 是資料庫', why: '兩個都跟資料庫無關：image 是打包好的程式＋環境，container 是把它跑起來。' },
    ] },
    { q: '部署的時候，主機上的 image 從哪裡來？', choices: [
      { text: '從映像檔倉庫（registry）pull 下來', ok: true, why: '做好的 image 先 push 到倉庫，主機再 pull 下來跑，主機不自己做。' },
      { text: '在主機上用 docker build 做', why: '主機只拿倉庫裡做好的版本，不在主機上做。' },
      { text: '從工程師的電腦直接複製過去', why: '中間會經過倉庫：push 上去、pull 下來。' },
    ] },
    { q: '`docker run -p 8080:80 …` 的意思是？', choices: [
      { text: '把主機的 8080 接到 container 裡的 80', ok: true, why: '左邊是主機、右邊是 container，所以瀏覽器打主機的 8080。' },
      { text: '把主機的 80 接到 container 裡的 8080', why: '方向反了：左邊才是主機。' },
      { text: 'container 同時開 8080 和 80 兩個埠', why: '冒號是「接到」，不是開兩個埠。' },
    ] },
    { q: 'container 刪掉之後，哪個 **還在**？', choices: [
      { text: '用 volume 接進去、放在主機上的設定檔和 log', ok: true, why: 'volume 放在主機上，container 刪了、換新版本都還在。' },
      { text: '在 container 裡直接改過的設定檔', why: 'container 裡寫的東西跟著 container 一起不見。' },
      { text: '都不在了，要重新設定', why: '接進去的 volume 留在主機上，不會被刪。' },
    ] },
    { q: '`docker ps` 沒看到你的 container，最可能是？', choices: [
      { text: '它停了；用 `docker ps -a` 才看得到', ok: true, why: '`docker ps` 只列在跑的，停掉的要加 `-a`，STATUS 會寫 `Exited`。' },
      { text: '它被刪掉了，image 也跟著沒了', why: '先用 `docker ps -a` 確認；就算 container 刪了，image 也還在。' },
      { text: 'docker ps 只列最近 10 分鐘開的', why: 'docker ps 列出所有在跑的，跟開了多久無關。' },
    ] },
    { q: '只想看 web 這個 container **最後 50 行** log，要打？', choices: [
      { text: '`docker logs --tail 50 web`', ok: true, why: '`--tail 50` 只印最後 50 行；要一直跟著看新的再加 `-f`。' },
      { text: '`docker ps --tail 50 web`', why: '`docker ps` 是看有哪些 container，log 要用 `docker logs`。' },
      { text: '`docker exec web 50`', why: '`exec` 是在 container 裡跑指令，看 log 用 `docker logs`。' },
    ] },
    { q: '用 `docker exec -it web sh` 進去改了設定檔，下次部署之後？', choices: [
      { text: '改的不見了，要改主機上接進去的那份才會留下', ok: true, why: '部署會重建 container，裡面改的東西會變回原樣。' },
      { text: '一直有效，跟著 container 走', why: 'container 重建就變回 image 原本的樣子。' },
      { text: '會自動同步回專案的程式碼', why: 'container 裡的修改不會回到程式碼或主機上。' },
    ] },
  ],
  cases: [
    {
      title: '網頁打不開',
      brief: '剛部署完 web-admin，瀏覽器卻打不開網頁。先看看主機上的容器是什麼狀況。',
      boxes: [
        { name: 'web', image: 'web-admin:dev', status: 'Exited (1) 2 minutes ago', logs: [...NGINX_BOOT, 'nginx: [emerg] unknown directive "lisen" in /etc/nginx/conf.d/default.conf:2'] },
        { name: 'api', image: 'admin-api:dev', status: 'Up 3 hours', ports: '0.0.0.0:62003->62003/tcp', logs: ['http server started listening on [:62003]'] },
      ],
      asks: [
        { q: '哪個容器沒在跑？（填名稱）', answers: ['web'], hint: '`docker ps` 只列在跑的；加 `-a` 連停掉的也列出來，看 STATUS 是 `Exited` 的那個。', why: '`Exited` 就是停了，網頁當然打不開。' },
        { q: '它的 log 說設定檔的第幾行有問題？（填數字）', answers: ['2'], hint: '`docker logs web`，看 `emerg` 那行最後的 `:數字`。', why: '`default.conf:2` 是第 2 行，`lisen` 是 `listen` 打錯字。' },
        { q: '接下來怎麼做？', choices: [
          { text: '把設定檔的錯字改好，重新部署', ok: true, why: '設定檔打錯，Nginx 一開就停；改好再部署就會正常。' },
          { text: '進容器裡把錯字改掉', why: '容器已經停了進不去；就算進得去，容器重建後改的東西也會不見。' },
          { text: '重開主機', why: '設定檔還是錯的，開幾次都一樣停。' },
        ] },
      ],
    },
    {
      title: '要打哪個埠',
      brief: '新同事要在主機上看網頁，問你瀏覽器要打哪個埠。',
      boxes: [
        { name: 'web', image: 'web-admin:dev', status: 'Up 2 days', ports: '0.0.0.0:60066->80/tcp', logs: NGINX_BOOT, files: webFiles },
        { name: 'api', image: 'admin-api:dev', status: 'Up 2 days', ports: '0.0.0.0:62003->62003/tcp', logs: ['http server started listening on [:62003]'] },
      ],
      asks: [
        { q: '瀏覽器要打主機的哪個埠，才看得到網頁？', answers: ['60066'], hint: '`docker ps`，看 web 那列的 PORTS：箭頭 **左邊** 是主機。', why: '`60066->80`：打主機的 60066，轉到容器的 80。' },
        { q: '網頁容器裡的 Nginx 自己聽哪個埠？', answers: ['80'], hint: '同一欄箭頭 **右邊** 是容器裡面。', why: '容器裡的 Nginx 聽 80，外面靠 60066 轉進去。' },
        { q: '網頁檔案 `index.html` 放在容器裡的哪個資料夾？', answers: ['/usr/share/nginx/html'], hint: '`docker exec web ls /usr/share/nginx/html` 看看有沒有 `index.html`。', why: '做好的網頁放在 `/usr/share/nginx/html`，Nginx 從這裡把檔案送給瀏覽器。' },
      ],
    },
    {
      title: 'API 一直回錯誤',
      brief: '使用者登入一直失敗，畫面寫「查詢帳號失敗」。網頁和 API 的容器都在跑。',
      boxes: [
        { name: 'web', image: 'web-admin:dev', status: 'Up 1 hour', ports: '0.0.0.0:60066->80/tcp', logs: NGINX_BOOT },
        { name: 'api', image: 'admin-api:dev', status: 'Up 1 hour', ports: '0.0.0.0:62003->62003/tcp', logs: ['http server started listening on [:62003]', 'Stack:', '1. 查詢帳號失敗', '3. dial tcp 172.23.0.3:5432: connect: connection refused'], files: { '/app/manifest/config/config.toml': apiConfig } },
        { name: 'postgres', image: 'postgres:18', status: 'Exited (0) 1 hour ago', logs: ['LOG:  database system is shut down'] },
      ],
      asks: [
        { q: 'API 的 log 說連不上哪個埠？（填數字）', answers: ['5432'], hint: '`docker logs --tail 5 api`，看 `connection refused` 那行冒號後面的數字。', why: '5432 是 PostgreSQL 資料庫的埠：API 連不上資料庫。' },
        { q: 'API 的設定檔裡，它自己聽哪個埠？（填數字）', answers: ['62003', ':62003'], hint: '`docker exec api cat /app/manifest/config/config.toml`，看 `[server]` 底下的 `address`。', why: '`address = ":62003"` 就是它聽的埠；看設定檔最準。' },
        { q: '原因是什麼？', choices: [
          { text: '資料庫容器停了，先把 postgres 開起來', ok: true, why: '`docker ps -a` 看得到 postgres 是 `Exited`；API 連不上它，所以查不到帳號。' },
          { text: 'API 的埠號設錯了', why: 'API 有收到請求、也回了錯誤，埠號沒問題；它是往後連資料庫時失敗。' },
          { text: '網頁的 Nginx 設定錯了', why: '錯誤是 API 回的，網頁有把請求送到。' },
        ] },
      ],
    },
  ],
};
