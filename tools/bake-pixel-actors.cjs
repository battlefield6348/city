// Bake the project's CC0 Kenney characters and licensed motorcycle into pixel sprites.
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
(async () => {
 const browser = await chromium.launch({headless:true,args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 const page = await browser.newPage();
 await page.goto('http://localhost:5173');
 const result = await page.evaluate(async () => {
  const THREE = await import('/node_modules/three/build/three.module.js');
  const {GLTFLoader} = await import('/node_modules/three/examples/jsm/loaders/GLTFLoader.js');
  const loader = new GLTFLoader();
  const renderer = new THREE.WebGLRenderer({alpha:true,antialias:false,preserveDrawingBuffer:true});
  renderer.setSize(32,32); renderer.setClearColor(0,0); renderer.outputColorSpace=THREE.SRGBColorSpace;
  const scene=new THREE.Scene(); scene.add(new THREE.HemisphereLight(0xffffff,0x8994a4,2.5));
  const sun=new THREE.DirectionalLight(0xffffff,2);sun.position.set(-3,7,5);scene.add(sun);
  const camera=new THREE.OrthographicCamera(-0.85,0.85,0.85,-0.85,0.01,100);
  camera.position.set(0,3.7,7);camera.lookAt(0,0.85,0);
  const atlas=document.createElement('canvas');atlas.width=9*32;atlas.height=13*4*32;const g=atlas.getContext('2d');g.imageSmoothingEnabled=false;
  const avatars=['male-a','male-b','male-c','male-d','male-e','male-f','female-a','female-b','female-c','female-d','female-e','female-f','male-a'];
  const headings=[0,Math.PI,Math.PI/2,-Math.PI/2];
  for(let a=0;a<avatars.length;a++){
   const gltf=await loader.loadAsync('/models/mini-characters/character-'+avatars[a]+'.glb');
   const root=gltf.scene;const box=new THREE.Box3().setFromObject(root);const size=box.getSize(new THREE.Vector3());
   root.scale.setScalar(1.45/size.y);root.position.y=-box.min.y*root.scale.y;scene.add(root);
   if(a===12) root.traverse(o=>{if(o.isMesh&&o.name==='body-mesh'){o.material=new THREE.MeshStandardMaterial({color:'#203858',roughness:1});}});
   const mixer=new THREE.AnimationMixer(root);const idle=mixer.clipAction(gltf.animations.find(c=>c.name==='idle'));const walk=mixer.clipAction(gltf.animations.find(c=>c.name==='walk'));
   for(let d=0;d<4;d++)for(let f=0;f<9;f++){
    mixer.stopAllAction();const action=f===0?idle:walk;action.reset().play();mixer.setTime(f===0?0:((f-1)/8)*action.getClip().duration);root.rotation.y=headings[d];root.updateMatrixWorld(true);renderer.render(scene,camera);
    const x=f*32,y=(a*4+d)*32;g.drawImage(renderer.domElement,x,y);
    if(a===12){const pixels=g.getImageData(x,y,32,32).data;let top=32,left=32,right=0;for(let py=0;py<32;py++)for(let px=0;px<32;px++)if(pixels[(py*32+px)*4+3]>128){top=Math.min(top,py);if(py<top+5){left=Math.min(left,px);right=Math.max(right,px);}}const cx=Math.round((left+right)/2);g.fillStyle='#172a47';g.fillRect(x+cx-5,y+top,10,3);g.fillRect(x+cx-6,y+top+3,12,1);if(d!==1){g.fillStyle='#f2c75b';g.fillRect(x+cx,y+top+1,2,2);}}
   }
   scene.remove(root);
  }
  const bikeGLTF=await loader.loadAsync('/models/poly-pizza/motorcycle.glb');const bike=bikeGLTF.scene;const bikeBox=new THREE.Box3().setFromObject(bike);const bs=bikeBox.getSize(new THREE.Vector3());const center=bikeBox.getCenter(new THREE.Vector3());bike.position.sub(center);const group=new THREE.Group();group.add(bike);group.scale.setScalar(1.7/Math.max(bs.x,bs.z));scene.add(group);
  // Match the long axis to north/south, then render parked and seated-rider views.
  if(bs.x>bs.z)bike.rotation.y=Math.PI/2;
  const riderGLTF=await loader.loadAsync('/models/mini-characters/character-male-a.glb');const rider=riderGLTF.scene;const rb=new THREE.Box3().setFromObject(rider);rider.scale.setScalar(0.95/rb.getSize(new THREE.Vector3()).y);const mixer=new THREE.AnimationMixer(rider);mixer.clipAction(riderGLTF.animations.find(c=>c.name==='drive')).play();mixer.setTime(0);rider.position.set(0,0.12,0.05);scene.add(rider);
  camera.position.set(0,6,0.001);camera.up.set(0,0,-1);camera.lookAt(0,0,0);camera.left=-1;camera.right=1;camera.top=1;camera.bottom=-1;camera.updateProjectionMatrix();
  const moto=document.createElement('canvas');moto.width=32;moto.height=32;const mg=moto.getContext('2d');for(let f=0;f<2;f++){rider.visible=f===1;renderer.render(scene,camera);mg.drawImage(renderer.domElement,8,0,16,32,f*16,0,16,32);}
  renderer.dispose();return {actors:atlas.toDataURL(),motorcycle:moto.toDataURL()};
 });
 const out=path.resolve('web/public/sprites/baked-actors');fs.mkdirSync(out,{recursive:true});for(const [name,data] of Object.entries(result))fs.writeFileSync(path.join(out,name+'.png'),Buffer.from(data.split(',')[1],'base64'));
 await browser.close();
})().catch(e=>{console.error(e);process.exit(1)});
