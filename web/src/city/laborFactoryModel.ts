/**
 * AI 城市「算力勞改礦場工廠」3D 模型：
 * - 重型多鎖金屬金庫大門（參考銀行金庫：粗絞鏈、6 根圓柱鎖栓、雙面中央轉盤手輪與密碼盤；開門跑 1 秒轉盤縮栓＋旋開動畫）
 * - 一樓門口 2 名持電擊警棍的星際衛兵（即時同步追打／站崗位置與揮棍動作）
 * - 二樓工業監視貓道平台＋護欄＋2 名居高臨下監視樓下的星際衛兵
 * - 5 名使用真實玩家同款 GLB 模型（male-a）的苦工 NPC 持續揮鎬挖礦，以及 5 座受擊震動的發光礦石堆
 */
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { clone as cloneSkeleton } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { avatarModelUrl } from './avatars';
import {
  activeToolboxLocal,
  BELT_LOCAL,
  FACTORY_DOOR_HALF_W,
  FACTORY_H,
  FACTORY_HALF,
  LABOR_QUOTA,
  ORE_NODES,
  SPOTLIGHT_RADIUS,
  TOOLBOX_LOCAL,
  type LaborFactoryState,
} from './laborFactory';

export interface LaborFactoryView {
  root: THREE.Group;
  update(state: LaborFactoryState, dt: number): void;
  dispose(): void;
}

function makeCanvasSign(text: string, sub: string, bg: string, accent: string): THREE.CanvasTexture {
  const cv = document.createElement('canvas');
  cv.width = 512;
  cv.height = 128;
  const ctx = cv.getContext('2d')!;
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, cv.width, cv.height);
  ctx.strokeStyle = accent;
  ctx.lineWidth = 6;
  ctx.strokeRect(5, 5, cv.width - 10, cv.height - 10);
  ctx.fillStyle = accent;
  ctx.font = 'bold 40px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(text, cv.width / 2, 60);
  ctx.fillStyle = '#e2e8f0';
  ctx.font = '23px sans-serif';
  ctx.fillText(sub, cv.width / 2, 100);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function makeLaborFactoryView(state: LaborFactoryState): LaborFactoryView {
  const root = new THREE.Group();
  const hx = FACTORY_HALF.x;
  const hz = FACTORY_HALF.z;
  const h = FACTORY_H;
  const dw = FACTORY_DOOR_HALF_W;
  const doorH = 1.62;

  const metalMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.65, metalness: 0.35, emissive: 0x1e293b, emissiveIntensity: 0.35 });
  const darkMetalMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.72, metalness: 0.4, emissive: 0x0f172a, emissiveIntensity: 0.25 });
  const vaultSteelMat = new THREE.MeshStandardMaterial({ color: 0xd1d5db, roughness: 0.26, metalness: 0.82, emissive: 0x1e293b, emissiveIntensity: 0.16 });
  const vaultChromeMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.18, metalness: 0.92 });
  const vaultFrameMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.5, metalness: 0.65 });
  const hazardMat = new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.52, emissive: 0xca8a04, emissiveIntensity: 0.45 });
  const rustPipeMat = new THREE.MeshStandardMaterial({ color: 0x9a3412, roughness: 0.78, metalness: 0.3 });
  const floorMat = new THREE.MeshStandardMaterial({ color: 0x3b4454, roughness: 0.86, emissive: 0x1e293b, emissiveIntensity: 0.28 });
  const lampMat = new THREE.MeshBasicMaterial({ color: 0xfef08a, toneMapped: false });

  // 1) 地基與廠房四面牆＋屋頂＋工業煙囪
  const floor = new THREE.Mesh(new THREE.BoxGeometry(hx * 2 + 0.4, 0.08, hz * 2 + 0.4), floorMat);
  floor.position.set(0, 0.04, 0);
  floor.receiveShadow = true;
  root.add(floor);

  const wallT = 0.16;
  const backWall = new THREE.Mesh(new THREE.BoxGeometry(hx * 2, h, wallT), metalMat);
  backWall.position.set(0, h / 2, hz);
  root.add(backWall);

  for (const side of [-1, 1]) {
    const sideWall = new THREE.Mesh(new THREE.BoxGeometry(wallT, h, hz * 2), metalMat);
    sideWall.position.set(side * hx, h / 2, 0);
    root.add(sideWall);
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(wallT + 0.04, 0.16, hz * 2 - 0.1), hazardMat);
    stripe.position.set(side * hx, 0.55, 0);
    root.add(stripe);
    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, h - 0.4, 10), rustPipeMat);
    pipe.position.set(side * (hx + 0.14), h / 2, 1.2);
    root.add(pipe);
  }

  // 北側前牆左右兩段＋厚重金庫門框＋門楣
  const frontSegW = hx - dw;
  for (const side of [-1, 1]) {
    const fw = new THREE.Mesh(new THREE.BoxGeometry(frontSegW, h, wallT), metalMat);
    fw.position.set(side * (dw + frontSegW / 2), h / 2, -hz);
    root.add(fw);
    const jamb = new THREE.Mesh(new THREE.BoxGeometry(0.14, doorH + 0.14, 0.3), vaultFrameMat);
    jamb.position.set(side * (dw + 0.05), doorH / 2 + 0.06, -hz);
    root.add(jamb);
  }
  const lintel = new THREE.Mesh(new THREE.BoxGeometry(dw * 2 + 0.24, h - doorH, wallT), darkMetalMat);
  lintel.position.set(0, doorH + (h - doorH) / 2, -hz);
  root.add(lintel);
  const topFrame = new THREE.Mesh(new THREE.BoxGeometry(dw * 2 + 0.24, 0.14, 0.3), vaultFrameMat);
  topFrame.position.set(0, doorH + 0.08, -hz);
  root.add(topFrame);

  // 2) 重型金屬多鎖金庫大門（左絞鏈旋開＋雙面轉盤手輪＋6 根可縮回鎖栓）
  const vaultHinge = new THREE.Group();
  vaultHinge.position.set(-dw, 0.08, -hz);
  root.add(vaultHinge);

  const doorW = dw * 2 - 0.04;
  const vaultSlab = new THREE.Mesh(new THREE.BoxGeometry(doorW, doorH, 0.16), vaultSteelMat);
  vaultSlab.position.set(doorW / 2, doorH / 2, 0);
  vaultHinge.add(vaultSlab);

  // 左側上下雙粗絞鏈
  for (const hy of [0.34, doorH - 0.34]) {
    const hingeCyl = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.28, 12), vaultChromeMat);
    hingeCyl.position.set(0.04, hy, -0.08);
    vaultHinge.add(hingeCyl);
    const hingeArm = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.12, 0.1), vaultFrameMat);
    hingeArm.position.set(0.18, hy, -0.07);
    vaultHinge.add(hingeArm);
  }

  // 右側 4 根＋上下各 1 根粗圓柱金屬鎖栓（解鎖動畫時同步向內縮回！）
  interface BoltItem {
    mesh: THREE.Mesh;
    axis: 'x' | 'y';
    closedPos: number;
    openPos: number;
  }
  const vaultBolts: BoltItem[] = [];
  for (let i = 0; i < 4; i++) {
    const by = 0.28 + i * ((doorH - 0.56) / 3);
    const bolt = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 0.22, 10), vaultChromeMat);
    bolt.rotation.z = Math.PI / 2;
    bolt.position.set(doorW + 0.04, by, 0);
    vaultHinge.add(bolt);
    vaultBolts.push({ mesh: bolt, axis: 'x', closedPos: doorW + 0.04, openPos: doorW - 0.14 });
  }
  for (const [by, openY] of [
    [doorH + 0.04, doorH - 0.14],
    [-0.02, 0.16],
  ] as const) {
    const bolt = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 0.22, 10), vaultChromeMat);
    bolt.position.set(doorW * 0.5, by, 0);
    vaultHinge.add(bolt);
    vaultBolts.push({ mesh: bolt, axis: 'y', closedPos: by, openPos: openY });
  }

  // 雙面中央轉盤手輪＋密碼盤（內外兩面都看得到五爪轉盤！）
  const vaultWheels: THREE.Group[] = [];
  for (const faceZ of [-0.11, 0.11]) {
    const wheel = new THREE.Group();
    wheel.position.set(doorW * 0.48, doorH * 0.5, faceZ);
    const dial = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.18, 0.06, 18), vaultFrameMat);
    dial.rotation.x = Math.PI / 2;
    wheel.add(dial);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.022, 8, 18), vaultChromeMat);
    wheel.add(ring);
    for (let s = 0; s < 4; s++) {
      const spoke = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.62, 8), vaultChromeMat);
      spoke.rotation.z = (s * Math.PI) / 4;
      wheel.add(spoke);
    }
    vaultHinge.add(wheel);
    vaultWheels.push(wheel);

    // 側邊粗拉手把
    const handle = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.38, 0.08), vaultChromeMat);
    handle.position.set(doorW - 0.18, doorH * 0.5, faceZ * 1.15);
    vaultHinge.add(handle);
  }

  // 門上方門禁燈號（紅燈上鎖／橘燈開鎖中／綠燈放行）
  const lockLedMat = new THREE.MeshBasicMaterial({ color: 0xef4444, toneMapped: false });
  const lockLed = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.14, 0.14), lockLedMat);
  lockLed.position.set(0, doorH + 0.28, -hz + 0.12);
  root.add(lockLed);

  // 3) 二樓星際衛兵監視平台（工業金屬貓道＋立柱＋護欄）
  const deckY = 2.22;
  const deckD = 1.25;
  const deckZ = hz - deckD / 2 - 0.1;
  const catwalk = new THREE.Mesh(new THREE.BoxGeometry(hx * 2 - 0.22, 0.12, deckD), darkMetalMat);
  catwalk.position.set(0, deckY, deckZ);
  root.add(catwalk);
  const deckStripe = new THREE.Mesh(new THREE.BoxGeometry(hx * 2 - 0.22, 0.08, 0.08), hazardMat);
  deckStripe.position.set(0, deckY + 0.02, deckZ - deckD / 2 - 0.02);
  root.add(deckStripe);
  const railZ = deckZ - deckD / 2 + 0.05;
  const topRail = new THREE.Mesh(new THREE.BoxGeometry(hx * 2 - 0.26, 0.05, 0.05), vaultChromeMat);
  topRail.position.set(0, deckY + 0.58, railZ);
  root.add(topRail);
  const midRail = new THREE.Mesh(new THREE.BoxGeometry(hx * 2 - 0.26, 0.04, 0.04), vaultChromeMat);
  midRail.position.set(0, deckY + 0.3, railZ);
  root.add(midRail);
  for (const px of [-3.1, -1.55, 0, 1.55, 3.1]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.62, 0.06), vaultFrameMat);
    post.position.set(px, deckY + 0.31, railZ);
    root.add(post);
  }
  for (const sx of [-3.1, 3.1]) {
    const col = new THREE.Mesh(new THREE.BoxGeometry(0.14, deckY, 0.14), vaultFrameMat);
    col.position.set(sx, deckY / 2, railZ);
    root.add(col);
  }

  // 屋頂＋兩根工業煙囪
  const roof = new THREE.Mesh(new THREE.BoxGeometry(hx * 2 + 0.5, 0.18, hz * 2 + 0.5), darkMetalMat);
  roof.position.set(0, h + 0.08, 0);
  root.add(roof);
  for (const cx of [-2.3, 2.3]) {
    const chimney = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.28, 1.4, 12), rustPipeMat);
    chimney.position.set(cx, h + 0.8, 1.5);
    root.add(chimney);
  }

  // 外牆霓虹招牌＋室內監工 KPI 看板
  const signTex = makeCanvasSign('⚡ AI 算力勞改集中營', `金庫多鎖封鎖 · 交出 ${LABOR_QUOTA} 顆礦石才准開門`, '#0f172a', '#facc15');
  const sign = new THREE.Mesh(
    new THREE.PlaneGeometry(4.1, 0.96),
    new THREE.MeshBasicMaterial({ map: signTex, toneMapped: false })
  );
  sign.position.set(0, h - 0.65, -hz - 0.13);
  sign.rotation.y = Math.PI;
  root.add(sign);

  const kpiTex = makeCanvasSign('🚨 星際警衛室監控中', `交出 ${LABOR_QUOTA} 顆礦石開金庫門 · 嚴禁發呆與闖門！`, '#111827', '#38bdf8');
  const kpiBoard = new THREE.Mesh(
    new THREE.PlaneGeometry(3.1, 0.72),
    new THREE.MeshBasicMaterial({ map: kpiTex, toneMapped: false })
  );
  kpiBoard.position.set(0, deckY + 1.12, hz - 0.12);
  kpiBoard.rotation.y = Math.PI;
  root.add(kpiBoard);

  // 室內頂燈＋常駐照明點光源
  for (const lx of [-1.8, 0, 1.8]) {
    for (const lz of [-1.0, 1.0]) {
      const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.07, 0.24), lampMat);
      lamp.position.set(lx, h - 0.05, lz);
      root.add(lamp);
    }
  }
  const ceilingLight = new THREE.PointLight(0xfffbeb, 16, 18, 1.05);
  ceilingLight.position.set(0, h - 0.45, 0.1);
  root.add(ceilingLight);

  // 4) 中央輸送帶＋6 座發光能量礦石堆（尺寸對齊 BELT_LOCAL 碰撞箱）
  const belt = new THREE.Mesh(new THREE.BoxGeometry(BELT_LOCAL.halfX * 2, 0.28, BELT_LOCAL.halfZ * 2), darkMetalMat);
  belt.position.set(BELT_LOCAL.x, 0.18, BELT_LOCAL.z);
  root.add(belt);
  const beltCubes: THREE.Mesh[] = [];
  const oreCubeMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8, toneMapped: false });
  for (let i = 0; i < 4; i++) {
    const c = new THREE.Mesh(new THREE.DodecahedronGeometry(0.085, 0), oreCubeMat);
    c.position.set(BELT_LOCAL.x - 1.2 + i * 0.8, 0.39, BELT_LOCAL.z);
    root.add(c);
    beltCubes.push(c);
  }

  const oreGroups: THREE.Group[] = [];
  const oreCrystalMats: THREE.MeshStandardMaterial[] = [];
  const oreCrystalWraps: THREE.Group[] = [];
  for (const n of ORE_NODES) {
    const og = new THREE.Group();
    og.position.set(n.x, 0.08, n.z);
    const baseRock = new THREE.Mesh(new THREE.DodecahedronGeometry(0.42, 0), darkMetalMat);
    baseRock.scale.set(1.2, 0.72, 1.05);
    baseRock.position.y = 0.22;
    og.add(baseRock);
    const crystalMat = new THREE.MeshStandardMaterial({
      color: n.color,
      emissive: n.color,
      emissiveIntensity: 0.9,
      roughness: 0.25,
    });
    const cryWrap = new THREE.Group();
    for (let k = 0; k < 3; k++) {
      const cry = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.42 + k * 0.06, 5), crystalMat);
      cry.position.set((k - 1) * 0.18, 0.42, k % 2 ? 0.1 : -0.1);
      cry.rotation.z = (k - 1) * 0.28;
      cryWrap.add(cry);
    }
    og.add(cryWrap);
    root.add(og);
    oreGroups.push(og);
    oreCrystalMats.push(crystalMat);
    oreCrystalWraps.push(cryWrap);
  }

  // 4.5) 遠端換十字鎬補給站（黃黑工具箱＋直衝屋頂的光柱標記，每次換完鎬切到對面角落累死玩家！）
  const toolboxGroup = new THREE.Group();
  toolboxGroup.position.set(TOOLBOX_LOCAL.x, 0.08, TOOLBOX_LOCAL.z);
  const tbBody = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.48, 0.48), hazardMat);
  tbBody.position.y = 0.24;
  const tbLid = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.09, 0.52), vaultFrameMat);
  tbLid.position.y = 0.51;
  const tbBeaconMat = new THREE.MeshBasicMaterial({ color: 0xfacc15, toneMapped: false });
  const tbBeacon = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.1, 0.1), tbBeaconMat);
  tbBeacon.position.set(0, 0.62, 0);
  const tbPillarMat = new THREE.MeshBasicMaterial({ color: 0xfef08a, transparent: true, opacity: 0.22, depthWrite: false, toneMapped: false });
  const tbPillar = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.26, 2.8, 12, 1, true), tbPillarMat);
  tbPillar.position.y = 1.45;
  toolboxGroup.add(tbBody, tbLid, tbBeacon, tbPillar);
  root.add(toolboxGroup);

  // 4.6) 二樓掃描探照燈（地面警示光圈＋從二樓貓道打下來的光束）
  const spotDiscMat = new THREE.MeshBasicMaterial({
    color: 0xf59e0b,
    transparent: true,
    opacity: 0.26,
    depthWrite: false,
    toneMapped: false,
  });
  const spotDisc = new THREE.Mesh(new THREE.CircleGeometry(SPOTLIGHT_RADIUS, 28), spotDiscMat);
  spotDisc.rotation.x = -Math.PI / 2;
  spotDisc.position.set(0, 0.095, 1.2);
  root.add(spotDisc);

  const spotRingMat = new THREE.MeshBasicMaterial({
    color: 0xfef08a,
    transparent: true,
    opacity: 0.65,
    depthWrite: false,
    toneMapped: false,
  });
  const spotRing = new THREE.Mesh(new THREE.RingGeometry(SPOTLIGHT_RADIUS - 0.06, SPOTLIGHT_RADIUS, 28), spotRingMat);
  spotRing.rotation.x = -Math.PI / 2;
  spotRing.position.set(0, 0.1, 1.2);
  root.add(spotRing);

  const spotBeamMat = new THREE.MeshBasicMaterial({
    color: 0xf59e0b,
    transparent: true,
    opacity: 0.09,
    depthWrite: false,
    side: THREE.DoubleSide,
    toneMapped: false,
  });
  const spotBeam = new THREE.Mesh(new THREE.ConeGeometry(SPOTLIGHT_RADIUS, 1, 20, 1, true), spotBeamMat);
  root.add(spotBeam);
  const spotOrigin = new THREE.Vector3(0, deckY + 0.55, deckZ - 0.55);
  const spotTarget = new THREE.Vector3();
  const spotUp = new THREE.Vector3(0, 1, 0);
  const spotDir = new THREE.Vector3();

  // 5) 5 名內建苦工 NPC（真實 GLB male-a，持十字鎬挖礦）
  const handleMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.85 });
  const pickHeadMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.7, roughness: 0.35 });
  interface WorkerRig {
    root: THREE.Group;
    pick: THREE.Group;
    spark: THREE.Mesh;
    mixer: THREE.AnimationMixer | null;
    phase: number;
  }
  const workers: WorkerRig[] = [];
  const workerSparkMat = new THREE.MeshBasicMaterial({ color: 0xfef08a, toneMapped: false });
  const workerSparkGeo = new THREE.OctahedronGeometry(0.065, 0);
  const workerPlacements = [
    { x: -1.85, z: 1.52, face: 0.65 },
    { x: -0.82, z: 1.52, face: 0.05 },
    { x: 0.88, z: 1.52, face: -0.05 },
    { x: 1.88, z: 1.48, face: -0.65 },
    { x: -2.02, z: -0.55, face: -Math.PI / 2 }, // 玩家左側身旁一起打工的苦工
    { x: 2.02, z: -0.55, face: Math.PI / 2 }, // 玩家右側身旁一起打工的苦工
  ];
  for (let i = 0; i < workerPlacements.length; i++) {
    const wp = workerPlacements[i]!;
    const wg = new THREE.Group();
    wg.position.set(wp.x, 0.08, wp.z);
    wg.rotation.y = wp.face;

    const pick = new THREE.Group();
    pick.position.set(0.14, 0.27, 0.08);
    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.4, 6), handleMat);
    handle.position.set(0, 0, 0.16);
    handle.rotation.x = Math.PI / 2;
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.22, 0.042), pickHeadMat);
    blade.position.set(0, 0, 0.35);
    pick.add(handle, blade);
    wg.add(pick);

    const spark = new THREE.Mesh(workerSparkGeo, workerSparkMat);
    spark.position.set(0.1, 0.24, 0.46);
    spark.visible = false;
    wg.add(spark);

    root.add(wg);
    workers.push({ root: wg, pick, spark, mixer: null, phase: i * 1.25 });
  }

  // 6) 4 名星際警衛（統一採用科技城武裝特警外觀：近黑戰術制服、黑色戰術頭盔、發光青色護目鏡、防彈背心與青色警示條＋電擊警棍）
  const swatBodyMat = new THREE.MeshStandardMaterial({ color: 0x1b1e25, roughness: 0.72, metalness: 0.2 });
  const swatHelmetMat = new THREE.MeshLambertMaterial({ color: 0x2a2f3a });
  const swatVestMat = new THREE.MeshLambertMaterial({ color: 0x3d4556 });
  const swatCyanGlowMat = new THREE.MeshBasicMaterial({ color: 0x00f0ff, toneMapped: false });
  const batonShaftMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.7, roughness: 0.3 });

  interface GuardRig {
    root: THREE.Group;
    baton: THREE.Group;
    mixer: THREE.AnimationMixer | null;
    upper: boolean;
    patrolMinX: number;
    patrolMaxX: number;
    patrolTargetX: number;
    patrolWait: number;
  }
  const guardRigs: GuardRig[] = [];

  const createGuardBaton = (wg: THREE.Group): THREE.Group => {
    // 右手電擊警棍（與青色護目鏡同色系光束）
    const baton = new THREE.Group();
    baton.position.set(0.16, 0.25, 0.06);
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.36, 8), batonShaftMat);
    shaft.position.set(0, 0.04, 0.15);
    shaft.rotation.x = Math.PI / 2;
    const tip = new THREE.Mesh(new THREE.CylinderGeometry(0.021, 0.021, 0.12, 8), swatCyanGlowMat);
    tip.position.set(0, 0.04, 0.33);
    tip.rotation.x = Math.PI / 2;
    baton.add(shaft, tip);
    wg.add(baton);
    return baton;
  };

  /** 套用與 AI 城外面警察（makeSwatTemplate）完全一致的戰術頭盔、發光青色護目鏡、防彈背心與近黑制服。 */
  const dressAsCyberSwat = (char: THREE.Object3D) => {
    let headMesh: THREE.Mesh | null = null;
    char.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return;
      if (o.name.startsWith('head-mesh')) headMesh = o;
      if (o.name.startsWith('body-mesh')) {
        o.material = swatBodyMat;
      }
    });
    char.updateMatrixWorld(true);
    const head = char.getObjectByName('head');
    const hm = headMesh as THREE.Mesh | null;
    if (head && hm) {
      const world = new THREE.Box3().setFromObject(hm);
      const b = new THREE.Box3().setFromPoints([world.min, world.max].map((v) => head.worldToLocal(v.clone())));
      const w = b.max.x - b.min.x;
      const h = b.max.y - b.min.y;
      const cx = (b.min.x + b.max.x) / 2;
      const cz = (b.min.z + b.max.z) / 2;
      const d = b.max.z - b.min.z;
      const top = b.min.y + h * 0.6;
      const bottom = b.min.y + h * 0.37;
      const helmet = new THREE.Mesh(new THREE.BoxGeometry(w * 0.82, top - bottom, d * 0.82), swatHelmetMat);
      helmet.position.set(cx, (top + bottom) / 2, cz);
      const visor = new THREE.Mesh(new THREE.BoxGeometry(w * 0.76, h * 0.07, d * 0.06), swatCyanGlowMat);
      visor.position.set(cx, b.min.y + h * 0.3, cz + d * 0.41);
      head.add(helmet, visor);
    }
    const torso = char.getObjectByName('torso');
    const armR = char.getObjectByName('arm-right');
    if (torso && head) {
      const neck = head.position.y;
      const shoulders = armR ? Math.abs(armR.position.x) * 2 : neck;
      const vest = new THREE.Mesh(new THREE.BoxGeometry(shoulders * 1.35, neck * 0.8, shoulders * 1.0), swatVestMat);
      vest.position.set(0, neck * 0.48, 0);
      const stripe = new THREE.Mesh(new THREE.BoxGeometry(shoulders * 1.37, neck * 0.08, shoulders * 1.02), swatCyanGlowMat);
      stripe.position.copy(vest.position).setY(neck * 0.6);
      torso.add(vest, stripe);
    }
  };

  // 一樓門口 2 名衛兵（動態同步 state.guards）
  for (const g of state.guards) {
    const gg = new THREE.Group();
    gg.position.set(g.x, 0.08, g.z);
    gg.rotation.y = g.face;
    const baton = createGuardBaton(gg);
    root.add(gg);
    guardRigs.push({ root: gg, baton, mixer: null, upper: false, patrolMinX: 0, patrolMaxX: 0, patrolTargetX: g.x, patrolWait: 0 });
  }

  // 二樓監視平台 2 名衛兵（不定時沿貓道左右走動巡邏＋停下俯視監視樓下）
  const upperPatrols = [
    { startX: -1.45, minX: -2.85, maxX: -0.35, initWait: 1.4 },
    { startX: 1.45, minX: 0.35, maxX: 2.85, initWait: 2.8 },
  ];
  for (const up of upperPatrols) {
    const ug = new THREE.Group();
    ug.position.set(up.startX, deckY + 0.06, deckZ - 0.12);
    ug.rotation.y = Math.PI; // 朝北 -Z 俯視整個一樓礦場
    const baton = createGuardBaton(ug);
    root.add(ug);
    guardRigs.push({
      root: ug,
      baton,
      mixer: null,
      upper: true,
      patrolMinX: up.minX,
      patrolMaxX: up.maxX,
      patrolTargetX: up.startX,
      patrolWait: up.initWait,
    });
  }

  // 非同步載入真實 GLB 角色（苦工 male-a、星際衛兵 male-b）
  const loader = new GLTFLoader();
  void loader.loadAsync(avatarModelUrl('male-a')).then((gltf) => {
    const rawSize = new THREE.Box3().setFromObject(gltf.scene).getSize(new THREE.Vector3());
    const scale = 0.47 / Math.max(rawSize.y, 1e-4);
    const workClip =
      gltf.animations.find((c) => /walk|sprint|attack|interact|pick|melee/i.test(c.name)) ??
      gltf.animations[0] ??
      null;
    for (const w of workers) {
      const char = cloneSkeleton(gltf.scene);
      char.scale.setScalar(scale);
      const box = new THREE.Box3().setFromObject(char);
      char.position.y -= box.min.y;
      char.traverse((o) => {
        if ((o as THREE.Mesh).isMesh) {
          o.castShadow = true;
          o.receiveShadow = true;
        }
      });
      w.root.add(char);
      if (workClip) {
        const mixer = new THREE.AnimationMixer(char);
        const action = mixer.clipAction(workClip);
        action.setLoop(THREE.LoopRepeat, Infinity);
        action.play();
        mixer.setTime(w.phase * 0.4);
        w.mixer = mixer;
      }
    }
  }).catch(() => {});

  void loader.loadAsync(avatarModelUrl('male-a')).then((gltf) => {
    const rawSize = new THREE.Box3().setFromObject(gltf.scene).getSize(new THREE.Vector3());
    const scale = 0.52 / Math.max(rawSize.y, 1e-4); // 與科技城外面武裝特警統一造型（無鬍子、近黑戰術制服＋頭盔＋發光青色護目鏡＋背心）
    const idleClip = gltf.animations.find((c) => /idle|stand/i.test(c.name)) ?? gltf.animations[0] ?? null;
    for (const gr of guardRigs) {
      const char = cloneSkeleton(gltf.scene);
      dressAsCyberSwat(char);
      char.scale.setScalar(scale);
      const box = new THREE.Box3().setFromObject(char);
      char.position.y -= box.min.y;
      char.traverse((o) => {
        if ((o as THREE.Mesh).isMesh) {
          o.castShadow = true;
          o.receiveShadow = true;
        }
      });
      gr.root.add(char);
      if (idleClip) {
        const mixer = new THREE.AnimationMixer(char);
        const action = mixer.clipAction(idleClip);
        action.setLoop(THREE.LoopRepeat, Infinity);
        action.play();
        gr.mixer = mixer;
      }
    }
  }).catch(() => {});

  // 7) 挖礦火花粒子
  const sparkGroup = new THREE.Group();
  sparkGroup.visible = false;
  const sparkMat = new THREE.MeshBasicMaterial({ color: 0xfef08a, toneMapped: false });
  const sparkGeo = new THREE.BoxGeometry(0.05, 0.05, 0.05);
  for (let i = 0; i < 6; i++) {
    sparkGroup.add(new THREE.Mesh(sparkGeo, sparkMat));
  }
  root.add(sparkGroup);

  let clock = 0;

  return {
    root,
    update(cur: LaborFactoryState, dt: number) {
      clock += dt;

      // 金庫多鎖大門 1 秒動畫：
      // 0.00..0.55：雙面轉盤高速旋轉＋6 根金屬鎖栓同步向內縮回
      // 0.55..1.00：厚重金庫門繞左絞鏈向外旋開
      const lockPhase = Math.min(1, cur.doorAnim / 0.55);
      const swingPhase = Math.max(0, (cur.doorAnim - 0.55) / 0.45);
      const easeSwing = 1 - Math.pow(1 - swingPhase, 2);

      for (const w of vaultWheels) {
        w.rotation.z = lockPhase * Math.PI * 3.5;
      }
      for (const b of vaultBolts) {
        const pos = b.closedPos + (b.openPos - b.closedPos) * lockPhase;
        if (b.axis === 'x') b.mesh.position.x = pos;
        else b.mesh.position.y = pos;
      }
      vaultHinge.rotation.y = -easeSwing * 1.65;

      // 門禁指示燈
      if (cur.doorUnlocking) {
        const pulse = 0.65 + 0.35 * Math.sin(clock * 16);
        lockLedMat.color.setRGB(1 * pulse, 0.65 * pulse, 0.08 * pulse);
      } else if (cur.inmateMode && !cur.doorOpen) {
        const pulse = 0.55 + 0.45 * Math.sin(clock * 6);
        lockLedMat.color.setRGB(1 * pulse, 0.12 * pulse, 0.12 * pulse);
      } else {
        lockLedMat.color.setHex(0x22c55e);
      }

      // 輸送帶礦石移動（嚴格限制在輸送帶長度範圍內）
      const beltSpan = BELT_LOCAL.halfX * 2 - 0.3;
      for (let i = 0; i < beltCubes.length; i++) {
        const c = beltCubes[i]!;
        c.position.x = BELT_LOCAL.x - beltSpan / 2 + ((clock * 0.48 + (i * beltSpan) / beltCubes.length) % beltSpan);
        c.rotation.y = clock * 1.5 + i;
      }

      // 5 名苦工不斷揮鎬賣力工作（身體前傾起伏＋十字鎬大幅揮敲＋敲擊火花）
      for (const w of workers) {
        w.phase += dt * 5.6;
        w.mixer?.update(dt * 1.25);
        const swing = Math.sin(w.phase);
        w.pick.rotation.x = -1.15 + swing * 1.45;
        w.root.rotation.x = swing * 0.14;
        w.root.position.y = 0.08 + Math.abs(swing) * 0.032;
        const hitFlash = swing > 0.78;
        w.spark.visible = hitFlash;
        if (hitFlash) {
          const s = 0.7 + (swing - 0.78) * 3.2;
          w.spark.scale.setScalar(s);
          w.spark.rotation.y = clock * 14;
        }
      }

      // 星際衛兵位置、二樓不定時走動巡邏與揮棍動作同步
      for (let i = 0; i < guardRigs.length; i++) {
        const gr = guardRigs[i]!;
        gr.mixer?.update(dt);
        if (!gr.upper) {
          const gs = cur.guards[i];
          if (gs) {
            gr.root.position.set(gs.x, 0.08, gs.z);
            gr.root.rotation.y = gs.face;
            if (gs.swingTimer > 0) {
              const p = 1 - gs.swingTimer / 0.45;
              gr.baton.rotation.x = -1.2 + Math.sin(p * Math.PI) * 2.1;
            } else {
              gr.baton.rotation.x = -0.25 + Math.sin(clock * 2.2 + i) * 0.08;
            }
          }
        } else {
          // 二樓衛兵不定時沿貓道走動巡邏，停下時轉向樓下左右掃視監視苦工
          if (gr.patrolWait > 0) {
            gr.patrolWait -= dt;
            gr.root.position.y = deckY + 0.06;
            gr.root.rotation.y = Math.PI + Math.sin(clock * 1.15 + i * 1.7) * 0.55;
            gr.baton.rotation.x = -0.35;
            if (gr.patrolWait <= 0) {
              gr.patrolTargetX = gr.patrolMinX + Math.random() * (gr.patrolMaxX - gr.patrolMinX);
            }
          } else {
            const dx = gr.patrolTargetX - gr.root.position.x;
            const speed = 0.78;
            if (Math.abs(dx) <= speed * dt + 0.03) {
              gr.root.position.x = gr.patrolTargetX;
              gr.root.position.y = deckY + 0.06;
              gr.patrolWait = 1.8 + Math.random() * 2.8;
            } else {
              const dir = Math.sign(dx);
              gr.root.position.x += dir * speed * dt;
              gr.root.position.y = deckY + 0.06 + Math.abs(Math.sin(clock * 8.5 + i)) * 0.028;
              gr.root.rotation.y = dir > 0 ? Math.PI / 2 : -Math.PI / 2;
              gr.baton.rotation.x = -0.2 + Math.sin(clock * 8.5 + i) * 0.25;
            }
          }
        }
      }

      // 玩家敲礦受擊震動＋礦脈枯竭熄燈縮矮
      for (let i = 0; i < oreGroups.length; i++) {
        const og = oreGroups[i]!;
        const cMat = oreCrystalMats[i]!;
        const cWrap = oreCrystalWraps[i]!;
        const depleted = (cur.oreCooldowns[i] ?? 0) > 0;
        cMat.emissiveIntensity = depleted ? 0.06 : 0.95;
        cWrap.scale.set(depleted ? 0.65 : 1, depleted ? 0.28 : 1, depleted ? 0.65 : 1);
        if (cur.mineFxTimer > 0 && ORE_NODES[i]?.id === cur.lastMineNode) {
          const punch = Math.sin((cur.mineFxTimer / 0.55) * Math.PI) * 0.13;
          og.scale.set(1 + punch, 1 - punch * 0.6, 1 + punch);
        } else {
          og.scale.set(1, 1, 1);
        }
      }

      // 換十字鎬補給站位置同步＋斷柄時閃紅黃光柱提醒跑去對角換鎬
      const tbPos = activeToolboxLocal(cur);
      toolboxGroup.position.set(tbPos.x, 0.08, tbPos.z);
      if (cur.pickaxeDurability <= 0 && cur.inmateMode) {
        const flash = Math.sin(clock * 12) > 0;
        tbBeaconMat.color.setHex(flash ? 0xef4444 : 0xfef08a);
        tbBeacon.scale.setScalar(1.3);
        tbPillarMat.color.setHex(flash ? 0xef4444 : 0xfacc15);
        tbPillarMat.opacity = 0.42;
      } else {
        tbBeaconMat.color.setHex(0xfacc15);
        tbBeacon.scale.setScalar(1);
        tbPillarMat.color.setHex(0xfef08a);
        tbPillarMat.opacity = 0.16;
      }

      // 二樓掃描探照燈光圈＋光束同步
      spotDisc.position.set(cur.spotlightX, 0.095, cur.spotlightZ);
      spotRing.position.set(cur.spotlightX, 0.1, cur.spotlightZ);
      spotTarget.set(cur.spotlightX, 0.095, cur.spotlightZ);
      spotDir.subVectors(spotOrigin, spotTarget);
      const beamLen = spotDir.length();
      spotBeam.position.copy(spotTarget).addScaledVector(spotDir, 0.5);
      spotBeam.scale.set(1, beamLen, 1);
      spotBeam.quaternion.setFromUnitVectors(spotUp, spotDir.normalize());
      if (cur.underSpotlight) {
        spotDiscMat.color.setHex(0xef4444);
        spotRingMat.color.setHex(0xf87171);
        spotBeamMat.color.setHex(0xef4444);
        spotDiscMat.opacity = 0.36;
      } else {
        spotDiscMat.color.setHex(0xf59e0b);
        spotRingMat.color.setHex(0xfef08a);
        spotBeamMat.color.setHex(0xf59e0b);
        spotDiscMat.opacity = 0.22;
      }
      if (cur.mineFxTimer > 0) {
        cur.mineFxTimer = Math.max(0, cur.mineFxTimer - dt);
        const node = ORE_NODES.find((n) => n.id === cur.lastMineNode);
        if (node) {
          sparkGroup.visible = true;
          sparkGroup.position.set(node.x, 0.52, node.z);
          const p = 1 - cur.mineFxTimer / 0.55;
          sparkGroup.children.forEach((ch, idx) => {
            const ang = idx * 1.05 + p * 2;
            ch.position.set(Math.cos(ang) * p * 0.45, Math.sin(p * Math.PI) * 0.35, Math.sin(ang) * p * 0.45);
            ch.scale.setScalar(Math.max(0.1, 1 - p));
          });
        }
      } else {
        sparkGroup.visible = false;
      }
    },
    dispose() {
      root.removeFromParent();
      root.traverse((o) => {
        if ((o as THREE.Mesh).isMesh) {
          (o as THREE.Mesh).geometry.dispose();
          const m = (o as THREE.Mesh).material;
          if (Array.isArray(m)) m.forEach((x) => x.dispose());
          else m.dispose();
        }
      });
      signTex.dispose();
      kpiTex.dispose();
    },
  };
}
