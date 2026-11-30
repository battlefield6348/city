// 烤方案 A（Sprite 人物）的圖集（S211）：在瀏覽器裡呼叫 web/src/city/retro/bakeSprites.ts，
// 寫到 web/public/sprites/retro-actors/actors.png。改了 spriteAtlas.ts 的規格或換角色模型要重烤。
// 要先開 dev server（任何模式都可以，只用來載模組與模型）：CITY_URL 預設 http://localhost:5179
// PLAYWRIGHT_MODULE、CHROMIUM_PATH 指定 playwright 套件與 Chromium（repo 沒裝 playwright）。
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');

(async () => {
  const base = process.env.CITY_URL || 'http://localhost:5179';
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH, headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  try {
    const page = await browser.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto(base + '/');
    const url = await page.evaluate(() => import('/src/city/retro/bakeSprites.ts').then((m) => m.bakeSpriteAtlas()));
    const out = path.join(__dirname, '..', 'web', 'public', 'sprites', 'retro-actors', 'actors.png');
    fs.mkdirSync(path.dirname(out), { recursive: true });
    fs.writeFileSync(out, Buffer.from(url.split(',')[1], 'base64'));
    console.log('寫好', out, errors.length ? errors : '');
  } finally {
    await browser.close();
  }
})();
