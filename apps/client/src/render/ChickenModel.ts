import * as THREE from 'three';
import type { ChickenState, ScenarioId } from '@chicken-heist/shared';
import { damp, lerp } from '@chicken-heist/shared';
import { CHICKEN_TYPE_CONFIGS } from '@chicken-heist/game-config';
import { loadCartoonSpriteTexture } from './SpriteUtils.js';

const HAT_TEXTURE_CACHE = new Map<string, THREE.CanvasTexture>();

function getChickenHatKey(scenarioId: ScenarioId): string | null {
  switch (scenarioId) {
    case 'barco-pirata':
    case 'isla-tesoro':
      return 'pirate';
    case 'granja-congelada':
    case 'navidad-granja':
      return 'winter';
    case 'invasion-extraterrestre':
    case 'estacion-espacial':
      return 'astro';
    case 'reino-submarino':
      return 'bubble';
    case 'castillo-encantado':
    case 'reino-dragones':
      return 'crown';
    case 'aldea-ninja':
      return 'ninja';
    case 'viejo-oeste':
    case 'tren-carga':
      return 'cowboy';
    case 'hacienda-cafetera':
      return 'vueltiao';
    case 'cocina-gigante':
      return 'chef';
    case 'granja-embrujada':
    case 'mansion-embrujada':
      return 'witch';
    case 'desierto-egipcio':
      return 'pharaoh';
    case 'parque-diversiones':
    case 'reino-dulces':
    case 'habitacion-juguetes':
      return 'party';
    case 'isla-tropical':
    case 'bosque-encantado':
      return 'flower';
    case 'los-tejados':
    case 'fabrica-robots':
    case 'mina-oro':
      return 'hardhat';
    case 'valle-jurasico':
    case 'el-volcan':
      return 'explorer';
    case 'la-granja':
    default:
      return null;
  }
}

function getThemedHatTexture(hatKey: string): THREE.CanvasTexture {
  const cached = HAT_TEXTURE_CACHE.get(hatKey);
  if (cached) return cached;

  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, 128, 128);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  if (hatKey === 'pirate') {
    ctx.fillStyle = '#1e222b';
    ctx.strokeStyle = '#0d0f14';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(14, 92);
    ctx.quadraticCurveTo(64, 24, 114, 92);
    ctx.quadraticCurveTo(64, 108, 14, 92);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ffe066';
    ctx.beginPath();
    ctx.arc(64, 68, 10, 0, Math.PI * 2);
    ctx.fill();
  } else if (hatKey === 'winter') {
    ctx.fillStyle = '#e63946';
    ctx.beginPath();
    ctx.moveTo(24, 94);
    ctx.quadraticCurveTo(62, 18, 104, 64);
    ctx.lineTo(100, 94);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.roundRect(18, 86, 88, 18, 9);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(106, 66, 12, 0, Math.PI * 2);
    ctx.fill();
  } else if (hatKey === 'astro' || hatKey === 'bubble') {
    ctx.fillStyle = hatKey === 'bubble' ? 'rgba(114, 239, 221, 0.28)' : 'rgba(147, 197, 253, 0.28)';
    ctx.strokeStyle = hatKey === 'bubble' ? '#72efdd' : '#e0f2fe';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(64, 72, 44, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.72)';
    ctx.beginPath();
    ctx.ellipse(46, 52, 10, 5, -0.5, 0, Math.PI * 2);
    ctx.fill();
  } else if (hatKey === 'crown') {
    ctx.fillStyle = '#ffd43b';
    ctx.strokeStyle = '#b45309';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(24, 96);
    ctx.lineTo(28, 48);
    ctx.lineTo(48, 72);
    ctx.lineTo(64, 38);
    ctx.lineTo(80, 72);
    ctx.lineTo(100, 48);
    ctx.lineTo(104, 96);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (hatKey === 'ninja') {
    ctx.fillStyle = '#dc2626';
    ctx.fillRect(20, 72, 88, 18);
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(46, 74, 36, 14);
    ctx.strokeStyle = '#dc2626';
    ctx.lineWidth = 9;
    ctx.beginPath();
    ctx.moveTo(104, 80);
    ctx.quadraticCurveTo(118, 70, 122, 86);
    ctx.stroke();
  } else if (hatKey === 'vueltiao') {
    // Sombrero vueltiao / cafetero tradicional colombiano
    ctx.fillStyle = '#f5e6c8';
    ctx.strokeStyle = '#1f2937';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.ellipse(64, 92, 52, 14, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(36, 88);
    ctx.lineTo(46, 48);
    ctx.lineTo(82, 48);
    ctx.lineTo(92, 88);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#1f2937';
    ctx.fillRect(42, 68, 44, 10);
  } else if (hatKey === 'chef') {
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.arc(44, 52, 20, 0, Math.PI * 2);
    ctx.arc(64, 42, 22, 0, Math.PI * 2);
    ctx.arc(84, 52, 20, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(34, 60, 60, 36);
    ctx.strokeRect(34, 60, 60, 36);
  } else if (hatKey === 'witch') {
    ctx.fillStyle = '#4c1d95';
    ctx.beginPath();
    ctx.ellipse(64, 94, 50, 13, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(34, 90);
    ctx.lineTo(68, 22);
    ctx.lineTo(94, 90);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#facc15';
    ctx.fillRect(42, 76, 44, 10);
  } else if (hatKey === 'cowboy' || hatKey === 'explorer') {
    ctx.fillStyle = hatKey === 'cowboy' ? '#92400e' : '#b48a54';
    ctx.beginPath();
    ctx.ellipse(64, 92, 50, 13, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.roundRect(36, 52, 56, 38, 12);
    ctx.fill();
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(36, 78, 56, 8);
  } else if (hatKey === 'pharaoh') {
    ctx.fillStyle = '#eab308';
    ctx.beginPath();
    ctx.moveTo(22, 104);
    ctx.lineTo(36, 44);
    ctx.lineTo(92, 44);
    ctx.lineTo(106, 104);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#1d4ed8';
    for (let y = 54; y <= 94; y += 16) ctx.fillRect(34, y, 60, 7);
  } else if (hatKey === 'hardhat') {
    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.arc(64, 86, 36, Math.PI, 0);
    ctx.fill();
    ctx.fillRect(20, 84, 88, 12);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(64, 68, 8, 0, Math.PI * 2);
    ctx.fill();
  } else if (hatKey === 'flower') {
    ctx.fillStyle = '#ff477e';
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(64 + Math.cos(a) * 16, 72 + Math.sin(a) * 16, 12, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#ffe066';
    ctx.beginPath();
    ctx.arc(64, 72, 10, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // Party hat
    ctx.fillStyle = '#ec4899';
    ctx.beginPath();
    ctx.moveTo(34, 96);
    ctx.lineTo(64, 28);
    ctx.lineTo(94, 96);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ffe066';
    ctx.beginPath();
    ctx.arc(64, 26, 10, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  HAT_TEXTURE_CACHE.set(hatKey, tex);
  return tex;
}

export interface ChickenRig {
  readonly id: string;
  readonly root: THREE.Group;
  update(
    state: ChickenState,
    alpha: number,
    dt: number,
    elapsed: number,
    cameraYaw?: number,
    cameraQuat?: THREE.Quaternion
  ): void;
  dispose(): void;
}

/**
 * Animador Caricatura 2.5D direccional de Gallina:
 * - Giro suave Paper Mario en eje Y según dirección izquierda/derecha en pantalla.
 * - Inclinación direccional al huir hacia arriba/abajo/diagonales.
 * - Fotogramas reales de aleteo y picoteo + variante dorada con halo brillante.
 */
export function createChickenRig(
  initialState: ChickenState,
  scenarioId: ScenarioId = 'la-granja'
): ChickenRig {
  const cfg = CHICKEN_TYPE_CONFIGS[initialState.type];
  const isGolden = initialState.type === 'golden';
  const root = new THREE.Group();
  root.name = `ChickenCartoon25D_Directional_${initialState.id}`;

  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geometries.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    materials.push(m);
    return m;
  };

  const shadowBlob = new THREE.Mesh(
    trackGeo(new THREE.CircleGeometry(0.56 * cfg.scale, 16)),
    trackMat(
      new THREE.MeshBasicMaterial({
        color: 0x162412,
        transparent: true,
        opacity: 0.3,
        depthWrite: false,
      })
    )
  );
  shadowBlob.rotation.x = -Math.PI * 0.5;
  shadowBlob.position.y = 0.025;
  root.add(shadowBlob);

  let goldenAura: THREE.Mesh | null = null;
  if (isGolden) {
    goldenAura = new THREE.Mesh(
      trackGeo(new THREE.RingGeometry(0.75, 1.35, 24)),
      trackMat(
        new THREE.MeshBasicMaterial({
          color: 0xffe45e,
          transparent: true,
          opacity: 0.55,
          side: THREE.DoubleSide,
          depthWrite: false,
        })
      )
    );
    goldenAura.rotation.x = -Math.PI * 0.5;
    goldenAura.position.y = 0.05;
    root.add(goldenAura);
  }

  const frames = {
    base: loadCartoonSpriteTexture(
      isGolden ? '/sprites/chicken_golden.jpg' : '/sprites/chicken_white.jpg'
    ),
    flap: loadCartoonSpriteTexture('/sprites/chicken_white_flap.jpg'),
    peck: loadCartoonSpriteTexture('/sprites/chicken_white_peck.jpg'),
  };

  const baseTint =
    initialState.type === 'sprinter'
      ? 0xffdfb8
      : initialState.type === 'chubby'
        ? 0xfff0dd
        : 0xffffff;
  const goldenFlapTint = 0xffd54f;

  const billboardPivot = new THREE.Group();
  billboardPivot.position.set(0, 0.04, 0);
  root.add(billboardPivot);

  const cardGroup = new THREE.Group();
  billboardPivot.add(cardGroup);

  const cardGeo = trackGeo(new THREE.PlaneGeometry(1, 1));
  cardGeo.translate(0, 0.42, 0);

  const cardMat = trackMat(
    new THREE.MeshBasicMaterial({
      map: frames.base,
      color: baseTint,
      transparent: true,
      alphaTest: 0.14,
      side: THREE.DoubleSide,
    })
  );
  const cardMesh = new THREE.Mesh(cardGeo, cardMat);
  cardGroup.add(cardMesh);

  // Accesorio cosmético temático de Gallina según el escenario (hijo de cardMesh para heredar escala BASE_SIZE y giro)
  const hatKey = getChickenHatKey(scenarioId);
  if (hatKey) {
    const isBubble = hatKey === 'astro' || hatKey === 'bubble';
    const hatSize = isBubble ? 0.88 : 0.46;
    const hatGeo = trackGeo(new THREE.PlaneGeometry(hatSize, hatSize));
    const hatMat = trackMat(
      new THREE.MeshBasicMaterial({
        map: getThemedHatTexture(hatKey),
        transparent: true,
        alphaTest: 0.08,
        depthWrite: false,
        side: THREE.DoubleSide,
      })
    );
    const hatMesh = new THREE.Mesh(hatGeo, hatMat);
    hatMesh.position.set(isBubble ? 0.04 : 0.14, isBubble ? 0.56 : 0.84, 0.04);
    hatMesh.renderOrder = 3;
    cardMesh.add(hatMesh);
  }

  const BASE_SIZE = 2.48 * cfg.scale;
  let facingSign = 1;
  let flipAngleY = 0;
  let squashY = 1;
  let rollZ = 0;
  let pitchX = 0;
  let activeTex: THREE.CanvasTexture = frames.base;

  const setFrame = (tex: THREE.CanvasTexture): void => {
    if (activeTex !== tex) {
      activeTex = tex;
      cardMat.map = tex;
      cardMat.color.setHex(isGolden && tex !== frames.base ? goldenFlapTint : baseTint);
      cardMat.needsUpdate = true;
    }
  };

  return {
    id: initialState.id,
    root,
    update(
      state: ChickenState,
      alpha: number,
      dt: number,
      elapsed: number,
      cameraYaw = -Math.PI * 0.25,
      cameraQuat?: THREE.Quaternion
    ): void {
      root.position.set(
        lerp(state.prevPosition.x, state.position.x, alpha),
        lerp(state.prevPosition.y, state.position.y, alpha),
        lerp(state.prevPosition.z, state.position.z, alpha)
      );

      if (cameraQuat) {
        billboardPivot.quaternion.copy(cameraQuat);
      }

      const speed = Math.hypot(state.velocity.x, state.velocity.z);
      const rightX = Math.cos(cameraYaw);
      const rightZ = -Math.sin(cameraYaw);
      const fwdX = -Math.sin(cameraYaw);
      const fwdZ = -Math.cos(cameraYaw);

      let screenRight = 0;
      let screenUp = 0;
      if (speed > 0.2) {
        screenRight = (state.velocity.x * rightX + state.velocity.z * rightZ) / speed;
        screenUp = (state.velocity.x * fwdX + state.velocity.z * fwdZ) / speed;
        if (Math.abs(screenRight) > 0.12) {
          facingSign = screenRight >= 0 ? 1 : -1;
        }
      }

      const targetFlipY = facingSign > 0 ? 0 : Math.PI;
      flipAngleY = damp(flipAngleY, targetFlipY, 16, dt);

      let bounceY = 0;
      let targetRoll = 0;
      let targetPitch = 0;
      let targetSquash = 1.0;

      if (state.aiState === 'carried') {
        // Gallina aleteando emocionada en los brazos de Pancho
        setFrame(Math.floor(state.wingFlapPhase * 0.8) % 2 === 0 ? frames.flap : frames.base);
        bounceY = Math.sin(elapsed * 14) * 0.08;
        targetRoll = Math.sin(elapsed * 12) * 0.16;
        targetSquash = 1.04;
        shadowBlob.visible = false;
      } else if (state.velocity.y > 1.2 || state.velocity.y < -1.5) {
        shadowBlob.visible = true;
        setFrame(Math.floor(elapsed * 16) % 2 === 0 ? frames.flap : frames.base);
        targetRoll = elapsed * 14 * facingSign;
        targetSquash = 1.14;
      } else if (state.aiState === 'flee') {
        shadowBlob.visible = true;
        setFrame(Math.floor(state.wingFlapPhase * 0.9) % 2 === 0 ? frames.flap : frames.base);
        bounceY = Math.abs(Math.sin(state.stepPhase * 1.4)) * 0.36;
        targetRoll = Math.sin(state.stepPhase * 1.4) * 0.18 - screenRight * 0.14;
        targetPitch = -screenUp * 0.18;
        targetSquash = 1.08;
      } else if (state.aiState === 'peck') {
        shadowBlob.visible = true;
        const peckDown = Math.sin(elapsed * 7.5 + state.homeX) > 0.1;
        setFrame(peckDown ? frames.peck : frames.base);
        targetSquash = peckDown ? 0.94 : 1.02;
      } else if (speed > 0.25) {
        shadowBlob.visible = true;
        setFrame(Math.floor(state.stepPhase / Math.PI) % 2 === 0 ? frames.base : frames.flap);
        bounceY = Math.abs(Math.sin(state.stepPhase)) * 0.18;
        targetRoll = Math.sin(state.stepPhase) * 0.1 - screenRight * 0.08;
        targetPitch = -screenUp * 0.12;
      } else {
        shadowBlob.visible = true;
        setFrame(frames.base);
        targetSquash = 1.0 + Math.sin(elapsed * 4.2 + state.homeX) * 0.035;
      }

      squashY = damp(squashY, targetSquash, 16, dt);
      rollZ = damp(rollZ, targetRoll, 16, dt);
      pitchX = damp(pitchX, targetPitch, 14, dt);

      const chubbyW = initialState.type === 'chubby' ? 1.16 : 1.0;
      const carryScale = state.aiState === 'carried' ? 0.8 : 1.0;
      const invX = 1 / Math.sqrt(squashY);
      cardMesh.scale.set(
        BASE_SIZE * carryScale * chubbyW * invX,
        BASE_SIZE * carryScale * squashY,
        1
      );
      cardMesh.renderOrder = state.aiState === 'carried' ? 8 : 0;
      cardGroup.position.y = bounceY;
      cardGroup.rotation.set(pitchX, flipAngleY, rollZ);

      if (goldenAura) {
        const pulse = 1 + Math.sin(elapsed * 5.2) * 0.16;
        goldenAura.scale.setScalar(pulse);
      }
    },
    dispose(): void {
      for (const g of geometries) g.dispose();
      for (const m of materials) m.dispose();
    },
  };
}
