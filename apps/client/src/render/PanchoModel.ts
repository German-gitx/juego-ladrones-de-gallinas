import * as THREE from 'three';
import type { PlayerState } from '@chicken-heist/shared';
import { damp, lerp, lerpAngle } from '@chicken-heist/shared';
import {
  createPanchoBackSpriteTexture,
  createPanchoFrontSpriteTexture,
  loadCartoonSpriteTexture,
} from './SpriteUtils.js';

export interface PanchoRig {
  readonly root: THREE.Group;
  update(
    state: PlayerState,
    alpha: number,
    dt: number,
    elapsed: number,
    cameraYaw?: number,
    cameraQuat?: THREE.Quaternion
  ): void;
  dispose(): void;
}

/**
 * Animador Caricatura 2.5D direccional de Pancho (estilo Paper Mario / Smash Bros.):
 * - Giro suave en eje Y (efecto tarjeta Paper Mario) al cambiar entre izquierda y derecha.
 * - Inclinación y ritmo diferenciados al correr hacia arriba (alejándose), abajo (acercándose),
 *   izquierda, derecha y diagonales.
 * - Flecha direccional 360° integrada en el anillo del suelo para lectura instantánea.
 * - Alternancia de fotogramas reales (reposo + zancada 1 + zancada 2) + giro 360° en doble salto.
 */
export function createPanchoRig(playerColorHex = 0xe64545): PanchoRig {
  const root = new THREE.Group();
  root.name = 'PanchoCartoon25D_Directional';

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

  // Anillo indicador + flecha direccional 360° en el suelo
  const ringGroup = new THREE.Group();
  ringGroup.position.y = 0.04;
  root.add(ringGroup);

  const ringMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: playerColorHex,
      transparent: true,
      opacity: 0.78,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  const playerRing = new THREE.Mesh(trackGeo(new THREE.RingGeometry(0.75, 0.96, 24)), ringMat);
  playerRing.rotation.x = -Math.PI * 0.5;
  ringGroup.add(playerRing);

  // Flecha direccional apuntando hacia +Z local (rotada según state.yaw)
  const dirArrow = new THREE.Mesh(
    trackGeo(new THREE.ConeGeometry(0.34, 0.56, 3)),
    trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xffe45e,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    )
  );
  dirArrow.rotation.x = Math.PI * 0.5;
  dirArrow.position.set(0, 0.02, 1.18);
  ringGroup.add(dirArrow);

  const shadowBlob = new THREE.Mesh(
    trackGeo(new THREE.CircleGeometry(0.85, 18)),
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

  // Precargar fotogramas clave de animación de Pancho (lateral/diagonal + espaldas al subir + frente al bajar recto)
  const frames = {
    idle: loadCartoonSpriteTexture('/sprites/pancho_idle.jpg'),
    run1: loadCartoonSpriteTexture('/sprites/pancho.jpg'),
    run2: loadCartoonSpriteTexture('/sprites/pancho_run2.jpg'),
    back1: createPanchoBackSpriteTexture(1),
    back2: createPanchoBackSpriteTexture(2),
    front1: createPanchoFrontSpriteTexture(1),
    front2: createPanchoFrontSpriteTexture(2),
  };

  // Billboard 2.5D con tarjeta doble cara para giro Paper Mario real en eje Y
  const billboardPivot = new THREE.Group();
  billboardPivot.position.set(0, 0.05, 0);
  root.add(billboardPivot);

  const cardGroup = new THREE.Group();
  billboardPivot.add(cardGroup);

  const cardGeo = trackGeo(new THREE.PlaneGeometry(1, 1));
  // Desplazar pivote a los pies de Pancho
  cardGeo.translate(0, 0.44, 0);

  const cardMat = trackMat(
    new THREE.MeshBasicMaterial({
      map: frames.idle,
      transparent: true,
      alphaTest: 0.14,
      side: THREE.DoubleSide,
    })
  );
  const cardMesh = new THREE.Mesh(cardGeo, cardMat);
  cardGroup.add(cardMesh);

  // Triángulo indicador rojo flotante sobre la cabeza
  const markerGroup = new THREE.Group();
  markerGroup.position.set(0, 4.15, 0);
  root.add(markerGroup);

  const markerOutline = new THREE.Mesh(
    trackGeo(new THREE.ConeGeometry(0.42, 0.58, 3)),
    trackMat(new THREE.MeshBasicMaterial({ color: 0xffffff }))
  );
  markerOutline.rotation.x = Math.PI;
  markerGroup.add(markerOutline);

  const markerInner = new THREE.Mesh(
    trackGeo(new THREE.ConeGeometry(0.3, 0.44, 3)),
    trackMat(new THREE.MeshBasicMaterial({ color: playerColorHex }))
  );
  markerInner.rotation.x = Math.PI;
  markerInner.position.y = 0.02;
  markerGroup.add(markerInner);

  const BASE_SIZE = 3.9;
  let facingSign = 1; // +1 derecha, -1 izquierda
  let facingBack = false; // true cuando sube / corre alejándose de la cámara
  let facingFrontDown = false; // true SOLO cuando baja recto (sin afectar diagonales)
  let flipAngleY = 0; // 0 = derecha, PI = izquierda (giro suave Paper Mario)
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
      const ix = lerp(state.prevPosition.x, state.position.x, alpha);
      const iy = lerp(state.prevPosition.y, state.position.y, alpha);
      const iz = lerp(state.prevPosition.z, state.position.z, alpha);
      root.position.set(ix, iy, iz);

      // Alinear la tarjeta 2.5D con la cámara activa
      if (cameraQuat) {
        billboardPivot.quaternion.copy(cameraQuat);
      }

      // Rotar la flecha direccional 360° en el suelo hacia la dirección real de Pancho
      ringGroup.rotation.y = lerpAngle(state.prevYaw, state.yaw, alpha);

      // Calcular dirección de movimiento en espacio de pantalla (derecha/izquierda y arriba/abajo)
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
        // Mostrar vista de espaldas SOLO al subir recto (sin afectar diagonales hacia arriba)
        if (screenUp > 0.82 && Math.abs(screenRight) < 0.45) {
          facingBack = true;
          facingFrontDown = false;
        } else if (screenUp < -0.82 && Math.abs(screenRight) < 0.45) {
          // Mostrar vista frontal corriendo SOLO al bajar recto (sin afectar diagonales hacia abajo)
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

      // Giro suave tipo Paper Mario en eje Y (en vista recta arriba/abajo se mantiene Y=0)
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

      if (state.animState === 'dash' || state.animState === 'push') {
        setFrame(facingBack ? frames.back1 : frames.run1);
        targetSquashY = 0.85;
        targetRoll = -screenRight * 0.28;
        targetPitch = -screenUp * 0.22;
        spinAngle = 0;
      } else if (state.animState === 'doubleJump') {
        setFrame(facingBack ? frames.back2 : frames.run2);
        targetSquashY = 1.15;
        spinAngle += dt * 15.5 * facingSign;
      } else if (state.animState === 'jump') {
        setFrame(facingBack ? frames.back2 : frames.run2);
        targetSquashY = 1.18;
        targetRoll = -screenRight * 0.1;
        spinAngle = damp(spinAngle, 0, 14, dt);
      } else if (state.animState === 'fall') {
        setFrame(facingBack ? frames.back1 : frames.run2);
        targetSquashY = 1.06;
        spinAngle = damp(spinAngle, 0, 14, dt);
      } else if (state.animState === 'land') {
        setFrame(facingBack ? frames.back1 : frames.idle);
        targetSquashY = 0.74;
        spinAngle = 0;
      } else if (state.animState === 'walk' || state.animState === 'run') {
        const strideIdx = Math.floor(walkPhase / Math.PI) % 2;
        if (facingBack) {
          setFrame(strideIdx === 0 ? frames.back1 : frames.back2);
        } else if (facingFrontDown) {
          setFrame(strideIdx === 0 ? frames.front1 : frames.front2);
        } else {
          setFrame(strideIdx === 0 ? frames.run1 : frames.run2);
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
        setFrame(facingBack ? frames.back1 : frames.idle);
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

      markerGroup.position.y = 4.15 + bounceY + Math.sin(elapsed * 4.5) * 0.14;
      markerGroup.rotation.y = elapsed * 1.8;

      const ringPulse = 1 + Math.sin(elapsed * 4.5) * 0.04;
      playerRing.scale.setScalar(ringPulse);
      shadowBlob.scale.setScalar(state.grounded ? 1.0 : 0.7);
    },
    dispose(): void {
      for (const g of geometries) g.dispose();
      for (const m of materials) m.dispose();
    },
  };
}
