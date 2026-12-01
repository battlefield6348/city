/**
 * 登出職場副本：全流程通關指南（Zark 紀念碑翻土卷軸 & 住家家豬連打三次掉落道具共用資料）。
 */

export interface OffboardingQuest {
  badge: string;
  title: string;
  steps: string[];
  highlight?: boolean;
}

export const ZARK_MEMORIAL_NAME = '遠古的記憶';
export const ZARK_MEMORIAL_QUOTE = '只要心態好，上班峇里島';

export const OFFBOARDING_SCROLL = {
  title: '登出職場副本：全流程通關指南',
  subtitle: '神秘卷軸 · 遠古的記憶留下的通關秘寶',
  author: ZARK_MEMORIAL_NAME,
  quote: ZARK_MEMORIAL_QUOTE,
  quests: [
    {
      badge: '主線任務 1',
      title: '觸發離職劇情（主管面談）',
      steps: ['向直屬主管提出申請，觸發「主管約談」劇情事件。'],
    },
    {
      badge: '主線任務 2',
      title: '領取通關卷軸（人資領表）',
      steps: [
        '與人資 NPC 對話，領取 3 大核心道具：《職務移交清冊》、《離職申請書》、《離(留)職手續清單》。',
        '填妥《離職申請書》繳回人資，同步解鎖《手續清單》程序 1 簽名。',
      ],
    },
    {
      badge: '主線任務 3',
      title: '技能與裝備傳承（程序 2）',
      steps: [
        '填寫《職務移交清冊》，將工作項目交接給「承接人」並取得其簽名。',
        '請部門主管以「監交人」身分核可，完成《手續清單》程序 2 簽名。',
      ],
    },
    {
      badge: '主線任務 4',
      title: '實體道具繳回副本（程序 5）',
      steps: [
        '尋找 NPC Debbie 繳回識別證。',
        '尋找 NPC Rita 繳部門禁卡。',
        '尋找 NPC Pinky 辦理移轉手續，取得關鍵道具《資訊資產移轉單》。',
      ],
    },
    {
      badge: '主線任務 5',
      title: '權限註銷與資產清查（程序 3）',
      steps: ['出示剛取得的《資訊資產移轉單》，讓資訊部門完成審核並於程序 3 簽名。'],
    },
    {
      badge: '主線任務 6',
      title: '金幣與帳務結算（程序 4）',
      steps: ['前往財務部，尋找 財務經理 或 NPC Julie 進行核銷簽名。'],
    },
    {
      badge: '最終結算',
      title: '正式登出',
      steps: ['攜帶簽章集滿的《手續清單》與相關文件繳回 人資，完成最後手續，達成全通關成就。'],
      highlight: true,
    },
  ] as OffboardingQuest[],
  pitfallTitle: '避坑小提示',
  pitfall: '請假不要一天一天送，直接拉一個連續範圍請 (不然會被唸)',
} as const;

const escHtml = (s: string): string =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** 供公會像素 RPG 面板（純 HTML）渲染羊皮紙秘寶卷軸。 */
export function renderOffboardingScrollHtml(): string {
  const questsHtml = OFFBOARDING_SCROLL.quests
    .map(
      (q) => `
      <div style="background:${q.highlight ? '#f3e1b4' : '#f9f0d8'};border:2px solid ${q.highlight ? '#b87a1e' : '#c6a56b'};border-radius:6px;padding:10px 12px;margin-bottom:8px;">
        <div style="display:flex;align-items:center;gap:8px;margin-bottom:4px;">
          <span style="background:${q.highlight ? '#8f4f12' : '#5e3d1e'};color:#fff4d6;font-size:12px;padding:2px 7px;border-radius:4px;white-space:nowrap;">${escHtml(q.badge)}</span>
          <strong style="color:#3e2214;font-size:15px;">${escHtml(q.title)}</strong>
        </div>
        <ul style="margin:4px 0 0 18px;padding:0;color:#4a2d1b;font-size:13px;line-height:1.6;">
          ${q.steps.map((s) => `<li style="margin-bottom:2px;">${escHtml(s)}</li>`).join('')}
        </ul>
      </div>`
    )
    .join('');

  return `
    <div style="padding:12px 14px;background:#efe0ba;color:#3e2214;">
      <div style="text-align:center;border-bottom:2px dashed #b99352;padding-bottom:10px;margin-bottom:12px;">
        <div style="font-size:12px;color:#7c5628;letter-spacing:1px;">${escHtml(OFFBOARDING_SCROLL.subtitle)}</div>
        <div style="font-size:20px;font-weight:700;color:#3e2214;margin:4px 0;">📜 ${escHtml(OFFBOARDING_SCROLL.title)}</div>
        <div style="font-size:13px;color:#6b4423;font-style:italic;">「${escHtml(OFFBOARDING_SCROLL.quote)}」—— ${escHtml(OFFBOARDING_SCROLL.author)}</div>
      </div>
      ${questsHtml}
      <div style="background:#fde8e4;border:2px solid #c94a38;border-radius:6px;padding:10px 12px;margin-top:10px;color:#7a1f14;">
        <div style="font-weight:700;font-size:14px;margin-bottom:3px;">⚠️ ${escHtml(OFFBOARDING_SCROLL.pitfallTitle)}</div>
        <div style="font-size:13px;line-height:1.55;">${escHtml(OFFBOARDING_SCROLL.pitfall)}</div>
      </div>
    </div>
  `;
}
