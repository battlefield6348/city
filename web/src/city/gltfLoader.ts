// 外部貼圖共用的 GLTFLoader：同一個 loader 載的 glb，指到同一張外部貼圖（Kenney 各套件的 Textures/colormap.png）
// 只解碼一次、GPU 只傳一份。three 的快取只在同一個 glb 檔裡有效，城市裡同一張 512² 色票曾有 40 幾份貼圖、20 幾份點陣圖。
// 只在同一個 loader 內共用：用的地方會 close／dispose 自己那批貼圖（例如建築色票），跨 loader 共用會關掉別人的。
// 拿到的貼圖會被好幾個 glb 共用：不要 close 它的 ImageBitmap（dispose 沒關係，three 下次用到會重新上傳）
import type { Texture } from 'three';
import { LoaderUtils } from 'three';
import { GLTFLoader, type GLTFParser } from 'three/examples/jsm/loaders/GLTFLoader.js';

export function sharedTextureKey(uri: string, path: string, sampler: unknown): string {
  return `${LoaderUtils.resolveURL(uri, path)}|${JSON.stringify(sampler ?? {})}`;
}

export function gltfLoader(): GLTFLoader {
  const shared = new Map<string, Promise<Texture>>();
  return new GLTFLoader().register((parser: GLTFParser) => ({
    name: 'iini_shared_textures',
    loadTexture(index: number) {
      const json = parser.json;
      const def = json.textures[index];
      const src = json.images?.[def.source];
      if (!src?.uri || def.extensions || src.uri.startsWith('data:')) return null; // 內嵌圖片、壓縮貼圖照原本的流程
      const key = sharedTextureKey(src.uri, parser.options.path, json.samplers?.[def.sampler]);
      let p = shared.get(key);
      if (!p) {
        p = parser.loadTextureImage(index, def.source, parser.textureLoader) as Promise<Texture>; // 失敗時 three 自己回 null
        shared.set(key, p);
      }
      return p;
    },
  }));
}
