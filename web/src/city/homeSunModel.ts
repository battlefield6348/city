import * as THREE from 'three';
import { HOME_D } from './costco';
import { SUN_FLOOR_Y, SUN_WINDOWS, sunPatches, type Poly } from './homeSun';

// 每扇窗的直向窗框數（光斑上要留暗條）：折疊門 6 片、上方挑高玻璃 1 片、電視東側那扇中間一道框
const PANES = [6, 1, 2];

/**
 * 陽光照進住家的畫面（2026-11-27 使用者）：地上的暖黃光斑（每扇南面玻璃一塊，貼圖邊緣柔和淡出、直向窗框留暗條，疊加）
 * 與玻璃斜射到地上的淡淡光柱（上緣亮、往地板淡掉）。掛在住家 root 底下（本地座標）。
 * `update(light, strength)`：light 是光線前進方向，strength 0～1（白天、晴天、走進城市才有）；方向沒變多少就不重算幾何。
 */
export interface HomeSunView {
  root: THREE.Group;
  update: (light: THREE.Vector3, strength: number) => void;
  dispose: () => void;
}

const MAX_V = 16;

// 光斑貼圖（2026-11-27 使用者截圖：原本是邊緣銳利、又亮又白的色塊）：邊緣柔和淡出，直向窗框留暗條
function patchTexture(panes: number) {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const g = c.getContext('2d')!;
  const img = g.createImageData(c.width, c.height);
  const edge = (t: number) => Math.min(1, t / 0.12, (1 - t) / 0.12);
  for (let y = 0; y < c.height; y++) {
    for (let x = 0; x < c.width; x++) {
      const u = x / (c.width - 1);
      const v = y / (c.height - 1);
      let a = Math.max(0, edge(u)) * Math.max(0, edge(v));
      a = a * a * (3 - 2 * a);
      const f = (u * panes) % 1; // 窗框：每片玻璃左右邊各一條暗條
      if (panes > 1 && (f < 0.03 || f > 0.97)) a *= 0.2;
      const i = (y * c.width + x) * 4;
      img.data[i] = 255;
      img.data[i + 1] = 236;
      img.data[i + 2] = 196;
      img.data[i + 3] = Math.round(a * 255);
    }
  }
  g.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
const WARM = new THREE.Color('#ffd79a');
const WALL_Z = HOME_D / 2 - 0.09;

function fanGeometry() {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(MAX_V * 3 * 3), 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(MAX_V * 3 * 2), 2));
  g.setDrawRange(0, 0);
  return g;
}

/** uvOf：地上一點換回窗上的位置（0～1），平行光把矩形投到地上是仿射的，三個角就能反算。 */
function setFan(g: THREE.BufferGeometry, poly: Poly, y: number, uvOf: (p: { x: number; z: number }) => [number, number]) {
  const pos = g.getAttribute('position') as THREE.BufferAttribute;
  const uv = g.getAttribute('uv') as THREE.BufferAttribute;
  let n = 0;
  for (let i = 1; i + 1 < poly.length && n < MAX_V; i++) {
    for (const p of [poly[0]!, poly[i]!, poly[i + 1]!]) {
      pos.setXYZ(n, p.x, y, p.z);
      uv.setXY(n, ...uvOf(p));
      n++;
    }
  }
  pos.needsUpdate = true;
  uv.needsUpdate = true;
  g.setDrawRange(0, n);
  g.computeBoundingSphere();
}

export function makeHomeSunView(): HomeSunView {
  const root = new THREE.Group();
  root.visible = false;
  const patches = SUN_WINDOWS.map((_, i) => {
    const map = patchTexture(PANES[i] ?? 1);
    const mat = new THREE.MeshBasicMaterial({ map, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending });
    const mesh = new THREE.Mesh(fanGeometry(), mat);
    mesh.renderOrder = 3;
    mesh.frustumCulled = false;
    root.add(mesh);
    return { mesh, mat, map };
  });

  // 光柱：玻璃上下緣四個角連到地上四個角，畫四個側面；頂點帶亮度（玻璃那端亮、地上那端淡）
  // 使用 CustomBlending 只疊加 RGB、不改寫畫布 alpha，避免光柱蓋住客廳電視 CSS3D 透明挖洞造成破圖變黑
  const shaftMat = new THREE.ShaderMaterial({
    uniforms: { color: { value: WARM }, strength: { value: 0 } },
    vertexShader: 'attribute float glow; varying float vGlow; void main() { vGlow = glow; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'uniform vec3 color; uniform float strength; varying float vGlow; void main() { gl_FragColor = vec4(color * strength * vGlow, 1.0); }',
    transparent: true,
    depthWrite: false,
    blending: THREE.CustomBlending,
    blendEquation: THREE.AddEquation,
    blendSrc: THREE.OneFactor,
    blendDst: THREE.OneFactor,
    blendSrcAlpha: THREE.ZeroFactor,
    blendDstAlpha: THREE.OneFactor,
    side: THREE.DoubleSide,
  });
  const shafts = SUN_WINDOWS.map(() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(4 * 6 * 3), 3));
    g.setAttribute('glow', new THREE.Float32BufferAttribute(new Float32Array(4 * 6), 1));
    const m = new THREE.Mesh(g, shaftMat);
    m.frustumCulled = false;
    m.renderOrder = 3;
    root.add(m);
    return m;
  });
  const setShaft = (m: THREE.Mesh, w: (typeof SUN_WINDOWS)[number], light: THREE.Vector3) => {
    const pos = m.geometry.getAttribute('position') as THREE.BufferAttribute;
    const glow = m.geometry.getAttribute('glow') as THREE.BufferAttribute;
    const top = [
      [w.x0, w.y1],
      [w.x1, w.y1],
      [w.x1, w.y0],
      [w.x0, w.y0],
    ] as const;
    // 地上那端：沿光線到地板，北邊最多到北牆內側
    const floor = top.map(([x, y]) => {
      const t = Math.min((SUN_FLOOR_Y - y) / light.y, (-HOME_D / 2 + 0.1 - WALL_Z) / light.z);
      return [x + light.x * t, y + light.y * t, WALL_Z + light.z * t] as const;
    });
    let n = 0;
    const put = (p: readonly [number, number, number], g: number) => {
      pos.setXYZ(n, p[0], p[1], p[2]);
      glow.setX(n, g);
      n++;
    };
    for (let i = 0; i < 4; i++) {
      const a = [top[i]![0], top[i]![1], WALL_Z] as const;
      const b = [top[(i + 1) % 4]![0], top[(i + 1) % 4]![1], WALL_Z] as const;
      const c = floor[(i + 1) % 4]!;
      const d = floor[i]!;
      put(a, 1); put(b, 1); put(c, 0);
      put(a, 1); put(c, 0); put(d, 0);
    }
    pos.needsUpdate = true;
    glow.needsUpdate = true;
  };

  const last = new THREE.Vector3(0, 1, 0);
  return {
    root,
    update(light: THREE.Vector3, strength: number) {
      const on = strength > 0.02;
      root.visible = on;
      if (!on) return;
      for (const p of patches) p.mat.opacity = 0.32 * strength;
      shaftMat.uniforms.strength!.value = 0.035 * strength;
      if (last.distanceToSquared(light) < 1e-5) return;
      last.copy(light);
      const polys = sunPatches(light);
      const lit = light.y < -0.05 && light.z < -0.05;
      SUN_WINDOWS.forEach((w, i) => {
        const p = polys[i]!.length ? polys[i]! : null;
        const { mesh } = patches[i]!;
        if (p) {
          const proj = (x: number, y: number) => {
            const t = (SUN_FLOOR_Y - y) / light.y;
            return { x: x + light.x * t, z: WALL_Z + light.z * t };
          };
          const a = proj(w.x0, w.y0);
          const b = proj(w.x1, w.y0);
          const d = proj(w.x0, w.y1);
          const e1 = { x: b.x - a.x, z: b.z - a.z };
          const e2 = { x: d.x - a.x, z: d.z - a.z };
          const det = e1.x * e2.z - e1.z * e2.x || 1e-6;
          setFan(mesh.geometry, p, SUN_FLOOR_Y, (q) => {
            const rx = q.x - a.x;
            const rz = q.z - a.z;
            return [(rx * e2.z - rz * e2.x) / det, (e1.x * rz - e1.z * rx) / det];
          });
        } else mesh.geometry.setDrawRange(0, 0);
        shafts[i]!.visible = lit && !!p;
        if (lit && p) setShaft(shafts[i]!, w, light);
      });
    },
    dispose() {
      root.removeFromParent();
      for (const { mesh, mat, map } of patches) {
        mesh.geometry.dispose();
        mat.dispose();
        map.dispose();
      }
      for (const s of shafts) s.geometry.dispose();
      shaftMat.dispose();
    },
  };
}
