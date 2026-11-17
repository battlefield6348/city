// Role visibility smoke test. Only /api/me is mocked; no application data is written.
const fs=require('node:fs');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'/home/yuying/.codex/skills/gamestudio/node_modules/playwright');
(async()=>{
 const session=JSON.parse(fs.readFileSync(process.env.GUIDE_SESSION_FILE||'/tmp/iini-login-result.json','utf8'));
 const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||'/home/yuying/.cache/ms-playwright/chromium-1234/chrome-linux64/chrome',args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 const base=process.env.CITY_URL||'http://127.0.0.1:5186';
 for(const role of ['admin','member','viewer']) {
   const page=await browser.newPage({viewport:{width:1280,height:900}});const errors=[];page.on('pageerror',e=>errors.push(e.message));
   await page.addInitScript(token=>localStorage.setItem('iini.token',token),session.token);
   await page.route('**/api/me',r=>r.fulfill({json:{...session.user,role}}));
   await page.goto(base+'/guide');
   await page.getByRole('heading',{name:'工作指南',exact:true}).waitFor();
   const nav=page.getByRole('navigation',{name:'指南文章'});
   const adminLink=await nav.locator('a[href="/guide/reviews-admin"]').count();
   const selfLink=await nav.locator('a[href="/guide/reviews-self"]').count();
   if(adminLink!==(role==='admin'?1:0)||selfLink!==(role==='viewer'?0:1))throw Error(role+' menu access');
   await page.getByRole('textbox',{name:'搜尋工作指南'}).fill('開始評核');
   const adminSearch=await nav.locator('a[href="/guide/reviews-admin"]').count();
   if(adminSearch!==(role==='admin'?1:0))throw Error(role+' search access');
   await page.goto(base+'/guide/reviews-admin');
   if(role==='admin')await page.getByRole('heading',{name:'管理員怎麼進行績效評核？',exact:true}).waitFor();
   else {await page.getByText('找不到這篇文章，請從目錄選一篇。',{exact:true}).waitFor();if(await page.getByText('誰可以改？',{exact:true}).count())throw Error(role+' direct link leaked');}
   await page.screenshot({path:`/tmp/iini-guide-${role}.png`});
   if(role!=='viewer') {
    await page.goto(base+'/guide/reviews-self');
    await page.getByRole('heading',{name:'怎麼填我的績效？',exact:true}).waitFor();
   }
   if(errors.length)throw Error(JSON.stringify(errors));
   console.log(JSON.stringify({role,adminLink,selfLink,adminSearch,directLinkProtected:true,pageErrors:0}));await page.close();
 }
 await browser.close();
})().catch(e=>{console.error(e);process.exit(1)});
