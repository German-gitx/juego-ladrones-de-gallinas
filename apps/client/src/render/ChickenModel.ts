import * as THREE from 'three';
import type { ChickenState } from '@chicken-heist/shared';
import { damp, lerp } from '@chicken-heist/shared';
import { CHICKEN_TYPE_CONFIGS } from '@chicken-heist/game-config';
import { loadCartoonSpriteTexture } from './SpriteUtils.js';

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
export function createChickenRig(initialState: ChickenState): ChickenRig {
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
