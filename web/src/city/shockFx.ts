/**
 * 卡通式高壓電擊特效（黑鋸齒爆裂外框＋螢光黃 X 光骷髏精靈、3D 鋸齒閃電弧線、Web Audio 電流滋滋聲）。
 */
import * as THREE from 'three';

export interface ShockFxRig {
  root: THREE.Group;
  trigger(fromWorld: THREE.Vector3, toWorld: THREE.Vector3, duration?: number): void;
  update(dt: number, playerCenter: THREE.Vector3): boolean;
  dispose(): void;
}

function makeSkeletonShockTexture(): THREE.CanvasTexture {
  const cv = document.createElement('canvas');
  cv.width = 256;
  cv.height = 256;
  const ctx = cv.getContext('2d')!;
  ctx.clearRect(0, 0, 256, 256);

  // 1) 黑色尖刺鋸齒爆裂外框（還原卡通觸電剪影）
  ctx.fillStyle = '#050505';
  ctx.beginPath();
  const cx = 128;
  const cy = 128;
  const spikes = 28;
  for (let i = 0; i < spikes * 2; i++) {
    const a = (i * Math.PI) / spikes;
    const r = i % 2 === 0 ? 116 : 68 + ((i * 19) % 18);
    const x = cx + Math.cos(a) * r;
    const y = cy + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fill();

  // 2) 螢光黃 X 光骷髏骨架
  ctx.fillStyle = '#fde047';
  ctx.strokeStyle = '#fde047';
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // 頭骨
  ctx.beginPath();
  ctx.arc(128, 66, 22, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillRect(114, 78, 28, 14);
  // 眼窩與鼻孔（黑）
  ctx.fillStyle = '#050505';
  ctx.beginPath();
  ctx.arc(120, 65, 5.5, 0, Math.PI * 2);
  ctx.arc(136, 65, 5.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillRect(125, 72, 6, 5);
  // 牙齒格
  for (let tx = 118; tx <= 138; tx += 6) ctx.fillRect(tx, 83, 2.5, 8);

  // 脊椎與肋骨
  ctx.fillStyle = '#fde047';
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.moveTo(128, 94);
  ctx.lineTo(128, 152);
  ctx.stroke();

  ctx.lineWidth = 5.5;
  for (const ry of [106, 118, 130]) {
    ctx.beginPath();
    ctx.moveTo(106, ry);
    ctx.quadraticCurveTo(128, ry - 6, 150, ry);
    ctx.stroke();
  }

  // 骨盆
  ctx.beginPath();
  ctx.ellipse(128, 156, 20, 10, 0, 0, Math.PI * 2);
  ctx.fill();

  // 張開的雙臂
  ctx.lineWidth = 7.5;
  ctx.beginPath();
  ctx.moveTo(104, 106);
  ctx.lineTo(66, 128);
  ctx.moveTo(152, 106);
  ctx.lineTo(190, 128);
  ctx.stroke();

  // 張開的雙腿
  ctx.beginPath();
  ctx.moveTo(118, 162);
  ctx.lineTo(92, 212);
  ctx.moveTo(138, 162);
  ctx.lineTo(164, 212);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** 播放短促高壓電流「滋滋滋」合成音效。 */
export function playElectricZap(): void {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(140, now);
    osc.frequency.linearRampToValueAtTime(520, now + 0.08);
    osc.frequency.linearRampToValueAtTime(110, now + 0.16);
    osc.frequency.linearRampToValueAtTime(480, now + 0.28);
    osc.frequency.linearRampToValueAtTime(90, now + 0.45);
    gain.gain.setValueAtTime(0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.48);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.5);
    setTimeout(() => { void ctx.close(); }, 600);
  } catch { /* ignore */ }
}

/** 建立 3D 電擊骷髏精靈＋鋸齒閃電弧線群組。 */
export function makeShockFxRig(): ShockFxRig {
  const root = new THREE.Group();
  root.visible = false;

  const tex = makeSkeletonShockTexture();
  const spriteMat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false, toneMapped: false });
  const sprite = new THREE.Sprite(spriteMat);
  sprite.scale.set(0.95, 0.95, 1);
  root.add(sprite);

  const boltPts = new Float32Array(8 * 3);
  const boltGeo = new THREE.BufferGeometry();
  boltGeo.setAttribute('position', new THREE.BufferAttribute(boltPts, 3));
  const boltMat = new THREE.LineBasicMaterial({ color: 0xfef08a, toneMapped: false });
  const bolt = new THREE.Line(boltGeo, boltMat);
  root.add(bolt);

  let left = 0;
  let clock = 0;
  const src = new THREE.Vector3();

  return {
    root,
    trigger(fromWorld: THREE.Vector3, toWorld: THREE.Vector3, duration = 0.72) {
      src.copy(fromWorld);
      left = Math.max(left, duration);
      root.visible = true;
      sprite.position.copy(toWorld);
      playElectricZap();
    },
    update(dt: number, playerCenter: THREE.Vector3): boolean {
      if (left <= 0) {
        root.visible = false;
        return false;
      }
      left = Math.max(0, left - dt);
      clock += dt;
      root.visible = true;

      // 高頻閃爍＋劇烈震顫
      const flicker = Math.floor(clock * 28) % 2 === 0;
      sprite.visible = flicker;
      sprite.position.set(
        playerCenter.x + (Math.random() - 0.5) * 0.12,
        playerCenter.y + (Math.random() - 0.5) * 0.08,
        playerCenter.z + (Math.random() - 0.5) * 0.12
      );
      sprite.scale.setScalar(0.9 + Math.random() * 0.2);

      // 更新 8 段鋸齒閃電弧線（警衛電擊棍 -> 玩家胸口）
      const attr = boltGeo.getAttribute('position') as THREE.BufferAttribute;
      for (let i = 0; i < 8; i++) {
        const t = i / 7;
        const j = i === 0 || i === 7 ? 0 : 0.22;
        attr.setXYZ(
          i,
          THREE.MathUtils.lerp(src.x, playerCenter.x, t) + (Math.random() - 0.5) * j,
          THREE.MathUtils.lerp(src.y, playerCenter.y, t) + (Math.random() - 0.5) * j,
          THREE.MathUtils.lerp(src.z, playerCenter.z, t) + (Math.random() - 0.5) * j
        );
      }
      attr.needsUpdate = true;
      boltMat.color.setHex(flicker ? 0xfef08a : 0x38bdf8);
      return true;
    },
    dispose() {
      root.removeFromParent();
      tex.dispose();
      spriteMat.dispose();
      boltGeo.dispose();
      boltMat.dispose();
    },
  };
}
