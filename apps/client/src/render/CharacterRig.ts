import * as THREE from 'three';
import type { PlayerState } from '@chicken-heist/shared';
import { damp, lerp, lerpAngle } from '@chicken-heist/shared';
import { createPanchoRig, type PanchoRig } from './PanchoModel.js';
import { createRivalSpriteTexture } from './CharacterSprites.js';
import { loadCartoonSpriteTexture } from './SpriteUtils.js';

export type CharacterRig = PanchoRig;

export const ILLUSTRATED_CHARACTER_IDS = new Set<string>([
  'pancho',
  'lola',
  'billy',
  'kuro',
  'merlin',
  'tornillo',
  'barbanegra',
  'zork',
  'bruno',
  'clodomiro',
  'cacareo',
  'paca',
  'ramon',
]);

/**
 * Crea el rig 2.5D direccional (nivel Don Pancho) para los 24 personajes jugables:
 * - Pancho conserva intactos sus sprites ilustrados personalizados y animaciones.
 * - Los otros 23 personajes heredan el mismo sistema Paper Mario / Smash Bros.:
 *   vista frontal/lateral + vista de espaldas al subir recto, flecha direccional 360°,
 *   giro suave en eje Y, squash & stretch, balanceo al correr, giro 360° en doble salto,
 *   caída/tumble y auras de habilidades (escudo, maíz, imán, invisibilidad).
 */
export function createCharacterRig(player: PlayerState, colorHex: number): CharacterRig {
  if (player.characterId === 'pancho') {
    return createPanchoRig(colorHex);
  }

  const root = new THREE.Group();
  root.name = `CharRig_${player.id}`;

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

  // Anillo de color + flecha direccional 360° en el suelo (igual que Pancho)
  const ringGroup = new THREE.Group();
  ringGroup.position.y = 0.04;
  root.add(ringGroup);

  const ring = new THREE.Mesh(
    trackGeo(new THREE.RingGeometry(0.74, 0.96, 24)),
    trackMat(
      new THREE.MeshBasicMaterial({
        color: colorHex,
        transparent: true,
        opacity: 0.78,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    )
  );
  ring.rotation.x = -Math.PI * 0.5;
  ringGroup.add(ring);

  const dirArrow = new THREE.Mesh(
    trackGeo(new THREE.ConeGeometry(0.32, 0.54, 3)),
    trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xffe45e,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    )
  );
  dirArrow.rotation.x = Math.PI * 0.5;
  dirArrow.position.set(0, 0.02, 1.16);
  ringGroup.add(dirArrow);

  const shadowBlob = new THREE.Mesh(
    trackGeo(new THREE.CircleGeometry(0.84, 18)),
    trackMat(
      new THREE.MeshBasicMaterial({
        color: 0x162412,
        transparent: true,
        opacity: 0.34,
        depthWrite: false,
      })
    )
  );
  shadowBlob.rotation.x = -Math.PI * 0.5;
  shadowBlob.position.y = 0.025;
  root.add(shadowBlob);

  // Escudo visual cuando tiene Shield o habilidad de defensa
  const shieldBubble = new THREE.Mesh(
    trackGeo(new THREE.SphereGeometry(1.5, 14, 10)),
    trackMat(
      new THREE.MeshBasicMaterial({
        color: 0x56d8ff,
        transparent: true,
        opacity: 0.28,
        depthWrite: false,
      })
    )
  );
  shieldBubble.position.y = 1.6;
  shieldBubble.visible = false;
  root.add(shieldBubble);

  // Aura de atracción / maíz / rayo tractor
  const lureRing = new THREE.Mesh(
    trackGeo(new THREE.RingGeometry(1.4, 2.25, 24)),
    trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xffd54f,
        transparent: true,
        opacity: 0.55,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    )
  );
  lureRing.rotation.x = -Math.PI * 0.5;
  lureRing.position.y = 0.06;
  lureRing.visible = false;
  root.add(lureRing);

  // Fotogramas direccionales completos (igual que Don Pancho):
  // - idle: parado quieto con ambos pies firmes
  // - run: sprite ilustrado de alta calidad (o zancadas front0/front1) para laterales/diagonales
  // - down0/down1: bajando totalmente vertical hacia cámara (sin afectar diagonales)
  // - back0/back1: subiendo totalmente vertical de espaldas
  const hasIllustrated = ILLUSTRATED_CHARACTER_IDS.has(player.characterId);
  const illustratedTex = hasIllustrated
    ? loadCartoonSpriteTexture(`/sprites/${player.characterId}.jpg`)
    : null;
  const frames = {
    idle: createRivalSpriteTexture(player.characterId, 0, 'idle'),
    run0: illustratedTex ?? createRivalSpriteTexture(player.characterId, 0, 'front'),
    run1: illustratedTex ?? createRivalSpriteTexture(player.characterId, 1, 'front'),
    down0: createRivalSpriteTexture(player.characterId, 0, 'front'),
    down1: createRivalSpriteTexture(player.characterId, 1, 'front'),
    back0: createRivalSpriteTexture(player.characterId, 0, 'back'),
    back1: createRivalSpriteTexture(player.characterId, 1, 'back'),
  };

  const billboardPivot = new THREE.Group();
  billboardPivot.position.set(0, 0.05, 0);
  root.add(billboardPivot);

  const cardGroup = new THREE.Group();
  billboardPivot.add(cardGroup);

  const cardGeo = trackGeo(new THREE.PlaneGeometry(1, 1));
  cardGeo.translate(0, 0.44, 0);

  const cardMat = trackMat(
    new THREE.MeshBasicMaterial({
      map: frames.idle,
      transparent: true,
      alphaTest: 0.12,
      side: THREE.DoubleSide,
    })
  );
  const cardMesh = new THREE.Mesh(cardGeo, cardMat);
  cardGroup.add(cardMesh);

  // Triángulo indicador de color flotante
  const markerGroup = new THREE.Group();
  markerGroup.position.set(0, 4.05, 0);
  root.add(markerGroup);

  const markerOutline = new THREE.Mesh(
    trackGeo(new THREE.ConeGeometry(0.4, 0.56, 3)),
    trackMat(new THREE.MeshBasicMaterial({ color: 0xffffff }))
  );
  markerOutline.rotation.x = Math.PI;
  markerGroup.add(markerOutline);

  const markerInner = new THREE.Mesh(
    trackGeo(new THREE.ConeGeometry(0.28, 0.42, 3)),
    trackMat(new THREE.MeshBasicMaterial({ color: colorHex }))
  );
  markerInner.rotation.x = Math.PI;
  markerInner.position.y = 0.02;
  markerGroup.add(markerInner);

  const BASE_SIZE = 3.85;
  let facingSign = 1;
  let facingBack = false;
  let facingFrontDown = false;
  let flipAngleY = 0;
  let squashY = 1;
  let rollZ = 0;
  let pitchX = 0;
  let spinAngle = 0;
  let walkPhase = 0;
  let activeTex: THREE.CanvasTexture = frames.idle;

  const setFrame = (tex: THREE.CanvasTexture): void => {
    if (activeTex !== tex) {
      activeTex = tex;
      cardMat.map = tex;
      cardMat.needsUpdate = true;
    }
  };

  return {
    root,
    update(
      state: PlayerState,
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
      if (cameraQuat) billboardPivot.quaternion.copy(cameraQuat);
      ringGroup.rotation.y = lerpAngle(state.prevYaw, state.yaw, alpha);

      const speed = Math.hypot(state.velocity.x, state.velocity.z);
      const rightX = Math.cos(cameraYaw);
      const rightZ = -Math.sin(cameraYaw);
      const fwdX = -Math.sin(cameraYaw);
      const fwdZ = -Math.cos(cameraYaw);

      let screenRight = 0;
      let screenUp = 0;
      if (speed > 0.35) {
        screenRight = (state.velocity.x * rightX + state.velocity.z * rightZ) / speed;
        screenUp = (state.velocity.x * fwdX + state.velocity.z * fwdZ) / speed;
        if (Math.abs(screenRight) > 0.14) {
          facingSign = screenRight >= 0 ? 1 : -1;
        }
        if (screenUp > 0.82 && Math.abs(screenRight) < 0.45) {
          facingBack = true;
          facingFrontDown = false;
        } else if (screenUp < -0.82 && Math.abs(screenRight) < 0.45) {
          // Vista frontal bajando SOLO en vertical recto (sin afectar diagonales)
          facingFrontDown = true;
          facingBack = false;
        } else {
          if (screenUp < 0.75 || Math.abs(screenRight) >= 0.48) facingBack = false;
          if (screenUp > -0.75 || Math.abs(screenRight) >= 0.48) facingFrontDown = false;
        }
      } else {
        facingBack = false;
        facingFrontDown = false;
      }

      const targetFlipY = facingBack || facingFrontDown ? 0 : facingSign > 0 ? 0 : Math.PI;
      flipAngleY = damp(flipAngleY, targetFlipY, 18, dt);

      if (state.grounded && speed > 0.4) {
        walkPhase += dt * (7.6 + speed * 1.15);
      }

      let targetSquashY = 1.0 + Math.sin(elapsed * 4.0) * 0.03;
      let targetRoll = 0;
      let targetPitch = 0;
      let bounceY = 0;
      let depthScale = 1.0;

      if (state.animState === 'tumble') {
        setFrame(frames.run1);
        targetSquashY = 0.86;
        spinAngle += dt * 16.0 * facingSign;
      } else if (state.animState === 'dash' || state.animState === 'push') {
        setFrame(facingBack ? frames.back0 : frames.run0);
        targetSquashY = 0.85;
        targetRoll = -screenRight * 0.28;
        targetPitch = -screenUp * 0.22;
        spinAngle = 0;
      } else if (state.animState === 'doubleJump') {
        setFrame(facingBack ? frames.back1 : frames.run1);
        targetSquashY = 1.15;
        spinAngle += dt * 15.5 * facingSign;
      } else if (state.animState === 'jump') {
        setFrame(facingBack ? frames.back1 : frames.run1);
        targetSquashY = 1.18;
        targetRoll = -screenRight * 0.1;
        spinAngle = damp(spinAngle, 0, 14, dt);
      } else if (state.animState === 'fall') {
        setFrame(facingBack ? frames.back0 : frames.run1);
        targetSquashY = 1.06;
        spinAngle = damp(spinAngle, 0, 14, dt);
      } else if (state.animState === 'land') {
        setFrame(facingBack ? frames.back0 : frames.idle);
        targetSquashY = 0.74;
        spinAngle = 0;
      } else if (state.animState === 'walk' || state.animState === 'run') {
        const strideIdx = Math.floor(walkPhase / Math.PI) % 2;
        if (facingBack) {
          setFrame(strideIdx === 0 ? frames.back0 : frames.back1);
        } else if (facingFrontDown) {
          setFrame(strideIdx === 0 ? frames.down0 : frames.down1);
        } else {
          setFrame(strideIdx === 0 ? frames.run0 : frames.run1);
        }
        const isRun = state.animState === 'run';
        bounceY = Math.abs(Math.sin(walkPhase)) * (isRun ? 0.36 : 0.2);
        const waddle = Math.sin(walkPhase) * (isRun ? 0.14 : 0.09);
        targetRoll = waddle - screenRight * (isRun ? 0.14 : 0.07);
        targetPitch = -screenUp * (isRun ? 0.18 : 0.1);
        depthScale = 1.0 - screenUp * 0.06;
        targetSquashY = 1.0 + Math.cos(walkPhase * 2) * (isRun ? 0.08 : 0.04);
        spinAngle = 0;
      } else {
        setFrame(facingBack ? frames.back0 : frames.idle);
        targetRoll = Math.sin(elapsed * 2.4) * 0.025;
        spinAngle = 0;
      }

      squashY = damp(squashY, targetSquashY, 20, dt);
      rollZ = damp(rollZ, targetRoll, 18, dt);
      pitchX = damp(pitchX, targetPitch, 16, dt);

      const invX = 1 / Math.sqrt(squashY);
      const s = BASE_SIZE * depthScale;
      cardMesh.scale.set(s * invX, s * squashY, 1);
      cardGroup.position.y = bounceY;
      cardGroup.rotation.set(pitchX, flipAngleY, rollZ + spinAngle);

      // Invisibilidad de Kuro / Conde Plumón
      cardMat.opacity = state.invisibleTimer > 0 ? 0.22 : 1.0;

      // Burbuja de escudo y aura de atracción
      shieldBubble.visible = state.shieldTimer > 0;
      if (shieldBubble.visible) {
        shieldBubble.rotation.y = elapsed * 2.2;
      }
      lureRing.visible = state.lureTimer > 0 || state.magnetTimer > 0;
      if (lureRing.visible) {
        lureRing.scale.setScalar(1 + Math.sin(elapsed * 8) * 0.12);
      }

      markerGroup.position.y = 4.05 + bounceY + Math.sin(elapsed * 4.5) * 0.14;
      markerGroup.rotation.y = elapsed * 1.8;
      ring.scale.setScalar(1 + Math.sin(elapsed * 4.5) * 0.04);
      shadowBlob.scale.setScalar(state.grounded ? 1.0 : 0.7);
    },
    dispose(): void {
      for (const g of geometries) g.dispose();
      for (const m of materials) m.dispose();
    },
  };
}
