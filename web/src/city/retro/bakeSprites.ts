// 方案 A 的烤圖（S211）：把 Kenney Mini Characters（CC0）用 Retro 鏡頭同一種投影（shear、俯角 SPRITE_PITCH、北朝上）
// 一格一格畫成 8 方向的待機、走路、跑步，合成一張圖集。由 tools/bake-retro-sprites.cjs 在瀏覽器裡呼叫，遊戲不 import。
// 像素處理：不開反鋸齒、半透明邊收成全透明或全不透明、外面描一圈 1 像素深色外框。光照固定從左前上方（美術規範的光源方向）。
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { RetroView } from './RetroView';
import { ATLAS_H, ATLAS_W, DIRS, FOOT_ROW, FRAME_H, FRAME_W, SPRITE_CLIPS, SPRITE_MODELS, SPRITE_PITCH, SPRITE_PPU, frameIndex, framePixel } from './spriteAtlas';

/** 跟場景的 AVATAR_HEIGHT 一樣（城市裡人物的高度） */
const AVATAR_HEIGHT = 0.47;
const OUTLINE = [34, 30, 46] as const;

/** 半透明邊收成硬邊、外面描外框（就地改） */
export function pixelize(img: ImageData) {
  const { width: w, height: h, data } = img;
  const solid = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) solid[i] = data[i * 4 + 3]! >= 128 ? 1 : 0;
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      if (solid[i]) {
        data[i * 4 + 3] = 255;
        continue;
      }
      const near = (x > 0 && solid[i - 1]) || (x < w - 1 && solid[i + 1]) || (y > 0 && solid[i - w]) || (y < h - 1 && solid[i + w]);
      if (near) {
        data[i * 4] = OUTLINE[0];
        data[i * 4 + 1] = OUTLINE[1];
        data[i * 4 + 2] = OUTLINE[2];
        data[i * 4 + 3] = 255;
      } else data[i * 4 + 3] = 0;
    }
}

export async function bakeSpriteAtlas(): Promise<string> {
  const renderer = new THREE.WebGLRenderer({ antialias: false, alpha: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(1);
  renderer.setSize(FRAME_W, FRAME_H, false);
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  const scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight(0xffffff, 0x8a8f9c, 2.2));
  const sun = new THREE.DirectionalLight(0xffffff, 2.2);
  sun.position.set(-3, 6, 4);
  scene.add(sun);
  // 鏡頭中心往北挪，讓腳底（原點）落在第 FOOT_ROW 列
  const view = new RetroView({ projection: 'shear', pitch: SPRITE_PITCH, yaw: 0, height: FRAME_H / SPRITE_PPU });
  view.update(new THREE.Vector3(0, 0, (FRAME_H / 2 - FOOT_ROW - 0.5) / SPRITE_PPU), FRAME_W / FRAME_H, 0);

  const atlas = document.createElement('canvas');
  atlas.width = ATLAS_W;
  atlas.height = ATLAS_H;
  const g = atlas.getContext('2d')!;
  g.imageSmoothingEnabled = false;
  const scratch = document.createElement('canvas');
  scratch.width = FRAME_W;
  scratch.height = FRAME_H;
  const sg = scratch.getContext('2d', { willReadFrequently: true })!;
  const loader = new GLTFLoader();

  for (let m = 0; m < SPRITE_MODELS.length; m++) {
    const gltf = await loader.loadAsync(`/models/mini-characters/character-${SPRITE_MODELS[m]}.glb`);
    const root = gltf.scene;
    const box = new THREE.Box3().setFromObject(root);
    const s = AVATAR_HEIGHT / box.getSize(new THREE.Vector3()).y;
    root.scale.setScalar(s);
    root.position.y = -box.min.y * s;
    scene.add(root);
    const mixer = new THREE.AnimationMixer(root);
    for (let d = 0; d < DIRS; d++) {
      root.rotation.y = (d * Math.PI) / 4;
      for (const c of SPRITE_CLIPS) {
        const clip = THREE.AnimationClip.findByName(gltf.animations, c.clip)!;
        const action = mixer.clipAction(clip);
        for (let f = 0; f < c.frames; f++) {
          mixer.stopAllAction();
          action.reset().play();
          mixer.setTime((f / c.frames) * clip.duration);
          root.updateMatrixWorld(true);
          renderer.render(scene, view.camera);
          sg.clearRect(0, 0, FRAME_W, FRAME_H);
          sg.drawImage(renderer.domElement, 0, 0);
          const img = sg.getImageData(0, 0, FRAME_W, FRAME_H);
          pixelize(img);
          const p = framePixel(frameIndex(m, d, c.name, f));
          g.putImageData(img, p.x, p.y);
        }
      }
    }
    scene.remove(root);
  }
  renderer.dispose();
  return atlas.toDataURL('image/png');
}
