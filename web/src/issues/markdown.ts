import MarkdownIt from 'markdown-it';

// html: false（預設）會把原始 HTML 跳脫，javascript: 之類的連結也不會變成連結；
// 描述與留言共用這一個設定，結果才能放心給 v-html
const md = new MarkdownIt({ linkify: true, breaks: true });

// 框線字元（─ │ ┌ ┬ ┼ ┘ …，U+2500～257F）
const BOX = /[─-╿]/;

/**
 * 貼進來的純文字表格（用框線字元畫的，常見於 AI 產生的文件）：Markdown 不認得它、會當成一段普通文字，
 * 一整排 ─ 沒有可以換行的地方，比欄寬還長就蓋到旁邊的欄位上（2026-11-04 使用者回報，描述的表格蓋到右邊的基本資訊）；
 * 而且不等寬的字體下欄位也對不齊。所以把「至少兩行有框線字元」的段落改成程式碼區塊：等寬字體、太寬就在區塊內橫向捲動。
 */
md.core.ruler.after('block', 'box_table', (state) => {
  const tokens = state.tokens;
  for (let i = 0; i + 2 < tokens.length; i++) {
    const open = tokens[i]!;
    const inline = tokens[i + 1]!;
    const close = tokens[i + 2]!;
    if (open.type !== 'paragraph_open' || inline.type !== 'inline' || close.type !== 'paragraph_close') continue;
    const lines = inline.content.split('\n').filter((l) => l.trim());
    const boxy = lines.filter((l) => BOX.test(l)).length;
    // 至少兩行、而且一半以上的行有框線字元：一段文字裡夾兩行裝飾符號的普通段落不動
    if (boxy < 2 || boxy / lines.length < 0.5) continue;
    // 最上層的段落用原始碼的行：markdown-it 會把段落第一行前面的空白去掉，表格第一行就跟其他行對不齊
    const raw = open.level === 0 && open.map ? state.src.split('\n').slice(open.map[0], open.map[1]).join('\n') : inline.content;
    const code = new state.Token('code_block', 'code', 0);
    code.content = `${raw}\n`;
    code.block = true;
    code.map = open.map;
    tokens.splice(i, 3, code);
  }
});

// 附件圖片（描述貼上的圖）：附件要帶 token 才下載得到，<img src> 直接指過去只會 401。
// 拿掉 src、改放 data-attachment，由 attachmentImages.ts 用 blob 補上（描述與留言都有接）
const ATTACHMENT_SRC = /^\/api\/attachments\/(\d+)$/;
const renderImage = md.renderer.rules.image!;
md.renderer.rules.image = (tokens, idx, options, env, self) => {
  const token = tokens[idx]!;
  const id = ATTACHMENT_SRC.exec(String(token.attrGet('src') ?? ''))?.[1];
  if (id) {
    token.attrs = token.attrs!.filter(([name]) => name !== 'src');
    token.attrSet('data-attachment', id);
  }
  return renderImage(tokens, idx, options, env, self);
};

// 附件連結（貼上、拖進非圖片的檔案，`[📎 檔名](/api/attachments/1)`，S87）：同樣沒帶 token 會 401，
// href 改成 `#attachment-<id>`（還是連結，鍵盤點得到）、加 data-attachment-link，由 attachments.ts 的 handleAttachmentClick 處理
const renderLinkOpen = md.renderer.rules.link_open ?? ((tokens, idx, options, _env, self) => self.renderToken(tokens, idx, options));
md.renderer.rules.link_open = (tokens, idx, options, env, self) => {
  const token = tokens[idx]!;
  const id = ATTACHMENT_SRC.exec(String(token.attrGet('href') ?? ''))?.[1];
  if (id) {
    token.attrSet('href', `#attachment-${id}`);
    token.attrSet('data-attachment-link', id);
  } else if (/^https?:\/\//i.test(String(token.attrGet('href') ?? ''))) {
    // 外部網址另開分頁，原本的工單畫面留著對照；站內相對連結（指南文章互連）照常在同頁換
    token.attrSet('target', '_blank');
    token.attrSet('rel', 'noopener noreferrer');
  }
  return renderLinkOpen(tokens, idx, options, env, self);
};

// 任務清單（`- [ ] 事項`／`- [x] 事項`，2026-12-16 使用者要求像 Jira／GitHub 直接勾）：markdown-it 預設不認得、照字面印出。
// 清單項目開頭的 [ ]／[x] 換成勾選框，帶 data-task-line＝原文第幾行（0 起算），點了由 toggleTask 改那一行再存。
// 能不能勾看 render 的 tasks 參數；不能勾的（檢視者、別人的留言、預覽、指南）畫成 disabled
const TASK = /^\[([ xX])\]\s/;
md.core.ruler.after('inline', 'task_list', (state) => {
  const tokens = state.tokens;
  for (let i = 0; i + 2 < tokens.length; i++) {
    const item = tokens[i]!;
    const inline = tokens[i + 2]!;
    const first = inline.children?.[0];
    if (item.type !== 'list_item_open' || tokens[i + 1]!.type !== 'paragraph_open' || inline.type !== 'inline' || !item.map) continue;
    const m = first?.type === 'text' ? TASK.exec(first.content) : null;
    if (!m || !first) continue;
    first.content = first.content.slice(m[0].length);
    const box = new state.Token('task_checkbox', 'input', 0);
    box.meta = { checked: m[1] !== ' ', line: item.map[0] };
    inline.children!.unshift(box);
    item.attrJoin('class', 'task-item');
  }
});
md.renderer.rules.task_checkbox = (tokens, idx, _options, env) => {
  const { checked, line } = tokens[idx]!.meta as { checked: boolean; line: number };
  return `<input type="checkbox" class="task" data-task-line="${line}"${checked ? ' checked' : ''}${env?.tasks ? '' : ' disabled'}> `;
};

/** 把原文第 line 行清單項目的 [ ]／[x] 反過來；那一行不是任務項目（原文已被別人改掉）回 null */
export function toggleTask(text: string, line: number): string | null {
  const lines = text.split('\n');
  const cur = lines[line];
  const m = cur === undefined ? null : /^([\s>]*(?:[-*+]|\d+[.)])\s+)\[([ xX])\]/.exec(cur);
  if (!m || cur === undefined) return null;
  lines[line] = `${m[1]}[${m[2] === ' ' ? 'x' : ' '}]${cur.slice(m[0].length)}`;
  return lines.join('\n');
}

/** 點的是能勾的任務勾選框就回它的原文行號並擋下瀏覽器自己的勾選（存完重畫才換狀態）；不是回 null */
export function clickedTask(e: MouseEvent): number | null {
  const box = (e.target as Element | null)?.closest?.('input.task:not([disabled])') as HTMLInputElement | null;
  if (!box) return null;
  e.preventDefault();
  return Number(box.dataset.taskLine);
}

/** tasks：任務清單的勾選框能不能點（點了要由呼叫端接 click、用 toggleTask 存） */
export const renderMarkdown = (text: string, tasks = false) => md.render(text, { tasks });
