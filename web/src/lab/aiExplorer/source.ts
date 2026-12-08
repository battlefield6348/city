// @ts-nocheck -- 原教材程式照搬，不加型別
// 實驗室第六章「AI 技術（醫療案例）」的課程資料（S238，使用者 2026-12-08）：
// 從 AI Team 分享「以醫療案例認識AI技術_探索式解說.html」的 <script> 原封不動切出來（helpers 到最後一個 L.push，不含原本的 engine）。
// 使用者已審核過內容，**不要改這個檔裡的字、圖、數字**；改了要使用者重新審核。
// 跟原檔不同的地方（使用者 2026-12-08 要求）：全篇校對：影養→營養、案例名稱「Slim Now 影像熱量辨識」「888 文字營養估算」並補空格、「時序資料資料」去重複、「等等等」→「等等」、「少少的分支」→「僅示意部分分支」、「虛線框的 4、6」補空格、營養標示卡片改「支援中、英、日文標示」、RAG 設計課副標改「大概做法」；六項原則的錯誤範例照使用者改的 01 口吻改短（做了什麼→可能的後果）；〈各類技術導入時共通的六項原則〉改成不依賴前面專案的獨立內容：每項原則加說明與通用的錯誤範例，第 03 條改名「出錯要明確回報」、第 05 條改名「敏感資料留在院內」，拿掉原本的團隊專案例子；〈依問題類型選擇技術〉拿掉「前往該課」按鈕與步驟文字「可直接跳到該課」；全篇區分「AI 後端」（我們的 AI 服務）與「系統後端」：Tool Use 時序圖改四條線 App→系統後端→AI 後端→模型，兒童心胸比交付、衛教摘要非同步 API、888 經驗「前端」改「系統後端與 App」；〈Tool Use〉整課照 888 實際的單向流程重寫（使用者→後端→模型→後端檢查→App），拿掉「要求重算」的回饋箭頭與「對後端的意義」，第 2 步加工具定義、第 5 步加回傳給 App 的固定格式；〈Tool Use〉照 888 實際做法修正：檢查公式加膳食纖維×2、容許 ±10%（至少 20 大卡），不符只重問一次、仍不符照回並記 log，使用者看不到檢查；第 5 步加調整數字的引導；「微調 fine-tune」改「微調 LLM（fine-tune）」；〈長 prompt、RAG、微調的適用時機〉講清楚三者是讓模型使用內部資料的三種做法、微調是改模型本身不是調整 RAG：副標、頂部說明卡、每張卡加「改了什麼」、微調說明與第 4 步文字；〈建立 RAG 時各步驟的決策〉課名、副標與表頭改白話：「需要決定的設計」「醫療情境的建議做法」；〈向量化：將語意轉為座標〉第 4 步補上「所以呢」：混合檢索（向量＋關鍵字並用），加「Metformin 可以空腹吃嗎？」三種做法對照；〈RAG 的建立流程〉範例從糖尿病改成每日飲食（每日飲食指南、國民飲食指標，問題改「一天應該吃幾份水果？」）；〈RAG 的建立流程〉兩條流程下方加每一步的示意卡（文件、OCR 後文字、切塊、向量、資料表、提問、相似度、reranker、prompt、回答），資料與〈示範：院內衛教問答〉一致；〈錯誤常發生在模型與程式的銜接處〉每張錯誤卡上方加「要注意：單位／檔案格式／數量／份量／輸入沒先把關」；〈錯誤常發生在模型與程式的銜接處〉第 1 步互動補上題目、背景（程式以為是大卡才除 4、除 9）與程式框的說明；〈Slim Now 食物熱量估算〉CLIP 那句改成和「食物」「風景」「人物」比、看最接近哪個（使用者選的寫法）；〈LLM 的運作方式〉在 Token 後新增一步「從字到機率」：切 token → 編號 → embedding → 多層計算（參考前文）→ 機率 → 選字的動畫，後面元素的 data-s／data-hl 往後挪一步；同課股價三個原因卡加標題「為什麼股價、匯率最難預測？三個原因」並把每張的說明寫完整；〈生活應用：流程相同，預測難度不同〉五張卡片各加示意走勢小圖（spark）與一行說明；〈相同流程套用於股價預測〉改成只講股價、不跟 ICU 對照：步驟說明拿掉 ICU，畫布每步都換成股價示意資料（原始／清理後的表、可拖曳的時間窗與 5 天後報酬、滾動式回測、扣成本、當時拿得到的資料）；〈ICU 病人惡化預警〉第 1、2 步新增每分鐘原始紀錄與清理後的表（示意），心跳曲線改成第 3～6 步才出現（data-only）；同課「生活應用」那步加引導拖曳滑桿觀察的文字；〈常見問題與生活應用〉類別不平衡的互動補上說明、人數與兩個模型的混淆矩陣；〈以健檢資料預測糖尿病風險〉第 1、2 步新增原始資料表與前處理後的表（示意，數字接第 3 步的受檢者 A～C），原本第 3 步起的表改成只在第 3～6 步出現（data-only）；改掉大陸用語（大模型→大型模型、告警→警示、停牌→暫停交易、滯後→落後、補全→自動完成、托運→託運、偏差→偏誤、拖動→拖曳、優勝方案→優勝作法、滾動回測→滾動式回測、切窗→切時間窗、未命中→沒比對到、約定→規格）；拿掉最後一課的 Q & A 步驟與卡片，原本跟 Q & A 一起出現的「本頁所有圖皆為示意繪製」那行改在最後一步（第 6 步）出現。原教材更新時，整段重新從原檔的 <script> 切一次換掉。
// 版面（章節、步驟圓點、步驟卡）由 LabCourse 負責，畫布由 AiExplorerScene.vue 照原本的 data-s／data-hl／data-only 規則切換。
/* ============ helpers ============ */
const $=s=>document.querySelector(s);
function rng(seed){return()=>{seed=(seed*16807)%2147483647;return(seed-1)/2147483646}}
function pipe(items,cols,startHl=1){ // items:[title,desc,opts]
  return `<div class="pipe" style="grid-template-columns:repeat(${cols||items.length},1fr)">`+
    items.map((it,i)=>`<div class="pnode ${it[2]&&it[2].key?'key':''}" data-hl="${it[2]&&it[2].hl!=null?it[2].hl:(i+startHl)}"><span class="n">${i+1}</span><b>${it[0]}</b><p>${it[1]}</p></div>`).join('')+`</div>`;
}
const ICONS={
 chess:'<path d="M7 21h10M8.5 18h7l-1.5-7h-4zM10 11V8.5h4V11M12 3v4M10 5h4"/>',
 mic:'<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M6 11a6 6 0 0 0 12 0M12 17v4M9 21h6"/>',
 go:'<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18M3 15h18M9 3v18M15 3v18"/><circle cx="9" cy="9" r="2.2" fill="currentColor"/><circle cx="15" cy="15" r="2.2"/><circle cx="15" cy="9" r="2.2" fill="currentColor"/>',
 face:'<path d="M4 8V5a1 1 0 0 1 1-1h3M16 4h3a1 1 0 0 1 1 1v3M20 16v3a1 1 0 0 1-1 1h-3M8 20H5a1 1 0 0 1-1-1v-3M9 9v1M15 9v1M12 9v4h-1M9 16c2 1.5 4 1.5 6 0"/>',
 chat:'<path d="M4 5h16v11H9l-5 4z"/><path d="M8.5 10.5h.01M12 10.5h.01M15.5 10.5h.01"/>',
 image:'<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="2"/><path d="M21 17l-5-5-9 8"/>',
 hosp:'<rect x="4" y="4" width="16" height="16" rx="2"/><path d="M12 8v8M8 12h8"/>',
 trend:'<path d="M3 17l6-6 4 4 8-8M15 7h6v6"/>',
 bolt:'<path d="M13 2L4 14h7l-1 8 9-12h-7z"/>',
 sun:'<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.5 1.5M17.5 17.5L19 19M5 19l1.5-1.5M17.5 6.5L19 5"/>',
 car:'<path d="M5 16l1.5-5h11L19 16M4 16h16v3H4zM7 19v1M17 19v1"/>',
 cart:'<path d="M3 4h2l2.5 11h11L21 8H6.5"/><circle cx="9" cy="19" r="1.5"/><circle cx="17" cy="19" r="1.5"/>',
 server:'<rect x="4" y="4" width="16" height="7" rx="1.5"/><rect x="4" y="13" width="16" height="7" rx="1.5"/><path d="M8 7.5h.01M8 16.5h.01"/>',
 cloud:'<path d="M7 18h10a4 4 0 0 0 .5-8A6 6 0 0 0 6 9.5 4.3 4.3 0 0 0 7 18z"/>',
 globe:'<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18"/>',
 table:'<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 10h18M3 15h18M9 4v16"/>',
 bug:'<rect x="7" y="8" width="10" height="12" rx="5"/><path d="M12 8v12M9 5l1.5 3M15 5l-1.5 3M3 12h4M17 12h4M4 18l3-2M20 18l-3-2"/>',
 brain:'<circle cx="12" cy="12" r="8"/><path d="M12 4v16M8 8c2 0 4 1 4 4M16 16c-2 0-4-1-4-4M7 14h2M15 10h2"/>',
 book:'<path d="M4 5a2 2 0 0 1 2-2h14v16H6a2 2 0 0 0-2 2zM4 19V5"/>',
 clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
 key:'<circle cx="8" cy="15" r="4"/><path d="M11 12l9-9M17 6l3 3"/>',
 hand:'<path d="M8 13V5a1.5 1.5 0 0 1 3 0v6M11 10V4a1.5 1.5 0 0 1 3 0v6M14 10V5.5a1.5 1.5 0 0 1 3 0V14a7 7 0 0 1-7 7c-3 0-5-2-6.5-4.5L2 13a1.5 1.5 0 0 1 2.5-1.5L8 15"/>',
 plane:'<path d="M2 16l20-8-6 12-3-6zM13 14l9-6"/>',
 term:'<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M7 9l3 3-3 3M12 15h5"/>',
 inbox:'<path d="M3 13l3-8h12l3 8v6H3zM3 13h5l1 2h6l1-2h5"/>',
 search:'<circle cx="11" cy="11" r="6"/><path d="M20 20l-4.5-4.5"/>',
 target:'<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',
 scale:'<path d="M12 3v18M7 21h10M5 7h14M5 7l-3 7a3 3 0 0 0 6 0zM19 7l-3 7a3 3 0 0 0 6 0z"/>',
 alert:'<path d="M12 3l10 18H2zM12 10v5M12 18h.01"/>',
 lock:'<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
 shield:'<path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6zM9 12l2 2 4-4"/>',
 flask:'<path d="M9 3h6M10 3v6l-5 10a1.5 1.5 0 0 0 1.3 2h11.4a1.5 1.5 0 0 0 1.3-2L14 9V3M7 15h10"/>',
 check:'<circle cx="12" cy="12" r="9"/><path d="M8 12l3 3 5-6"/>',
 x:'<circle cx="12" cy="12" r="9"/><path d="M9 9l6 6M15 9l-6 6"/>'
};
function ico(n,c,cls){return `<svg class="ico ${cls||''}" viewBox="0 0 24 24"${c?` style="color:${c}"`:''}>${ICONS[n]}</svg>`}
function halo(n,c){return `<svg class="halo" viewBox="0 0 150 150" style="color:${c||'var(--warm)'}"><circle cx="75" cy="75" r="34" fill="none" stroke="currentColor" class="ripple"/><circle cx="75" cy="75" r="52" fill="none" stroke="var(--line)" stroke-dasharray="2 5"/><circle cx="75" cy="75" r="40" fill="var(--panel)" stroke="currentColor" stroke-width="1.5"/><g transform="translate(51 51) scale(2)" fill="none" stroke="currentColor" stroke-width="1" stroke-linecap="round" stroke-linejoin="round">${ICONS[n]}</g></svg>`}
/* ---- 胸部 X 光示意（線條） viewBox 0 0 320 300 ---- */
const LUNG_R='M146 74 C112 70 76 104 68 172 C64 214 66 240 72 254 C98 248 124 244 146 240 Z';
const LUNG_L='M174 74 C208 70 244 104 252 172 C256 214 254 240 248 254 C232 250 220 248 212 246 C222 222 210 190 174 182 Z';
const HEART='M150 176 C176 166 222 184 226 216 C230 246 196 258 164 252 C140 248 130 224 134 204 C137 190 143 180 150 176 Z';
function chest(noHeart){let s=`<rect x="1" y="1" width="318" height="298" rx="14" fill="var(--bg)" stroke="var(--line)"/>`;
 s+=`<path class="ln" d="M36 296 C34 150 70 52 160 40 C250 52 286 150 284 296"/><path class="ln" stroke-width="2" d="M72 66 Q116 50 152 60 M248 66 Q204 50 168 60"/>`;
 for(let y=46;y<290;y+=17)s+=`<rect x="153" y="${y}" width="14" height="12" rx="3" class="ln" opacity=".55"/>`;
 for(let i=0;i<7;i++){const y=80+i*27;s+=`<path class="ln" opacity=".45" d="M150 ${y} Q104 ${y-14} 62 ${y+24}"/><path class="ln" opacity=".45" d="M170 ${y} Q216 ${y-14} 258 ${y+24}"/>`}
 s+=`<path d="${LUNG_R}" class="ln" stroke-dasharray="4 4"/><path d="${LUNG_L}" class="ln" stroke-dasharray="4 4"/>${noHeart?`<ellipse cx="176" cy="214" rx="50" ry="38" class="ln" stroke-dasharray="4 4"/>`:`<path d="${HEART}" class="ln" stroke-dasharray="4 4"/>`}`;
 return s;}
function tag(x,y,t,c,w){w=w||t.length*13+18;return `<rect x="${x}" y="${y}" width="${w}" height="26" rx="6" fill="${c||'var(--warm)'}"/><text x="${x+w/2}" y="${y+17.5}" text-anchor="middle" font-size="13" font-weight="700" fill="var(--on)">${t}</text>`}
/* ---- 炸豬排餐盤示意 viewBox 0 0 320 240 ---- */
function plate(){let s=`<rect x="1" y="1" width="318" height="238" rx="14" fill="var(--bg)" stroke="var(--line)"/><ellipse cx="160" cy="128" rx="138" ry="92" fill="var(--panel)" stroke="var(--muted)" stroke-width="1.4"/><ellipse cx="160" cy="128" rx="116" ry="74" fill="none" stroke="var(--line)"/>`;
 for(let i=0;i<6;i++)s+=`<path d="M62 ${78+i*8} q10 -7 20 0 t20 0 t20 0" fill="none" stroke="var(--ok)" stroke-width="1.6" opacity="${.9-i*.08}"/>`;
 for(let i=0;i<5;i++){const x=104+i*25;s+=`<g transform="rotate(-14 ${x+11} 140)"><rect x="${x}" y="104" width="22" height="70" rx="7" fill="var(--warm-soft)" stroke="var(--warm)" stroke-width="1.6"/>${[0,1,2,3,4].map(k=>`<circle cx="${x+6+(k%2)*10}" cy="${114+k*12}" r="1.4" fill="var(--warm)"/>`).join('')}</g>`}
 s+=`<path d="M266 168 a22 22 0 0 1 0 -44 z" fill="none" stroke="var(--yellow)" stroke-width="1.8"/><path d="M266 146 l-16 -12 M266 146 l-20 0 M266 146 l-16 12" stroke="var(--yellow)" stroke-width="1"/>`;
 s+=`<circle cx="252" cy="82" r="18" fill="none" stroke="var(--muted)" stroke-width="1.4"/><circle cx="252" cy="82" r="11" fill="var(--ink)" opacity=".18"/>`;
 return s;}
function apps(list,s){return `<div ${s!=null?`data-s="${s}"`:''}><div class="label">生活應用</div><div class="apps" style="grid-template-columns:repeat(${list.length},1fr)">`+list.map(a=>`<div class="card"><h4>${a[0]}</h4><p>${a[1]}</p></div>`).join('')+`</div></div>`}

/* ============ lessons ============ */
const U=[
 {id:'u0',name:'00 開場'},{id:'u1',name:'01 傳統機器學習'},{id:'u2',name:'02 時間序列預測'},{id:'u3',name:'03 電腦視覺'},
 {id:'u4',name:'04 大型語言模型'},{id:'u5',name:'05 多模態'},{id:'u6',name:'06 RAG 檢索增強生成'},{id:'u7',name:'07 Agent 與 Tool Use'},{id:'u8',name:'08 總結'}
];
const L=[];

/* ---------- 00 開場 ---------- */
L.push({u:'u0',title:'AI、機器學習、深度學習與 LLM',sub:'四個名詞是一層包一層的關係',
steps:[
 ['AI 人工智慧','讓機器表現出智慧行為，包含人工撰寫的規則。例：下棋程式、專家系統。'],
 ['機器學習','不由人撰寫規則，由模型從資料中學習。例：垃圾郵件過濾。'],
 ['深度學習','以多層神經網路，從原始資料自動提取與學習特徵。例：人臉辨識。'],
 ['大型語言模型 LLM','以大量文字訓練的深度學習模型，可讀寫文字。例：ChatGPT。'],
 ['由外圈到內圈','許多人將 AI 等同於 ChatGPT（LLM），但實際上它只是內圈的一部分。']],
html:`<div class="row" style="align-items:center">
 <svg viewBox="0 0 560 400" style="width:62%">
  <g data-hl="0,4" class="ring"><ellipse cx="280" cy="200" rx="270" ry="190" fill="var(--blue-soft)" stroke="var(--blue)" stroke-width="1.5"/><text x="280" y="42" text-anchor="middle" font-weight="700" fill="var(--blue)">AI 人工智慧</text></g>
  <g data-s="1"><ellipse cx="280" cy="222" rx="205" ry="150" fill="var(--accent-soft)" stroke="var(--accent)" stroke-width="1.5"/><text x="280" y="102" text-anchor="middle" font-weight="700" fill="var(--accent)">機器學習</text></g>
  <g data-s="2"><ellipse cx="280" cy="245" rx="140" ry="108" fill="var(--warm-soft)" stroke="var(--warm)" stroke-width="1.5"/><text x="280" y="170" text-anchor="middle" font-weight="700" fill="var(--warm)">深度學習</text></g>
  <g data-s="3"><ellipse cx="280" cy="268" rx="78" ry="55" fill="var(--warm)" /><text x="280" y="264" text-anchor="middle" font-weight="700" fill="var(--on)">LLM</text><text x="280" y="284" text-anchor="middle" font-size="12" fill="var(--on)">ChatGPT</text></g>
 </svg>
 <div class="col grow">
  <div class="card" data-hl="0"><h4>AI 人工智慧</h4><p>包含人寫的規則｜下棋程式、專家系統</p></div>
  <div class="card" data-s="1" data-hl="1"><h4>機器學習</h4><p>從資料中學規則｜垃圾郵件過濾</p></div>
  <div class="card" data-s="2" data-hl="2"><h4>深度學習</h4><p>多層神經網路自動學特徵｜人臉辨識</p></div>
  <div class="card" data-s="3" data-hl="3"><h4>大型語言模型</h4><p>大量文字訓練，可讀寫文字｜ChatGPT</p></div>
  <div class="small muted" data-s="4">單元 01–02 為「機器學習」；03 為「深度學習」；04–07 為 LLM 及其延伸。</div>
 </div></div>`});

L.push({u:'u0',title:'AI 發展歷程：從實驗室進入日常生活',sub:'挑選多數人親身經歷過的事件，依時間排列',
steps:[
 ['1997｜深藍（IBM 的超級電腦）','電腦首次在正式對抗賽擊敗西洋棋世界冠軍卡斯帕洛夫。技術：搜尋演算法。這是「規則與搜尋」階段。'],
 ['2011｜Siri','語音助理成為手機的內建功能。技術：語音辨識。'],
 ['2016｜AlphaGo','以 4 比 1 擊敗李世乭；圍棋原被視為電腦難以取勝的領域。圖為李世乭唯一獲勝的第 4 局。'],
 ['2017｜手機臉部解鎖','iPhone X 推出 Face ID，臉部辨識進入日常使用。2011–2017 屬於「機器學習與深度學習」階段。'],
 ['2022｜ChatGPT 上線','約兩個月使用者達一億，大眾開始直接使用 AI。進入「生成式 AI」階段。'],
 ['2025｜AI 圖像生成普及','吉卜力風格圖片在社群平台大量流傳。技術：多模態生成。']],
html:`<svg viewBox="0 0 1000 120" style="width:100%">
  <line x1="40" y1="60" x2="960" y2="60" stroke="var(--line)" stroke-width="3"/>
  ${[[1997,90],[2011,260],[2016,420],[2017,520],[2022,720],[2025,880]].map((d,i)=>`<g data-s="${i}" data-hl="${i}"><circle cx="${d[1]}" cy="60" r="9" fill="var(--warm)"/><text x="${d[1]}" y="40" text-anchor="middle" font-weight="800" font-size="18" fill="var(--ink)">${d[0]}</text></g>`).join('')}
  <rect data-s="0" x="40" y="86" width="170" height="22" rx="5" fill="var(--blue-soft)"/><text data-s="0" x="125" y="102" text-anchor="middle" font-size="13" fill="var(--blue)">規則與搜尋</text>
  <rect data-s="1" x="215" y="86" width="400" height="22" rx="5" fill="var(--accent-soft)"/><text data-s="1" x="415" y="102" text-anchor="middle" font-size="13" fill="var(--accent)">機器學習與深度學習</text>
  <rect data-s="4" x="620" y="86" width="340" height="22" rx="5" fill="var(--warm-soft)"/><text data-s="4" x="790" y="102" text-anchor="middle" font-size="13" fill="var(--warm)">生成式 AI</text>
 </svg>
 <div class="row" style="margin-top:14px;min-height:200px">
  ${[['chess','1997','深藍擊敗西洋棋世界冠軍','電腦首次在正式對抗賽擊敗世界冠軍','搜尋演算法','var(--blue)'],
     ['mic','2011','Siri 語音助理','以語音操作手機；語音助理成為手機的內建功能','語音辨識','var(--accent)'],
     ['go','2016','AlphaGo 擊敗李世乭','以 4 比 1 獲勝；圍棋原被視為電腦難以取勝的領域','深度學習','var(--accent)'],
     ['face','2017','手機臉部解鎖','iPhone X 推出 Face ID，臉部辨識進入日常使用','電腦視覺','var(--accent)'],
     ['chat','2022','ChatGPT 上線','約兩個月使用者達一億，大眾開始直接使用 AI','大型語言模型','var(--warm)'],
     ['image','2025','以文字產生圖片','吉卜力風格圖片在社群平台大量流傳','多模態生成','var(--warm)']]
    .map((e,i)=>`<div class="card grow evt" data-only="${i}">${halo(e[0],e[5])}<div><div class="small muted">${e[1]}</div><h4 style="font-size:20px">${e[2]}</h4><p style="font-size:14.5px">${e[3]}</p><span class="pill" style="margin-top:10px">${e[4]}</span>${i===4?'<div class="big" style="margin-top:10px">2 個月　1 億使用者</div>':''}</div></div>`).join('')}
 </div>
`});

L.push({u:'u0',title:'目前開發 AI 的兩種方式',sub:'團隊兩種方式並用',
steps:[
 ['A　自行訓練','一個任務，訓練一個模型：標註資料 → 反覆訓練 → 專屬模型。'],
 ['B　組裝大型模型','以現成的大型模型組成服務：現成大型模型 → 提示＋檢查 → 上線的服務。'],
 ['適合什麼任務','影像量測、表格資料、時間序列仍需自行訓練；文字、圖文理解、問答則以大型模型組裝。'],
 ['要準備什麼、重點在哪','A 要標註資料、GPU、多次實驗，重點是資料品質與評估；B 要 prompt、檢查機制、測試資料，重點轉為整合、錯誤攔截與評估。'],
 ['對應本次單元','第 1 至 3 單元偏向自行訓練（兒童心胸比），第 4 至 7 單元偏向組裝大型模型（衛教摘要、Slim Now 影像熱量辨識、營養標示辨識、888 文字營養估算）。']],
html:`<div class="row">
 ${[['A　自行訓練','一個任務，訓練一個模型',['標註資料','反覆訓練','專屬模型'],0,'var(--accent)',['影像量測、表格資料、時間序列','標註資料、GPU、多次實驗','資料品質與評估方式','兒童心胸比']],
    ['B　組裝大型模型','以現成的大型模型組成服務',['現成大型模型','提示＋檢查','上線的服務'],1,'var(--warm)',['文字、圖片理解、問答','prompt、檢查機制、測試資料','整合、錯誤攔截、評估','衛教摘要・Slim Now・888']]]
   .map(c=>`<div class="card grow" data-s="${c[3]}" style="border-top:0">
     <h4 style="color:${c[4]};font-size:17px">${c[0]}</h4><p>${c[1]}</p>
     <div class="row" style="margin:14px 0;gap:8px;align-items:center">${c[2].map((x,i)=>`<div class="pnode" style="flex:1;text-align:center"><b>${x}</b></div>${i<2?'<span class="muted">→</span>':''}`).join('')}</div>
     <table class="t">
      <tr data-s="2" data-hl="2"><th style="width:80px">適合</th><td>${c[5][0]}</td></tr>
      <tr data-s="3" data-hl="3"><th>要準備</th><td>${c[5][1]}</td></tr>
      <tr data-s="3" data-hl="3"><th>工作重點</th><td>${c[5][2]}</td></tr>
      <tr data-s="4" data-hl="4"><th>團隊案例</th><td><b>${c[5][3]}</b></td></tr>
     </table></div>`).join('')}
 </div>`});

/* ---------- 01 傳統機器學習 ---------- */
L.push({u:'u1',title:'從「人寫規則」到「機器學規則」',sub:'由人設計特徵，模型學習規則',
steps:[
 ['傳統程式','由人撰寫規則，程式依規則執行：規則＋資料 → 答案。'],
 ['機器學習','提供資料與答案，由模型找出規則：資料＋答案 → 規則（模型）。'],
 ['模型學到的規則','以決策樹為例。門檻數字為示意。'],
 ['試試看','拖曳右邊的滑桿，看一位受檢者會走哪條路徑、得到什麼結果。'],
 ['常見模型','決策樹、隨機森林、XGBoost、SVM、邏輯迴歸。表格型資料至今仍以這類方法為主。']],
html:`<div class="row">
 <div class="col" style="width:38%">
  <div class="card" data-hl="0"><div class="label">傳統程式</div>
   <div class="row center" style="gap:8px"><span class="pill" style="border-color:var(--warm)">規則</span>＋<span class="pill">資料</span>→<span class="pill">執行</span>→<span class="pill">答案</span></div></div>
  <div class="card" data-s="1" data-hl="1"><div class="label">機器學習</div>
   <div class="row center" style="gap:8px"><span class="pill">資料</span>＋<span class="pill">答案</span>→<span class="pill">訓練</span>→<span class="pill" style="border-color:var(--warm)">規則（模型）</span></div></div>
  <div class="card" data-s="4" data-hl="4"><div class="label">常見模型</div>${['決策樹','隨機森林','XGBoost','SVM','邏輯迴歸','等等'].map(x=>`<span class="pill">${x}</span>`).join('')}</div>
 </div>
 <div class="card grow" data-s="2">
  <div class="label">決策樹・示意（僅示意部分分支）</div>
  <svg viewBox="0 0 520 260" style="width:100%" id="tree">
   <g stroke="var(--line)" stroke-width="3" fill="none">
    <path id="e1" d="M260 50 L140 130"/><path id="e2" d="M260 50 L400 130"/>
    <path id="e3" d="M140 130 L70 215"/><path id="e4" d="M140 130 L210 215"/>
   </g>
   <g font-size="13" text-anchor="middle">
    <rect x="180" y="28" width="160" height="40" rx="8" fill="var(--blue-soft)"/><text x="260" y="53">空腹血糖 ＞ 100？</text>
    <rect x="80" y="110" width="120" height="40" rx="8" fill="var(--blue-soft)"/><text x="140" y="135">BMI ＞ 27？</text>
    <rect id="n2" x="345" y="110" width="110" height="40" rx="8" fill="var(--ok-soft)"/><text x="400" y="135">低風險</text>
    <rect id="n3" x="20" y="195" width="100" height="40" rx="8" fill="var(--red-soft)"/><text x="70" y="220">高風險</text>
    <rect id="n4" x="160" y="195" width="100" height="40" rx="8" fill="var(--ok-soft)"/><text x="210" y="220">低風險</text>
    <text x="185" y="88" fill="var(--muted)">是</text><text x="345" y="88" fill="var(--muted)">否</text>
    <text x="88" y="175" fill="var(--muted)">是</text><text x="195" y="175" fill="var(--muted)">否</text>
   </g>
  </svg>
  <div class="col" data-s="3" style="gap:6px;margin-top:6px">
   <div class="slider"><span style="width:64px">空腹血糖</span><input type="range" min="70" max="160" value="108" id="gl"><output id="glo"></output></div>
   <div class="slider"><span style="width:64px">BMI</span><input type="range" min="17" max="38" step=".1" value="29.1" id="bm"><output id="bmo"></output></div>
   <div id="tres" style="font-weight:700"></div>
  </div>
 </div></div>`,
init(st){
  const gl=st.querySelector('#gl'),bm=st.querySelector('#bm');
  const f=()=>{const g=+gl.value,b=+bm.value;st.querySelector('#glo').textContent=g+' mg/dL';st.querySelector('#bmo').textContent=b.toFixed(1);
    const on=(id,v)=>st.querySelector('#'+id).setAttribute('stroke',v?'var(--warm)':'var(--line)');
    on('e1',g>100);on('e2',g<=100);on('e3',g>100&&b>27);on('e4',g>100&&b<=27);
    const r=g>100&&b>27;st.querySelector('#tres').innerHTML='結果：'+(r?'<span class="bad">高風險</span>':'<span class="good">低風險</span>')+' <span class="muted small">（決策樹中的規則是模型從資料學出來的）</span>';};
  gl.oninput=bm.oninput=f;f();}});

L.push({u:'u1',title:'醫療案例：以健檢資料預測糖尿病風險',sub:'公開研究常見題目，非團隊專案；用來說明完整流程',tag:'公開研究',
steps:[
 ['1 收集資料','歷年健檢紀錄與日後確診結果。每位受檢者為表格中的一列。'],
 ['2 前處理','補缺值、統一單位並排除異常值。'],
 ['3 特徵設計（關鍵）','特徵由人依據醫學知識設計：由身高與體重算 BMI、由兩年空腹血糖算變化量。模型讀取的是右邊這張特徵表。數字為示意。'],
 ['4 訓練模型','比較邏輯迴歸、XGBoost 等模型。'],
 ['5 交叉驗證','同一人不可同時出現在訓練與測試。'],
 ['6 解讀結果','哪些特徵最重要，是否符合醫學知識。小結：傳統機器學習的上限，取決於特徵設計的品質。']],
html:`${pipe([['收集資料','歷年健檢紀錄與日後確診結果'],['前處理','補缺值、統一單位、排除異常值'],['特徵設計','由人設計 BMI、血糖年變化等'],['訓練模型','邏輯迴歸、XGBoost…'],['交叉驗證','同一人不可同時在訓練與測試'],['解讀結果','哪些特徵最重要']],6,0)}
 <div class="card" style="margin-top:22px" data-only="0"><div class="label">原始資料（示意）：每位受檢者一列，最後一欄是答案；<span class="bad">紅字</span>是下一步要處理的問題</div>
  <table class="t" style="white-space:nowrap"><tr><th>受檢者</th><th>身高</th><th>體重</th><th>空腹血糖（去年）</th><th>空腹血糖（今年）</th><th>家族史</th><th>日後確診（答案）</th></tr>
   <tr><td>受檢者 A</td><td>168 公分</td><td>62.4 公斤</td><td>92</td><td>93</td><td>無</td><td>否</td></tr>
   <tr><td>受檢者 B</td><td class="bad"><b>1.72 公尺</b></td><td>86 公斤</td><td>99</td><td>108</td><td>有</td><td>是</td></tr>
   <tr><td>受檢者 C</td><td>160 公分</td><td>62.2 公斤</td><td>95</td><td class="bad"><b>5.4 mmol/L</b></td><td class="bad"><b>（空白）</b></td><td>否</td></tr>
   <tr><td>受檢者 D</td><td>175 公分</td><td class="bad"><b>980 公斤</b></td><td>101</td><td>104</td><td>無</td><td>否</td></tr></table></div>
 <div class="card" style="margin-top:22px" data-only="1"><div class="label">前處理後（示意）：<span class="good">綠字</span>是處理過的欄位</div>
  <table class="t" style="white-space:nowrap"><tr><th>受檢者</th><th>身高</th><th>體重</th><th>空腹血糖（去年）</th><th>空腹血糖（今年）</th><th>家族史</th><th>日後確診（答案）</th><th>處理方式</th></tr>
   <tr><td>受檢者 A</td><td>168 公分</td><td>62.4 公斤</td><td>92</td><td>93</td><td>無</td><td>否</td><td class="muted">—</td></tr>
   <tr><td>受檢者 B</td><td class="good"><b>172 公分</b><div class="small muted">原 1.72 公尺</div></td><td>86 公斤</td><td>99</td><td>108</td><td>有</td><td>是</td><td>統一單位</td></tr>
   <tr><td>受檢者 C</td><td>160 公分</td><td>62.2 公斤</td><td>95</td><td class="good"><b>97</b><div class="small muted">原 5.4 mmol/L × 18</div></td><td class="good"><b>無</b><div class="small muted">依問卷補上</div></td><td>否</td><td>統一單位、補缺值</td></tr>
   <tr style="opacity:.5"><td><s>受檢者 D</s></td><td><s>175 公分</s></td><td><s>980 公斤</s></td><td><s>101</s></td><td><s>104</s></td><td><s>無</s></td><td><s>否</s></td><td class="bad">排除：體重不合理，輸入錯誤</td></tr></table></div>
 <div class="row" style="margin-top:22px;align-items:center" data-only="2,3,4,5">
  <div class="card" style="width:330px;flex:none" data-s="2"><div class="label">受檢者 B 的原始紀錄（示意）</div>
   <table class="t" style="white-space:nowrap"><tr><td>身高／體重</td><td>172 公分／86 公斤</td></tr><tr><td>空腹血糖（今年）</td><td>108</td></tr><tr><td>空腹血糖（去年）</td><td>99</td></tr><tr><td>家族史</td><td>有</td></tr></table></div>
  <div data-s="2" class="big muted">→</div>
  <div class="card grow" data-s="2"><div class="label">由人決定計算哪些數值，每人為一列</div>
   <table class="t"><tr><th></th><th>BMI</th><th>血糖年變化</th><th>家族史</th><th>…</th><th data-s="3">模型輸出</th></tr>
    <tr><td>受檢者 A</td><td>22.1</td><td>+1</td><td>無</td><td>…</td><td data-s="3" class="good">低</td></tr>
    <tr class="hl"><td><b>受檢者 B</b></td><td><b>29.1</b><div class="small muted">86 ÷ 1.72²</div></td><td><b>+9</b><div class="small muted">108 − 99</div></td><td>有</td><td>…</td><td data-s="3" class="bad"><b>高</b></td></tr>
    <tr><td>受檢者 C</td><td>24.3</td><td>+2</td><td>無</td><td>…</td><td data-s="3" class="good">低</td></tr></table></div>
 </div>
 <div class="row" style="margin-top:16px">
  <div class="card grow" data-only="4"><h4>交叉驗證：以「人」為單位切分</h4>
   <div style="display:grid;grid-template-columns:repeat(10,1fr);gap:8px;margin-top:8px">${Array.from({length:10},(_,i)=>`<div class="pnode" style="text-align:center;padding:8px 4px;background:${i>=8?'var(--warm-soft)':'var(--accent-soft)'};border-color:${i>=8?'var(--warm)':'var(--accent)'}"><b style="font-size:13px">受檢者 ${String.fromCharCode(65+i)}</b><p>${i>=8?'測試':'訓練'}</p></div>`).join('')}</div>
   <p class="small" style="margin-top:8px">同一人歷年紀錄全部放在同一邊，否則模型記住的是個人而非疾病。</p></div>
  <div class="card grow" data-only="5"><h4>特徵重要度（示意）</h4>
   ${[['空腹血糖',90],['BMI',70],['血糖年變化',55],['家族史',35],['年齡',30]].map(x=>`<div class="row" style="align-items:center;gap:10px;margin:4px 0"><span style="width:90px" class="small">${x[0]}</span><div class="bar grow"><i style="width:${x[1]}%"></i></div></div>`).join('')}
   <p class="small" style="margin-top:6px">結果要拿去和醫學知識對照：排第一的若是「病歷號碼」，就是資料出了問題。</p></div>
 </div>`});

L.push({u:'u1',title:'常見問題與生活應用',sub:'三個常見問題',
steps:[
 ['問題 1　同一人同時出現在訓練與測試','模型記住的是個人特徵而非疾病特徵，分數會虛高。'],
 ['問題 2　類別不平衡','只看準確率會失真。拖曳滑桿：當患病比例很低時，「全部猜正常」的準確率反而勝過一個真的有用的模型。要搭配敏感度（病例被找出的比例）和 F1。'],
 ['問題 3　特徵決定上限','更換模型的效果，往往不如增加一個有效特徵。'],
 ['生活應用','共同點：資料可以整理成表格。可以再拖曳右邊的滑桿，觀察不同病人比例時的變化：拉到 1%，甲的準確率 99.0%、乙 89.9%，什麼都沒找到的甲反而分數高；拉到 12%，乙的準確率開始超過甲；拉到 50%，甲只剩 50.0%、乙是 85.0%。像信用卡盜刷這種異常很少的情況，只看準確率一樣會被誤導。']],
html:`<div class="row">
 <div class="col" style="width:34%">
  <div class="card" data-hl="0"><h4>① 同一人同時出現在訓練與測試</h4><p>模型記住個人而非疾病，分數虛高</p></div>
  <div class="card" data-s="1" data-hl="1"><h4>② 類別不平衡</h4><p>只看準確率會失真；需搭配敏感度和 F1</p></div>
  <div class="card" data-s="2" data-hl="2"><h4>③ 特徵決定上限</h4><p>換模型不如加一個有效特徵</p></div>
 </div>
 <div class="card grow" data-s="1">
  <div class="label">拖曳滑桿，調整 1000 位受檢者中病人的比例</div>
  <div class="slider"><input type="range" min="1" max="50" value="5" id="prev_"><output id="pvo"></output></div>
  <div class="small muted" style="margin-top:6px">下面是兩個模型的混淆矩陣：<span class="good">綠格＝判對</span>、<span class="bad">紅格＝判錯</span></div>
  <div class="row" style="margin-top:10px">
   <div class="card grow"><h4>模型甲：全部猜「正常」</h4>
     <div id="m1"></div>
     <div class="small" style="margin-top:8px">準確率</div><div class="bar"><i id="a1"></i></div><div id="a1t" class="big"></div>
     <div class="small">敏感度（病例被找出的比例）</div><div class="bar"><i id="s1" style="background:var(--red)"></i></div><div id="s1t" style="font-weight:700"></div></div>
   <div class="card grow"><h4>模型乙：找出 80% 病例，誤報 10%</h4>
     <div id="m2"></div>
     <div class="small" style="margin-top:8px">準確率</div><div class="bar"><i id="a2"></i></div><div id="a2t" class="big"></div>
     <div class="small">敏感度</div><div class="bar"><i id="s2" style="background:var(--ok)"></i></div><div id="s2t" style="font-weight:700"></div></div>
  </div>
  <p class="small" id="imbmsg" style="margin-top:10px"></p>
 </div></div>
 <div style="margin-top:16px">${apps([['信用卡盜刷偵測','判斷交易是否異常'],['房價估算','坪數、屋齡、地段 → 價格'],['客戶流失預測','找出可能流失的客戶'],['垃圾郵件過濾','早期的代表性應用']],3)}</div>`,
init(st){const s=st.querySelector('#prev_');
  const cell=(n,txt,ok)=>`<td style="text-align:center;padding:5px 8px;background:var(${ok?'--ok-soft':'--red-soft'})"><b style="font-size:17px">${n}</b> <span class="small">${txt}</span></td>`;
  const mx=(tp,fn,fp,tn)=>`<table class="t" style="white-space:nowrap"><tr><th style="padding:5px 8px"></th><th style="text-align:center;padding:5px 8px">判為異常</th><th style="text-align:center;padding:5px 8px">判為正常</th></tr>`
    +`<tr><th style="padding:5px 8px">實際病人</th>${cell(tp,'抓到',true)}${cell(fn,'漏掉',false)}</tr><tr><th style="padding:5px 8px">實際正常</th>${cell(fp,'誤報',false)}${cell(tn,'判對',true)}</tr></table>`;
  const f=()=>{const p=s.value/100;const sick=s.value*10,ok=1000-sick;st.querySelector('#pvo').textContent=`${s.value}%　病人 ${sick} 位、正常 ${ok} 位`;
  const tp2=Math.round(.8*sick),fp2=Math.round(.1*ok);
  st.querySelector('#m1').innerHTML=mx(0,sick,0,ok);st.querySelector('#m2').innerHTML=mx(tp2,sick-tp2,fp2,ok-fp2);
  const a1=1-p,a2=.8*p+.9*(1-p);const set=(id,v)=>{st.querySelector('#'+id).style.width=(v*100)+'%'};
  set('a1',a1);set('a2',a2);set('s1',0);set('s2',.8);
  st.querySelector('#a1t').innerHTML=`${(a1*100).toFixed(1)}% <span class="small muted">判對 ${ok} ÷ 1000</span>`;st.querySelector('#a2t').innerHTML=`${(a2*100).toFixed(1)}% <span class="small muted">判對 ${tp2+ok-fp2} ÷ 1000</span>`;
  st.querySelector('#s1t').textContent=`0%　${sick} 位病人一個都沒找到`;st.querySelector('#s2t').textContent=`80%　${sick} 位病人找到 ${tp2} 位`;
  st.querySelector('#imbmsg').innerHTML=a1>a2?'<b class="bad">準確率：甲 ＞ 乙</b>，但甲完全沒用。患病比例越低，準確率越會騙人。':'患病比例夠高時，乙的準確率才追上甲。';};
  s.oninput=f;f();}});

/* ---------- 02 時間序列 ---------- */
function tsSeries(c){const r=rng(7);const pts=[];for(let x=0;x<=120;x++){let y=40;if(c.t)y+=x*.35;if(c.s)y+=12*Math.sin(2*Math.PI*x/12);if(c.n)y+=(r()-.5)*10;else r();if(c.e&&x>=80&&x<=83)y+=32-(x-80)*6;pts.push([x,y])}return pts}
L.push({u:'u2',title:'時間序列：資料的順序本身就是資訊',sub:'以過去資料預測未來',
steps:[
 ['趨勢','長期往上（或往下）。'],
 ['季節性','固定週期重複，例如每天、每週、每年。'],
 ['雜訊','細小的隨機波動。'],
 ['突發事件','偶發、難以預測的大幅變動。勾選框可自由組合四種成分。'],
 ['自相關','今天的數值與昨天相關，因此資料不可打亂順序——這是和表格資料最大的差別。'],
 ['方法的演進','統計方法 → 機器學習 → 深度學習 → 時序基礎模型。新方法不一定較好，許多預測競賽的優勝作法仍是 XGBoost 搭配落後特徵。']],
html:`<div class="row">
 <div class="grow">
  <svg viewBox="0 0 620 260" style="width:100%" id="tsv"><line x1="20" y1="240" x2="610" y2="240" stroke="var(--line)"/><text x="600" y="256" font-size="12" text-anchor="end" fill="var(--muted)">時間 →</text><path id="tsp" fill="none" stroke="var(--warm)" stroke-width="2.2"/><g id="tsauto"></g></svg>
  <div class="row" style="gap:14px;font-size:13.5px">${[['t','趨勢'],['s','季節性'],['n','雜訊'],['e','突發事件']].map(c=>`<label><input type="checkbox" id="c_${c[0]}"> ${c[1]}</label>`).join('')}</div>
 </div>
 <div class="col" style="width:300px" data-s="5">
  <div class="label">方法的演進</div>
  ${[['1970s～','統計方法','ARIMA、指數平滑'],['2010s～','機器學習','XGBoost 加上落後特徵'],['2015～','深度學習','LSTM、TCN'],['2023～','時序基礎模型','TimesFM、Chronos（Transformer）']].map(m=>`<div class="card"><span class="small muted">${m[0]}</span><h4>${m[1]}</h4><p>${m[2]}</p></div>`).join('')}
 </div></div>`,
init(st){const cs={};['t','s','n','e'].forEach(k=>cs[k]=st.querySelector('#c_'+k));
  const draw=()=>{const p=tsSeries({t:cs.t.checked,s:cs.s.checked,n:cs.n.checked,e:cs.e.checked});
   st.querySelector('#tsp').setAttribute('d',p.map((q,i)=>(i?'L':'M')+(20+q[0]*4.9)+' '+(240-q[1]*2)).join(' '))};
  Object.values(cs).forEach(c=>c.onchange=draw);
  st._step=i=>{cs.t.checked=true;cs.s.checked=i>=1;cs.n.checked=i>=2;cs.e.checked=i>=3;draw();
   const g=st.querySelector('#tsauto');g.innerHTML=i===4?`<rect x="${20+60*4.9}" y="20" width="${4.9}" height="220" fill="var(--blue)" opacity=".5"/><rect x="${20+61*4.9}" y="20" width="${4.9}" height="220" fill="var(--blue)" opacity=".5"/><text x="${20+61*4.9+10}" y="34" font-size="12" fill="var(--blue)">今天 ≈ 昨天 ＋ 一點變化</text>`:''};}});

L.push({u:'u2',title:'醫療案例：ICU 病人惡化預警',sub:'公開研究常見題目（MIMIC 資料庫），非團隊專案；曲線為示意',tag:'公開研究',
steps:[
 ['1 收集','每分鐘的心跳、血壓、血氧、呼吸。時序資料不可打散。'],
 ['2 清理','感測器脫落、缺值與明顯錯誤。'],
 ['3 切時間窗（重點）','以「現在」為基準，使用過去 6 小時的數值作為輸入。拖曳滑桿移動「現在」。'],
 ['4 標記','答案：未來 4 小時是否惡化 | 來源是事後回溯病歷，是標為 1、否標為 0。把「現在」拖到惡化前 4 小時內，標記就會變成 1。'],
 ['5 時間切分（重點）','前幾年訓練，最近一年測試（下一課詳細說明）。'],
 ['6 上線警示','設定門檻；警報過多會造成警報疲勞。小結：窗的長度與預測的時間範圍，是最先需要決定的事項。']],
html:`${pipe([['收集','每分鐘心跳、血壓、血氧、呼吸'],['清理','感測器脫落、缺值、錯誤'],['切時間窗','以過去 6 小時作為輸入'],['標記','未來 4 小時是否惡化'],['時間切分','前幾年訓練，最近一年測試'],['上線警示','設門檻，避免警報疲勞']],6,0)}
 <div class="card" style="margin-top:18px" data-only="0"><div class="label">病人甲的監測紀錄（示意）：每分鐘一列，一天 1440 列；<span class="bad">紅字</span>是下一步要處理的問題</div>
  <table class="t" style="white-space:nowrap"><tr><th>時間</th><th>心跳</th><th>血壓</th><th>血氧（%）</th><th>呼吸（次／分）</th></tr>
   <tr><td>08:00</td><td>86</td><td>118/76</td><td>97</td><td>18</td></tr>
   <tr><td>08:01</td><td>87</td><td>119/77</td><td>97</td><td>18</td></tr>
   <tr><td>08:02</td><td class="bad"><b>300</b></td><td>118/76</td><td>97</td><td>19</td></tr>
   <tr><td>08:03</td><td>89</td><td>120/78</td><td class="bad"><b>0</b></td><td>18</td></tr>
   <tr><td>08:04</td><td class="bad"><b>（空白）</b></td><td>119/77</td><td>97</td><td>18</td></tr>
   <tr><td>08:05</td><td>89</td><td>121/78</td><td>96</td><td>19</td></tr></table></div>
 <div class="card" style="margin-top:18px" data-only="1"><div class="label">清理後（示意）：<span class="good">綠字</span>是處理過的數值</div>
  <table class="t" style="white-space:nowrap"><tr><th>時間</th><th>心跳</th><th>血壓</th><th>血氧（%）</th><th>呼吸（次／分）</th><th>處理方式</th></tr>
   <tr><td>08:00</td><td>86</td><td>118/76</td><td>97</td><td>18</td><td class="muted">—</td></tr>
   <tr><td>08:01</td><td>87</td><td>119/77</td><td>97</td><td>18</td><td class="muted">—</td></tr>
   <tr><td>08:02</td><td class="good"><b>88</b><div class="small muted">原 300</div></td><td>118/76</td><td>97</td><td>19</td><td>明顯錯誤（超出生理範圍）：刪除後以前後數值補上</td></tr>
   <tr><td>08:03</td><td>89</td><td>120/78</td><td class="good"><b>97</b><div class="small muted">原 0</div></td><td>18</td><td>感測器脫落：以前後數值補上</td></tr>
   <tr><td>08:04</td><td class="good"><b>89</b><div class="small muted">原空白</div></td><td>119/77</td><td>97</td><td>18</td><td>缺值：以前後數值補上</td></tr>
   <tr><td>08:05</td><td>89</td><td>121/78</td><td>96</td><td>19</td><td class="muted">—</td></tr></table></div>
 <div class="card" style="margin-top:18px" data-only="2,3,4,5">
  <svg viewBox="0 0 900 220" style="width:100%">
   <rect id="win" y="20" height="160" fill="var(--blue-soft)"/><rect id="lab" y="20" height="160" fill="var(--warm-soft)"/>
   <text id="wint" y="38" font-size="12.5" fill="var(--blue)" text-anchor="middle"><tspan id="wint1">輸入</tspan><tspan id="wint2" dy="16">過去 6 小時</tspan></text>
   <text id="labt" y="38" font-size="12.5" fill="var(--warm)" text-anchor="middle"><tspan id="labt1">預測</tspan><tspan id="labt2" dy="16">未來 4 小時</tspan></text>
   <path id="hr" fill="none" stroke="var(--red)" stroke-width="1.8"/>
   <line id="now" y1="20" y2="180" stroke="var(--ink)" stroke-width="2"/><text id="nowt" y="198" font-size="12" text-anchor="middle">現在</text>
   <rect x="${30+40*18}" y="182" width="${18*3}" height="6" fill="var(--red)"/><text x="${30+41.5*18}" y="214" font-size="12" fill="var(--red)" text-anchor="middle">實際惡化</text>
   <text x="6" y="100" font-size="12" fill="var(--muted)">心跳</text>
  </svg>
  <div class="slider" style="margin-top:4px"><span style="width:80px">「現在」位置</span><input type="range" min="6" max="44" value="20" id="nowr"><output id="nowo"></output></div>
  <div id="labres" class="small" style="margin-top:6px"></div>
 </div>`,
init(st){const X=h=>30+h*18;const r=rng(3);const pts=[];for(let h=0;h<=48;h+=.25){let y=80+6*Math.sin(h/2)+(r()-.5)*6;if(h>36&&h<40)y+=(h-36)*6;if(h>=40&&h<43)y+=26;pts.push([X(h),190-y])}
 st.querySelector('#hr').setAttribute('d',pts.map((p,i)=>(i?'L':'M')+p[0]+' '+p[1]).join(' '));
 const s=st.querySelector('#nowr');const f=()=>{const n=+s.value;const set=(id,a)=>Object.entries(a).forEach(([k,v])=>st.querySelector('#'+id).setAttribute(k,v));
  set('win',{x:X(n-6),width:18*6});set('lab',{x:X(n),width:18*4});set('now',{x1:X(n),x2:X(n)});set('nowt',{x:X(n)});set('wint1',{x:X(n-3)});set('wint2',{x:X(n-3)});set('labt1',{x:X(n+2)});set('labt2',{x:X(n+2)});
  st.querySelector('#nowo').textContent='第 '+n+' 小時';const y=(n+4>40&&n<43)?1:0;
  st.querySelector('#labres').innerHTML=`這一筆訓練資料：輸入 = 第 ${n-6}–${n} 小時的生理數值；答案 = <b class="${y?'bad':'good'}">${y} ${y?'（4 小時內惡化）':'（未惡化）'}</b>。滑動一次就是另一筆資料。`;};
 s.oninput=f;f();}});

L.push({u:'u2',title:'相同流程套用於股價預測',sub:'同一套流程，各步驟僅內容不同',
steps:[['1 收集','每日開高低收、成交量、財報、新聞。'],['2 清理','除權息、股票分割須還原；暫停交易日要剔除，不能當成價格沒變。'],['3 切時間窗','以「現在」為基準，使用過去 60 個交易日的數值作為輸入。拖曳滑桿移動「現在」。'],['4 標記','答案：5 天後的漲跌與報酬率。滑動一次就是另一筆資料，答案也跟著變。'],['5 時間切分','滾動式回測（walk-forward），逐段往前推進（下一課詳細說明）。'],['6 上線','交易訊號須扣除手續費、稅和滑價，扣完還有賺才有用。'],['共通原則','股價難度更高：市場參與者皆在預測，規律一經發現便容易失效。最重要的原則是：只能使用該時間點實際可取得的資料。']],
html:`${pipe([['收集','每日開高低收、成交量、財報、新聞'],['清理','除權息、股票分割須還原；暫停交易日'],['切時間窗','過去 60 個交易日'],['標記','5 天後的漲跌與報酬率'],['時間切分','滾動式回測，逐段往前推進'],['上線','交易訊號，須扣除手續費、稅和滑價']],6,0)}
 <div class="card" style="margin-top:18px" data-only="0"><div class="label">股票甲的每日資料（示意）：每個交易日一列；<span class="bad">紅字</span>是下一步要處理的問題</div>
  <table class="t" style="white-space:nowrap"><tr><th>日期</th><th>開盤</th><th>最高</th><th>最低</th><th>收盤</th><th>成交量（張）</th><th>當天事件</th></tr>
   <tr><td>7/1</td><td>101.0</td><td>102.5</td><td>100.5</td><td>102.0</td><td>12,350</td><td class="muted">—</td></tr>
   <tr><td>7/2</td><td>102.0</td><td>103.0</td><td>101.0</td><td>101.5</td><td>10,820</td><td class="muted">—</td></tr>
   <tr><td>7/3</td><td>98.0</td><td>98.5</td><td>97.0</td><td class="bad"><b>97.5</b><div class="small">看起來跌 3.9%</div></td><td>15,600</td><td class="bad"><b>除息 4 元</b></td></tr>
   <tr><td>7/4</td><td class="bad"><b>（空白）</b></td><td class="bad"><b>（空白）</b></td><td class="bad"><b>（空白）</b></td><td class="bad"><b>（空白）</b></td><td class="bad"><b>0</b></td><td class="bad"><b>暫停交易</b></td></tr>
   <tr><td>7/5</td><td>97.5</td><td>99.0</td><td>97.0</td><td>98.5</td><td>11,200</td><td>發布新產品新聞</td></tr></table></div>
 <div class="card" style="margin-top:18px" data-only="1"><div class="label">清理後（示意）：<span class="good">綠字</span>是處理過的數值</div>
  <table class="t" style="white-space:nowrap"><tr><th>日期</th><th>原始收盤</th><th>還原收盤</th><th>當日漲跌（還原後）</th><th>處理方式</th></tr>
   <tr><td>7/1</td><td>102.0</td><td class="good"><b>98.0</b></td><td class="muted">—</td><td>除息日以前的價格扣掉 4 元</td></tr>
   <tr><td>7/2</td><td>101.5</td><td class="good"><b>97.5</b></td><td>−0.5%</td><td>除息日以前的價格扣掉 4 元</td></tr>
   <tr><td>7/3</td><td>97.5</td><td>97.5</td><td class="good"><b>0.0%</b><div class="small muted">原本看起來 −3.9%</div></td><td>價格掉下去是發股息，不是真的跌</td></tr>
   <tr style="opacity:.5"><td><s>7/4</s></td><td><s>（空白）</s></td><td><s>—</s></td><td><s>—</s></td><td class="bad">暫停交易：剔除，不當成價格沒變</td></tr>
   <tr><td>7/5</td><td>98.5</td><td>98.5</td><td>+1.0%</td><td class="muted">—</td></tr></table></div>
 <div class="card" style="margin-top:18px" data-only="2,3">
  <svg viewBox="0 0 900 220" style="width:100%">
   <rect id="swin" y="20" height="160" fill="var(--blue-soft)"/><rect id="slab" y="20" height="160" fill="var(--warm-soft)"/>
   <text y="38" font-size="12.5" fill="var(--blue)" text-anchor="middle"><tspan id="swint1">輸入</tspan><tspan id="swint2" dy="16">過去 60 個交易日</tspan></text>
   <text y="38" font-size="12.5" fill="var(--warm)" text-anchor="middle"><tspan id="slabt1">答案</tspan><tspan id="slabt2" dy="16">5 天後</tspan></text>
   <path id="px" fill="none" stroke="var(--ink)" stroke-width="1.8"/>
   <line id="snow" y1="20" y2="180" stroke="var(--ink)" stroke-width="2"/><text id="snowt" y="198" font-size="12" text-anchor="middle">現在</text>
   <text x="2" y="100" font-size="12" fill="var(--muted)">股價</text>
  </svg>
  <div class="slider" style="margin-top:4px"><span style="width:80px">「現在」位置</span><input type="range" min="60" max="115" value="80" id="snowr"><output id="snowo"></output></div>
  <div id="slabres" class="small" style="margin-top:6px"></div>
 </div>
 <div class="card" style="margin-top:18px" data-only="4"><div class="label">滾動式回測（示意）：每一輪訓練期往後延長，測試下一段</div>
  ${[[60,20],[80,20],[100,20]].map((r,i)=>`<div class="row" style="align-items:center;gap:10px;margin:8px 0"><span class="small" style="width:56px">第 ${i+1} 輪</span><div style="flex:1;display:flex;height:26px;border-radius:6px;overflow:hidden;border:1px solid var(--line)"><div style="flex:${r[0]};background:var(--accent-soft);display:flex;align-items:center;justify-content:center" class="small">訓練：第 1–${r[0]} 天</div><div style="flex:${r[1]};background:var(--warm-soft);display:flex;align-items:center;justify-content:center" class="small">測試</div><div style="flex:${120-r[0]-r[1]};opacity:.4"></div></div></div>`).join('')}
  <div class="row" style="justify-content:space-between;margin-left:66px"><span class="small muted">← 過去</span><span class="small muted">現在 →</span></div>
  <p class="small" style="margin-top:6px">每一輪都只用測試期以前的資料訓練，最後把三輪的測試成績平均。</p></div>
 <div class="card" style="margin-top:18px" data-only="5"><div class="label">一筆交易訊號（示意）：模型預測會漲，扣掉成本後還剩多少</div>
  <table class="t" style="white-space:nowrap"><tr><th>項目</th><th>數值</th></tr>
   <tr><td>模型預測 5 天後報酬率</td><td><b>+1.20%</b></td></tr>
   <tr><td>手續費（買、賣各 0.1425%）</td><td class="bad">−0.29%</td></tr>
   <tr><td>證券交易稅（賣出 0.3%）</td><td class="bad">−0.30%</td></tr>
   <tr><td>滑價（下單價和成交價的差距）</td><td class="bad">−0.10%</td></tr>
   <tr class="hl"><td><b>扣完實際可得</b></td><td><b>+0.51%</b></td></tr></table>
  <p class="small muted" style="margin-top:6px">費率以台股一般情況示意，實際依券商折扣而定。預測報酬率若不到約 0.7%，扣完成本就是虧錢。</p></div>
 <div class="card" style="margin-top:18px" data-only="6"><div class="label">只能使用當時拿得到的資料（示意）：「現在」是 10/15</div>
  <table class="t" style="white-space:nowrap"><tr><th>資料</th><th>可以用嗎</th></tr>
   <tr><td>10/14 以前的股價、成交量</td><td class="good"><b>✓ 可以</b></td></tr>
   <tr><td>第三季財報（9/30 結算，11/14 才公布）</td><td class="bad"><b>✗ 當時還沒公布</b></td></tr>
   <tr><td>10/15 當天的收盤價（要在盤中下單時）</td><td class="bad"><b>✗ 收盤後才知道</b></td></tr></table>
  <p class="small" style="margin-top:6px">回測時誤用這些資料，分數會很漂亮，上線後就失效。</p></div>`,
init(st){const X=d=>30+d*7;const r=rng(11);const P=[];let p=100;for(let d=0;d<=120;d++){p*=1+(r()-.48)*.03;P.push(p)}
 const lo=Math.min(...P),hi=Math.max(...P);const Y=v=>175-(v-lo)/(hi-lo)*130;
 st.querySelector('#px').setAttribute('d',P.map((v,d)=>(d?'L':'M')+X(d)+' '+Y(v).toFixed(1)).join(' '));
 const s=st.querySelector('#snowr');const f=()=>{const n=+s.value;const set=(id,a)=>Object.entries(a).forEach(([k,v])=>st.querySelector('#'+id).setAttribute(k,v));
  set('swin',{x:X(n-60),width:7*60});set('slab',{x:X(n),width:7*5});set('snow',{x1:X(n),x2:X(n)});set('snowt',{x:X(n)});
  set('swint1',{x:X(n-30)});set('swint2',{x:X(n-30)});set('slabt1',{x:X(n)+18});set('slabt2',{x:X(n)+18});
  st.querySelector('#snowo').textContent='第 '+n+' 個交易日';const ret=(P[n+5]/P[n]-1)*100;const up=ret>=0;
  st.querySelector('#slabres').innerHTML=`這一筆訓練資料：輸入 = 第 ${n-60}–${n} 個交易日的股價與成交量；答案 = 5 天後 <b class="${up?'good':'bad'}">${up?'漲':'跌'} ${up?'+':'−'}${Math.abs(ret).toFixed(1)}%</b>。滑動一次就是另一筆資料。`;};
 s.oninput=f;f();}});

L.push({u:'u2',title:'訓練與測試資料須依時間切分',sub:'隨機切分等同以未來資料訓練、再回頭測試過去',
steps:[['隨機切分 ✗','測試資料夾在訓練資料之間，等同使用未來資訊。分數會明顯偏高，往往上線後才發現不準。'],['依時間切分 ✓','以前段訓練，以最後一段測試。'],['滾動式回測・第 1 輪','更嚴謹：訓練至某日、測試下一段。股票回測常用。'],['滾動式回測・第 2 輪','往前推進：訓練期延長，測試下一段。'],['滾動式回測・第 3 輪','重複多次，取平均表現。']],
html:`<div class="row" style="gap:18px;margin-bottom:10px"><span class="pill" style="background:var(--accent-soft)">訓練</span><span class="pill" style="background:var(--warm-soft)">測試</span><span class="pill" style="opacity:.4">未使用</span></div>
 <svg viewBox="0 0 900 120" style="width:100%" id="split"></svg>
 <div class="row" style="justify-content:space-between" ><span class="muted">← 過去</span><span class="muted">現在 →</span></div>
 <div class="card" style="margin-top:14px" id="splitmsg"></div>`,
init(st){const sv=st.querySelector('#split'),N=12;st._step=i=>{let roles=[];
  if(i===0){const t=[2,5,9];roles=[...Array(N)].map((_,k)=>t.includes(k)?'te':'tr')}
  else if(i===1){roles=[...Array(N)].map((_,k)=>k>=9?'te':'tr')}
  else{const e=4+(i-2)*2;roles=[...Array(N)].map((_,k)=>k<e?'tr':k<e+2?'te':'na')}
  sv.innerHTML=roles.map((r,k)=>`<rect x="${k*74+4}" y="20" width="66" height="60" rx="8" fill="${r==='tr'?'var(--accent-soft)':r==='te'?'var(--warm-soft)':'var(--bg)'}" stroke="${r==='te'?'var(--warm)':'var(--line)'}" style="transition:all .4s"/><text x="${k*74+37}" y="55" text-anchor="middle" font-size="13">${k+1} 月</text>`).join('')+
   (i===0?[2,5,9].map(k=>`<text x="${k*74+37}" y="108" text-anchor="middle" font-size="12" fill="var(--red)">用到 ${k+2} 月之後的資料</text>`).join(''):'');
  st.querySelector('#splitmsg').innerHTML=i===0?'<b class="bad">✗ 隨機切分</b>　測試月份前後都有訓練資料，模型「看過未來」。':i===1?'<b class="good">✓ 依時間切分</b>　以前段訓練，以最後一段測試。':`<b class="good">✓ 滾動式回測 第 ${i-1} 輪</b>　訓練至 ${4+(i-2)*2} 月，測試接下來 2 個月，再往前推進。`;};}});

L.push({u:'u2',title:'時間序列另外四個常見問題',sub:'每個問題同時看醫療與股票的例子',
steps:[['① 前視偏誤（look-ahead）','特徵含有當下尚未得知的資訊。醫療：使用事後才產生的檢驗值；股票：以當日收盤價預測當日。'],['② 規律會改變','回測表現良好，上線後失效。醫療：換了監測儀器、照護流程；股票：疫情、升息、政策改變。'],['③ 未與簡單基準比較','「明天與今天相同」往往已不易超越。醫療：直接判斷目前數值是否超標；股票：買進持有，或預測明天＝今天。'],['④ 預測準確不等於實用','仍須評估使用成本。醫療：警報過多造成警報疲勞；股票：扣除手續費、稅、滑價後無獲利。'],['小結','股票另有存活者偏誤（只用目前仍在市場上的股票回測）。分數好得不合理時，應先檢查資料是否洩漏，再評估模型。']],
html:`<div style="margin-bottom:12px">切換例子：<span class="seg" id="dom"><button class="on" data-d="m">醫療</button><button data-d="s">股票</button></span></div>
 <div style="display:grid;grid-template-columns:1fr 1fr;gap:14px">
 ${[['① 前視偏誤（look-ahead）','特徵含有當下尚未得知的資訊','使用事後才產生的檢驗值','以當日收盤價預測當日'],['② 規律會改變','回測表現良好，上線後失效','換了監測儀器、照護流程','疫情、升息、政策改變'],['③ 未與簡單基準比較','「明天與今天相同」往往已不易超越','直接判斷目前數值是否超標','買進持有，或預測明天＝今天'],['④ 預測準確不等於實用','仍須評估使用成本','警報過多，造成警報疲勞','扣除手續費、稅、滑價後無獲利']].map((c,i)=>`<div class="card" data-s="${i}" data-hl="${i}"><h4>${c[0]}</h4><p>${c[1]}</p><div style="margin-top:8px;padding:8px 10px;border-radius:8px;background:var(--bg)"><span class="dm">${ico('hosp')}${c[2]}</span><span class="ds gone">${ico('trend')}${c[3]}</span></div></div>`).join('')}
 </div>
 <div class="card" data-s="4" style="margin-top:14px;background:var(--accent-soft)"><h4>分數好得不合理時，先檢查資料是否洩漏，再評估模型</h4></div>`,
init(st){st.querySelectorAll('#dom button').forEach(b=>b.onclick=()=>{st.querySelectorAll('#dom button').forEach(x=>x.classList.toggle('on',x===b));const s=b.dataset.d==='s';st.querySelectorAll('.dm').forEach(e=>e.classList.toggle('gone',s));st.querySelectorAll('.ds').forEach(e=>e.classList.toggle('gone',!s));});}});

// 使用者 2026-12-08 新增：〈生活應用：流程相同，預測難度不同〉每張卡片裡的示意走勢小圖（0 用電量 1 天氣 2 交通 3 銷售 4 股價）
function spark(k){const r=rng(5+k),N=84,W=160,x=i=>(i*W/(N-1)).toFixed(1);const ys=[];let v=25,extra='';
 for(let i=0;i<N;i++){let y;
  if(k===0)y=25-14*Math.sin(2*Math.PI*i/28)+(r()-.5)*3;
  else if(k===1)y=26-9*Math.sin(i/9)+(r()-.5)*2;
  else if(k===2){const t=i%28;y=42-20*Math.exp(-(((t-7)/2.2)**2))-16*Math.exp(-(((t-20)/2.2)**2))+(r()-.5)*4;if(i>=40&&i<=42)y-=30;}
  else if(k===3){y=34-7*Math.sin(2*Math.PI*i/12)+(r()-.5)*6;if(i>=57&&i<=59)y-=24;}
  else{v+=(r()-.5)*11;v=Math.max(5,Math.min(45,v));y=v;}
  ys.push(Math.max(3,Math.min(47,y)));}
 let n=N;
 if(k===1){n=52;const p0=ys[51];let top='',bot='';for(let i=51;i<N;i++){const w=(i-51)*.55,c=26-9*Math.sin(i/9);top+=`${x(i)},${(c-w).toFixed(1)} `;bot=`${x(i)},${(c+w).toFixed(1)} `+bot;}
  extra=`<polygon points="${top}${bot}" fill="var(--blue)" opacity=".18"/><polyline points="${ys.slice(51).map((y,j)=>`${x(51+j)},${(26-9*Math.sin((51+j)/9)).toFixed(1)}`).join(' ')}" fill="none" stroke="var(--blue)" stroke-width="1.5" stroke-dasharray="3 2"/><text x="${W}" y="9" font-size="9" text-anchor="end" fill="var(--blue)">越遠越不準</text>`;}
 if(k===2)extra=`<circle cx="${x(41)}" cy="${ys[41].toFixed(1)}" r="5" fill="none" stroke="var(--red)" stroke-width="1.5"/><text x="${(+x(41)+8).toFixed(1)}" y="${(ys[41]+3).toFixed(1)}" font-size="9" fill="var(--red)">事故</text>`;
 if(k===3)extra=`<circle cx="${x(58)}" cy="${ys[58].toFixed(1)}" r="5" fill="none" stroke="var(--red)" stroke-width="1.5"/><text x="${(+x(58)+8).toFixed(1)}" y="${(ys[58]+3).toFixed(1)}" font-size="9" fill="var(--red)">促銷</text>`;
 return `<svg viewBox="0 0 ${W} 50" style="width:100%;margin:6px 0"><polyline points="${ys.slice(0,n).map((y,i)=>`${x(i)},${y.toFixed(1)}`).join(' ')}" fill="none" stroke="var(--ink)" stroke-width="1.5"/>${extra}</svg>`;}
L.push({u:'u2',title:'生活應用：流程相同，預測難度不同',sub:'收集、清理、切時間窗、標記、依時間切分、上線',
steps:[['規律明顯 → 容易預測','用電量（日、週規律明顯）、天氣預報（短期準確，越遠誤差越大）有物理規律。'],['中間地帶','交通流量（尖峰時段固定，事故難以預測）、銷售量（受促銷、節日影響）。'],['股價：預測難度最高','雜訊遠大於規律；規律一經發現即被市場消化；政策、利率、突發事件會改變規律。'],['小結','先以簡單基準測試，確認資料中是否存在可預測的訊號。']],
html:`<svg viewBox="0 0 900 50" style="width:100%"><defs><linearGradient id="gpr"><stop offset="0" stop-color="var(--ok)"/><stop offset="1" stop-color="var(--red)"/></linearGradient></defs><rect x="0" y="16" width="900" height="10" rx="5" fill="url(#gpr)"/><text x="0" y="46" font-size="12" fill="var(--muted)">規律明顯，容易預測</text><text x="900" y="46" font-size="12" text-anchor="end" fill="var(--muted)">雜訊多，不易預測</text></svg>
 <div class="small muted" style="margin-top:4px">每張卡片裡的小圖是示意的資料走勢：越往右，重複的規律越少、隨機的起伏越多</div>
 <div style="display:grid;grid-template-columns:repeat(5,1fr);gap:10px;margin-top:10px">
  ${[[ico('bolt')+'用電量','日、週規律明顯',0],[ico('sun')+'天氣預報','短期準確，越遠誤差越大',0],[ico('car')+'交通流量','尖峰時段固定，事故難以預測',1],[ico('cart')+'銷售量','受促銷、節日影響',1],[ico('trend')+'股價、匯率','預測難度最高',2]].map((a,i)=>`<div class="card" data-s="${a[2]}" data-hl="${a[2]}"><h4>${a[0]}</h4>${spark(i)}<p>${a[1]}</p></div>`).join('')}
 </div>
 <div data-s="2" style="margin-top:16px"><div class="label" style="font-size:13.5px">為什麼股價、匯率最難預測？三個原因</div>
 <div class="row">${[['訊號很弱','雜訊遠大於規律：每天的漲跌大多是隨機起伏，真正能預測的部分很少'],['對手很多','規律一經發現即被市場消化：大家都在找規律，有人發現後一買一賣，規律就被抵銷了'],['規律會改變','政策、利率、突發事件一來，過去有效的規律可能就不再適用']].map((x,i)=>`<div class="card grow"><span class="n pill">${i+1}</span><h4>${x[0]}</h4><p>${x[1]}</p></div>`).join('')}</div></div>`});

/* ---------- 03 電腦視覺 ---------- */
L.push({u:'u3',title:'同一張胸部 X 光的三種任務',sub:'同一張影像，提問方式不同即為不同任務',
steps:[['分類：這張是什麼？','整張圖一個答案，例如正常或肺炎。代表模型 ResNet、EfficientNet、ViT。'],['偵測：目標在哪裡？','以框標出位置，例如病灶位置。代表模型 YOLO、Faster R-CNN。'],['分割：每個像素屬於哪一類？','圈出完整輪廓，例如肺和心臟。代表模型 U-Net、TransUNet。心胸比專案採用分割。'],['與上一單元的差別','特徵不需由人設計，模型從像素中自行學習。圖為示意繪製，標籤、框與數字皆為說明用途。']],
html:`<div class="row">
 <div style="width:42%">
  <svg class="illu" viewBox="0 0 320 300">${chest()}
   <g data-only="0,3"><rect x="5" y="5" width="310" height="290" rx="12" fill="none" stroke="var(--warm)" stroke-width="2.5"/><line x1="10" y1="12" x2="310" y2="12" stroke="var(--warm)" stroke-width="1.5" opacity=".6" class="scanl" style="--scan:276px"/>${tag(16,16,'正常　97%')}}</g>
   <g data-only="1"><circle cx="212" cy="128" r="7" fill="var(--muted)" opacity=".55"/><rect x="192" y="108" width="40" height="40" rx="4" fill="none" stroke="var(--yellow)" stroke-width="2.5" stroke-dasharray="6 3" class="blink"/>${tag(186,78,'結節 0.82','var(--yellow)',92)}${tag(172,262,'框出位置＋信心分數','var(--ink)',128)}</g>
   <g data-only="2"><path d="${LUNG_R}" fill="var(--blue)" fill-opacity=".28" stroke="var(--blue)" stroke-width="2" class="drawn"/><path d="${LUNG_L}" fill="var(--blue)" fill-opacity=".28" stroke="var(--blue)" stroke-width="2" class="drawn"/><path d="${HEART}" fill="var(--red)" fill-opacity=".3" stroke="var(--red)" stroke-width="2" class="drawn"/>${tag(84,120,'肺','var(--blue)',36)}${tag(214,110,'肺','var(--blue)',36)}${tag(152,262,'心臟','var(--red)',52)}</g>
  </svg>
 </div>
 <div class="col grow">
  ${[['分類','這張是什麼？','整張圖一個答案，例如正常或肺炎','ResNet、EfficientNet、ViT'],['偵測','目標在哪裡？','以框標出位置，例如病灶位置','YOLO、Faster R-CNN'],['分割','每個像素屬於哪一類？','圈出完整輪廓，例如肺和心臟','U-Net、TransUNet']].map((c,i)=>`<div class="card" data-hl="${i}" data-s="${i}"><h4>${c[0]}｜${c[1]}</h4><p>${c[2]}</p><p class="small">代表模型　${c[3]}</p></div>`).join('')}
  <div class="card" data-s="3" style="background:var(--accent-soft)"><h4>特徵不需由人設計</h4><p>模型從像素中自行學習（對照單元 01 由人設計 BMI 等特徵）</p></div>
 </div></div>`});

L.push({u:'u3',title:'醫療案例：兒童心胸比',sub:'輸入兒童胸部 X 光，模型圈出肺與心臟，再計算心胸比',tag:'團隊專案',team:1,
steps:[['1 整理資料','整理原始影像，上傳標註平台。（圖為示意繪製）'],['2 標註','人工圈出肺和心臟作為答案。'],['3 訓練模型','訓練模型自動圈出肺和心臟（藍＝肺，紅＝心臟）。'],['4 量測','量出心臟寬和胸腔寬，算心胸比。拖曳右邊滑桿試算（數值為示意）。'],['5 評估','以固定的測試集與醫師比對。'],['6 交付','封裝為 AI 後端的 API 服務，於醫院安裝，由系統後端呼叫。小結：最耗時的不是模型訓練，而是前兩步的資料整理與標註。'],['生活應用','對應上一課的三種任務。']],
html:`${pipe([['整理資料','上傳標註平台'],['標註','人工圈出肺和心臟',{key:1}],['訓練模型','自動圈出肺和心臟'],['量測','心臟寬 ÷ 胸腔寬'],['評估','固定測試集與醫師比對'],['交付','AI 後端 API，醫院安裝']],6,0)}
 <div class="row" style="margin-top:18px">
  <div style="width:340px;flex:none"><svg class="illu" viewBox="0 0 320 300" id="ctrsvg">${chest(1)}
   <g data-only="1"><path d="${LUNG_R}" fill="none" stroke="var(--warm)" stroke-width="2.2" class="drawn"/><path d="${LUNG_L}" fill="none" stroke="var(--warm)" stroke-width="2.2" class="drawn"/><ellipse cx="176" cy="214" rx="50" ry="38" fill="none" stroke="var(--warm)" stroke-width="2.2" class="drawn"/><circle r="4" fill="var(--warm)"><animateMotion dur="2.4s" repeatCount="indefinite" path="${LUNG_R}"/></circle>${tag(96,16,'人工標註（答案）','var(--warm)',128)}</g>
   <g data-s="2" class="seg2"><path d="${LUNG_R}" fill="var(--blue)" fill-opacity=".25" stroke="var(--blue)" stroke-width="1.6"/><path d="${LUNG_L}" fill="var(--blue)" fill-opacity=".25" stroke="var(--blue)" stroke-width="1.6"/><ellipse id="cth" cx="176" cy="214" rx="50" ry="38" fill="var(--red)" fill-opacity=".3" stroke="var(--red)" stroke-width="1.6"/></g>
   <g data-s="3"><line x1="160" y1="40" x2="160" y2="292" stroke="var(--ink)" stroke-dasharray="5 4"/><path id="l_a" stroke="var(--yellow)" stroke-width="3" fill="none"/><path id="l_b" stroke="var(--yellow)" stroke-width="3" fill="none"/><path id="l_w" stroke="#3aa0e0" stroke-width="3" fill="none"/></g>
   <g data-only="0">${tag(110,16,'原始影像','var(--muted)',100)}</g>
  </svg></div>
  <div class="col grow">
   <div class="card" data-only="0,1,2"><h4>為什麼前兩步最耗時</h4><p>每張影像都要有人仔細圈出肺和心臟；模型品質由這些「答案」決定。</p></div>
   <div class="card" data-only="3,4,5"><div class="label">心胸比試算（示意）</div>
    <div class="slider"><span style="width:120px"><svg width="22" height="8"><line x1="0" y1="4" x2="22" y2="4" stroke="var(--yellow)" stroke-width="3"/></svg> 心臟右緣寬</span><input type="range" min="20" max="56" value="34" id="ca"><output id="cao"></output></div>
    <div class="slider"><span style="width:120px"><svg width="22" height="8"><line x1="0" y1="4" x2="22" y2="4" stroke="var(--yellow)" stroke-width="3"/></svg> 心臟左緣寬</span><input type="range" min="40" max="90" value="66" id="cb"><output id="cbo"></output></div>
    <div class="slider"><span style="width:120px"><svg width="22" height="8"><line x1="0" y1="4" x2="22" y2="4" stroke="#3aa0e0" stroke-width="3"/></svg> 胸腔寬</span><input type="range" min="170" max="230" value="204" id="cw"><output id="cwo"></output></div>
    <div class="big" id="ctr" style="margin-top:8px"></div><div class="small muted">心胸比 =（右緣寬＋左緣寬）÷ 胸腔寬，從中線（虛線）往兩側量。拖曳時左圖的心臟會跟著變大變小。</div></div>
   <div data-only="6">${apps([['自駕車道路辨識','分割：路、車、行人'],['手機人臉解鎖','分類：是否為本人'],['工廠瑕疵檢測','偵測：瑕疵在哪裡'],['相簿人物辨識','偵測＋分類']])}</div>
  </div></div>`,
init(st){const g=id=>st.querySelector('#'+id);const f=()=>{const a=+g('ca').value,b=+g('cb').value,W=+g('cw').value;['ca','cb','cw'].forEach(k=>g(k+'o').textContent=g(k).value);
  g('cth').setAttribute('cx',160+(b-a)/2);g('cth').setAttribute('rx',(a+b)/2);
  const seg=(x1,x2,y)=>`M${x1} ${y}H${x2}M${x1} ${y-7}v14M${x2} ${y-7}v14`;
  g('l_a').setAttribute('d',seg(160-a,160,202));g('l_b').setAttribute('d',seg(160,160+b,228));g('l_w').setAttribute('d',seg(160-W/2,160+W/2,268));
  g('ctr').textContent='心胸比 = ('+a+' + '+b+') ÷ '+W+' = '+((a+b)/W).toFixed(2)};['ca','cb','cw'].forEach(k=>g(k).oninput=f);f();}});

/* ---------- 04 LLM ---------- */
const NEXT={'':[['甜',46],['油',21],['鹽',14],['辣',11],['其他',8]],
 '甜':[['食',52],['點',27],['的',13],['。',8]],'油':[['炸',48],['膩',22],['的',18],['。',12]],'鹽':[['分',55],['巴',15],['的',18],['。',12]],'辣':[['的',40],['椒',30],['。',20],['味',10]],'其他':[['。',100]]};
L.push({u:'u4',title:'LLM 的運作方式：持續預測下一個字',sub:'以預測下一個字產生文字',
steps:[['Token','模型讀寫的最小單位。計費與長度上限皆以此計算。'],['從字到機率：模型裡發生什麼事','輸入先切成 token、換成編號，再查表變成一串數字（embedding）；經過多層計算時，每個字會參考前面的字；最後算出每個候選字的機率，選一個接到句尾。按「播放」再看一次（編號與數字皆為示意）。'],['下一個字的機率','模型依據前文，計算下一個字的機率（示意）。'],['接上、重複','選出一個字接上，成為「…少吃甜」，再預測下一個字，如此重複。按「產生下一個字」試試。'],['Temperature','設為 0 時每次選機率最高的字，相同輸入得到相同輸出；調高就會偶爾選到機率較低的字。調整滑桿後多按幾次「重來」比較。'],['Context window','單次可讀取的長度上限。長文件須分段處理。'],['小結','模型並非查詢資料庫，而是計算最可能的下一個字，因此語句通順但不保證正確。']],
html:`<div class="label">輸入</div><div id="toks"></div>
 <div class="card" style="margin-top:14px" data-only="1"><div class="row" style="justify-content:space-between;align-items:center"><div class="label" style="margin:0">從輸入到下一個字（示意）：模型裡依序發生的事</div><button class="btn pri" id="plgo">播放</button></div>
  <div style="display:grid;grid-template-columns:auto auto 1.3fr 1.3fr 1.2fr;gap:6px 16px;margin-top:10px;align-items:center">
   ${['① 切成 token','② 換成編號','③ 查表變成一串數字（embedding）','④ 多層計算：參考前面的字','⑤ 算出下一個字的機率'].map((h,k)=>`<div class="small" data-pl="${k}" style="font-weight:700">${h}</div>`).join('')}
   ${[['糖尿病',48213],['病人',9137],['應該',2210],['少',581],['吃',1342]].map((t,j)=>{const r=rng(31+j);return `<span class="chip" data-pl="0" style="margin:0;font-size:15px">${t[0]}</span><span data-pl="1" style="font-family:monospace">${t[1]}</span><span data-pl="2" style="display:flex;gap:2px">${Array.from({length:10},()=>{const v=r()*2-1;return `<i style="display:inline-block;width:14px;height:18px;border-radius:3px;background:var(${v>0?'--blue':'--red'});opacity:${(.15+Math.abs(v)*.85).toFixed(2)}"></i>`}).join('')}</span>`}).join('')}
   <div data-pl="3" style="grid-column:4;grid-row:2 / span 5;align-self:stretch;border:1px solid var(--line);border-radius:8px;padding:8px 10px;background:var(--panel)"><div class="small" style="margin-bottom:4px">疊很多層（數十層），每層都讓每個字參考前面的字。要猜「吃」後面，最參考：</div>
    ${[['少',90],['糖尿病',72],['吃',58],['應該',30],['病人',22]].map(x=>`<div class="row" style="align-items:center;gap:8px;margin:3px 0"><span class="small" style="width:44px">${x[0]}</span><div class="bar grow"><i style="width:${x[1]}%"></i></div></div>`).join('')}</div>
   <div data-pl="4" style="grid-column:5;grid-row:2 / span 5;align-self:stretch">${NEXT[''].map(x=>`<div class="row" style="align-items:center;gap:8px;margin:5px 0"><span style="width:34px;font-size:17px;text-align:center">${x[0]}</span><div class="bar grow"><i style="width:${x[1]}%"></i></div><span class="small" style="width:34px">${x[1]}%</span></div>`).join('')}</div>
  </div>
  <div class="small muted" style="margin-top:6px">③ 只畫 10 格示意；實際每個 token 會變成上千個數字，意思相近的字，數字也相近（RAG 單元會再用到）。</div>
  <div id="plres" data-pl="5" style="margin-top:8px"></div>
 </div>
 <div class="row" style="margin-top:18px" data-only="0,2,3,4,5,6">
  <div class="card grow" data-s="2"><div class="label">下一個字的機率（示意）</div><div id="probs"></div>
   <div class="row" style="margin-top:12px;gap:8px" data-s="3"><button class="btn pri" id="gen">產生下一個字</button><button class="btn" id="rst">重來</button></div></div>
  <div class="col" style="width:330px">
   <div class="card" data-hl="0"><h4># Token</h4><p>模型讀寫的最小單位。計費與長度上限皆以此計算。</p></div>
   <div class="card" data-s="4" data-hl="4"><h4>Temperature</h4><div class="slider"><input type="range" min="0" max="1.5" step=".1" value="0" id="temp"><output id="tempo"></output></div><p>0：每次選機率最高的字</p></div>
   <div class="card" data-s="5" data-hl="5"><h4>Context window</h4><p>單次可讀取的長度上限。長文件須分段處理。</p></div>
  </div></div>`,
init(st){
 // 使用者 2026-12-08 新增：「從字到機率」那步的動畫，依序亮起 ①～⑤ 再顯示選出的字
 let plT=[];const plSet=k=>st.querySelectorAll('[data-pl]').forEach(e=>{e.style.transition='opacity .4s';e.style.opacity=+e.dataset.pl<=k?1:.12});
 const play=()=>{plT.forEach(clearTimeout);plT=[];plSet(-1);st.querySelector('#plres').innerHTML='';
  for(let k=0;k<=5;k++)plT.push(setTimeout(()=>{plSet(k);if(k===5)st.querySelector('#plres').innerHTML='→ 選出機率最高的 <span class="chip new">甜</span>，接到句尾變成「糖尿病病人應該少吃甜」，再整個重跑一次，預測下一個字。';},400+k*900));};
 st.querySelector('#plgo').onclick=play;st._step=i=>{if(i===1)play();};
 let seq=[];const base=['糖尿病','病人','應該','少','吃'];const T=st.querySelector('#temp');
 const dist=()=>seq.length===0?NEXT['']:seq.length===1?NEXT[seq[0]]:null;
 const render=()=>{st.querySelector('#toks').innerHTML=base.map(t=>`<span class="chip">${t}</span>`).join('')+seq.map(t=>`<span class="chip new">${t}</span>`).join('')+(seq.length<2?'<span class="chip" style="border-style:dashed;color:var(--muted)">？</span>':'');
  const d=dist();st.querySelector('#probs').innerHTML=d?d.map(x=>`<div class="row" style="align-items:center;gap:10px;margin:5px 0"><span style="width:44px;font-size:18px;text-align:center">${x[0]}</span><div class="bar grow" style="height:14px"><i style="width:${x[1]}%"></i></div><span style="width:40px" class="small">${x[1]}%</span></div>`).join(''):'<p class="muted">（示意只到這裡。真實模型會一直重複到產生結束符號。）</p>';
  st.querySelector('#gen').disabled=!d;st.querySelector('#tempo').textContent=(+T.value).toFixed(1);};
 st.querySelector('#gen').onclick=()=>{const d=dist();if(!d)return;const t=+T.value;let pick;
  if(t===0)pick=d[0][0];else{const w=d.map(x=>Math.pow(x[1],1/t));const s=w.reduce((a,b)=>a+b);let r=Math.random()*s;pick=d[d.length-1][0];for(let i=0;i<d.length;i++){r-=w[i];if(r<=0){pick=d[i][0];break}}}
  seq.push(pick);render();};
 st.querySelector('#rst').onclick=()=>{seq=[];render()};T.oninput=render;render();}});

L.push({u:'u4',title:'醫療案例：衛教摘要',sub:'輸入：護理人員上傳的衛教 PDF（可能是掃描檔）→ 輸出：50～100 字摘要，推播給病人',tag:'團隊專案',team:1,
steps:[['1 上傳 PDF','護理人員上傳衛教單張，平台指定字數。'],['2 擷取文字','一般 PDF 直接讀取；掃描檔使用 OCR。'],['3 清理','去除頁首、頁尾、表格雜訊。'],['4 相關性檢查','先比對關鍵字，沒比對到再由模型判斷。（以程式補強小模型）'],['5 地端模型摘要','gemma 跑在院內機器。醫院資料不可離開院內，因此採用地端小模型。'],['6 數字檢查','出現原文沒有的數字即攔截。右邊示範：摘要中的「3 次」原文找不到。（以程式補強小模型）'],['7 AI 後端的非同步 API','系統後端送出請求後，AI 後端先回傳工作編號；摘要完成後，系統後端再用編號查詢結果。'],['8 上線','小模型只用 2.9GB 顯示記憶體，一般顯示卡就跑得動。小結：模型只是第 5 步，其餘步驟皆是為了確保結果可靠。']],
html:`${pipe([['上傳 PDF','平台指定字數'],['擷取文字','掃描檔使用 OCR'],['清理','頁首、頁尾、表格雜訊'],['相關性檢查','關鍵字→模型是非題',{key:1}],['地端模型摘要','gemma'],['數字檢查','原文沒有的數字即攔截',{key:1}],['AI 後端非同步 API','先回工作編號'],['上線','小模型，2.9GB 顯示記憶體']],4,0)}
 <div class="row" style="margin-top:16px">
  <div class="term grow" data-only="0,1,2,3,4"><span class="c"># 原文（擷取＋清理後，節錄示意）</span>
糖尿病病人飲食原則：水果每天 2 份，一份約一個拳頭大。
<span class="r">[頁首] ○○醫院 護理部 衛教單張 第 1 頁</span>
避免含糖飲料；主食要定量…
<span class="c"># 步驟 3 會去掉紅色那行雜訊</span></div>
  <div class="card grow" data-only="5,6,7"><div class="label">數字檢查（示意）</div>
   <p style="color:var(--ink);font-size:14.5px">摘要：糖尿病病人水果每天 <mark>2</mark> 份，每份約一個拳頭大；每天量血糖 <mark style="background:var(--red-soft);color:var(--red)">3</mark> 次。</p>
   <p class="small" style="margin-top:8px">原文中的數字：{ 2, 1 }　→　<b class="bad">「3」不在原文，攔截並重新產生</b></p></div>
  <div class="card" style="width:300px" data-s="4"><h4>為什麼用地端小模型？</h4><p>醫院資料不可離開院內。代價是能力較弱，須由程式補強（虛線框的 4、6）。</p></div>
 </div>`});

L.push({u:'u4',title:'小模型的弱點須由程式補強',sub:'三個例子皆為衛教摘要專案實際遇到的情況',tag:'團隊專案',team:1,
steps:[['產生原文沒有的數字','例如原文未提及的劑量、天數 → 程式比對數字：摘要中的每個數字須能在原文找到，否則攔截。'],['未依 prompt 指示','要求「無關時回覆無相關內容」，仍輸出一段摘要 → 改由程式先判斷：先比對關鍵字；沒比對到時，再請模型回答是非題。'],['模擬資料測不出問題','自行編寫的測試文件過於單純 → 用真實 PDF 測試，才發現空白摘要、特殊字元、小圖示干擾 OCR。'],['地端 vs 雲端','地端：資料不出院，能力較弱、須程式補強，購置顯示卡、自行維護。雲端 API：能力強，資料須傳送至外部，依用量計費、供應商負責。先確認資料能否離開機構。'],['生活應用','共同點是讀取一段文字、產生一段文字。']],
html:`<div class="col" data-only="0,1,2">
 ${[['產生原文沒有的數字','例如原文未提及的劑量、天數','程式比對數字','摘要中的每個數字須能在原文找到，否則攔截'],['未依 prompt 指示','要求「無關時回覆無相關內容」，仍輸出一段摘要','改由程式先判斷','先比對關鍵字；沒比對到時，再請模型回答是非題'],['模擬資料測不出問題','自行編寫的測試文件過於單純','用真實 PDF 測試','才發現空白摘要、特殊字元、小圖示干擾 OCR']].map((r,i)=>`<div class="row" data-s="${i}" style="align-items:center"><div class="card grow" style="background:var(--red-soft)"><h4>${ico('alert','var(--red)')}${r[0]}</h4><p>${r[1]}</p></div><span class="big muted">→</span><div class="card grow" style="background:var(--ok-soft)"><h4>${ico('check','var(--ok)')}${r[2]}</h4><p>${r[3]}</p></div></div>`).join('')}
 <div class="small muted">重要的檢查應寫在程式中，而非只寫在 prompt。</div></div>
 <div data-only="3,4"><table class="t" style="font-size:14.5px"><tr><th></th><th>${ico('server')}地端模型<div class="small">團隊案例：衛教摘要</div></th><th>${ico('cloud')}雲端 API<div class="small">團隊案例：Slim Now、888</div></th></tr>
  <tr><td><b>資料</b></td><td class="good">不出院</td><td class="bad">須傳送至外部</td></tr><tr><td><b>能力</b></td><td>較弱，須由程式補強</td><td>強</td></tr>
  <tr><td><b>成本</b></td><td>購置顯示卡，用量不另計費</td><td>依用量計費</td></tr><tr><td><b>維運</b></td><td>自行維護機器</td><td>供應商負責</td></tr></table>
  <p class="small" style="margin-top:10px">醫院資料採地端；不含個資且需要較高準確度的任務採雲端。</p>
  <div data-s="4" style="margin-top:12px">${apps([['聊天問答','通用助理'],['翻譯','譯文語意通順'],['會議摘要','與衛教摘要同類'],['信件潤稿','調整語氣與格式'],['程式撰寫','自動完成與說明']])}</div></div>`});

/* ---------- 05 多模態 ---------- */
L.push({u:'u5',title:'醫療案例：Slim Now 食物熱量估算',sub:'一張照片依序經過三個模型，最後由程式檢查',tag:'團隊專案',team:1,
steps:[['使用者拍攝的照片','也可改為輸入文字，或拍攝包裝上的營養標示。（圖為示意繪製）'],['1 是否為食物？','CLIP 把食物影像和「食物」「風景」「人物」等幾個詞都轉成數字，看影像最接近哪一個 → 最接近「食物」，判定是食物。（2021 年 CLIP 讓圖片與文字可以互相比對）'],['2 菜名與份量？','Qwen3-VL（地端）辨識菜名和份量 → 日式炸豬排。'],['3 熱量與營養素？','Claude（雲端）估熱量和三大營養素 → 552 大卡。'],['4 程式檢查','單位或格式不符即回傳錯誤碼 → 通過。'],['結果對照','11/03 實測：AI 估算 552 大卡，營養師標示 561 大卡，相差 9 大卡（1.6%）。小結：每個模型只負責最擅長的部分，最後一律由程式檢查。']],
html:`<div class="row">
 <div style="width:320px;flex:none"><svg class="illu" viewBox="0 0 320 240">${plate()}
   <g data-only="0">${tag(104,30,'使用者拍攝的照片','var(--muted)',112)}</g>
   <g data-s="1"><path d="M14 40V14h26M280 14h26v26M306 200v26h-26M40 226H14v-26" fill="none" stroke="var(--warm)" stroke-width="3"/><line x1="18" y1="20" x2="302" y2="20" stroke="var(--warm)" opacity=".5" class="scanl" style="--scan:196px"/></g>
   <g data-s="1" data-only="1">${tag(116,30,'食物？是','var(--warm)',88)}</g>
   <g data-s="2"><path d="M160 110 L150 54" stroke="var(--accent)" stroke-dasharray="2 3"/><circle cx="160" cy="110" r="4" fill="var(--accent)"/>${tag(88,30,'日式炸豬排・1 份','var(--accent)',130)}</g>
   <g data-s="3">${tag(18,200,'552 大卡','var(--warm)',90)}</g>
   <g data-s="4"><circle cx="286" cy="210" r="16" fill="var(--ok)"/><path d="M278 210l6 6 10-12" stroke="#fff" stroke-width="3" fill="none"/></g>
  </svg><div class="card" style="margin-top:12px;text-align:center" data-s="5"><div class="label">11/03 實測</div><div class="small">AI 估算</div><div class="big">552 大卡</div><div class="small" style="margin-top:8px">營養師標示</div><div class="big">561 大卡</div><div class="good" style="margin-top:8px;font-weight:700">相差 9 大卡（1.6%）</div></div></div>
 <div class="col grow">
  ${[['是否為食物？','CLIP','影像和「食物」「風景」「人物」等詞比，看最接近哪個','是食物'],['菜名與份量為何？','Qwen3-VL・地端','辨識菜名和份量','日式炸豬排'],['熱量與營養素為何？','Claude・雲端','估熱量和三大營養素','552 大卡'],['程式檢查','程式','單位或格式不符即回傳錯誤碼','通過']].map((r,i)=>`<div class="row" style="align-items:center" data-s="${i+1}"><div class="pnode grow" data-hl="${i+1}"><span class="n">${i+1}</span><b>${r[0]}</b><p><span class="k">${r[1]}</span>　${r[2]}</p></div><span class="muted">→</span><div class="card" style="width:120px;text-align:center;font-weight:700">${r[3]}</div></div>`).join('')}
 </div>
 </div>`});

L.push({u:'u5',title:'營養標示辨識：從照片到結構化資料',sub:'同樣是多模態：讀圖片裡的表格，轉成程式可以直接使用的資料',tag:'團隊專案',team:1,
steps:[['營養標示辨識','拍攝包裝上的營養標示，辨識每份的熱量與營養素，轉為 App 可直接使用的資料。支援中、英、日文標示；可處理欄位錯位的照片。'],['逐欄位轉為結構化資料','標示上每一列對應到一個欄位，數字照抄、單位統一。（欄位名稱為示意）']],
html:` <div>
  <svg class="illu" viewBox="0 0 700 300">
   <rect x="20" y="10" width="260" height="280" rx="10" fill="var(--bg)" stroke="var(--muted)"/>
   <text x="150" y="40" text-anchor="middle" font-size="17" font-weight="700" fill="var(--ink)">營養標示</text>
   <line x1="20" y1="54" x2="280" y2="54" stroke="var(--muted)"/>
   <text x="34" y="76" font-size="13" fill="var(--muted)">每一份量 100 公克</text><text x="266" y="76" font-size="13" text-anchor="end" fill="var(--muted)">每份</text>
   <line x1="20" y1="88" x2="280" y2="88" stroke="var(--muted)" stroke-width="2"/>
   ${[['熱量','112.1 大卡','calories_kcal','112.1'],['蛋白質','22.1 公克','protein_g','22.1'],['脂肪','1.7 公克','fat_g','1.7'],['碳水化合物','2.1 公克','carbs_g','2.1'],['鈉','561 毫克','sodium_mg','561']].map((r,i)=>`<text x="34" y="${120+i*36}" font-size="15" fill="var(--ink)">${r[0]}</text><text x="266" y="${120+i*36}" font-size="15" text-anchor="end" fill="var(--ink)" font-weight="700">${r[1]}</text><line x1="30" y1="${132+i*36}" x2="270" y2="${132+i*36}" stroke="var(--line)"/>`).join('')}
   <line x1="26" y1="96" x2="274" y2="96" stroke="var(--warm)" stroke-width="2" opacity=".6" class="scanl" style="--scan:186px" data-only="0"/>
   <g data-s="1">
    <rect x="410" y="80" width="270" height="200" rx="10" fill="var(--code)"/>
    ${[['熱量','112.1 大卡','calories_kcal','112.1'],['蛋白質','22.1 公克','protein_g','22.1'],['脂肪','1.7 公克','fat_g','1.7'],['碳水化合物','2.1 公克','carbs_g','2.1'],['鈉','561 毫克','sodium_mg','561']].map((r,i)=>`<path d="M282 ${116+i*36} C340 ${116+i*36} 360 ${116+i*36} 418 ${116+i*36}" fill="none" stroke="var(--warm)" stroke-dasharray="3 4"/><circle cx="282" cy="${116+i*36}" r="3.5" fill="var(--warm)"/><circle cx="418" cy="${116+i*36}" r="3.5" fill="var(--warm)"/><text x="430" y="${121+i*36}" font-size="14" font-family="ui-monospace,Consolas,monospace" fill="#8ab4f8">"${r[2]}"<tspan fill="#d7dce6">: </tspan><tspan fill="#f0c674">${r[3]}</tspan></text>`).join('')}
   </g>
  </svg>
  <div class="row" style="margin-top:12px"><div class="card grow">${ico('globe')}支援中、英、日文標示</div><div class="card grow">${ico('table')}可處理欄位錯位的照片</div></div>
 </div>`});

L.push({u:'u5',title:'錯誤常發生在模型與程式的銜接處',sub:'原因並非模型能力不足，而是模型與程式之間的規格不一致',tag:'團隊專案',team:1,
steps:[['營養素少算 4～9 倍','模型約三分之一以「克」回答，程式卻以「大卡」換算。切換「修正前／修正後」看差異。'],['PNG 照片必定失敗','前處理只支援 JPG，但 App 的截圖都是 PNG。'],['「10 個鍋貼」被改為 1 顆','份量被更動，613 大卡變為 61 大卡；200 張裡有 46 張受影響。'],['非食物照片也回傳熱量','缺少第一關判斷，風景照也得到熱量結果。'],['小結與生活應用','模型的輸出應視為外部輸入，同樣需要驗證。生活應用：Google Lens、拍照翻譯、視障輔助、拍發票記帳。']],
html:`<div class="row">
 <div class="card grow" data-only="0"><div style="color:var(--warm);font-weight:700;font-size:14px;margin-bottom:6px">要注意：單位</div><div class="label">互動：模型說這份餐點有蛋白質 30 克、脂肪 18 克，程式算出來是多少？　<span class="seg" id="fix"><button class="on" data-f="0">修正前</button><button data-f="1">修正後</button></span></div>
  <div class="row" style="align-items:center;margin-top:10px"><div class="term grow">模型回傳：
{ <span class="b">"protein"</span>: <span class="y">30</span>, <span class="b">"fat"</span>: <span class="y">18</span>, <span class="b">"unit"</span>: <span class="g">"g"</span> }</div><span class="big muted">→</span>
  <div class="term grow" id="fixout"></div></div>
  <p class="small" id="fixmsg" style="margin-top:10px"></p>
  <p class="small muted" style="margin-top:4px">背景：程式原本以為模型給的是「熱量（大卡）」，所以照「蛋白質 1 克＝4 大卡、脂肪 1 克＝9 大卡」除回克數。模型其實已經給了克數，再除一次就少算了。</p></div>
 <div class="col grow" data-only="1,2,3,4">
  ${[['營養素少算 4～9 倍','模型約三分之一以「克」回答，程式卻以「大卡」換算','單位'],['PNG 照片必定失敗','前處理只支援 JPG，但 App 的截圖都是 PNG','檔案格式'],['「10 個鍋貼」被改為 1 顆','613 大卡變為 61 大卡；200 張裡有 46 張受影響','數量／份量'],['非食物照片也回傳熱量','缺少第一關判斷，風景照也得到熱量結果','輸入沒先確認']].map((b,i)=>`<div class="card" data-hl="${i}" ${i?`data-s="${i}"`:''}><div style="color:var(--warm);font-weight:700;font-size:14px;margin-bottom:4px">要注意：${b[2]}</div><h4>${ico('bug','var(--red)')}${b[0]}</h4><p>${b[1]}</p></div>`).join('')}
 </div></div>
 <div data-only="4" style="margin-top:14px">${apps([['Google Lens','拍照搜尋'],['拍照翻譯','菜單、路標'],['視障輔助','描述眼前的畫面'],['拍發票記帳','辨識發票金額']])}</div>`,
init(st){const f=v=>{st.querySelectorAll('#fix button').forEach(b=>b.classList.toggle('on',b.dataset.f==v));
 st.querySelector('#fixout').innerHTML=v=='0'?'程式（沒看 unit，以為是大卡）：\n蛋白質 = 30 大卡 ÷ 4 = <span class="r">7.5 克</span>\n脂肪 　= 18 大卡 ÷ 9 = <span class="r">2 克</span>':'程式（先檢查 unit，是 g 就不換算）：\n蛋白質 = <span class="g">30 克</span>\n脂肪 　= <span class="g">18 克</span>';
 st.querySelector('#fixmsg').innerHTML=v=='0'?'<b class="bad">蛋白質少算 4 倍、脂肪少算 9 倍</b>，而且回傳「成功」，沒人發現。':'<b class="good">訂好單位規格並由程式驗證</b>，不符就回傳錯誤碼。';};
 st.querySelectorAll('#fix button').forEach(b=>b.onclick=()=>f(b.dataset.f));f('0');}});

/* ---------- 06 RAG ---------- */
L.push({u:'u6',title:'為什麼需要 RAG',sub:'RAG ＝ 檢索 Retrieval（先查詢資料）＋ 增強 Augmented（提供給模型）＋ 生成 Generation（再產生回答）',
steps:[['只靠模型 vs 加上 RAG','只靠模型：僅能依既有的知識回答。加上 RAG：先檢索相關內容，再依內容回答。'],['缺乏院內知識 → 不用重新訓練','模型未讀過院內衛教單張與作業規範；RAG 在文件更新時只需重建索引。'],['知識會過時 → 可以附出處','指引改版後，模型仍停留在舊版；RAG 讓醫護人員可回頭核對原文。'],['會虛構內容 → 可回答「不知道」','對不知道的內容仍以肯定語氣回答；RAG 找不到相關段落時，回答「資料中沒有」。']],
html:`<div class="row center" style="gap:10px;margin-bottom:20px;font-size:15px">${[['檢索','Retrieval','先查詢資料'],['增強','Augmented','提供給模型'],['生成','Generation','再產生回答']].map((x,i)=>`${i?'<b class="muted">＋</b>':''}<div class="card" style="text-align:center"><h4>${x[0]} <span class="muted small">${x[1]}</span></h4><p>${x[2]}</p></div>`).join('')}</div>
 <table class="t" style="font-size:14.5px"><tr><th style="width:50%">${ico('brain')}只靠模型<div class="small">僅能依模型既有的知識回答</div></th><th>${ico('book')}加上 RAG<div class="small">先檢索相關內容，再依內容回答</div></th></tr>
 ${[['缺乏院內知識','模型未讀過院內衛教單張與作業規範','不用重新訓練','文件更新時只需重建索引'],['知識會過時','指引改版後，模型仍停留在舊版','可以附出處','醫護人員可回頭核對原文'],['會虛構內容','對不知道的內容，仍以肯定語氣回答','可回答「不知道」','找不到相關段落時，回答「資料中沒有」']].map((r,i)=>`<tr data-s="${i+1}" data-hl="${i+1}"><td><b class="bad">✗ ${r[0]}</b><div class="small muted">${r[1]}</div></td><td><b class="good">✓ ${r[2]}</b><div class="small muted">${r[3]}</div></td></tr>`).join('')}</table>`});

L.push({u:'u6',title:'RAG 的建立流程：分成兩個階段',sub:'建索引（離線，文件更新時執行一次）＋ 查詢（線上，每次提問時執行）',
steps:[['建索引 1 收集','飲食指南、營養衛教單張、作業規範。'],['建索引 2 解析','PDF 轉文字；掃描檔須 OCR。'],['建索引 3 切塊','依段落切成多個區塊。'],['建索引 4 向量化','每個區塊轉為一組數字（embedding），下一課說明。'],['建索引 5 存進資料庫','向量資料庫，例如 pgvector。'],['查詢 1 問題','「一天應該吃幾份水果？」'],['查詢 2 檢索','從資料庫找出最相關的區塊。'],['查詢 3 重新排序','以 reranker 篩選真正相關的區塊。'],['查詢 4 組 prompt','將段落與問題一併交給模型。'],['查詢 5 生成','只根據段落回答，附上出處。小結：向量資料庫是資料庫的一種，檢索即查詢，對後端工程師而言都是熟悉的概念。']],
html:`<div class="label">建索引　離線。文件更新時執行一次</div>
 ${pipe([['收集','飲食指南、營養衛教單張、作業規範'],['解析','PDF 轉文字；掃描檔須 OCR'],['切塊','依段落切成多個區塊'],['向量化','每個區塊轉為一組數字（embedding）'],['存進資料庫','向量資料庫，例如 pgvector']],5,0)}
 <div style="height:26px"></div>
 <div data-s="5"><div class="label">查詢　線上。每次提問時執行</div>
 ${pipe([['問題','「一天應該吃幾份水果？」'],['檢索','從資料庫找出最相關的區塊'],['重新排序','以 reranker 篩選真正相關的區塊'],['組 prompt','將段落與問題一併交給模型'],['生成','只根據段落回答，附上出處']],5,5)}</div>
 <div class="card" style="margin-top:16px" data-only="0"><div class="label">示意：要放進來的飲食衛教文件</div>
  <div class="row" style="gap:10px">${[['每日飲食指南.pdf','一般 PDF'],['國民飲食指標.pdf','掃描檔'],['外食健康選擇.pdf','一般 PDF'],['…很多份','飲食指南、營養衛教單張、作業規範']].map(d=>`<div class="pnode" style="flex:1;text-align:center"><b>${ico('book')}${d[0]}</b><p>${d[1]}</p></div>`).join('')}</div></div>
 <div class="card" style="margin-top:16px" data-only="1"><div class="label">示意：PDF 轉成文字（OCR）</div>
  <div class="row" style="align-items:center;gap:12px"><div class="pnode" style="width:230px;text-align:center"><b>每日飲食指南.pdf</b><p>第 3 頁</p></div><span class="big muted">→</span>
  <div class="term grow">水果類：每天 2～4 份，1 份約為一個拳頭大。<span class="c">↵</span>
蔬菜類：每天 3～5 份，1 份約為煮熟後半碗。<span class="c">↵</span>
全穀雜糧類：每天 1.5～4 碗，其中至少 1/3 為未精製…</div></div></div>
 <div class="card" style="margin-top:16px" data-only="2"><div class="label">示意：依段落切成區塊，每塊記下出處</div>
  <div class="row" style="gap:10px">${[['區塊 1','水果類：每天 2～4 份，1 份約為一個拳頭大。'],['區塊 2','蔬菜類：每天 3～5 份，1 份約為煮熟後半碗。'],['區塊 3','全穀雜糧類：每天 1.5～4 碗，其中至少 1/3 為未精製…']].map(b=>`<div class="pnode" style="flex:1"><b>${b[0]}</b><p>${b[1]}</p><p class="small muted">出處：每日飲食指南 p.3</p></div>`).join('')}</div></div>
 <div class="card" style="margin-top:16px" data-only="3"><div class="label">示意：每個區塊轉成一串數字（embedding）</div>
  ${[['水果類：每天 2～4 份…','[0.12, −0.48, 0.91, …共 1024 個]'],['蔬菜類：每天 3～5 份…','[0.15, −0.42, 0.83, …共 1024 個]'],['全穀雜糧類：每天…','[−0.21, 0.30, 0.47, …共 1024 個]']].map(v=>`<div class="row" style="align-items:center;gap:12px;margin:6px 0"><span class="pill" style="width:170px;text-align:center">${v[0]}</span><span class="muted">→</span><code>${v[1]}</code></div>`).join('')}
  <p class="small muted" style="margin-top:4px">意思相近的區塊，數字也相近（下一課說明）</p></div>
 <div class="card" style="margin-top:16px" data-only="4"><div class="label">示意：存進向量資料庫（一般資料表多一欄向量）</div>
  <table class="t" style="white-space:nowrap"><tr><th>id</th><th>內容</th><th>出處</th><th>向量</th></tr>
   <tr><td>1</td><td>水果類：每天 2～4 份，1 份約為一個拳頭大。</td><td>每日飲食指南 p.3</td><td><code>[0.12, −0.48, …]</code></td></tr>
   <tr><td>2</td><td>多選當季在地蔬果，以原態水果取代果汁。</td><td>國民飲食指標 p.5</td><td><code>[0.10, −0.40, …]</code></td></tr>
   <tr><td>3</td><td>每日鈉攝取量不超過 2400 毫克（約鹽 6 公克）。</td><td>國民飲食指標 p.7</td><td><code>[−0.27, 0.33, …]</code></td></tr></table></div>
 <div class="card" style="margin-top:16px" data-only="5"><div class="label">示意：使用者在 App 上提問</div>
  <div class="row" style="justify-content:flex-end"><div class="pnode" style="background:var(--warm-soft);border-color:var(--warm)"><b>一天應該吃幾份水果？</b></div></div>
  <p class="small muted" style="margin-top:8px">問題也用同一個方法轉成一串數字：<code>[0.11, −0.46, 0.88, …]</code></p></div>
 <div class="card" style="margin-top:16px" data-only="6"><div class="label">示意：找出和問題最接近的區塊（相似度越高越像）</div>
  <table class="t" style="white-space:nowrap"><tr><th>區塊</th><th>出處</th><th>相似度</th></tr>
   <tr><td>水果類：每天 2～4 份，1 份約為一個拳頭大。</td><td>每日飲食指南 p.3</td><td><b>0.91</b></td></tr>
   <tr><td>多選當季在地蔬果，以原態水果取代果汁。</td><td>國民飲食指標 p.5</td><td><b>0.74</b></td></tr>
   <tr><td>每日鈉攝取量不超過 2400 毫克（約鹽 6 公克）。</td><td>國民飲食指標 p.7</td><td><b>0.31</b></td></tr></table></div>
 <div class="card" style="margin-top:16px" data-only="7"><div class="label">示意：reranker 再仔細看一次，排除不相關的</div>
  <table class="t" style="white-space:nowrap"><tr><th>區塊</th><th>出處</th><th>結果</th></tr>
   <tr><td>水果類：每天 2～4 份，1 份約為一個拳頭大。</td><td>每日飲食指南 p.3</td><td class="good"><b>✓ 保留</b></td></tr>
   <tr><td>多選當季在地蔬果，以原態水果取代果汁。</td><td>國民飲食指標 p.5</td><td class="good"><b>✓ 保留</b></td></tr>
   <tr style="opacity:.5"><td><s>每日鈉攝取量不超過 2400 毫克（約鹽 6 公克）。</s></td><td><s>國民飲食指標 p.7</s></td><td class="bad"><b>✗ 排除：和水果份量無關</b></td></tr></table></div>
 <div class="card" style="margin-top:16px" data-only="8"><div class="label">示意：把段落和問題組成一段 prompt 交給模型</div>
  <div class="term"><span class="c">你是營養衛教助理。</span>
<span class="y">只能根據下面的資料回答，每句話都要標出處；資料裡沒有，就回答「資料中沒有」。</span>
<span class="b">[資料 1] 每日飲食指南 p.3</span>　水果類：每天 2～4 份，1 份約為一個拳頭大。
<span class="b">[資料 2] 國民飲食指標 p.5</span>　多選當季在地蔬果，以原態水果取代果汁。
<span class="g">問題：一天應該吃幾份水果？</span></div></div>
 <div class="card" style="margin-top:16px" data-only="9"><div class="label">示意：模型的回答</div>
  <div class="pnode" style="max-width:620px"><b>建議每天吃 2～4 份水果，1 份大約一個拳頭大；最好選當季在地的原態水果，不要用果汁取代。</b><p class="small muted">出處：每日飲食指南 p.3、國民飲食指標 p.5</p></div>
  <p class="small muted" style="margin-top:6px">文件名稱與內容為示意，實際以衛生福利部國民健康署公布的版本為準。</p></div>
 <div class="card" data-s="9" style="margin-top:18px;background:var(--accent-soft)"><h4>對後端工程師：向量資料庫是資料庫的一種，檢索就是查詢</h4></div>`});

const VP=[['水果每天 2 份',30,30,'d'],['少喝含糖飲料',40,20,'d'],['主食要定量',20,38,'d'],['傷口保持乾燥',72,74,'w'],['拆線前不要碰水',84,64,'w'],['藥要飯後吃',70,28,'m'],['不可自行停藥',82,16,'m']];
const VQ=[['糖尿病可以吃水果嗎？',29,25],['傷口可以洗澡嗎？',80,70],['藥可以空腹吃嗎？',74,22]];
L.push({u:'u6',title:'向量化：將語意轉為座標',sub:'示意圖：實際為上千維，此處簡化為平面',
steps:[['文字 → 一串數字','每個區塊轉為上千個數字，代表其語意，可視為地圖上的座標。'],['語意相近 → 位置相近','不需字面相同：「水果」與「甜食」位置相近。三群：糖尿病飲食、傷口照護、用藥。'],['檢索 ＝ 找出最近的區塊','問題同樣轉為座標，找出距離最近的 3 個區塊。點選下方不同的問題試試。'],['僅靠向量仍不足','藥名、檢驗代號必須完全相符，所以實務上向量搜尋＋關鍵字搜尋並用（混合檢索），兩邊結果合併後再重新排序。下方以「Metformin 可以空腹吃嗎？」對照三種做法。']],
html:`<div class="row" data-only="0,1,2">
 <svg viewBox="-14 0 128 90" style="width:58%;background:var(--bg);border-radius:10px" id="vmap"></svg>
 <div class="col grow">
  <div class="card" data-hl="0"><h4>文字 → 一串數字</h4><p class="k" style="display:block;margin-top:6px">「水果每天 2 份」→ [0.12, −0.48, 0.91, …共 1024 個]</p></div>
  <div class="card" data-s="1" data-hl="1"><h4>語意相近 → 位置相近</h4><p>不需字面相同：「水果」與「甜食」位置相近</p></div>
  <div class="card" data-s="2" data-hl="2"><h4>檢索 ＝ 找出最近的區塊</h4><div id="qbtn" style="margin-top:6px"></div></div>
  <div class="card" data-s="3" data-hl="3" style="background:var(--warm-soft)"><h4>${ico('alert')}僅靠向量仍不足</h4><p>藥名、檢驗代號（如 HbA1c、Metformin）必須完全相符，所以實務上<b>向量搜尋＋關鍵字搜尋並用</b>（混合檢索），兩邊結果合併後再重新排序。</p></div>
 </div></div>
 <div class="card" data-only="3" style="background:var(--warm-soft);border-color:var(--warm)"><h4>${ico('alert')}僅靠向量仍不足</h4><p>藥名、檢驗代號（如 HbA1c、Metformin）必須完全相符，所以實務上<b>向量搜尋＋關鍵字搜尋並用</b>（混合檢索），兩邊結果合併後再重新排序。</p></div>
 <div class="card" data-only="3" style="margin-top:14px"><div class="label">示意：問「Metformin 可以空腹吃嗎？」三種做法找到的段落</div>
  <div class="row" style="gap:10px">${[['只用向量','找意思相近的',[['藥要飯後吃','✓','good'],['Metoprolol 服用須知','✗ 藥名像，但是另一種藥','bad']]],['只用關鍵字','找字完全一樣的',[['Metformin 服用須知','✓','good'],['（漏掉）藥要飯後吃','✗ 沒寫藥名就找不到','bad']]],['兩者並用（混合檢索）','兩邊結果合併再排序',[['Metformin 服用須知','✓','good'],['藥要飯後吃','✓','good']]]].map((c,k)=>`<div class="pnode" style="flex:1${k===2?';border-color:var(--accent);background:var(--accent-soft)':''}"><b>${c[0]}</b><p class="small muted">${c[1]}</p>${c[2].map((r,i)=>`<div class="row" style="justify-content:space-between;gap:8px;margin-top:6px"><span>${i+1}. ${r[0]}</span><span class="small ${r[2]}" style="white-space:nowrap">${r[1]}</span></div>`).join('')}</div>`).join('')}</div></div>`,
init(st){const sv=st.querySelector('#vmap');let q=0;const col={d:'var(--warm)',w:'var(--blue)',m:'var(--accent)'};
 const draw=()=>{const show=st._i>=2;const Q=VQ[q];const near=VP.map((p,i)=>[i,Math.hypot(p[1]-Q[1],p[2]-Q[2])]).sort((a,b)=>a[1]-b[1]).slice(0,3).map(x=>x[0]);
  let s='';if(st._i>=1)s+=`<text x="25" y="50" font-size="3" fill="var(--warm)">糖尿病飲食</text><text x="70" y="86" font-size="3" fill="var(--blue)">傷口照護</text><text x="88" y="38" font-size="3" fill="var(--accent)">用藥</text>`;
  if(show)near.forEach(i=>s+=`<line x1="${Q[1]}" y1="${Q[2]}" x2="${VP[i][1]}" y2="${VP[i][2]}" stroke="var(--ink)" stroke-width=".4" stroke-dasharray="1 .8"/>`);
  VP.forEach((p,i)=>{const hl=show&&near.includes(i);s+=`<circle cx="${p[1]}" cy="${p[2]}" r="${hl?2.2:1.6}" fill="${st._i>=1?col[p[3]]:'var(--muted)'}"/><text x="${p[1]+2.6}" y="${p[2]+1}" font-size="2.8" font-weight="${hl?700:400}" fill="var(--ink)">${p[0]}</text>`});
  if(show)s+=`<rect x="${Q[1]-1.8}" y="${Q[2]-1.8}" width="3.6" height="3.6" fill="var(--red)" transform="rotate(45 ${Q[1]} ${Q[2]})"/><text x="${Q[1]-2}" y="${Q[2]-3}" font-size="3" font-weight="700" fill="var(--red)" text-anchor="end">${Q[0]}</text>`;
  sv.innerHTML=s;};
 st.querySelector('#qbtn').innerHTML=VQ.map((x,i)=>`<button class="btn" data-q="${i}" style="margin:2px;font-size:12.5px">${x[0]}</button>`).join('');
 st.querySelectorAll('#qbtn button').forEach(b=>b.onclick=()=>{q=+b.dataset.q;draw()});st._step=draw;}});

L.push({u:'u6',title:'示範：院內衛教問答的完整流程',sub:'示範情境，非團隊專案；資料內容為舉例',tag:'示範情境',
steps:[['1 病人提問','選擇上方的問題，看兩種情況的差別。'],['2 檢索到的段落','依相似度分數排序；分數低的在重新排序時排除（分數為示意）。'],['3 交給模型的 prompt','重點：僅根據資料回答、附上出處、查無資料時明確告知。'],['4 模型回答','附上出處後，醫護人員可回頭核對原文；回答有誤時，也能分辨是檢索到錯誤段落，還是模型回答錯誤。']],
html:`<div style="margin-bottom:12px">問題：<span class="seg" id="rq"><button class="on" data-q="0">糖尿病病人可以吃水果嗎？</button><button data-q="1">可以喝酒嗎？</button></span></div>
 <div style="display:grid;grid-template-columns:1fr 1.4fr 1fr;gap:14px">
  <div class="col"><div class="pnode" data-hl="0"><span class="n">1</span><b>病人提問</b><p id="rq1" style="color:var(--ink);font-size:14px"></p></div>
   <div class="pnode" data-s="1" data-hl="1"><span class="n">2</span><b>檢索到的段落</b><div id="rq2"></div></div></div>
  <div class="pnode" data-s="2" data-hl="2"><span class="n">3</span><b>交給模型的 prompt</b><div class="term" id="rq3" style="margin-top:8px;font-size:12.5px"></div></div>
  <div class="pnode" data-s="3" data-hl="3"><span class="n">4</span><b>模型回答</b><div id="rq4" style="margin-top:8px"></div></div>
 </div>`,
init(st){const D=[{q:'糖尿病病人可以吃水果嗎？',r:[['糖尿病飲食衛教 p.2',.91,'水果每天 2 份，一份約一個拳頭大…'],['低血糖處理 p.1',.74,'血糖低於 70 時，可喝含糖飲料…'],['高血壓飲食 p.3',.31,'']],a:'可以，但要控制份量。<br>每天 2 份，一份約一個拳頭大。<div class="small muted" style="margin-top:6px">出處：糖尿病飲食衛教 p.2</div>'},
  {q:'可以喝酒嗎？',r:[['糖尿病飲食衛教 p.2',.42,''],['低血糖處理 p.1',.38,''],['高血壓飲食 p.3',.30,'']],a:'資料中沒有相關內容，請詢問醫護人員。<div class="small muted" style="margin-top:6px">（不會用模型自己的知識亂答）</div>'}];
 const f=k=>{const d=D[k];st.querySelectorAll('#rq button').forEach(b=>b.classList.toggle('on',b.dataset.q==k));
  st.querySelector('#rq1').textContent=d.q;
  st.querySelector('#rq2').innerHTML=d.r.map(r=>`<div style="margin-top:6px;${r[1]<.5?'opacity:.45;text-decoration:line-through':''}"><div class="row small" style="justify-content:space-between"><span>${r[0]}</span><b>${r[1].toFixed(2)}</b></div><div class="bar"><i style="width:${r[1]*100}%"></i></div></div>`).join('')+'<div class="small muted" style="margin-top:6px">低於 0.5 於重新排序時排除</div>';
  const kept=d.r.filter(r=>r[1]>=.5);
  st.querySelector('#rq3').innerHTML=`<span class="c">你是醫院衛教助理。</span>\n<span class="y">只能根據下面的資料回答，\n每句話都要標出處。\n資料裡沒有，就回答「資料中沒有」。</span>\n\n`+(kept.length?kept.map((r,i)=>`<span class="b">[資料 ${i+1}] ${r[0]}</span>\n${r[2]}`).join('\n'):'<span class="r">（沒有通過篩選的段落）</span>')+`\n\n問題：${d.q}`;
  st.querySelector('#rq4').innerHTML=d.a;};
 st.querySelectorAll('#rq button').forEach(b=>b.onclick=()=>f(+b.dataset.q));f(0);}});

L.push({u:'u6',title:'建立 RAG 時，各步驟需要決定的設計',sub:'每一步的設計重點，以及醫療情境下的大概做法',
steps:[['解析','掃描檔、表格、圖片的處理方式 → 沿用衛教摘要的 PDF 處理和 OCR 經驗。'],['切塊','區塊大小、是否重疊、切分依據 → 依標題和段落切分，每塊約 300～500 字。'],['向量化','embedding 模型的選擇 → 須支援中文；醫院資料須能在地端執行。'],['檢索','僅用向量，或加上關鍵字 → 藥名、檢驗代號須靠關鍵字，兩者並用。'],['生成','prompt 寫法、是否附出處 → 僅根據資料回答、附出處、查無資料時明確告知。'],['評估','成效的衡量方式 → 請醫護人員提供標準問答，檢索與回答分開評分。小結：RAG 的成效多半取決於檢索是否找到正確段落，而非模型規模。']],
html:`<table class="t" style="font-size:14.5px"><tr><th style="width:90px">步驟</th><th>需要決定的設計</th><th>醫療情境的大概做法</th></tr>
 ${[['解析','掃描檔、表格、圖片的處理方式','沿用衛教摘要的 PDF 處理和 OCR 經驗'],['切塊','區塊大小、是否重疊、切分依據','依標題和段落切分，每塊約 300～500 字'],['向量化','embedding 模型的選擇','須支援中文；醫院資料須能在地端執行'],['檢索','僅用向量，或加上關鍵字','藥名、檢驗代號須靠關鍵字，兩者並用'],['生成','prompt 寫法、是否附出處','僅根據資料回答、附出處、查無資料時明確告知'],['評估','成效的衡量方式','請醫護人員提供標準問答，檢索與回答分開評分']].map((r,i)=>`<tr data-s="${i}" data-hl="${i}"><td><b>${r[0]}</b></td><td>${r[1]}</td><td>${r[2]}</td></tr>`).join('')}</table>`});

L.push({u:'u6',title:'長 prompt、RAG、微調的適用時機',sub:'讓模型使用內部資料的三種做法，RAG 只是其中一種；多數情況優先嘗試 RAG',
steps:[['長 prompt','將整份資料直接放入 prompt。適合資料少、幾頁以內；更新資料只需更換 prompt；但每次傳送大量 token。'],['RAG（多數情況優先採用）','先查詢相關段落，再放入 prompt。適合資料多、常更新、要附出處；更新只需重建索引；成本中等。'],['微調 LLM（fine-tune）','以資料再次訓練模型本身（調整模型參數，不是調整 RAG）。適合改語氣、格式、專業用語，不適合用來加入知識；更新須重新訓練，訓練成本高。'],['RAG 的生活應用','三種做法中最常用的是 RAG，例如：公司文件問答、客服機器人、法規查詢、筆記搜尋。']],
html:`<div class="card" style="margin-bottom:14px;background:var(--accent-soft);border-color:var(--accent)"><h4>讓模型用上內部資料的三種做法（RAG 只是其中一種）</h4><p>長 prompt、RAG：<b>不改模型</b>，只改每次交給模型的內容　｜　微調：<b>改模型本身</b>（調整模型參數），不是調整 RAG</p></div>
 <div class="row">${[['長 prompt','將整份資料直接放入 prompt','資料少，幾頁以內','更換 prompt 即可','每次傳送大量 token',0,'不改模型；每次附上整份資料'],['RAG','先查詢相關段落，再放入 prompt','資料多、常更新、要附出處','重建索引即可','中等',1,'不改模型；另建資料庫，查出相關段落'],['微調 LLM（fine-tune）','以資料再次訓練模型本身','改語氣、格式、專業用語','須重新訓練','訓練成本高',2,'改模型本身的參數']].map(c=>`<div class="card grow" data-s="${c[5]}" data-hl="${c[5]}" ${c[5]==1?'style="border-width:2px"':''}>${c[5]==1?'<span class="tag">多數情況優先採用</span>':''}<h4 style="font-size:17px;margin-top:4px">${c[0]}</h4><p>${c[1]}</p><table class="t" style="margin-top:8px"><tr><th>改了什麼</th><td><b>${c[6]}</b></td></tr><tr><th>適合</th><td>${c[2]}</td></tr><tr><th>資料更新</th><td>${c[3]}</td></tr><tr><th>成本</th><td>${c[4]}</td></tr></table></div>`).join('')}</div>
 <div style="margin-top:16px">${apps([['公司文件問答','規章、SOP'],['客服機器人','根據 FAQ 回答'],['法規查詢','附上條文出處'],['筆記搜尋','筆記軟體的 AI 問答']],3)}</div>`});

/* ---------- 07 Agent ---------- */
L.push({u:'u7',title:'Tool Use：模型決定動作，程式負責執行',sub:'888 文字營養估算：輸入食物與重量，回傳熱量與營養素',tag:'團隊專案',team:1,
steps:[['1 使用者輸入','App 送出食物名稱「雞胸肉」與每份重量「150 克」，由系統後端轉給 AI 後端（AI 營養估算服務）。'],['2 AI 後端呼叫模型','AI 後端自己組好句子，連同工具定義「回報營養素」一起交給模型，規定模型只能用這個固定格式回答。'],['3 模型回覆工具呼叫','模型不執行任何動作，只回覆「要呼叫『回報營養素』」以及參數：熱量 248、蛋白質 46.5、脂肪 5.4、醣類 0、膳食纖維 0。'],['4 AI 後端檢查','AI 後端的程式檢查格式、數值範圍，以及熱量是否和「醣類×4 ＋ 膳食纖維×2 ＋ 蛋白質×4 ＋ 脂肪×9」差在 ±10% 以內（至少容許 20 大卡）。只做檢查，不改模型給的值；膳食纖維只用來檢查，不回傳。試著改右邊的數字：熱量改成 300，差距 +27.9%，判定不符；脂肪改成 20，算出 366 大卡，差距 −32.2%，一樣不符；改回 248、5.4 就相符。'],['5 回傳固定格式的結果','AI 後端把熱量、蛋白質、脂肪、醣類以固定格式回傳給系統後端，再交給 App 顯示。回傳一律是一份的量，App 依份數自己計算；不用再從一段文字裡抓數字。']],
html:`<div class="row">
 <svg viewBox="0 0 560 330" style="width:52%">
  ${[['App',65],['系統後端',205],['AI 後端',345],['模型',490]].map(a=>`<rect x="${a[1]-60}" y="6" width="120" height="34" rx="8" fill="var(--bg)" stroke="var(--line)"/><text x="${a[1]}" y="28" text-anchor="middle" font-size="13" font-weight="700">${a[0]}</text><line x1="${a[1]}" y1="40" x2="${a[1]}" y2="325" stroke="var(--line)" stroke-dasharray="4 4"/>`).join('')}
  <defs><marker id="ar" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0L10 5L0 10z" fill="var(--warm)"/></marker></defs>
  ${[[65,205,70,'① 雞胸肉、150 克',0],[205,345,100,'轉給 AI 後端',0],[345,490,145,'② 輸入＋工具定義',1],[490,345,190,'③ 工具呼叫＋參數',2],[345,345,235,'',3],[345,205,280,'⑤ 固定格式',4],[205,65,310,'一份的量',4]].map(m=>`<g data-s="${m[4]}" data-hl="${m[4]}">${m[0]===m[1]?`<rect x="${m[0]-60}" y="${m[2]-16}" width="120" height="30" rx="6" fill="var(--warm-soft)" stroke="var(--warm)"/><text x="${m[0]}" y="${m[2]+4}" text-anchor="middle" font-size="12">④ AI 後端檢查</text>`:`<line x1="${m[0]}" y1="${m[2]}" x2="${m[1]}" y2="${m[2]}" stroke="var(--warm)" stroke-width="2" marker-end="url(#ar)"/><text x="${(m[0]+m[1])/2}" y="${m[2]-7}" text-anchor="middle" font-size="12">${m[3]}</text>`}</g>`).join('')}
 </svg>
 <div class="col grow">
  <div class="term" data-only="1"><span class="c">// AI 後端交給模型的工具定義（示意）</span>
<span class="b">工具</span>：<span class="g">report_nutrition</span>（回報營養素）
<span class="b">參數</span>：kcal、protein、fat、carbs、fiber（皆為數字）
<span class="y">規定：只能呼叫這個工具回答，不要回一段文字</span></div>
  <div class="term" data-s="2"><span class="c">// 模型回覆（不是執行）</span>
{ <span class="b">"tool"</span>: <span class="g">"report_nutrition"</span>,
  <span class="b">"kcal"</span>: <span class="y">248</span>, <span class="b">"protein"</span>: <span class="y">46.5</span>,
  <span class="b">"fat"</span>: <span class="y">5.4</span>, <span class="b">"carbs"</span>: <span class="y">0</span>,
  <span class="b">"fiber"</span>: <span class="y">0</span> }  <span class="c">// 膳食纖維只用來檢查</span></div>
  <div class="card" data-s="3"><div class="label">程式檢查（可修改）</div>
   <div style="display:grid;grid-template-columns:repeat(5,1fr);gap:8px;font-size:13px">${[['kcal','熱量',248],['p','蛋白質',46.5],['f','脂肪',5.4],['c','醣類',0],['fb','膳食纖維',0]].map(x=>`<label>${x[1]}<input id="tu_${x[0]}" type="number" step=".1" value="${x[2]}" style="width:100%;padding:4px;border:1px solid var(--line);border-radius:6px;background:var(--panel);color:var(--ink)"></label>`).join('')}</div>
   <p id="tures" style="margin-top:10px;color:var(--ink)"></p>
   <p class="small muted" style="margin-top:4px">只做檢查，不改模型給的值。不符時重新呼叫一次模型（不會把錯誤告訴模型）；仍不符就照回並記 log。</p></div>
  <div class="term" data-s="4"><span class="c">// AI 後端回傳給系統後端的結果（固定格式，一份的量）</span>
{ <span class="b">"kcal"</span>: <span class="y">248</span>, <span class="b">"protein"</span>: <span class="y">46.5</span>, <span class="b">"fat"</span>: <span class="y">5.4</span>, <span class="b">"carbs"</span>: <span class="y">0</span> }</div>
 </div></div>`,
init(st){const g=k=>+st.querySelector('#tu_'+k).value;const f=()=>{const est=g('c')*4+g('fb')*2+g('p')*4+g('f')*9,diff=g('kcal')-est,d=est?diff/est*100:0,ok=Math.abs(diff)<=Math.max(est*.1,20);
 st.querySelector('#tures').innerHTML=`醣類×4 ＋ 膳食纖維×2 ＋ 蛋白質×4 ＋ 脂肪×9 = <b>${est.toFixed(1)}</b>　差距 <b>${d>=0?'+':''}${d.toFixed(1)}%</b><br>`+(ok?'<b class="good">✓ 相符</b>':'<b class="bad">✗ 不符</b>');};
 st.querySelectorAll('input[type=number]').forEach(i=>i.oninput=f);f();}});

L.push({u:'u7',title:'從 Tool Use 到 Agent：由模型決定下一步',sub:'Agent 是讓模型反覆進行思考、行動、觀察，直到任務完成',
steps:[['思考','決定下一步。範例任務：「幫我訂下週五台北飛東京的機票」→ 先查航班。'],['行動','呼叫一個工具：search_flights(台北, 東京, 下週五)。'],['觀察','檢視工具回傳：3 個航班，價格不同。'],['重複，直到完成','思考：選最便宜的 → 行動：比價 → 觀察 → … → 付款前先問使用者。'],['上線前須設定的三項限制','設定上限（限制步數與費用）、僅開放必要工具（不開放非必要的系統）、重要動作須人工確認（刪除、付款前先確認）。能力越強，越需要事先設定限制。'],['Agent 的生活應用','訂票助理、程式開發助理、信件整理、資料蒐集與報告。']],
html:`<div class="row">
 <svg viewBox="0 0 320 300" style="width:36%">
  <defs><marker id="ar2" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M0 0L10 5L0 10z" fill="var(--muted)"/></marker></defs>
  <circle cx="160" cy="150" r="100" fill="none" stroke="var(--line)" stroke-width="2"/>
  <circle r="7" fill="var(--warm)" id="dot"><animateMotion dur="3s" repeatCount="indefinite" path="M160 50 A100 100 0 1 1 159.9 50"/></circle>
  ${[['思考','決定下一步',160,50,0],['行動','呼叫一個工具',247,200,1],['觀察','檢視工具回傳',73,200,2]].map(n=>`<g data-hl="${n[4]}"><circle cx="${n[2]}" cy="${n[3]}" r="40" fill="var(--panel)" stroke="var(--warm)" stroke-width="2" class="lp"/><text x="${n[2]}" y="${n[3]-2}" text-anchor="middle" font-weight="700">${n[0]}</text><text x="${n[2]}" y="${n[3]+15}" text-anchor="middle" font-size="10" fill="var(--muted)">${n[1]}</text></g>`).join('')}
  <text x="160" y="148" text-anchor="middle" font-size="13" fill="var(--muted)">重複</text><text x="160" y="166" text-anchor="middle" font-size="13" fill="var(--muted)">直到完成</text>
 </svg>
 <div class="grow">
  <div class="term" id="trace" data-only="0,1,2,3"></div>
  <div class="col" data-only="4">${[[ico('clock')+'設定上限','限制步數與費用'],[ico('key')+'僅開放必要工具','不開放非必要的系統'],[ico('hand')+'重要動作須人工確認','刪除、付款前先確認']].map(x=>`<div class="card"><h4>${x[0]}</h4><p>${x[1]}</p></div>`).join('')}<div class="small muted">能力越強，越需要事先設定限制。</div></div>
  <div data-only="5" style="display:grid;grid-template-columns:1fr 1fr;gap:10px">${[[ico('plane')+'訂票助理','查航班、比價、訂位'],[ico('term')+'程式開發助理','讀程式、修改、跑測試'],[ico('inbox')+'信件整理','分類、草擬回覆'],[ico('search')+'資料蒐集與報告','搜尋、閱讀、彙整']].map(x=>`<div class="card"><h4>${x[0]}</h4><p>${x[1]}</p></div>`).join('')}</div>
 </div></div>`,
init(st){const lines=[['c','# 任務：訂下週五 台北→東京 的機票（示意）'],['y','[思考] 先查有哪些航班'],['b','[行動] search_flights("TPE","NRT","下週五")'],['g','[觀察] 3 班：08:10 $9,800｜13:40 $7,600｜19:05 $8,900'],['y','[思考] 13:40 最便宜，確認行李規定'],['b','[行動] get_baggage_policy("13:40")'],['g','[觀察] 含 23kg 託運'],['y','[思考] 要付款了 → 依限制，先請使用者確認'],['r','[暫停] 等待使用者確認付款']];
 st._step=i=>{const n=[2,3,4,9][Math.min(i,3)];st.querySelector('#trace').innerHTML=lines.slice(0,n).map(l=>`<span class="${l[0]}">${l[1]}</span>`).join('\n')};}});

/* ---------- 08 總結 ---------- */
L.push({u:'u8',title:'依問題類型選擇技術',sub:'從問題出發，不從技術出發',
steps:[['點選一種問題','左邊選一種問題類型，看建議優先嘗試的技術與本次案例。'],['組合使用','同一個系統經常組合多種技術，例如 Slim Now 同時使用多模態模型與大型語言模型。']],
html:`<div class="row"><div class="col" style="width:46%" id="probs8"></div>
 <div class="col grow"><div class="card" id="ans8" style="min-height:160px"></div>
  <div class="card" data-s="1" style="background:var(--accent-soft)"><h4>同一個系統經常組合多種技術</h4><p>Slim Now ＝ 多模態（CLIP、Qwen3-VL）＋ 大型語言模型（Claude）＋ 程式檢查</p></div></div></div>`,
init(st){const P=[['表格資料：分類、預測數值','傳統機器學習（XGBoost）','糖尿病風險預測','醫療案例：以健檢資料預測糖尿病風險'],['隨時間變化的數值，需預測未來','時間序列（先與簡單基準比較）','ICU 預警','醫療案例：ICU 病人惡化預警'],['影像：分類、定位、圈選範圍','電腦視覺（CNN、U-Net）','兒童心胸比','醫療案例：兒童心胸比'],['讀長文件、摘要、改寫','大型語言模型','衛教摘要','醫療案例：衛教摘要'],['需同時理解圖片與文字','多模態模型','Slim Now','醫療案例：Slim Now 食物熱量估算'],['需根據內部文件回答','RAG','院內衛教問答','示範：院內衛教問答的完整流程'],['需呼叫系統、分步驟完成','Tool Use、Agent','888','Tool Use：模型決定動作，程式負責執行']].map(p=>[p[0],p[1],p[2],L.findIndex(l=>l.title===p[3])]);
 const box=st.querySelector('#probs8');box.innerHTML=P.map((p,i)=>`<button class="btn" data-i="${i}" style="text-align:left">${p[0]}</button>`).join('');
 const sel=i=>{box.querySelectorAll('button').forEach(b=>b.classList.toggle('pri',+b.dataset.i===i));const p=P[i];
  st.querySelector('#ans8').innerHTML=`<div class="label">建議技術</div><div class="big" style="font-size:24px">${p[1]}</div><div class="label" style="margin-top:12px">本次案例</div><h4>${p[2]}</h4>`;};
 box.querySelectorAll('button').forEach(b=>b.onclick=()=>sel(+b.dataset.i));sel(0);}});

L.push({u:'u8',title:'各類技術導入時共通的六項原則',sub:'不論導入哪一種 AI 技術都適用；每項附一個常見的錯誤範例。AI 專案最終仍是軟體專案',
steps:[['01 先確立評估方式','開發前先定義「怎樣算好」，並固定一份測試集；之後每次修改，都用同一份資料比較。錯誤範例：調完 prompt 試幾筆，覺得「好像比較好」，但結果可能變差，卻難以發現。'],['02 先與簡單方法比較','先做一個不用 AI 的簡單做法當基準，例如固定規則、平均值、沿用前一天的值；AI 要明顯比它好，才值得導入。錯誤範例：看到準確率 90% 就導入，但可能每筆都猜「正常」也有 95%，模型反而比較差。'],['03 出錯要明確回報','估不出來、輸入不合法、呼叫逾時，都要回傳錯誤碼與原因，讓呼叫的一方知道失敗了。錯誤範例：程式出錯仍回「成功」和 0，畫面顯示 0 大卡，使用者和工程師都不知道出了問題。'],['04 版本全部固定','套件、模型、prompt 都記下確切版本；同一份程式，任何時候重建都得到相同的環境與結果。錯誤範例：套件沒寫版本，重建時自動裝到新版，原本正常的服務可能就無法啟動。'],['05 敏感資料留在院內','病歷、個資等不能離開醫院的資料，用院內主機上的模型處理；金鑰放在設定檔或環境變數，不寫進程式碼。錯誤範例：把病歷貼到外部雲端服務，或把金鑰寫進程式推上 Git，資料和金鑰可能外流。'],['06 用真實資料測試','上線前用實際會遇到的資料測試，例如真實的照片、掃描檔、使用者實際的輸入，不只用自己編的範例。錯誤範例：只用整齊的範例測試，上線後遇到掃描檔、手機截圖，可能就失敗。']],
html:`<div style="display:grid;grid-template-columns:repeat(3,1fr);gap:14px">${[['target','先確立評估方式','開發前先定義「怎樣算好」，並固定一份測試集；之後每次修改，都用同一份資料比較。','調完 prompt 試幾筆，覺得「好像比較好」，但結果可能變差，卻難以發現。'],['scale','先與簡單方法比較','先做一個不用 AI 的簡單做法當基準，例如固定規則、平均值、沿用前一天的值；AI 要明顯比它好，才值得導入。','看到準確率 90% 就導入，但可能每筆都猜「正常」也有 95%，模型反而比較差。'],['alert','出錯要明確回報','估不出來、輸入不合法、呼叫逾時，都要回傳錯誤碼與原因，讓呼叫的一方知道失敗了。','程式出錯仍回「成功」和 0，畫面顯示 0 大卡，使用者和工程師都不知道出了問題。'],['lock','版本全部固定','套件、模型、prompt 都記下確切版本；同一份程式，任何時候重建都得到相同的環境與結果。','套件沒寫版本，重建時自動裝到新版，原本正常的服務可能就無法啟動。'],['shield','敏感資料留在院內','病歷、個資等不能離開醫院的資料，用院內主機上的模型處理；金鑰放在設定檔或環境變數，不寫進程式碼。','把病歷貼到外部雲端服務，或把金鑰寫進程式推上 Git，資料和金鑰可能外流。'],['flask','用真實資料測試','上線前用實際會遇到的資料測試，例如真實的照片、掃描檔、使用者實際的輸入，不只用自己編的範例。','只用整齊的範例測試，上線後遇到掃描檔、手機截圖，可能就失敗。']].map((c,i)=>`<div class="card" data-s="${i}" data-hl="${i}" style="padding:16px;display:flex;flex-direction:column"><div class="row" style="align-items:center;gap:8px"><span style="color:var(--warm)">${ico(c[0])}</span><span class="small muted">0${i+1}</span><h4 style="font-size:16px;margin:0">${c[1]}</h4></div><p style="margin-top:8px">${c[2]}</p><div class="small" style="margin-top:auto;padding:8px 10px;border-radius:8px;background:var(--red-soft);border-left:3px solid var(--red)"><b class="bad">✗ 錯誤範例</b>　${c[3]}</div></div>`).join('')}</div>
 <p class="small muted" data-s="5" style="margin-top:12px">本頁所有圖皆為示意繪製，未使用照片；標示「示意」的數字皆為說明用途。</p>`});

// ---- 以下不是原教材：給外面用的型別（原檔沒有型別） ----
export interface SrcUnit { id: string; name: string }
export interface SrcLesson { u: string; title: string; sub: string; tag?: string; team?: number; steps: [string, string][]; html: string; init?: (st: HTMLElement) => void }
const UNITS: SrcUnit[] = U;
const SRC: SrcLesson[] = L;
export { UNITS as U, SRC as L };
