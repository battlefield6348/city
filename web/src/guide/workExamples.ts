import type { IssueType } from '@/api/issues';
export const WORK_AREAS = {
  design: 'UI/UX・設計', frontend: '前端', backend: '後端', operations: '維運',
  pm: 'PM・專案管理', qa: 'QA・測試', research: '文件／研究', teamwork: '多職務合作'
} as const;
export type WorkArea = keyof typeof WORK_AREAS;
export interface WorkExample { title: string; work: string; done: string; parent?: string }
type Examples = Record<Exclude<IssueType, 'epic'>, WorkExample>;
export const WORK_EXAMPLES: Record<WorkArea, Examples> = {
  design: {
    story: { title: '讓第一次購物的人看得懂下單步驟', work: '整理從購物車到完成訂單的畫面，說清楚每一步要填什麼。', done: '請沒用過的人試走一次，能找到下一步；填錯時知道怎麼改。' },
    task: { title: '整理按鈕、輸入框和錯誤提示的設計規格', work: '把常用畫面的樣式、文字及不同狀態整理成一份規格。', done: '合作的人能在同一份文件找到尺寸、樣式和使用範例。' },
    bug: { title: '必填欄位沒有標示，送出後才突然要求補填', work: '依已確認的規格，補上缺漏的必填提示。這是在修正既有規格，不是單純覺得畫面不好看。', done: '輸入前就能看出必填欄位；漏填時的提示和規格一致。' },
    feature: { title: '手機下單畫面的改版需求（10/30 需求會議）', work: '把這批需求收在同一張 Feature，逐項拆成 Story，在 Story 詳情的「關聯」選 relates to 連回這張。', done: '每項需求都已拆成 Story 或標明待確認，待確認的有人負責追問。' },
    subtask: { title: '完成手機下單的畫面和提示文字', parent: '讓顧客可以用手機完成下單', work: '只負責父工單中的設計部分，列出需要的畫面和文字。', done: '正常、資料填錯及送出失敗的畫面都已提供，合作的人已確認。' }
  },
  frontend: {
    story: { title: '讓顧客在手機上也能完成下單', work: '讓手機使用者能填資料、確認內容，並知道訂單是否送出成功。', done: '用手機完成一次下單；資料填錯或網路失敗時有清楚提示。' },
    task: { title: '把三個頁面的日期欄位改用同一個元件', work: '整理重複的日期輸入功能，讓各頁使用同一套操作方式。', done: '三頁都能選擇、清除日期，原本已有的資料也能正確顯示。' },
    bug: { title: '手機按下送出沒有反應', work: '記錄手機型號和操作步驟，找出按鈕未送出的原因並修正。', done: '照原步驟可成功送出；送出中會顯示等待，失敗時有提示。' },
    feature: { title: '訂單查詢頁的新需求（客戶回饋彙整）', work: '把這批需求收在同一張 Feature，逐項拆成 Story，在 Story 詳情的「關聯」選 relates to 連回這張。', done: '每項需求都已拆成 Story 或標明待確認，待確認的有人負責追問。' },
    subtask: { title: '完成手機下單頁面的輸入和送出', parent: '讓顧客可以用手機完成下單', work: '依確認的設計完成畫面，接上送出訂單的功能。', done: '欄位能填寫和檢查；成功、等待和失敗的狀態都能顯示。' }
  },
  backend: {
    story: { title: '讓客服用訂單編號查到處理進度', work: '提供查詢資料的功能，讓客服能回答顧客訂單目前到哪一步。', done: '有權限的客服能查到正確進度；不存在的訂單有明確回應。' },
    task: { title: '整理訂單查詢功能的使用說明', work: '記錄呼叫方式、需要的資料和可能出現的錯誤，讓其他程式能接上。', done: '合作的人照文件能完成一次成功查詢，也知道查不到時如何處理。' },
    bug: { title: '付款通知重複送來時，系統建立了兩筆訂單', work: '保留重現步驟，修正同一筆付款被重複處理的問題。', done: '同一筆付款通知連續送兩次，仍只有一筆訂單，付款狀態正確。' },
    feature: { title: '訂單進度查詢的需求（客服需求會議）', work: '把這批需求收在同一張 Feature，逐項拆成 Story，在 Story 詳情的「關聯」選 relates to 連回這張。', done: '每項需求都已拆成 Story 或標明待確認，待確認的有人負責追問。' },
    subtask: { title: '完成接收下單資料和建立訂單', parent: '讓顧客可以用手機完成下單', work: '檢查送來的資料、建立訂單，再回傳成功或失敗原因。', done: '正確資料能建立訂單；缺資料時不建立，並回覆哪裡需要補正。' }
  },
  operations: {
    story: { title: '讓值班人員在服務異常時收到通知', work: '服務不能正常使用時，主動通知負責處理的人，讓他不必等使用者反映。', done: '在測試環境模擬故障，值班人員能收到通知，內容包含服務名稱及處理入口。' },
    task: { title: '確認備份資料能還原', work: '在隔離的測試環境，用一份備份還原資料，記錄需要的步驟及時間。', done: '測試資料能正常讀取，步驟和結果已記錄，正式資料未被改動。' },
    bug: { title: '服務已停止，但值班人員沒有收到原本設定的通知', work: '依既有通知規則重現問題，修正漏發原因。', done: '再次模擬相同故障，指定的人能收到一次正確通知。' },
    feature: { title: '服務監控和通知的需求（維運檢討會議）', work: '把這批需求收在同一張 Feature，逐項拆成 Story，在 Story 詳情的「關聯」選 relates to 連回這張。', done: '每項需求都已拆成 Story 或標明待確認，待確認的有人負責追問。' },
    subtask: { title: '準備手機下單功能的測試環境', parent: '讓顧客可以用手機完成下單', work: '提供測試網址、所需設定及測試用資料，讓團隊一起驗證。', done: '團隊能開啟網址並完成一筆測試訂單，資料不會進入正式環境。' }
  },
  pm: {
    story: { title: '讓專案參與者知道本週要交付什麼、由誰負責', work: '把本週目標、工作範圍和負責人放在大家都找得到的地方。', done: '參與者能找到本週工作和負責人，待確認的事項也有處理對象。' },
    task: { title: '整理本次上線範圍和確認清單', work: '列出本次包含哪些功能、不包含什麼、誰負責確認及預計時間。', done: '相關的人已確認範圍，每個待辦都有負責人，清單可供上線時使用。' },
    bug: { title: '進度表把已完成的工作算進未完成張數', work: '附上具體工單和錯誤數字，交由負責的人修正計算。專案延期本身不是 Bug。', done: '相同資料的已完成和未完成張數正確，和實際工單一致。' },
    feature: { title: '院方 1028 需求：健檢名單和員工管理', work: '把這批需求收在同一張 Feature，逐項拆成 Story，在 Story 詳情的「關聯」選 relates to 連回這張。', done: '每項需求都已拆成 Story 或標明待確認，待確認的有人負責追問。' },
    subtask: { title: '確認手機下單的範圍和驗收條件', parent: '讓顧客可以用手機完成下單', work: '和設計、開發、測試確認本次做哪些情境，以及由誰確認成果。', done: '範圍和驗收條件已寫進父工單，相關的人已確認。' }
  },
  qa: {
    story: { title: '讓團隊在上線前知道重要流程是否都已確認', work: '把重要使用流程和測試結果對起來，讓團隊知道哪些已通過、哪些還有問題。', done: '每個重要流程都能找到測試結果、測試版本和尚未解決的問題。' },
    task: { title: '整理手機下單需要檢查的情境', work: '列出正常下單、漏填、重複送出及網路中斷等檢查項目。', done: '每個項目都有操作步驟和預期結果，其他人照著也能執行。' },
    bug: { title: '下單完成後重新整理頁面，剛建立的訂單消失', work: '記錄帳號、測試版本、重現步驟、預期和實際結果，附上可協助確認的畫面。', done: '照原步驟操作後，訂單仍能查到；相關流程也已再次檢查。' },
    feature: { title: '上線前檢查流程的改善需求（回顧會議）', work: '把這批需求收在同一張 Feature，逐項拆成 Story，在 Story 詳情的「關聯」選 relates to 連回這張。', done: '每項需求都已拆成 Story 或標明待確認，待確認的有人負責追問。' },
    subtask: { title: '檢查手機下單的正常和失敗情境', parent: '讓顧客可以用手機完成下單', work: '依父工單的驗收條件執行檢查，記錄結果和發現的問題。', done: '約定的情境都有結果；發現的缺陷已另開 Bug，並連回父工單。' }
  },
  research: {
    story: { title: '讓新進同事能照文件完成第一次環境設定', work: '以第一次加入團隊的人為對象，說明準備事項、操作步驟和常見問題。', done: '請一位不熟悉環境的人照文件操作，能完成設定並知道出錯時找誰。' },
    task: { title: '訪談三位使用者，整理下單卡住的原因', work: '記錄他們在哪一步停住、遇到什麼問題，再整理共同原因和改善建議。', done: '有訪談紀錄、問題摘要及下一步建議，讓團隊能據此討論。' },
    bug: { title: '現有操作說明的連結失效，照文件無法完成設定', work: '指出文件位置和失效連結，確認正確入口後更新。', done: '用新的瀏覽器分頁照步驟走一次，能開啟連結並完成設定。' },
    feature: { title: '工作指南的改善需求（新人訪談彙整）', work: '把這批需求收在同一張 Feature，逐項拆成 Story，在 Story 詳情的「關聯」選 relates to 連回這張。', done: '每項需求都已拆成 Story 或標明待確認，待確認的有人負責追問。' },
    subtask: { title: '補上手機下單的操作說明', parent: '讓顧客可以用手機完成下單', work: '依實際畫面撰寫操作步驟和常見問題。', done: '說明和目前畫面一致，其他人照著能完成一次下單。' }
  },
  teamwork: {
    story: { title: '讓顧客可以用手機完成下單', work: '一起完成畫面、資料處理、環境及檢查，讓顧客能走完整個流程。', done: '手機可從填資料走到訂單成立；填錯、重複送出及網路失敗都有適當處理。' },
    task: { title: '確認下單流程中各部分的交付和交接方式', work: '一起列出誰提供設計、誰完成畫面和資料功能、誰準備環境及確認成果。', done: '每一項交付都有負責人、需要的前置工作和確認方式。' },
    bug: { title: '畫面顯示下單成功，但系統沒有留下訂單', work: '共同重現並找出畫面和資料結果不一致的原因，不先按職務猜是哪一邊出錯。', done: '成功訊息只在訂單確實建立後顯示；失敗時能讓顧客知道如何處理。' },
    feature: { title: '手機下單的完整需求（跨職務需求會議）', work: '把這批需求收在同一張 Feature，逐項拆成 Story，在 Story 詳情的「關聯」選 relates to 連回這張。', done: '每項需求都已拆成 Story 或標明待確認，待確認的有人負責追問。' },
    subtask: { title: '一起走一次手機下單流程，整理待修問題', parent: '讓顧客可以用手機完成下單', work: '設計、開發、維運、PM 和 QA 用相同情境確認整體成果。', done: '約定的流程已走完，問題、處理對象及再次確認方式都有記錄。' }
  }
};
export function workExample(area: WorkArea, type: IssueType): WorkExample {
  if (type === 'epic') return { title: '公司官網改版專案', work: '團隊用這張 Epic 區分整個專案。各面向的 Story、Task、Bug、Feature 都掛在這裡，不用每個職務各開一個 Epic。', done: '專案目的和範圍清楚，相關工作已歸到這個專案，能一起追蹤。' };
  return WORK_EXAMPLES[area][type];
}
export function examplesSearchText() {
  return Object.entries(WORK_EXAMPLES).map(([area, examples]) => `${WORK_AREAS[area as WorkArea]} ${Object.values(examples).map(e => `${e.title} ${e.work} ${e.done} ${e.parent ?? ''}`).join(' ')}`).join(' ');
}
