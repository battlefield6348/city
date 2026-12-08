import * as THREE from 'three';
import { releaseCanvasMaps } from './staleMaterials';
import type { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

// 載入一個 glb：每個 mesh 的節點位移烘進幾何，材質只留貼圖、顏色、透明度（場景自己建 Lambert 材質）
export async function loadMeshes(loader: GLTFLoader, url: string): Promise<KitMesh[]> {
  const gltf = await loader.loadAsync(url);
  gltf.scene.updateMatrixWorld(true);
  const meshes: KitMesh[] = [];
  gltf.scene.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    const src = o.material as THREE.MeshStandardMaterial;
    meshes.push({
      name: o.name,
      node: o.parent && o.parent !== gltf.scene ? o.parent.name : o.name,
      glow: src.emissiveMap ?? undefined,
      mat: src.name,
      geo: o.geometry.clone().applyMatrix4(o.matrixWorld),
      map: src.map,
      color: src.color.clone(),
      opacity: src.transparent ? src.opacity : 1
    });
    o.geometry.dispose();
    src.dispose();
  });
  return meshes;
}

// 建築模型、街景裝飾的幾何與貼圖（每次重建用的是 clone，這裡放的是原件）
export function disposeKit(kit: Record<string, KitMesh[]>) {
  for (const meshes of Object.values(kit)) {
    for (const m of meshes) {
      m.geo.dispose();
      m.map?.dispose();
    }
  }
}

// 整個 glTF 場景（角色）：幾何、材質、貼圖（連同解碼的 ImageBitmap）、骨架貼圖
export function disposeObject(root: THREE.Object3D) {
  root.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    if (o instanceof THREE.SkinnedMesh) o.skeleton.dispose();
    o.geometry.dispose();
    for (const m of [o.material].flat() as THREE.MeshStandardMaterial[]) {
      (m.map?.image as ImageBitmap | undefined)?.close?.();
      m.map?.dispose();
      m.dispose();
    }
  });
}

// 移出物件並釋放自身的幾何與材質，共用貼圖由素材包負責。
export function dropModel(scene: THREE.Scene, obj: THREE.Object3D) {
  scene.remove(obj);
  obj.traverse((m) => {
    if (m instanceof THREE.Sprite) return releaseCanvasMaps(m.material);
    if (!(m instanceof THREE.Mesh || m instanceof THREE.Line || m instanceof THREE.Points)) return;
    if (m instanceof THREE.SkinnedMesh) m.skeleton.dispose();
    m.geometry.dispose();
    releaseCanvasMaps(m.material);
  });
}

// 模型的一個 mesh：節點位移已烘進幾何
export interface KitMesh {
  name?: string; // glTF 節點名稱（槍的彈匣用）
  node?: string; // 多材質的節點 three 拆成好幾個子網格，這是原本節點的名稱（S225 賽博龐克套件分組用）
  glow?: THREE.Texture; // 只有發光貼圖、沒有顏色貼圖的材質（S225 賽博龐克套件的招牌）
  mat?: string; // 材質名稱（S222 展廳新車指定車身用）
  geo: THREE.BufferGeometry;
  map: THREE.Texture | null;
  color: THREE.Color;
  opacity: number;
}
