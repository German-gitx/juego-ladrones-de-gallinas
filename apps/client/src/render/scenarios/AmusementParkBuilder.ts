import * as THREE from 'three';
import { createSeededRng } from '@chicken-heist/shared';
import type { FarmMapConfig } from '@chicken-heist/game-config';
import type { BuiltFarmScene } from '../FarmSceneBuilder.js';
import {
  buildDebugCollidersGroup,
  createCorralDeliveryMarker,
  createCorralFlagSprite,
  createResourceTracker,
} from './ScenarioSharedHelpers.js';

function createStripedCanvasTexture(colorA: string, colorB: string, stripes = 12): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  const sw = 256 / stripes;
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = i % 2 === 0 ? colorA : colorB;
    ctx.fillRect(i * sw, 0, sw + 1, 256);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function createPlazaTileTexture(repeatX = 12, repeatY = 12): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#fff3d6';
  ctx.fillRect(0, 0, 256, 256);
  ctx.fillStyle = '#ffd99e';
  ctx.fillRect(0, 0, 128, 128);
  ctx.fillRect(128, 128, 128, 128);
  ctx.strokeStyle = 'rgba(220, 145, 70, 0.35)';
  ctx.lineWidth = 4;
  ctx.strokeRect(2, 2, 252, 252);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  return tex;
}

/**
 * Escenario 10 — PARQUE DE DIVERSIONES (Rediseño Integral)
 * Plaza de feria luminosa y alegre:
 * - Carrusel giratorio central con caballos animados y toldo de rayas rojas y blancas.
 * - 4 trampolines elásticos de feria alrededor del carrusel.
 * - Casetas de feria con toldos de rayas y globos como corrales temáticos.
 * - Gran Rueda de la Fortuna giratoria y Carpa de Circo en el entorno exterior.
 */
export function buildAmusementParkScene(map: FarmMapConfig): BuiltFarmScene {
  const group = new THREE.Group();
  group.name = 'AmusementParkWorld';
  const tracker = createResourceTracker();
  const rng = createSeededRng(20261010);
  const occludableMeshes: THREE.Mesh[] = [];
  const windmillHub = new THREE.Group();
  const balloons: { mesh: THREE.Mesh; baseY: number; phase: number }[] = [];
  const flagMeshes: { mesh: THREE.Mesh; phase: number }[] = [];

  const radius = map.boundsRadius ?? map.halfSize - 1;

  // -------------------------------------------------------------------------
  // 1. PLAZA FESTIVA CIRCULAR Y CÉSPED EXTERIOR
  // -------------------------------------------------------------------------
  const outerGrass = new THREE.Mesh(
    tracker.trackGeo(new THREE.PlaneGeometry(320, 320)),
    tracker.trackMat(new THREE.MeshStandardMaterial({ color: 0x62bd52, roughness: 0.92 }))
  );
  outerGrass.rotation.x = -Math.PI / 2;
  outerGrass.position.y = -0.35;
  outerGrass.receiveShadow = true;
  group.add(outerGrass);

  const plazaTex = tracker.trackTex(createPlazaTileTexture(12, 12));
  const plaza = new THREE.Mesh(
    tracker.trackGeo(new THREE.CylinderGeometry(radius + 1.5, radius + 2.2, 0.45, 56)),
    tracker.trackMat(new THREE.MeshStandardMaterial({ map: plazaTex, roughness: 0.75 }))
  );
  plaza.position.y = -0.22;
  plaza.receiveShadow = true;
  group.add(plaza);

  // Valla festiva blanca y roja rodeando la plaza
  const goldMat = tracker.trackMat(new THREE.MeshStandardMaterial({ color: 0xffc83d, roughness: 0.35, metalness: 0.5 }));
  const redWhiteTex = tracker.trackTex(createStripedCanvasTexture('#e63946', '#ffffff', 12));
  const stripedMat = tracker.trackMat(new THREE.MeshStandardMaterial({ map: redWhiteTex, roughness: 0.55 }));
  const whiteMat = tracker.trackMat(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.7 }));

  for (let i = 0; i < 36; i++) {
    const a = (i / 36) * Math.PI * 2;
    const px = Math.cos(a) * (radius + 1.2);
    const pz = Math.sin(a) * (radius + 1.2);
    const post = new THREE.Mesh(tracker.trackGeo(new THREE.CylinderGeometry(0.18, 0.22, 1.8, 8)), whiteMat);
    post.position.set(px, 0.9, pz);
    const bulb = new THREE.Mesh(
      tracker.trackGeo(new THREE.SphereGeometry(0.28, 8, 8)),
      tracker.trackMat(new THREE.MeshBasicMaterial({ color: i % 2 === 0 ? 0xffe066 : 0xff6b9d }))
    );
    bulb.position.set(px, 1.95, pz);
    group.add(post, bulb);
  }

  // -------------------------------------------------------------------------
  // 2. CARRUSEL CENTRAL GIRATORIO (coincide con map.carousel)
  // -------------------------------------------------------------------------
  const cRadius = map.carousel?.radius ?? 9.5;
  const carouselGroup = new THREE.Group();
  const cDeck = new THREE.Mesh(
    tracker.trackGeo(new THREE.CylinderGeometry(cRadius, cRadius + 0.4, 0.28, 36)),
    tracker.trackMat(new THREE.MeshStandardMaterial({ color: 0xf4a261, roughness: 0.55 }))
  );
  cDeck.position.y = 0.08;
  cDeck.receiveShadow = true;
  carouselGroup.add(cDeck);

  // Eje dorado central
  const cHub = new THREE.Mesh(tracker.trackGeo(new THREE.CylinderGeometry(1.75, 1.85, 8.2, 16)), goldMat);
  cHub.position.y = 4.1;
  cHub.castShadow = true;
  carouselGroup.add(cHub);

  // Techo de carpa de rayas elevado (no bloquea la vista de los jugadores)
  const cCanopy = new THREE.Mesh(tracker.trackGeo(new THREE.ConeGeometry(cRadius + 0.6, 3.8, 24)), stripedMat);
  cCanopy.position.y = 9.8;
  carouselGroup.add(cCanopy);
  occludableMeshes.push(cCanopy);

  // Postes dorados + caballitos coloridos en el borde del carrusel
  const horseColors = [0xff595e, 0x1982c4, 0xffca3a, 0x8ac926, 0x9b5de5, 0xff924c];
  const horses: { mesh: THREE.Mesh; phase: number }[] = [];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const hx = Math.cos(a) * (cRadius - 1.6);
    const hz = Math.sin(a) * (cRadius - 1.6);
    const pole = new THREE.Mesh(tracker.trackGeo(new THREE.CylinderGeometry(0.1, 0.1, 7.8, 8)), goldMat);
    pole.position.set(hx, 4.0, hz);
    const horse = new THREE.Mesh(
      tracker.trackGeo(new THREE.BoxGeometry(0.85, 1.0, 1.9)),
      tracker.trackMat(new THREE.MeshStandardMaterial({ color: horseColors[i], roughness: 0.45 }))
    );
    horse.position.set(hx, 2.2, hz);
    horse.rotation.y = -a;
    carouselGroup.add(pole, horse);
    horses.push({ mesh: horse, phase: i * 1.05 });
  }
  group.add(carouselGroup);

  // -------------------------------------------------------------------------
  // 3. TRAMPOLINES ELÁSTICOS DE FERIA (map.jumpPads)
  // -------------------------------------------------------------------------
  for (const pad of map.jumpPads ?? []) {
    const tGroup = new THREE.Group();
    tGroup.position.set(pad.x, 0.06, pad.z);
    const ring = new THREE.Mesh(tracker.trackGeo(new THREE.TorusGeometry(pad.radius, 0.25, 8, 24)), goldMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.25;
    const matDisc = new THREE.Mesh(
      tracker.trackGeo(new THREE.CylinderGeometry(pad.radius * 0.92, pad.radius * 0.92, 0.24, 24)),
      tracker.trackMat(new THREE.MeshStandardMaterial({ color: 0xff477e, roughness: 0.4 }))
    );
    matDisc.position.y = 0.22;
    const starDot = new THREE.Mesh(
      tracker.trackGeo(new THREE.CircleGeometry(pad.radius * 0.45, 5)),
      tracker.trackMat(new THREE.MeshBasicMaterial({ color: 0xffe066, side: THREE.DoubleSide }))
    );
    starDot.rotation.x = -Math.PI / 2;
    starDot.position.y = 0.36;
    tGroup.add(ring, matDisc, starDot);
    group.add(tGroup);
  }

  // -------------------------------------------------------------------------
  // 4. CASETAS DE FERIA COMO CORRALES TEMÁTICOS
  // -------------------------------------------------------------------------
  const balloonColors = [0xff595e, 0xffca3a, 0x00bbf9, 0x9b5de5, 0x00f5d4];
  for (const corral of map.corrals) {
    const booth = new THREE.Group();
    booth.position.set(corral.centerX, 0, corral.centerZ);
    const gateRot =
      corral.gateSide === 'south'
        ? 0
        : corral.gateSide === 'north'
          ? Math.PI
          : corral.gateSide === 'east'
            ? Math.PI * 0.5
            : -Math.PI * 0.5;
    booth.rotation.y = gateRot;

    const teamStripeTex = tracker.trackTex(createStripedCanvasTexture(corral.colorCss, '#ffffff', 10));
    const awningMat = tracker.trackMat(new THREE.MeshStandardMaterial({ map: teamStripeTex, roughness: 0.5 }));

    const back = new THREE.Mesh(tracker.trackGeo(new THREE.BoxGeometry(5.8, 2.8, 3.0)), whiteMat);
    back.position.set(0, 1.4, -1.8);
    back.castShadow = true;
    booth.add(back);
    occludableMeshes.push(back);

    const awning = new THREE.Mesh(tracker.trackGeo(new THREE.ConeGeometry(4.3, 2.2, 4)), awningMat);
    awning.rotation.y = Math.PI * 0.25;
    awning.position.set(0, 3.85, -1.8);
    awning.castShadow = true;
    booth.add(awning);

    // Globos flotando atados a la caseta
    for (let b = 0; b < 2; b++) {
      const bl = new THREE.Mesh(
        tracker.trackGeo(new THREE.SphereGeometry(0.55, 10, 8)),
        tracker.trackMat(
          new THREE.MeshStandardMaterial({
            color: balloonColors[(b + Math.floor(rng() * 5)) % balloonColors.length],
            roughness: 0.25,
          })
        )
      );
      bl.position.set(b === 0 ? -2.9 : 2.9, 4.4, -0.4);
      booth.add(bl);
      balloons.push({ mesh: bl, baseY: 4.4, phase: rng() * Math.PI * 2 });
    }

    const pole = new THREE.Mesh(tracker.trackGeo(new THREE.CylinderGeometry(0.08, 0.1, 2.8, 8)), goldMat);
    pole.position.set(0, 5.4, -1.8);
    booth.add(pole);

    const fGeo = tracker.trackGeo(new THREE.PlaneGeometry(2.0, 1.0, 4, 1));
    fGeo.translate(1.0, 0, 0);
    const flag = new THREE.Mesh(
      fGeo,
      tracker.trackMat(new THREE.MeshStandardMaterial({ color: corral.colorHex, side: THREE.DoubleSide }))
    );
    flag.position.set(0, 6.2, -1.8);
    booth.add(flag);
    flagMeshes.push({ mesh: flag, phase: rng() * Math.PI * 2 });

    const badge = createCorralFlagSprite(corral, tracker);
    badge.position.set(0, 7.5, -1.8);
    booth.add(badge);

    group.add(booth);
    group.add(createCorralDeliveryMarker(corral, tracker, 0.08));
  }

  // -------------------------------------------------------------------------
  // 5. RUEDA DE LA FORTUNA GIRATORIA Y CARPA DE CIRCO EN EL HORIZONTE
  // -------------------------------------------------------------------------
  const ferrisBase = new THREE.Group();
  ferrisBase.position.set(0, 0, -(radius + 22));
  const ferrisWheel = new THREE.Group();
  ferrisWheel.position.y = 19;
  const fRim = new THREE.Mesh(tracker.trackGeo(new THREE.TorusGeometry(15, 0.65, 10, 36)), goldMat);
  ferrisWheel.add(fRim);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const spoke = new THREE.Mesh(tracker.trackGeo(new THREE.CylinderGeometry(0.18, 0.18, 30, 6)), whiteMat);
    spoke.rotation.z = a;
    ferrisWheel.add(spoke);
    const gondola = new THREE.Mesh(
      tracker.trackGeo(new THREE.BoxGeometry(2.4, 2.2, 2.2)),
      tracker.trackMat(new THREE.MeshStandardMaterial({ color: balloonColors[i % balloonColors.length], roughness: 0.4 }))
    );
    gondola.position.set(Math.cos(a) * 15, Math.sin(a) * 15, 0);
    ferrisWheel.add(gondola);
  }
  // Patas de soporte de la rueda
  for (const s of [-1, 1]) {
    const leg = new THREE.Mesh(tracker.trackGeo(new THREE.CylinderGeometry(0.55, 0.75, 22, 8)), whiteMat);
    leg.position.set(s * 6.5, 9.5, 0);
    leg.rotation.z = -s * 0.28;
    ferrisBase.add(leg);
  }
  ferrisBase.add(ferrisWheel);
  group.add(ferrisBase);

  // Carpa de circo gigante al este
  const circus = new THREE.Group();
  circus.position.set(radius + 24, 0, -10);
  const tentWalls = new THREE.Mesh(tracker.trackGeo(new THREE.CylinderGeometry(13, 13.5, 7.5, 20)), stripedMat);
  tentWalls.position.y = 3.75;
  const tentTop = new THREE.Mesh(tracker.trackGeo(new THREE.ConeGeometry(14.2, 10, 20)), stripedMat);
  tentTop.position.y = 12.5;
  circus.add(tentWalls, tentTop);
  group.add(circus);

  const debugGroup = buildDebugCollidersGroup(map, tracker);
  group.add(debugGroup);

  return {
    group,
    windmillHub,
    occludableMeshes,
    debugGroup,
    updateVisuals(elapsed: number): void {
      carouselGroup.rotation.y = elapsed * (map.carousel?.angularSpeed ?? 0.42);
      for (const h of horses) {
        h.mesh.position.y = 2.1 + Math.sin(elapsed * 3.0 + h.phase) * 0.55;
      }
      ferrisWheel.rotation.z = elapsed * 0.24;
      for (const b of balloons) {
        b.mesh.position.y = b.baseY + Math.sin(elapsed * 2.4 + b.phase) * 0.28;
      }
      for (const f of flagMeshes) {
        f.mesh.rotation.y = Math.sin(elapsed * 4.5 + f.phase) * 0.25;
      }
    },
    setDebugCollidersVisible(visible: boolean): void {
      debugGroup.visible = visible;
    },
    dispose(): void {
      tracker.dispose();
    },
  };
}
