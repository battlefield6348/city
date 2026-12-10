// 分享 06 CI/CD 的練習（S247）與課文共用的 job log。對象有非工程師（使用者 2026-12-10），只考看 pipeline 畫面與 log，不考 .gitlab-ci.yml 寫法。
// log 是 2026-12-10 本機實跑：admin-api（c22067cc）故意刪掉 login.go 第 41 行後的錯誤檢查跑 golangci-lint v2.15.0、把「一般管理員登入必須選擇院區」改成「請選擇院區」跑 go test、
// postgres:18 跑 pg_isready 迴圈；結尾的 `Job succeeded`／`ERROR: Job failed: exit code 1` 是 GitLab runner 的固定字；倉庫位址用佔位。
import type { PipeJob, PipeScene } from './iso';
import type { Practice } from './practice';

export const LINT_FAIL = [
  '$ golangci-lint run --timeout 10m',
  'internal/logic/auth/login.go:41:9: ineffectual assignment to err (ineffassign)',
  '\tadmin, err := s.repo.GetAdminByAccountId(ctx, account.Id.String())',
  '\t       ^',
  '1 issues:',
  '* ineffassign: 1',
  'ERROR: Job failed: exit code 1',
];
export const LINT_OK = ['$ golangci-lint run --timeout 10m', '0 issues.', 'Job succeeded'];
export const PG_WAIT = [
  '$ until pg_isready -h db -U "$POSTGRES_USER" -d "$POSTGRES_DB"; do echo "waiting postgres..."; sleep 1; done',
  'db:5432 - no response',
  'waiting postgres...',
  'db:5432 - no response',
  'waiting postgres...',
  'db:5432 - accepting connections',
];
export const TEST_FAIL = [
  '$ make ci_coverage',
  '--- FAIL: TestLogin (0.14s)',
  '    --- FAIL: TestLogin/登入失敗_-_一般管理員未帶院區_ID (0.01s)',
  '        login_test.go:149: ',
  '            Error:      "請選擇院區" does not contain "一般管理員登入必須選擇院區"',
  'FAIL',
  'ERROR: Job failed: exit code 1',
];

export const job = (id: string, state: PipeJob['state'], more: Partial<PipeJob> = {}): PipeJob => ({ id, state, ...more });
const SKIPPED = '前面的階段沒過，這一格沒有執行，所以沒有 log。';
export const pipe = (ref: string, stages: [string, PipeJob[]][], more: Partial<PipeScene> = {}): PipeScene => ({ kind: 'pipe', ref, stages: stages.map(([name, jobs]) => ({ name, jobs })), ...more });

export const CI_PRACTICE: Practice = {
  termLabel: '模擬 pipeline',
  quiz: [
    { q: 'pipeline、階段（stage）、工作（job）的關係是？', choices: [
      { text: '一次 push 跑一條 pipeline，裡面分好幾個階段，每個階段有一個或幾個 job', ok: true, why: '畫面上一欄是一個階段、一格是一個 job。' },
      { text: '一個 job 裡有好幾條 pipeline', why: '反過來：pipeline 最大，job 是裡面的一格。' },
      { text: '三個是同一個東西的不同叫法', why: 'pipeline ＞ 階段 ＞ job，是一層包一層。' },
    ] },
    { q: '前面某一欄有一格 **紅了**，後面的欄會怎樣？', choices: [
      { text: '不跑，顯示略過，整條 pipeline 算失敗', ok: true, why: '前一欄全部通過，下一欄才會開始。' },
      { text: '照樣跑完，最後再一起報錯', why: '有一欄沒過，後面的就不跑了。' },
      { text: '自動重跑紅的那一格直到通過', why: '不會自己重跑；要看 log 找原因、改好再 push。' },
    ] },
    { q: '在 **自己的分支** push 後端（admin-api），pipeline 會跑哪些？', choices: [
      { text: 'lint 和 test', ok: true, why: '做 image、部署只有 develop 和打 tag 才會出現。' },
      { text: 'lint、test、build、deploy 全部', why: '那是 develop 或打 tag 才有的。' },
      { text: '什麼都不跑，要開 merge request 才跑', why: '每個分支 push 都會跑；開 merge request 反而不另外跑。' },
    ] },
    { q: 'develop 的 pipeline 最後一格 `trigger_deploy` 是灰色的 ▶，代表？', choices: [
      { text: '要有人按下去才會部署', ok: true, why: '部署設成手動，避免一合併就直接換掉主機上的版本。' },
      { text: '部署失敗了', why: '失敗是紅色的叉。灰色 ▶ 是還沒人按。' },
      { text: '已經部署完成', why: '完成是綠色的勾。' },
    ] },
    { q: 'test 為什麼要先一直跑 `pg_isready` 等資料庫？', choices: [
      { text: '資料庫開起來要幾秒，還沒好就跑測試會連不上', ok: true, why: '等它回 `accepting connections` 才開始，測試才不會因為資料庫還沒好而失敗。' },
      { text: '要把正式環境的資料下載下來測試', why: 'CI 的資料庫是臨時開的空資料庫，跑完就丟，跟正式資料無關。' },
      { text: '檢查程式碼的寫法', why: '檢查寫法是 lint 的工作。' },
    ] },
    { q: 'CI 要用的 AWS 帳號、金鑰應該放在哪？', choices: [
      { text: 'GitLab 專案的 Settings → CI/CD → Variables', ok: true, why: 'job 執行時才拿到，不會出現在程式碼裡。' },
      { text: '直接寫在 `.gitlab-ci.yml` 裡', why: '寫進 repo，看得到程式碼的人都拿得到，換金鑰也要改程式。' },
      { text: '寫在 README 給大家查', why: '金鑰不能公開寫在任何檔案裡。' },
    ] },
    { q: '後端打 tag `v1.2.0` 之後，做出來的 image 版本叫什麼？', choices: [
      { text: '`v1.2.0`，部署到 production', ok: true, why: '打 tag 是正式版，image 版本就用 tag 的名字。' },
      { text: '`dev`，部署到 develop', why: '`dev` 是 develop 分支做出來的版本。' },
      { text: '`latest`', why: '團隊的設定沒有用 latest，tag 版本就是 tag 名字。' },
    ] },
  ],
  cases: [
    {
      title: 'pipeline 紅了',
      brief: '你在自己的分支 push 了後端的修改，pipeline 卻紅了。點畫面上的格子看 log，找出原因。',
      pipeline: pipe('feature/IINI-1234-login', [['lint', [job('lint', 'failed', { log: LINT_FAIL })]], ['test', [job('test', 'skipped', { info: SKIPPED })]]]),
      asks: [
        { q: '問題出在哪個檔案？（填檔名）', answers: ['internal/logic/auth/login.go', 'login.go'], hint: '點紅色的 `lint`，看 `ERROR` 上面幾行，冒號前面是檔名。', why: '`internal/logic/auth/login.go:41:9`：檔名、第 41 行、第 9 個字。' },
        { q: '第幾行？（填數字）', answers: ['41'], hint: '檔名後面第一個冒號接的數字是行號。', why: '`login.go:41:9` 的 41 是行號，9 是第幾個字。' },
        { q: '接下來怎麼做？', choices: [
          { text: '在自己電腦改好那一行，再 push 一次', ok: true, why: 'push 之後會跑一條新的 pipeline，改好就會變綠。' },
          { text: '在 GitLab 按重試（Retry）', why: '重試跑的是同一份程式碼，問題還在，照樣會紅。' },
          { text: '請別人把 lint 這一格拿掉', why: 'lint 抓到的是真的問題（拿到錯誤卻沒檢查），要改程式。' },
        ] },
      ],
    },
    {
      title: 'test 沒過',
      brief: '這次 lint 過了，換 test 紅了。找出是哪個測試、為什麼沒過。',
      pipeline: pipe('feature/IINI-1234-login', [['lint', [job('lint', 'passed', { log: LINT_OK })]], ['test', [job('test', 'failed', { log: [...PG_WAIT, ...TEST_FAIL] })]]]),
      asks: [
        { q: '哪個測試沒過？（填 `--- FAIL:` 後面第一個名字）', answers: ['TestLogin'], hint: '點紅色的 `test`，找 `--- FAIL:` 開頭的行。', why: '`--- FAIL: TestLogin`，底下那行是裡面的哪一個情境。' },
        { q: '程式實際回了什麼錯誤訊息？（引號裡的字）', answers: ['請選擇院區', '"請選擇院區"'], hint: '看 `Error:` 那一行，`does not contain` 前面是實際拿到的。', why: '程式回「請選擇院區」，測試還在等「一般管理員登入必須選擇院區」。' },
        { q: '是不是資料庫沒準備好造成的？', choices: [
          { text: '不是，log 已經寫資料庫 accepting connections，是程式的錯誤訊息跟測試對不上', ok: true, why: '等資料庫那段最後一行是 `accepting connections`，之後才開始跑測試。' },
          { text: '是，log 裡有 no response', why: '`no response` 是還在等的時候，最後一行已經是 `accepting connections`。' },
          { text: '看不出來', why: '往上捲看 `pg_isready` 那段，最後一行就是答案。' },
        ] },
      ],
    },
    {
      title: '部署到 develop',
      brief: '程式合併進 develop 了，這條 pipeline 都跑完了，但主機上還是舊版本。',
      pipeline: pipe('develop', [
        ['lint', [job('lint', 'passed', { log: LINT_OK })]],
        ['test', [job('test', 'passed', { log: [...PG_WAIT, '$ make ci_coverage', 'ok  \tefai-pd-employee-health-smart-manager-admin-api-service/internal/logic/auth\t…', 'Job succeeded'] })]],
        ['build', [job('build-job', 'passed', { log: ['$ docker build … -t <倉庫位址>/<專案>:dev .', '$ docker push <倉庫位址>/<專案>:dev', 'dev: digest: sha256:… size: …', 'efai-pd-employee-health-smart-manager-admin-api-service Docker Image 產生成功', 'Job succeeded'] })]],
        ['deploy', [job('trigger_deploy', 'manual', { info: '手動 job：要有人按 ▶ 才會開始。開始後會觸發 backend-common/pd-config 專案的 pipeline，由它部署到主機。' })]],
      ]),
      asks: [
        { q: '要部署，該按哪一格？（填 job 名稱）', answers: ['trigger_deploy'], hint: '找灰色 ▶ 的那一格。', why: '`trigger_deploy` 是手動的，按下去才部署。' },
        { q: '這次推上倉庫的 image 版本叫什麼？', answers: ['dev'], hint: '點 `build-job`，看 `docker push` 那行最後冒號後面。', why: 'develop 分支做出來的版本固定叫 `dev`。' },
        { q: '按下去之後，由哪個專案接手部署？（填專案名稱）', answers: ['pd-config', 'backend-common/pd-config'], hint: '點 `trigger_deploy` 看說明。', why: '`trigger_deploy` 觸發 `backend-common/pd-config` 的 pipeline，由它部署到主機。' },
      ],
    },
  ],
};
