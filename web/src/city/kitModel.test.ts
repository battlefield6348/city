import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { fitMatrix, partsObject, splitTriangles } from './kitModel';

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
