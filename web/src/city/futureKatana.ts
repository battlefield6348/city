import * as THREE from 'three';

/** AI 城的遊戲道具外觀，沿用既有握點並朝持物模型的 +x。 */
export function makeFutureKatana(): THREE.Group {
  const model = new THREE.Group();
  const blade = new THREE.Shape();
  blade.moveTo(0, -0.011);
  blade.quadraticCurveTo(0.115, -0.011, 0.213, 0.014);
  blade.lineTo(0.184, 0.029);
  blade.quadraticCurveTo(0.105, 0.01, 0, 0.012);
  blade.closePath();
  const steel = new THREE.ExtrudeGeometry(blade, { depth: 0.004, bevelEnabled: false, curveSegments: 7 });
  steel.translate(0, 0, -0.002);
  model.add(new THREE.Mesh(steel, new THREE.MeshLambertMaterial({ color: '#323037' })));

  const edge = new THREE.Shape();
  edge.moveTo(0.005, -0.0108);
  edge.quadraticCurveTo(0.115, -0.0108, 0.212, 0.014);
  edge.quadraticCurveTo(0.115, -0.006, 0.005, -0.006);
  edge.closePath();
  const edgeGeometry = new THREE.ExtrudeGeometry(edge, { depth: 0.005, bevelEnabled: false, curveSegments: 7 });
  edgeGeometry.translate(0, 0, -0.0025);
  model.add(new THREE.Mesh(edgeGeometry, new THREE.MeshLambertMaterial({
    color: '#d35326', emissive: '#f5531e', emissiveIntensity: 0.55,
  })));

  const box = (length: number, height: number, depth: number, x: number, color: string) => {
    const part = new THREE.Mesh(new THREE.BoxGeometry(length, height, depth), new THREE.MeshLambertMaterial({ color }));
    part.position.x = x;
    part.castShadow = true;
    model.add(part);
  };
  box(0.012, 0.044, 0.032, -0.006, '#945f42');
  box(0.067, 0.016, 0.014, -0.045, '#32262c');
  for (let index = 0; index < 4; index++) box(0.005, 0.017, 0.015, -0.023 - index * 0.013, '#943b32');
  box(0.008, 0.018, 0.016, -0.081, '#825543');
  return model;
}
