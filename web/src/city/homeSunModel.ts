import * as THREE from 'three';
import { HOME_D } from './costco';
import { SUN_FLOOR_Y, SUN_WINDOWS, sunPatches, type Poly } from './homeSun';

/**
 * 陽光照進住家的畫面（2026-11-27 使用者）：地上的暖黃光斑（每扇南面玻璃一塊，裡外兩層讓邊緣柔一點，疊加）
 * 與玻璃斜射到地上的淡淡光柱（上緣亮、往地板淡掉）。掛在住家 root 底下（本地座標）。
 * `update(light, strength)`：light 是光線前進方向，strength 0～1（白天、晴天、走進城市才有）；方向沒變多少就不重算幾何。
 */
export interface HomeSunView {
  root: THREE.Group;
  update: (light: THREE.Vector3, strength: number) => void;
  dispose: () => void;
}

const MAX_V = 16;
const WARM = new THREE.Color('#ffd79a');
const WALL_Z = HOME_D / 2 - 0.09;

function fanGeometry() {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(MAX_V * 3 * 3), 3));
  g.setDrawRange(0, 0);
  return g;
}

function setFan(g: THREE.BufferGeometry, poly: Poly, shrink: number, y: number) {
  const pos = g.getAttribute('position') as THREE.BufferAttribute;
  const cx = poly.reduce((s, p) => s + p.x, 0) / poly.length;
  const cz = poly.reduce((s, p) => s + p.z, 0) / poly.length;
  const at = (p: { x: number; z: number }) => [cx + (p.x - cx) * shrink, y, cz + (p.z - cz) * shrink] as const;
  let n = 0;
  for (let i = 1; i + 1 < poly.length && n < MAX_V; i++) {
    for (const p of [poly[0]!, poly[i]!, poly[i + 1]!]) pos.setXYZ(n++, ...at(p));
  }
  pos.needsUpdate = true;
  g.setDrawRange(0, n);
  g.computeBoundingSphere();
}

export function makeHomeSunView(): HomeSunView {
  const root = new THREE.Group();
  root.visible = false;
  const outerMat = new THREE.MeshBasicMaterial({ color: WARM, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending });
  const innerMat = outerMat.clone();
  const patches = SUN_WINDOWS.map(() => {
    const outer = new THREE.Mesh(fanGeometry(), outerMat);
    const inner = new THREE.Mesh(fanGeometry(), innerMat);
    for (const m of [outer, inner]) {
      m.renderOrder = 3;
      m.frustumCulled = false;
      root.add(m);
    }
    return { outer, inner };
  });

  // 光柱：玻璃上下緣四個角連到地上四個角，畫四個側面；頂點帶亮度（玻璃那端亮、地上那端淡）
  const shaftMat = new THREE.ShaderMaterial({
    uniforms: { color: { value: WARM }, strength: { value: 0 } },
    vertexShader: 'attribute float glow; varying float vGlow; void main() { vGlow = glow; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'uniform vec3 color; uniform float strength; varying float vGlow; void main() { gl_FragColor = vec4(color * strength * vGlow, 1.0); }',
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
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
      outerMat.opacity = 0.14 * strength;
      innerMat.opacity = 0.16 * strength;
      shaftMat.uniforms.strength!.value = 0.05 * strength;
      if (last.distanceToSquared(light) < 1e-5) return;
      last.copy(light);
      const polys = sunPatches(light);
      const lit = light.y < -0.05 && light.z < -0.05;
      SUN_WINDOWS.forEach((w, i) => {
        const p = polys[i]!.length ? polys[i]! : null;
        const { outer, inner } = patches[i]!;
        if (p) {
          setFan(outer.geometry, p, 1, SUN_FLOOR_Y);
          setFan(inner.geometry, p, 0.82, SUN_FLOOR_Y + 0.001);
        } else {
          outer.geometry.setDrawRange(0, 0);
          inner.geometry.setDrawRange(0, 0);
        }
        shafts[i]!.visible = lit && !!p;
        if (lit && p) setShaft(shafts[i]!, w, light);
      });
    },
    dispose() {
      root.removeFromParent();
      for (const { outer, inner } of patches) {
        outer.geometry.dispose();
        inner.geometry.dispose();
      }
      for (const s of shafts) s.geometry.dispose();
      outerMat.dispose();
      innerMat.dispose();
      shaftMat.dispose();
    },
  };
}
