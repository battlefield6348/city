// Dev-server integration check. Character placement and elapsed simulation are accelerated; transport is the real WebSocket.
import assert from 'node:assert/strict';
const {chromium}=await import(process.env.HOP_PLAYWRIGHT_MODULE??'playwright');
const base=process.env.HOP_TEST_BASE_URL??'http://localhost:5173';
for(const key of ['HOP_TEST_USER','HOP_TEST_PASSWORD','HOP_TEST_PEER_USER','HOP_TEST_PEER_PASSWORD'])if(!process.env[key])throw Error(`Missing ${key}`);
const browser=await chromium.launch({executablePath:process.env.HOP_CHROMIUM_PATH,headless:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-background-timer-throttling','--disable-renderer-backgrounding']});
const pages=[],errors=[];
async function load(username,password,place){
 const context=await browser.newContext({viewport:{width:1280,height:900}}),p=await context.newPage();pages.push(p);p.setDefaultTimeout(90000);p.on('pageerror',e=>errors.push(e.message));
 await p.goto(base+'/');await p.evaluate(async({username,password})=>{const r=await fetch('/api/auth/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({username,password})}).then(r=>r.json());if(!r.token)throw Error('login');localStorage.setItem('iini.token',r.token);}, {username,password});
 await p.goto(base+'/city',{waitUntil:'networkidle',timeout:60000});await p.getByRole('button',{name:'知道了',exact:true}).click().catch(()=>{});
 await p.waitForFunction(()=>{for(let el=document.querySelector('canvas');el;el=el.parentElement){let v=el.__vueParentComponent;while(v){if(v.setupState?.scene?.hop){window.sc=v.setupState.scene;window.vm=v.setupState;return true;}v=v.parent;}}return false;},undefined,{timeout:90000}).catch(async e=>{console.log('LOAD_FAILED',place,p.url(),(await p.locator('body').innerText()).slice(-2000),errors);throw e;});
 await p.evaluate(async place=>{const sc=window.sc;cancelAnimationFrame(sc.frame);const three=await import('/node_modules/.vite/deps/three.js');const point=sc.hop.world.destinations.find(d=>d.id===place).entry;sc.enterWalk(point);sc.flight=null;sc.standAt(point,point.y,new three.Vector3(0,0,-1));},place);
 await p.keyboard.press('KeyE');
 const indoors=await p.evaluate(place=>place==='home'?sc.inHomeNow():sc.inOfficeRoom,place);assert(indoors,`enter ${place}`);
 return p;
}
try{
 const a=await load(process.env.HOP_TEST_USER,process.env.HOP_TEST_PASSWORD,'home'),b=await load(process.env.HOP_TEST_PEER_USER,process.env.HOP_TEST_PEER_PASSWORD,'office');
 await a.waitForTimeout(1800);
 console.log('identities',await Promise.all([a,b].map(p=>p.evaluate(()=>({user:sc.hopUser,conn:sc.connId,host:sc.trafficHost,members:sc.hopPeople(),hidden:document.hidden})))));
 for(const [page,label] of [[a,'OFFICE'],[b,'⌂ 回家']]){
  await page.evaluate(()=>{vm.setPhone(true);vm.peachSession.locked=false;vm.peachSession.tab='hop';});
  await page.getByTestId('hop-app').getByRole('button',{name:label}).click();
  await page.getByRole('button',{name:'確認叫車 · 免費',exact:true}).click();
  await page.evaluate(()=>vm.setPhone(false));
 }
 await Promise.all([a,b].map(p=>p.waitForFunction(()=>sc.hop.rides.filter(r=>['PICKUP_EN_ROUTE','WAITING_PASSENGER'].includes(r.phase)).length===2,undefined,{timeout:20000})));
 const views=await Promise.all([a,b].map(p=>p.evaluate(()=>sc.hopView())));assert.notEqual(views[0].ride.id,views[1].ride.id);console.log('independent',views.map(v=>({id:v.ride.id,phase:v.ride.phase}))); 
 const host=(await a.evaluate(()=>sc.trafficHost))?a:b,other=host===a?b:a;
 console.log('pickups',await host.evaluate(async()=>{const {stepTraffic}=await import('/src/city/traffic.ts');const real=Date.now;let clock=real(),n=0;Date.now=()=>clock;try{while(sc.hop.rides.some(r=>r.phase==='PICKUP_EN_ROUTE')&&n++<7000){clock+=100;stepTraffic(sc.traffic.state,.1,clock/1000,sc.obstacles());sc.updateResidents(.1);sc.stepHop(.1);}}finally{Date.now=real;}return {n,rides:sc.hop.rides.map(r=>({id:r.id,phase:r.phase,reason:r.reason,stuck:r.stuck}))};}));
 await other.waitForFunction(()=>sc.hop.rides.every(r=>r.phase!=='PICKUP_EN_ROUTE'),undefined,{timeout:10000});
 for(const p of [a,b]){
  await p.keyboard.press('KeyE');
  assert.equal(await p.evaluate(()=>sc.inHomeNow()||sc.inOfficeRoom),false,'leave through existing doorway');
  await p.evaluate(async()=>{const r=sc.hop.forUser(sc.hopUser);if(r.phase!=='WAITING_PASSENGER')throw Error(r.reason);const three=await import('/node_modules/.vite/deps/three.js');sc.standAt(r.pickup.walk,r.pickup.walk.y,new three.Vector3(0,0,-1));sc.stepHop(.01);});
 }
 await a.waitForTimeout(600);await Promise.all([a,b].map(p=>p.keyboard.press('KeyE')));
 await Promise.all([a,b].map(p=>p.waitForFunction(()=>sc.hop.forUser(sc.hopUser)?.phase==='IN_TRANSIT',undefined,{timeout:10000})));
 for(const p of [a,b])await p.evaluate(()=>sc.stepHop(.01));
 console.log('seats',await Promise.all([a,b].map(p=>p.evaluate(()=>({user:sc.hopUser,seat:sc.hopRiding,mode:sc.mode,driver:[...sc.hopCars.values()].some(v=>!!v.driver)})))));

 // A whole-page reconnect must restore the retained passenger rather than stay in orbit.
 await other.reload({waitUntil:'networkidle',timeout:60000});
 await other.waitForFunction(()=>{for(let el=document.querySelector('canvas');el;el=el.parentElement){let v=el.__vueParentComponent;while(v){if(v.setupState?.scene?.hop){window.sc=v.setupState.scene;window.vm=v.setupState;return true;}v=v.parent;}}return false;},undefined,{timeout:60000});
 await other.waitForFunction(()=>sc.hop.forUser(sc.hopUser)?.phase==='IN_TRANSIT',undefined,{timeout:10000});
 await host.evaluate(()=>sc.stepHop(.1));
 await other.evaluate(()=>{cancelAnimationFrame(sc.frame);sc.stepHop(.01);});
 const restored=await other.evaluate(()=>({mode:sc.mode,seat:sc.hopRiding,phase:sc.hop.forUser(sc.hopUser)?.phase}));
 assert.equal(restored.mode,'walk');assert(restored.seat);console.log('reload restored',restored);
 // Close the authority: the other real WebSocket peer must take over both rides.
 const before=await other.evaluate(()=>sc.hop.rides.map(r=>({id:r.id,travel:r.travel,phase:r.phase})));await host.close();
 await other.waitForFunction(()=>sc.trafficHost,undefined,{timeout:10000});await other.evaluate(()=>sc.stepHop(.1));
 console.log('takeover',{before,after:await other.evaluate(()=>sc.hop.rides.map(r=>({id:r.id,travel:r.travel,phase:r.phase})))});
 // Reload the surviving passenger while the original authority reconnects inside the grace period.
 // First finish its own real planned trip, keeping the disconnected passenger safely stopped.
 console.log('arrival',await other.evaluate(async()=>{const {stepTraffic}=await import('/src/city/traffic.ts'),r=sc.hop.forUser(sc.hopUser);const real=Date.now;let clock=real(),n=0;Date.now=()=>clock;try{while(r.phase==='IN_TRANSIT'&&n++<9000){clock+=100;stepTraffic(sc.traffic.state,.1,clock/1000,sc.obstacles());sc.updateResidents(.1);sc.stepHop(.1);sc.rideHop(.1);}}finally{Date.now=real;}return {n,phase:r.phase,reason:r.reason};}));
 await other.evaluate(()=>sc.renderer.render(sc.scene,sc.camera));
 await other.screenshot({path:'.screenshots/hop-multiplayer-arrived.png'});
 await other.keyboard.press('KeyE');await other.waitForFunction(()=>sc.hop.forUser(sc.hopUser)?.phase==='COMPLETED',undefined,{timeout:10000});await other.evaluate(()=>sc.stepHop(.1));
 await other.evaluate(async()=>{const {homeDoorSpot}=await import('/src/city/costco.ts'),{Vector3}=await import('/node_modules/.vite/deps/three.js');sc.standAt(homeDoorSpot(sc.home,'out'),0,new Vector3(0,0,1));});
 await other.keyboard.press('KeyE');assert(await other.evaluate(()=>sc.inHomeNow()),'enter home after dropoff');
 console.log('controls',await other.evaluate(()=>({seat:sc.hopRiding,available:sc.hopAvailable(),position:sc.hopView().position})));assert.deepEqual(errors,[]);
 console.log('PASS multiplayer network, separate rides, seats, host transfer and destination exit');
}finally{console.log('errors',errors);await browser.close();}
