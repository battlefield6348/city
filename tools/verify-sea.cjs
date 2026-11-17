const {chromium}=require('/home/yuying/.codex/skills/gamestudio/node_modules/playwright');
(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:'/home/yuying/.cache/ms-playwright/chromium-1234/chrome-linux64/chrome',args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 const page=await browser.newPage({viewport:{width:1200,height:800}}); const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto(process.env.CITY_URL || 'http://127.0.0.1:5173');
 await page.evaluate(async()=>{
  const {CityScene}=await import('/src/city/CityScene.ts');const {layoutCity}=await import('/src/city/layout.ts');
  document.body.innerHTML='<div id="sea-test" style="position:fixed;inset:0"></div>';
  const issues=[];for(let i=0;i<12;i++) issues.push({key:`TEST-${i}`,type:i<3?'epic':'story',status:'done',priority:'medium',summary:'Sea test',parent_key:i<3?null:`TEST-${i%3}`,assignee_id:null,reporter_id:null,labels:[],due_date:null,sprint_id:null,story_points:3,children_total:0,children_done:0,created_at:'2026-10-01',updated_at:'2026-10-01',deleted_at:null});
  const events=new Proxy({},{get:()=>()=>{}}); const city=new CityScene(document.getElementById('sea-test'),events);city.setLayout(layoutCity(issues),true);city.setAvatar('male-a');window.seaTest=city;
 });
 await page.waitForFunction(()=>window.seaTest?.avatar && window.seaTest?.boats?.length>0 && window.seaTest?.seaLife?.templates?.has('leviathan'),{timeout:120000});
 const result=await page.evaluate(async()=>{
  const c=window.seaTest;const {SEA_Y}=await import('/src/city/pier.ts');const {beachWorld,shoreAt}=await import('/src/city/beach.ts');const {spawnPilotMonster}=await import('/src/city/seaEncounter.ts');
  c.setMode('walk');c.thirdPerson=true;c.look.enabled=false;c.controls.enabled=false;
  const boat=c.boats.find(b=>b.kind==='speedboat');
  // Put the boat well outside the old shallow-water boundary, then jump off.
  const beach=c.suburbs.beach;const p=beachWorld(beach,0,shoreAt(beach,0)+35);
  boat.state={x:p.x,z:p.z,heading:Math.atan2(beach.out.x,beach.out.z),speed:8,slip:0};c.boardBoat(boat);c.pressF();c.walk(0.1);
  const startSwim = { x: c.eye.x, z: c.eye.z };
  c.onKeyDown(new KeyboardEvent('keydown', { code: 'KeyW' }));
  for(let i=0;i<10;i++) c.walk(0.1);
  c.keys.clear();
  const canSwim = Math.hypot(c.eye.x-startSwim.x,c.eye.z-startSwim.z)>0.1;
  c.eye.set(startSwim.x,c.walkGround(startSwim,SEA_Y)+0.43,startSwim.z);
  const afterJump={swimming:c.swimmingAt(c.eye,c.feet()),nearBoat:c.nearBoat()===boat,speed:boat.state.speed,ring:!!c.avatar.root.getObjectByName('swim-ring')?.visible};
  if(c.nearBoat()===boat)c.pressF();
  const reboarded=c.boating===boat;
  c.leaveBoat();c.walk(0.1);
  boat.idle=29.9;c.updateBoats(0.2);const boatStayed=Math.hypot(boat.state.x-p.x,boat.state.z-p.z)<1;
  // Walk farther into the sea; it must not snap to the old shallow boundary.
  const out={x:c.eye.x+beach.out.x*5,z:c.eye.z+beach.out.z*5};const kept=c.keep(out,0.1,true,c.feet(),c.eye);
  const seaOpen=Math.hypot(kept.x-out.x,kept.z-out.z)<0.001;
  const dry=beachWorld(beach,0,shoreAt(beach,0)-3);c.eye.set(dry.x,c.groundAt(dry)+0.43,dry.z);c.updateAvatar(null,0.1);const dryRingHidden=!c.avatar.root.getObjectByName('swim-ring')?.visible;
  // Return to water and show a nearby Leviathan for visual inspection.
  c.leaveBoat();c.eye.set(p.x+Math.cos(boat.state.heading)*1.5,SEA_Y+0.2,p.z-Math.sin(boat.state.heading)*1.5);c.camera.position.set(c.eye.x+3,SEA_Y+2.5,c.eye.z+4);c.camera.lookAt(c.eye.x,SEA_Y+0.2,c.eye.z);cancelAnimationFrame(c.frame);
  c.seaLife.monster={...spawnPilotMonster('leviathan',1,{x:p.x+4,z:p.z-12,heading:1},beach,999),pilot:null};
  c.seaLife.render(0.1,true,false,0);c.updateAvatar(null,0.1);c.renderer.render(c.scene,c.camera);
  // Monster attacks damage the ring rather than immediately killing the swimmer.
  c.swimState = (await import('/src/city/swimming.ts')).freshSwim();
  const hpBefore = c.hp;
  for(let i=0;i<3;i++) c.monsterSwimHit('rocket');
  const ringBroken = c.swimState.ring===0 && c.swimState.breakAge===0 && c.hp===hpBefore;
  c.updateSwimming(20); const staminaRunning=c.swimState.stamina>0 && c.dead===null;
  c.boardBoat(boat);const rescued=c.swimState.ring===3 && c.swimState.drowning===0;c.leaveBoat();
  c.updateSwimming(0.1);for(let i=0;i<3;i++)c.monsterSwimHit('rifle');c.updateSwimming(45);
  const drowned=c.dead!==null;c.revive();
  c.swimState=(await import('/src/city/swimming.ts')).freshSwim();c.walk(0.1);
  c.keys.add('KeyW');c.walk(0.1);c.keys.clear();
  c.camera.position.set(c.eye.x+0.7,c.eye.y+0.3,c.eye.z+1.1);c.camera.lookAt(c.eye.x,c.eye.y-0.1,c.eye.z);
  c.renderer.render(c.scene,c.camera);
  return {afterJump,reboarded,boatStayed,seaOpen,dryRingHidden,canSwim,ringBroken,staminaRunning,rescued,drowned};
 });
 console.log(JSON.stringify(result));
 const sprintDistances=[];
 const shiftOrigin=await page.evaluate(()=>({x:window.seaTest.eye.x,y:window.seaTest.eye.y,z:window.seaTest.eye.z}));
 for(const shift of ['ShiftLeft','ShiftRight']) {
   await page.evaluate(p=>{const c=window.seaTest;c.eye.set(p.x,p.y,p.z);c.keys.clear();},shiftOrigin);
   await page.keyboard.down(shift);await page.keyboard.down('w');
   const d=await page.evaluate(p=>{const c=window.seaTest;for(let i=0;i<10;i++)c.walk(0.1);return Math.hypot(c.eye.x-p.x,c.eye.z-p.z);},shiftOrigin);
   sprintDistances.push(d);await page.keyboard.up('w');await page.keyboard.up(shift);
 }
 console.log(JSON.stringify({shiftDistances:sprintDistances}));
 if(sprintDistances[0]<0.1||Math.abs(sprintDistances[0]-sprintDistances[1])>0.001)process.exitCode=1;
 await page.waitForTimeout(1500);await page.screenshot({path:'/tmp/iini-swim-3d.png'});
 await page.evaluate(()=>{const c=window.seaTest;c.setView2d(true);c.trafficHost=false;});
 await page.waitForTimeout(8000);
 await page.evaluate(()=>{const c=window.seaTest;c.pixel.zoom=1;c.pixel.center={x:c.eye.x,z:c.eye.z-5};c.seaLife.render(0.1,true,true,0);c.pixel.movers.frame(c.pixelVehicles(),0);c.pixel.frame(0.1,c.pixelChars(),c.pixelCars(),[],{x:c.eye.x,y:c.eye.y-0.43,z:c.eye.z},true,0);c.renderPixel(c.pixel);});
 await page.screenshot({path:'/tmp/iini-swim-2d.png'});
 const beachEffects=await page.evaluate(async()=>{
   const c=window.seaTest;const {beachWorld,shoreAt}=await import('/src/city/beach.ts');
   const waterParticles=c.mud.count>0;
   c.setView2d(false);const beach=c.suburbs.beach;const dry=beachWorld(beach,0,shoreAt(beach,0)-2);
   c.eye.set(dry.x,c.groundAt(dry)+0.43,dry.z);c.beachPrev=null;c.beachStep=0;
   const before=c.beachTrails.count;c.keys.add('KeyA');for(let i=0;i<20;i++)c.walk(0.05);c.keys.clear();
   const {spawnPilotMonster,limbAt}=await import('/src/city/seaEncounter.ts');
   const {SEA_Y}=await import('/src/city/pier.ts');
   const m=spawnPilotMonster('kraken',99,{x:dry.x,z:dry.z,heading:0},beach,999);c.seaLife.monster=m;
   const limb=limbAt(m,0);const from={x:limb.x-3,z:limb.z},to={x:limb.x+3,z:limb.z};
   const blocked=c.keep(to,0.1,true,SEA_Y,from);
   return {waterParticles,sandFootprints:c.beachTrails.count>before,monsterCollision:blocked.x<limb.x-1.4};
 });
 console.log(JSON.stringify({pageErrors:errors,beachEffects}));
 if(!beachEffects.waterParticles||!beachEffects.sandFootprints||!beachEffects.monsterCollision)process.exitCode=1;
 await browser.close();
 if(!result.afterJump.swimming||!result.afterJump.nearBoat||!result.afterJump.ring||!result.reboarded||!result.boatStayed||!result.seaOpen||!result.dryRingHidden||!result.canSwim||!result.ringBroken||!result.staminaRunning||!result.rescued||!result.drowned||errors.length)process.exit(1);
})().catch(e=>{console.error(e);process.exit(1)});
