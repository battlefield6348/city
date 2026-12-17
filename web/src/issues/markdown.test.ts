import { describe, expect, it } from 'vitest';
import { renderMarkdown, toggleTask } from './markdown';

const box = ['┌────┬────┐', '│ A  │ B  │', '├────┼────┤', '│ 1  │ 2  │', '└────┴────┘'].join('\n');

describe('renderMarkdown 框線字元畫的表格', () => {
  it('改成程式碼區塊（等寬、可橫向捲動），而不是一般段落', () => {
    const html = renderMarkdown(`前言\n\n${box}\n\n後記`);
    expect(html).toContain('<pre><code>┌────┬────┐\n│ A  │ B  │');
    expect(html).toContain('<p>前言</p>');
    expect(html).toContain('<p>後記</p>');
    expect(html).not.toContain('<br>');
  });

  it('內容照原樣保留（不會被當 HTML）', () => {
    const html = renderMarkdown('│ <b>x</b> │\n└──────┘');
    expect(html).toContain('&lt;b&gt;x&lt;/b&gt;');
    expect(html).not.toContain('<b>');
  });

  it('只有一行有框線字元的普通段落不動（單獨一條分隔線、裝飾用的符號）', () => {
    expect(renderMarkdown('標題 ─ 說明')).toBe('<p>標題 ─ 說明</p>\n');
    expect(renderMarkdown('第一行\n──────')).toContain('<br>');
  });

  it('第一行前面的縮排保留（不然第一行跟其他行對不齊）', () => {
    const html = renderMarkdown('  ┌────┬────┐\n  │ a  │ b  │\n  └────┴────┘');
    expect(html).toContain('<pre><code>  ┌────┬────┐\n  │ a  │ b  │');
  });

  it('一段普通文字裡只夾兩行框線字元（不到一半）不動，行內格式照常', () => {
    const html = renderMarkdown('這是**很長**的一段說明\n接著第二行說明\n第三行也是說明\n第四行 ──\n第五行 │');
    expect(html).not.toContain('<pre>');
    expect(html).toContain('<strong>很長</strong>');
  });

  it('一般 Markdown 與原本的設定不變：換行變 <br>、HTML 跳脫、程式碼區塊', () => {
    expect(renderMarkdown('a\nb')).toBe('<p>a<br>\nb</p>\n');
    expect(renderMarkdown('<script>alert(1)</script>')).toContain('&lt;script&gt;');
    expect(renderMarkdown('```\n│ x │\n└───┘\n```')).toContain('<pre><code>│ x │');
  });
});

describe('renderMarkdown 附件圖片', () => {
  it('附件網址的圖片不帶 src（避免沒帶 token 的請求），改放 data-attachment', () => {
    const html = renderMarkdown('![截圖.png](/api/attachments/42)');
    expect(html).toContain('data-attachment="42"');
    expect(html).toContain('alt="截圖.png"');
    expect(html).not.toContain('src=');
  });

  it('其他圖片照常', () => {
    expect(renderMarkdown('![a](https://example.com/a.png)')).toContain('src="https://example.com/a.png"');
    expect(renderMarkdown('![a](/api/attachments/42/x)')).not.toContain('data-attachment');
  });
  it('附件連結改成 #attachment-<id> 並帶 data-attachment-link（沒帶 token 的網址會 401）', () => {
    const html = renderMarkdown('[📎 規格.pdf](/api/attachments/7)');
    expect(html).toContain('data-attachment-link="7"');
    expect(html).toContain('href="#attachment-7"');
    expect(html).not.toContain('/api/attachments/7');
    expect(renderMarkdown('[a](https://example.com/api/attachments/7)')).not.toContain('data-attachment-link');
  });
  it('外部網址另開分頁，站內相對連結照常', () => {
    expect(renderMarkdown('[a](https://example.com)')).toContain('target="_blank" rel="noopener noreferrer"');
    expect(renderMarkdown('https://example.com')).toContain('target="_blank"');
    expect(renderMarkdown('[a](/guide/start)')).not.toContain('target=');
    expect(renderMarkdown('[a](/api/attachments/7)')).not.toContain('target=');
  });
});

describe('任務清單', () => {
  it('[ ]／[x] 畫成勾選框並帶原文行號，預設不能點', () => {
    const html = renderMarkdown('驗收\n\n- [ ] 甲\n- [x] 乙\n- 丙');
    expect(html).toContain('<input type="checkbox" class="task" data-task-line="2" disabled> 甲');
    expect(html).toContain('data-task-line="3" checked disabled> 乙');
    expect(html).not.toContain('data-task-line="4"');
  });
  it('tasks 開著才能點', () => {
    expect(renderMarkdown('- [ ] 甲', true)).not.toContain('disabled');
  });
  it('toggleTask 只改那一行', () => {
    const src = '- [ ] 甲\n  1. [X] 乙\n不是清單 [ ]';
    expect(toggleTask(src, 0)).toBe('- [x] 甲\n  1. [X] 乙\n不是清單 [ ]');
    expect(toggleTask(src, 1)).toBe('- [ ] 甲\n  1. [ ] 乙\n不是清單 [ ]');
    expect(toggleTask(src, 2)).toBeNull();
    expect(toggleTask(src, 9)).toBeNull();
    expect(toggleTask('> - [ ] 引用內', 0)).toBe('> - [x] 引用內');
  });
});
