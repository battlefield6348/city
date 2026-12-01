import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { ensureGlassIds, fitMatrix, mergeStatic, partsObject, sliceY, splitTriangles } from './kitModel';

const part = (geo: THREE.BufferGeometry) => ({ geo, map: null, color: new THREE.Color('#ff0000') });

describe('fitMatrix', () => {
  it('轉正、縮到指定長度、原點在中心或指定點、最低點在 0', () => {
    // 機頭朝 +x、長 10（x 從 -2 到 8）、高 1 到 3
    const geo = new THREE.BoxGeometry(10, 2, 4).translate(3, 2, 0);
    const m = fitMatrix([part(geo)], -Math.PI / 2, 5);
    const box = new THREE.Box3().setFromBufferAttribute(geo.clone().applyMatrix4(m).getAttribute('position') as THREE.BufferAttribute);
    expect(box.max.z - box.min.z).toBeCloseTo(5);
    expect(box.max.x - box.min.x).toBeCloseTo(2);
    expect(box.min.y).toBeCloseTo(0);
    expect((box.min.z + box.max.z) / 2).toBeCloseTo(0);
    // 機頭（原本 x = 8）轉到 +z
    expect(new THREE.Vector3(8, 1, 0).applyMatrix4(m).z).toBeCloseTo(2.5);
    // 指定原點：原本的 (0, 0) 轉完是 (0, 0)，縮放後就在原點
    const at = fitMatrix([part(geo)], -Math.PI / 2, 5, { x: 0, z: 0 });
    expect(new THREE.Vector3(0, 1, 0).applyMatrix4(at).toArray().map((n) => +n.toFixed(6))).toEqual([0, 0, 0]);
  });
});

describe('splitTriangles', () => {
  it('三個頂點都符合的三角形切出來，其他留著，屬性跟著走', () => {
    const geo = new THREE.BoxGeometry(1, 1, 1); // 12 個三角形，上面那兩個 y 都是 0.5
    const [rest, top] = splitTriangles(geo, (a, b, c) => a.y > 0.4 && b.y > 0.4 && c.y > 0.4);
    expect(top.getAttribute('position').count).toBe(6);
    expect(rest.getAttribute('position').count).toBe(30);
    expect(top.getAttribute('normal').getY(0)).toBeCloseTo(1);
  });
});

describe('partsObject', () => {
  it('每台各自複製幾何與材質，recolor 換得到顏色', () => {
    const p = part(new THREE.BoxGeometry(1, 1, 1));
    const a = partsObject([p], () => new THREE.Color('#0000ff'));
    const b = partsObject([p]);
    const ma = a.children[0] as THREE.Mesh;
    const mb = b.children[0] as THREE.Mesh;
    expect(ma.geometry).not.toBe(p.geo);
    expect(ma.geometry).not.toBe(mb.geometry);
    expect((ma.material as THREE.MeshLambertMaterial).color.getHexString()).toBe('0000ff');
    expect((mb.material as THREE.MeshLambertMaterial).color.getHexString()).toBe('ff0000');
  });
});

describe('sliceY', () => {
  const area = (g: THREE.BufferGeometry) => {
    const p = g.getAttribute('position');
    const [a, b, c] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
    let sum = 0;
    for (let t = 0; t < p.count; t += 3) {
      a.fromBufferAttribute(p, t);
      b.fromBufferAttribute(p, t + 1);
      c.fromBufferAttribute(p, t + 2);
      sum += b.sub(a).cross(c.sub(a)).length() / 2;
    }
    return sum;
  };
  it('跨過邊界的面裁開，三段拼回來面積不變，每段都在範圍內', () => {
    const geo = new THREE.BoxGeometry(1, 3, 1).translate(0, 1.5, 0); // 側面整片從 0 跨到 3
    const parts = [sliceY(geo, -Infinity, 1), sliceY(geo, 1, 2.2), sliceY(geo, 2.2, Infinity)];
    expect(parts.reduce((s, g) => s + area(g), 0)).toBeCloseTo(area(geo.toNonIndexed()));
    const box = new THREE.Box3().setFromBufferAttribute(parts[1]!.getAttribute('position') as THREE.BufferAttribute);
    expect(box.min.y).toBeCloseTo(1);
    expect(box.max.y).toBeCloseTo(2.2);
    // uv 跟著內插：中段的 uv 不會超出原本的範圍
    const uv = parts[1]!.getAttribute('uv');
    for (let i = 0; i < uv.count; i++) expect(uv.getY(i)).toBeGreaterThanOrEqual(0);
  });
});

describe('mergeStatic', () => {
  it('同材質的零件併成一塊、位置照舊，keep 的子樹不動', () => {
    const red = () => new THREE.MeshLambertMaterial({ color: '#ff0000' });
    const root = new THREE.Group();
    root.position.set(10, 0, 0); // root 自己的位置不能烘進去
    const a = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), red());
    const b = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), red());
    b.position.set(0, 2, 0);
    const blue = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshLambertMaterial({ color: '#0000ff' }));
    const rotor = new THREE.Group().add(new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), red()));
    root.add(a, new THREE.Group().add(b), blue, rotor);
    expect(mergeStatic(root, [rotor])).toBe(1);
    const meshes: THREE.Mesh[] = [];
    root.traverse((o) => o instanceof THREE.Mesh && meshes.push(o));
    expect(meshes).toHaveLength(3); // 紅（合併）、藍、旋翼裡那塊
    expect(rotor.children).toHaveLength(1);
    const merged = meshes.find((m) => m.parent === root && (m.material as THREE.MeshLambertMaterial).color.getHexString() === 'ff0000')!;
    merged.geometry.computeBoundingBox();
    expect(merged.geometry.boundingBox!.min.y).toBeCloseTo(-0.5);
    expect(merged.geometry.boundingBox!.max.y).toBeCloseTo(2.5);
    expect(merged.geometry.boundingBox!.min.x).toBeCloseTo(-0.5); // 沒有把 root 的 x 10 烘進去
  });
});

describe('ensureGlassIds', () => {
  // 玻璃格 (5, 1) 的 uv 中心、牆格 (0, 2)
  const G = [5.5 / 8, 1.5 / 4];
  const W = [0.5 / 8, 2.5 / 4];
  const quad = (x: number, y0: number, y1: number, uv: number[]) => ({
    pos: [x, y0, 0, x + 0.1, y0, 0, x + 0.1, y1, 0, x, y0, 0, x + 0.1, y1, 0, x, y1, 0],
    uv: Array.from({ length: 6 }, () => uv).flat()
  });
  it('每扇玻璃一個編號（同位置的頂點算相連），高帷幕加 .5，牆是 0', () => {
    const qs = [quad(0, 0, 0.1, G), quad(1, 0, 0.1, G), quad(2, 0, 1, G), quad(3, 0, 1, W)];
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(qs.flatMap((q) => q.pos), 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(qs.flatMap((q) => q.uv), 2));
    ensureGlassIds(geo);
    const ids = [...(geo.getAttribute('glassId').array as Float32Array)];
    const per = [0, 1, 2, 3].map((q) => new Set(ids.slice(q * 6, q * 6 + 6)));
    expect(per.map((s) => s.size)).toEqual([1, 1, 1, 1]); // 一扇內同一個編號（沒共用索引也靠位置連起來）
    const [a, b, c, w] = per.map((s) => [...s][0]!);
    expect(a).not.toBe(b);
    expect(Number.isInteger(a) && Number.isInteger(b)).toBe(true);
    expect(c! % 1).toBe(0.5);
    expect(w).toBe(0);
  });
});
