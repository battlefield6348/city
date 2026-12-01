// 勇者雕像的感謝信（2026-12-01 使用者：雕像介紹加 Thank you 版面，給要離開團隊的夥伴）。
// 照帳號（username）對應；有信的雕像台座擺花、對話框多「💌 Thank you」按鈕打開信紙。
// shortcut：信寫在程式裡，新增或修改要改這個檔再部署；之後常用再搬到後端讓管理員在網頁上寫。
export interface ThanksLetter {
  title: string;
  paragraphs: string[];
}

export const THANKS: Record<string, ThanksLetter> = {
  'zark.huang': {
    title: 'THANK YOU, ZARK',
    paragraphs: [
      '今日，我們正式宣布 Zark 將卸下現有職務，結束與我們並肩作戰的旅程。',
      '從加入團隊的那一刻起，無論面對多少挑戰與挫折，Zark 始終以專業、熱情與堅持，為團隊貢獻自己的力量。',
      '感謝你一路以來的付出，也感謝那些共同奮鬥、互相扶持的日子。這段旅程中的點點滴滴，都將成為團隊珍貴的回憶。',
      '離別並不代表結束，而是下一段征途的開始。',
      '我們由衷祝福 Zark 在未來的職涯中，能夠繼續突破自我，在新的舞台上綻放光芒。'
    ]
  }
};

export const thanksFor = (p: { username?: string } | null | undefined): ThanksLetter | null => (p?.username ? THANKS[p.username] ?? null : null);
