import MarkdownIt from 'markdown-it';

// html: false（預設）會把原始 HTML 跳脫，javascript: 之類的連結也不會變成連結；
// 描述與留言共用這一個設定，結果才能放心給 v-html
const md = new MarkdownIt({ linkify: true, breaks: true });

export const renderMarkdown = (text: string) => md.render(text);
