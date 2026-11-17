// Bake licensed source models into transparent, 16-direction pixel sheets.
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || '/home/yuying/.codex/skills/gamestudio/node_modules/playwright');
(async () => {
  const browser = await chromium.launch({ headless: true, executablePath: process.env.CHROMIUM_PATH || '/home/yuying/.cache/ms-playwright/chromium-1234/chrome-linux64/chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const page = await browser.newPage();
  await page.goto(process.env.CITY_URL || 'http://localhost:5173');
  const sheets = await page.evaluate(async () => {
    const T = await import('/node_modules/three/build/three.module.js');
    const { GLTFLoader } = await import('/node_modules/three/examples/jsm/loaders/GLTFLoader.js');
    const { fitSeaModel } = await import('/src/city/seaModel.ts');
    const { BOATS } = await import('/src/city/boat.ts');
    const loader = new GLTFLoader();
    const r = new T.WebGLRenderer({ alpha: true, antialias: false, preserveDrawingBuffer: true });
    r.setClearColor(0, 0); r.outputColorSpace = T.SRGBColorSpace; r.localClippingEnabled = true;
    const scene = new T.Scene();
    scene.add(new T.HemisphereLight(0xffffff, 0x586979, 2.5));
    const sun = new T.DirectionalLight(0xffffff, 2); sun.position.set(-3, 8, 5); scene.add(sun);
    const cam = new T.OrthographicCamera(-16, 16, 16, -16, 0.1, 300);
    cam.position.set(0, 100, 0); cam.up.set(0, 0, -1); cam.lookAt(0, 0, 0); cam.updateMatrixWorld();
    const shear = new T.Matrix4().set(1,0,0,0, 0,1,0,0, 0,-0.6,1,0, 0,0,0,1);
    const result = {};
    const configs = [
      ['leviathan', 20, 32, 3, 1], ['kraken', 16, 32, 1, 1], ['tentacle', 7, 16, 2, 4],
      ['navy', 4.5, 8, 0.5, 1], ['heli', 4, 8, 0, 2],
      ['cruiser', BOATS.cruiser.body.len * 2, 20, -0.45, 1],
      ['speedboat', BOATS.speedboat.body.len * 2, 6, -0.1, 1],
    ];
    for (const [kind, length, span, y, frames] of configs) {
      const boat = kind === 'cruiser' || kind === 'speedboat';
      const url = kind === 'heli' ? '/models/poly-pizza/helicopter.glb' : boat ? `/models/watercraft-kit/${kind === 'cruiser' ? 'ship-ocean-liner' : 'boat-speed-a'}.glb` : `/models/sea-monsters/${kind}.glb`;
      const g = await loader.loadAsync(url);
      let root;
      if (boat) {
        root = new T.Group(); root.add(g.scene);
        const box = new T.Box3().setFromObject(g.scene), size = box.getSize(new T.Vector3()), center = box.getCenter(new T.Vector3());
        // Same fitMatrix convention as boatModel: original +z is the bow.
        g.scene.position.set(-center.x, -box.min.y, -center.z);
        root.scale.setScalar(length / size.z);
      } else root = fitSeaModel(g.scene, kind, length);
      root.position.y = y;
      root.traverse(o => { if (o.isMesh && kind !== 'heli') for (const m of Array.isArray(o.material) ? o.material : [o.material]) m.clippingPlanes = [new T.Plane(new T.Vector3(0, 1, 0), 0)]; });
      scene.add(root);
      const tile = span * 16;
      r.setSize(tile, tile);
      Object.assign(cam, { left: -span/2, right: span/2, top: span/2, bottom: -span/2 }); cam.updateProjectionMatrix();
      cam.projectionMatrix.multiply(cam.matrixWorldInverse).multiply(shear).multiply(cam.matrixWorld);
      const canvas = document.createElement('canvas'); canvas.width = tile * 16; canvas.height = tile * frames;
      const ctx = canvas.getContext('2d'); ctx.imageSmoothingEnabled = false;
      const mixer = new T.AnimationMixer(g.scene);
      const clip = g.animations.find(c => /idle/i.test(c.name)) || g.animations[0];
      if (clip) mixer.clipAction(clip).play();
      for (let f = 0; f < frames; f++) for (let d = 0; d < 16; d++) {
        if (clip) mixer.setTime(f / frames * clip.duration);
        root.rotation.y = d * Math.PI / 8;
        root.updateMatrixWorld(true); r.render(scene, cam);
        ctx.drawImage(r.domElement, d * tile, f * tile);
      }
      // Quantize channels into a small, repeatable palette. Keep alpha hard-edged.
      const image = ctx.getImageData(0, 0, canvas.width, canvas.height);
      for (let i = 0; i < image.data.length; i += 4) {
        if (image.data[i + 3] < 128) { image.data[i + 3] = 0; continue; }
        image.data[i + 3] = 255;
        for (let c = 0; c < 3; c++) image.data[i + c] = Math.round(image.data[i + c] / 24) * 24;
      }
      ctx.putImageData(image, 0, 0);
      result[kind] = canvas.toDataURL();
      scene.remove(root); mixer.stopAllAction();
    }
    r.dispose(); return result;
  });
  const dir = path.resolve('web/public/sprites/sea'); fs.mkdirSync(dir, { recursive: true });
  for (const [kind, data] of Object.entries(sheets)) { fs.writeFileSync(path.join(dir, `${kind}.png`), Buffer.from(data.split(',')[1], 'base64')); console.log(kind); }
  await browser.close();
})().catch(e => { console.error(e); process.exit(1); });
