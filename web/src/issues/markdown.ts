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

export const renderMarkdown = (text: string) => md.render(text);
