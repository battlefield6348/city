// 死神（S171 死亡筆記彩蛋）：方塊拼的黑袍骷髏、翅膀與鐮刀，原創造型。被寫名字的人身後浮現、倒下後往上飛走。
import * as THREE from 'three';

export const REAPER_SECONDS = 5; // 從現身到飛走消失

/** 原點在腳底、正面朝 +z；材質都是這隻自己的（淡出要改透明度），收掉時整組 dispose。 */
export function makeReaper(): THREE.Group {
  const g = new THREE.Group();
  const mat = (color: string) => new THREE.MeshLambertMaterial({ color, transparent: true });
  const robe = mat('#0b0b0f');
  const bone = mat('#e7e5e4');
  const add = (geo: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number) => {
    const mesh = new THREE.Mesh(geo, m);
    mesh.position.set(x, y, z);
    g.add(mesh);
    return mesh;
  };
  add(new THREE.ConeGeometry(0.17, 0.5, 10), robe, 0, 0.3, 0); // 黑袍（下襬飄在半空）
  add(new THREE.ConeGeometry(0.1, 0.12, 10, 1, true), robe, 0, 0.6, -0.01).rotation.x = Math.PI; // 兜帽
  add(new THREE.SphereGeometry(0.065, 10, 8), bone, 0, 0.58, 0.02); // 骷髏頭
  const eye = mat('#dc2626');
  eye.emissive = new THREE.Color('#dc2626');
  add(new THREE.SphereGeometry(0.012, 6, 4), eye, -0.022, 0.59, 0.075);
  add(new THREE.SphereGeometry(0.012, 6, 4), eye, 0.022, 0.59, 0.075);
  // 破爛的蝙蝠翅膀：兩片三角形扇面
  const wing = new THREE.Shape([new THREE.Vector2(0, 0), new THREE.Vector2(0.42, 0.22), new THREE.Vector2(0.36, 0.02), new THREE.Vector2(0.3, -0.12), new THREE.Vector2(0.12, -0.08)]);
  const wingMat = mat('#1c1917');
  wingMat.side = THREE.DoubleSide;
  for (const s of [1, -1]) {
    const w = new THREE.Mesh(new THREE.ShapeGeometry(wing), wingMat);
    w.position.set(0.05 * s, 0.48, -0.08);
    w.scale.x = s;
    w.rotation.y = s * 0.5;
    w.name = 'wing';
    g.add(w);
  }
  // 鐮刀：長柄加彎刀片
  const pole = add(new THREE.CylinderGeometry(0.008, 0.008, 0.75, 6), mat('#44403c'), 0.2, 0.4, 0.05);
  pole.rotation.z = 0.15;
  const blade = add(new THREE.TorusGeometry(0.12, 0.012, 4, 12, Math.PI * 0.8), mat('#a8a29e'), 0.15, 0.72, 0.05);
  blade.rotation.z = Math.PI * 0.55;
  return g;
}

/** t 秒時的樣子：前 0.6 秒從透明長出來、浮著拍翅膀，最後 1.5 秒往上飛走淡掉。 */
export function poseReaper(g: THREE.Group, t: number) {
  const fadeIn = Math.min(1, t / 0.6);
  const leave = Math.max(0, t - (REAPER_SECONDS - 1.5)) / 1.5;
  const opacity = fadeIn * (1 - leave);
  g.traverse((o) => {
    if (o instanceof THREE.Mesh) (o.material as THREE.Material).opacity = opacity;
    if (o.name === 'wing') o.rotation.x = Math.sin(t * 6) * 0.35;
  });
  g.position.y = g.userData.y0 + 0.12 + Math.sin(t * 2) * 0.03 + leave * leave * 4;
}
