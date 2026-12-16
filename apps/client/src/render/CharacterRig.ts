import * as THREE from 'three';
import type { PlayerState } from '@chicken-heist/shared';
import { damp, lerp, lerpAngle } from '@chicken-heist/shared';
import { createPanchoRig, type PanchoRig } from './PanchoModel.js';
import { createRivalSpriteTexture } from './CharacterSprites.js';

export type CharacterRig = PanchoRig;

/**
 * Crea el rig 2.5D correspondiente para cada personaje jugable:
 * - Pancho conserva exactamente su rig y sprites personalizados.
 * - Lola, Billy y Kuro usan sprites 2.5D direccionales con anillo de color,
 *   triángulo flotante, burbuja de escudo, aura de maíz y transparencia ninja.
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

  // Anillo de color + flecha direccional
  const ringGroup = new THREE.Group();
  ringGroup.position.y = 0.04;
  root.add(ringGroup);

  const ring = new THREE.Mesh(
    trackGeo(new THREE.RingGeometry(0.7, 0.92, 24)),
    trackMat(
      new THREE.MeshBasicMaterial({
        color: colorHex,
        transparent: true,
        opacity: 0.72,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    )
  );
  ring.rotation.x = -Math.PI * 0.5;
  ringGroup.add(ring);

  const shadowBlob = new THREE.Mesh(
    trackGeo(new THREE.CircleGeometry(0.78, 16)),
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

  // Escudo visual cuando tiene objeto Shield
  const shieldBubble = new THREE.Mesh(
    trackGeo(new THREE.SphereGeometry(1.5, 14, 10)),
    trackMat(
      new THREE.MeshBasicMaterial({
        color: 0x56d8ff,
        transparent: true,
        opacity: 0.28,
        wireframe: false,
        depthWrite: false,
      })
    )
  );
  shieldBubble.position.y = 1.6;
  shieldBubble.visible = false;
  root.add(shieldBubble);

  // Anillo de maíz de Lola cuando activa su habilidad
  const lureRing = new THREE.Mesh(
    trackGeo(new THREE.RingGeometry(1.4, 2.2, 24)),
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

  // Tarjeta 2.5D doble cara
  const frames = [
    createRivalSpriteTexture(player.characterId, 0),
    createRivalSpriteTexture(player.characterId, 1),
  ] as const;

  const billboardPivot = new THREE.Group();
  billboardPivot.position.set(0, 0.05, 0);
  root.add(billboardPivot);

  const cardGroup = new THREE.Group();
  billboardPivot.add(cardGroup);

  const cardGeo = trackGeo(new THREE.PlaneGeometry(1, 1));
  cardGeo.translate(0, 0.44, 0);

  const cardMat = trackMat(
    new THREE.MeshBasicMaterial({
      map: frames[0],
      transparent: true,
      alphaTest: 0.12,
      side: THREE.DoubleSide,
    })
  );
  const cardMesh = new THREE.Mesh(cardGeo, cardMat);
  cardGroup.add(cardMesh);

  // Triángulo indicador de color flotante
  const markerGroup = new THREE.Group();
  markerGroup.position.set(0, 3.9, 0);
  root.add(markerGroup);

  const markerOutline = new THREE.Mesh(
    trackGeo(new THREE.ConeGeometry(0.38, 0.52, 3)),
    trackMat(new THREE.MeshBasicMaterial({ color: 0xffffff }))
  );
  markerOutline.rotation.x = Math.PI;
  markerGroup.add(markerOutline);

  const markerInner = new THREE.Mesh(
    trackGeo(new THREE.ConeGeometry(0.28, 0.4, 3)),
    trackMat(new THREE.MeshBasicMaterial({ color: colorHex }))
  );
  markerInner.rotation.x = Math.PI;
  markerInner.position.y = 0.02;
  markerGroup.add(markerInner);

  const BASE_SIZE = 3.7;
  let facingSign = 1;
  let flipAngleY = 0;
  let squashY = 1;
  let walkPhase = 0;
  let frameIdx = 0;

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
      if (speed > 0.35) {
        const rightX = Math.cos(cameraYaw);
        const rightZ = -Math.sin(cameraYaw);
        const sr = (state.velocity.x * rightX + state.velocity.z * rightZ) / speed;
        if (Math.abs(sr) > 0.14) facingSign = sr >= 0 ? 1 : -1;
        walkPhase += dt * (7.2 + speed * 1.1);
      }

      flipAngleY = damp(flipAngleY, facingSign > 0 ? 0 : Math.PI, 16, dt);

      const nextFrame = speed > 0.5 ? Math.floor(walkPhase / Math.PI) % 2 : 0;
      if (nextFrame !== frameIdx) {
        frameIdx = nextFrame;
        cardMat.map = frames[frameIdx]!;
        cardMat.needsUpdate = true;
      }

      const bounceY = speed > 0.5 && state.grounded ? Math.abs(Math.sin(walkPhase)) * 0.3 : 0;
      const targetSquash = state.animState === 'tumble' ? 0.78 : state.grounded ? 1.0 : 1.14;
      squashY = damp(squashY, targetSquash, 16, dt);

      const invX = 1 / Math.sqrt(squashY);
      cardMesh.scale.set(BASE_SIZE * invX, BASE_SIZE * squashY, 1);
      cardGroup.position.y = bounceY;
      cardGroup.rotation.set(0, flipAngleY, state.animState === 'tumble' ? elapsed * 14 : 0);

      // Transparencia ninja de Kuro
      cardMat.opacity = state.invisibleTimer > 0 ? 0.28 : 1.0;
      shieldBubble.visible = state.shieldTimer > 0;
      lureRing.visible = state.lureTimer > 0;
      if (lureRing.visible) {
        lureRing.scale.setScalar(1 + Math.sin(elapsed * 6) * 0.15);
      }

      markerGroup.position.y = 3.9 + bounceY + Math.sin(elapsed * 4.5 + colorHex) * 0.12;
      markerGroup.visible = state.invisibleTimer <= 0;
    },
    dispose(): void {
      for (const g of geometries) g.dispose();
      for (const m of materials) m.dispose();
    },
  };
}
