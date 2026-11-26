import './guild.css';

// 冒險者公會的畫面（S130）：原型 index.html 的 #app（拿掉標題畫面）。第一次 import 時建好掛在 body 底下、之後一直留著，
// 開關只切 display——game.ts、ui.ts 在模組載入時就照 id 抓元素，CityView 卸載後再進城市也還是同一份。
// 一定要是 game.ts、ui.ts 的第一個 import（ES 模組照 import 順序執行，元素要先存在）。
export const root = document.createElement('div');
root.id = 'guild-root';
root.style.display = 'none';
root.setAttribute('data-testid', 'guild');
root.innerHTML = `
  <canvas id="game"></canvas>
  <div id="hud-top-left" class="hud-box">
    <div class="hud-player">
      <canvas id="hud-avatar" width="38" height="38" title="換頭像" role="button" aria-label="換頭像" data-testid="guild-avatar"></canvas>
      <div>
        <div id="hud-name" class="hud-name">載入中…</div>
        <div id="hud-sprint" class="hud-sprint">—</div>
        <div class="exp-bar" title="Sprint 點數完成度"><div id="hud-exp" class="exp-fill"></div><span id="hud-exp-text">Sprint</span></div>
      </div>
    </div>
  </div>
  <div id="hud-top-right">
    <button class="px-btn icon" id="btn-sfx" title="音效">🔊</button>
    <button class="px-btn icon" id="btn-bgm" title="背景音樂">🎵</button>
    <button class="px-btn icon" id="btn-help" title="操作說明">❓</button>
    <button class="px-btn" id="btn-summon" title="把所有在線的人召回冒險者公會（管理員）" data-testid="guild-summon" hidden>📣 召回所有人</button>
    <button class="px-btn icon" id="btn-exit" title="離開公會（Esc）" data-testid="guild-exit">🚪</button>
  </div>
  <div id="hud-bottom" class="hud-box">
    <button class="px-btn action" data-go="board"><span class="key">1</span>📜 布告欄</button>
    <button class="px-btn action" data-go="desk"><span class="key">5</span>🪑 我的座位</button>
    <button class="px-btn action" data-go="review"><span class="key">6</span>🔖 驗收台</button>
    <button class="px-btn action" data-go="vault"><span class="key">7</span>🏆 寶庫</button>
    <button class="px-btn action" data-go="manage"><span class="key">2</span>📚 檔案室</button>
    <button class="px-btn action" data-go="sprint"><span class="key">3</span>🗺 會議桌</button>
    <button class="px-btn action" data-go="pantry"><span class="key">4</span>🍺 酒館</button>
    <button class="px-btn action" data-go="fame" data-testid="guild-go-fame"><span class="key">8</span>🗿 雕像園</button>
    <button class="px-btn action" data-go="dungeon" data-testid="guild-go-dungeon"><span class="key">9</span>⚔️ 地下城</button>
  </div>
  <canvas id="minimap" class="hud-box"></canvas>
  <div id="guild-chat" data-testid="guild-chat">
    <div id="guild-chat-log" role="log" aria-live="polite"></div>
    <input id="guild-chat-input" class="px-input hidden" placeholder="說點什麼…（Enter 送出、Esc 取消）" aria-label="聊天" data-testid="guild-chat-input" />
  </div>
  <div id="toasts"></div>
  <div id="dialog" class="hidden">
    <canvas id="dialog-face" width="38" height="38"></canvas>
    <div class="dialog-main">
      <div class="dialog-name" id="dialog-name"></div>
      <div class="dialog-text" id="dialog-text"></div>
      <div class="dialog-choices" id="dialog-choices"></div>
    </div>
    <div class="dialog-arrow">▼</div>
  </div>
  <div id="panel-layer" class="hidden">
    <div class="panel" id="panel"></div>
  </div>
  <div id="guild-loading" class="guild-loading">連線到公會中…</div>`;
document.body.appendChild(root);
