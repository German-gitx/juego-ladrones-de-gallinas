import * as THREE from 'three';
import { createSeededRng } from '@chicken-heist/shared';
import type { FarmMapConfig } from '@chicken-heist/game-config';
import type { BuiltFarmScene } from '../FarmSceneBuilder.js';
import {
  buildDebugCollidersGroup,
  createCorralDeliveryMarker,
  createCorralFlagSprite,
  createResourceTracker,
  createWoodPlanksTexture,
} from './ScenarioSharedHelpers.js';

/**
 * Escenario 17 — LA MANSIÓN EMBRUJADA (Prioridad Artística Especial)
 * Interior de una enorme mansión de terror cómico:
 * - Piso de madera antigua con gran alfombra roja imperial y muros traseros con retratos y estanterías.
 * - Gran escalera doble central transitable (map.ramps) hacia el descansillo elevado.
 * - Piano de cola encantado con tapa animada, mesa de comedor con candelabros, libros flotantes y fantasmas.
 * - Espejos mágicos que actúan como portales (map.portals).
 * - Armarios encantados con ojos luminosos y puertas talladas como corrales temáticos.
 */
export function buildHauntedMansionScene(map: FarmMapConfig): BuiltFarmScene {
  const group = new THREE.Group();
  group.name = 'HauntedMansionWorld';
  const tracker = createResourceTracker();
  const rng = createSeededRng(20261717);
  const occludableMeshes: THREE.Mesh[] = [];
  const windmillHub = new THREE.Group();
  const ghosts: { node: THREE.Group; radius: number; speed: number; phase: number }[] = [];
  const floatingBooks: { mesh: THREE.Mesh; baseY: number; phase: number }[] = [];
  const portalRings: THREE.Mesh[] = [];
  const flagMeshes: { mesh: THREE.Mesh; phase: number }[] = [];

  const halfX = map.boundsHalfX ?? map.halfSize;
  const halfZ = map.boundsHalfZ ?? Math.round(map.halfSize * 0.84);

  // Suelo de madera oscura pulida + alfombra roja imperial
  const floorTex = tracker.trackTex(createWoodPlanksTexture('#4a3228', '#332018', '#1d110c', 12, 10));
  const floorMat = tracker.trackMat(new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.65 }));
  const carpetMat = tracker.trackMat(new THREE.MeshStandardMaterial({ color: 0x8b1e3f, roughness: 0.9 }));
  const goldTrimMat = tracker.trackMat(new THREE.MeshStandardMaterial({ color: 0xf4c430, roughness: 0.35, metalness: 0.55 }));
  const wallMat = tracker.trackMat(new THREE.MeshStandardMaterial({ color: 0x2d243b, roughness: 0.85 }));
  const darkWoodMat = tracker.trackMat(new THREE.MeshStandardMaterial({ color: 0x3b2316, roughness: 0.78 }));
  const candleGlowMat = tracker.trackMat(new THREE.MeshBasicMaterial({ color: 0xffd166 }));
  const portalMat = tracker.trackMat(new THREE.MeshBasicMaterial({ color: 0xc084fc }));

  const floor = new THREE.Mesh(tracker.trackGeo(new THREE.BoxGeometry(halfX * 2 + 2, 1.0, halfZ * 2 + 2)), floorMat);
  floor.position.y = -0.5;
  floor.receiveShadow = true;
  group.add(floor);

  // Gran alfombra roja con borde dorado en el vestíbulo
  const carpet = new THREE.Mesh(tracker.trackGeo(new THREE.PlaneGeometry(halfX * 1.4, halfZ * 1.25)), carpetMat);
  carpet.rotation.x = -Math.PI / 2;
  carpet.position.y = 0.04;
  carpet.receiveShadow = true;
  group.add(carpet);

  // Paredes interiores traseras (Norte y Oeste — nunca bloquean la cámara isométrica)
  const northWall = new THREE.Mesh(tracker.trackGeo(new THREE.BoxGeometry(halfX * 2 + 4, 11, 1.4)), wallMat);
  northWall.position.set(0, 5.5, -(halfZ + 1.2));
  const westWall = new THREE.Mesh(tracker.trackGeo(new THREE.BoxGeometry(1.4, 11, halfZ * 2 + 4)), wallMat);
  westWall.position.set(-(halfX + 1.2), 5.5, 0);
  group.add(northWall, westWall);

  // Estanterías de biblioteca y galería de retratos en la pared norte
  for (let bx = -halfX + 10; bx <= halfX - 10; bx += 12) {
    const shelf = new THREE.Mesh(tracker.trackGeo(new THREE.BoxGeometry(5.5, 7.2, 1.2)), darkWoodMat);
    shelf.position.set(bx, 3.6, -(halfZ + 0.1));
    group.add(shelf);
    // Retrato dorado con ojitos misteriosos
    const frame = new THREE.Mesh(tracker.trackGeo(new THREE.BoxGeometry(3.2, 4.0, 0.35)), goldTrimMat);
    frame.position.set(bx + 6, 6.2, -(halfZ + 0.45));
    const canvas = new THREE.Mesh(
      tracker.trackGeo(new THREE.PlaneGeometry(2.6, 3.4)),
      tracker.trackMat(new THREE.MeshStandardMaterial({ color: 0x1e1b2e, roughness: 0.8 }))
    );
    canvas.position.set(bx + 6, 6.2, -(halfZ + 0.25));
    group.add(frame, canvas);
  }

  // Gran escalera doble + descansillo central (coincide con col-mansion-balcony y map.ramps)
  const balcony = new THREE.Mesh(tracker.trackGeo(new THREE.BoxGeometry(10.4, 1.7, 6.8)), darkWoodMat);
  balcony.position.set(0, 0.85, -4);
  balcony.receiveShadow = true;
  balcony.castShadow = true;
  const balconyCarpet = new THREE.Mesh(tracker.trackGeo(new THREE.PlaneGeometry(9.6, 5.8)), carpetMat);
  balconyCarpet.rotation.x = -Math.PI / 2;
  balconyCarpet.position.set(0, 1.73, -4);
  group.add(balcony, balconyCarpet);

  for (const ramp of map.ramps ?? []) {
    const steps = 6;
    for (let s = 0; s < steps; s++) {
      const t = (s + 0.5) / steps;
      const sh = ramp.lowY + (ramp.highY - ramp.lowY) * t;
      const sw = (ramp.halfX * 2) / steps;
      const sx = ramp.axis === 'x+' ? ramp.x - ramp.halfX + t * ramp.halfX * 2 : ramp.x + ramp.halfX - t * ramp.halfX * 2;
      const step = new THREE.Mesh(tracker.trackGeo(new THREE.BoxGeometry(sw + 0.05, sh, ramp.halfZ * 2)), carpetMat);
      step.position.set(sx, sh * 0.5, ramp.z);
      step.receiveShadow = true;
      group.add(step);
    }
  }

  // Mesa del comedor embrujado (-16, 4) con candelabro dorado
  const table = new THREE.Mesh(tracker.trackGeo(new THREE.BoxGeometry(8.0, 1.2, 3.6)), darkWoodMat);
  table.position.set(-16, 0.6, 4);
  table.castShadow = true;
  table.receiveShadow = true;
  const candelabra = new THREE.Mesh(tracker.trackGeo(new THREE.CylinderGeometry(0.18, 0.45, 1.6, 8)), goldTrimMat);
  candelabra.position.set(-16, 2.0, 4);
  const flame = new THREE.Mesh(tracker.trackGeo(new THREE.SphereGeometry(0.32, 8, 8)), candleGlowMat);
  flame.position.set(-16, 2.95, 4);
  group.add(table, candelabra, flame);

  // Piano de cola encantado (16, 4) cuya tapa se abre y cierra sola
  const pianoGroup = new THREE.Group();
  pianoGroup.position.set(16, 0, 4);
  const pianoMat = tracker.trackMat(new THREE.MeshStandardMaterial({ color: 0x16161d, roughness: 0.25 }));
  const pianoBody = new THREE.Mesh(tracker.trackGeo(new THREE.BoxGeometry(4.8, 1.8, 4.0)), pianoMat);
  pianoBody.position.y = 0.9;
  pianoBody.castShadow = true;
  const pianoLid = new THREE.Mesh(tracker.trackGeo(new THREE.BoxGeometry(4.6, 0.18, 3.8)), pianoMat);
  pianoLid.position.set(0, 1.9, -0.2);
  const keys = new THREE.Mesh(
    tracker.trackGeo(new THREE.BoxGeometry(4.0, 0.25, 0.7)),
    tracker.trackMat(new THREE.MeshBasicMaterial({ color: 0xffffff }))
  );
  keys.position.set(0, 1.35, 2.05);
  pianoGroup.add(pianoBody, pianoLid, keys);
  group.add(pianoGroup);

  // Espejos encantados (portales violetas en extremos este/oeste)
  for (const p of map.portals ?? []) {
    const mirrorFrame = new THREE.Mesh(tracker.trackGeo(new THREE.TorusGeometry(p.radius, 0.26, 8, 22)), goldTrimMat);
    mirrorFrame.position.set(p.x, 2.1, p.z);
    mirrorFrame.rotation.y = Math.PI / 2;
    const mirrorGlow = new THREE.Mesh(
      tracker.trackGeo(new THREE.CircleGeometry(p.radius * 0.88, 20)),
      tracker.trackMat(new THREE.MeshBasicMaterial({ color: 0xa855f7, transparent: true, opacity: 0.65, side: THREE.DoubleSide }))
    );
    mirrorGlow.position.set(p.x, 2.1, p.z);
    mirrorGlow.rotation.y = Math.PI / 2;
    const floorRing = new THREE.Mesh(tracker.trackGeo(new THREE.TorusGeometry(p.radius, 0.16, 8, 22)), portalMat);
    floorRing.rotation.x = Math.PI / 2;
    floorRing.position.set(p.x, 0.08, p.z);
    group.add(mirrorFrame, mirrorGlow, floorRing);
    portalRings.push(floorRing);
  }

  // Libros encantados flotando + fantasmas amigables
  const bookColors = [0xd9483b, 0x2f80ed, 0x27ae60, 0xf2b705, 0x9b5de5];
  for (let i = 0; i < 8; i++) {
    const bk = new THREE.Mesh(
      tracker.trackGeo(new THREE.BoxGeometry(1.1, 0.28, 0.8)),
      tracker.trackMat(new THREE.MeshStandardMaterial({ color: bookColors[i % bookColors.length], roughness: 0.6 }))
    );
    const a = (i / 8) * Math.PI * 2;
    bk.position.set(Math.cos(a) * 10, 4.2, Math.sin(a) * 8);
    group.add(bk);
    floatingBooks.push({ mesh: bk, baseY: 4.2, phase: i * 0.9 });
  }

  const ghostMat = tracker.trackMat(new THREE.MeshBasicMaterial({ color: 0xe0f7ff, transparent: true, opacity: 0.62 }));
  for (let i = 0; i < 4; i++) {
    const g = new THREE.Group();
    const body = new THREE.Mesh(tracker.trackGeo(new THREE.ConeGeometry(0.95, 2.2, 10)), ghostMat);
    const head = new THREE.Mesh(tracker.trackGeo(new THREE.SphereGeometry(0.75, 10, 8)), ghostMat);
    head.position.y = 0.85;
    g.add(body, head);
    group.add(g);
    ghosts.push({ node: g, radius: 13 + i * 4, speed: 0.45 + i * 0.08, phase: i * 1.5 });
  }

  // Armarios encantados como corrales temáticos (con puertas talladas, moldura dorada y ojitos brillantes)
  for (const corral of map.corrals) {
    const ward = new THREE.Group();
    ward.position.set(corral.centerX, 0, corral.centerZ);
    ward.rotation.y = corral.gateSide === 'south' ? 0 : Math.PI;

    const teamMat = tracker.trackMat(new THREE.MeshStandardMaterial({ color: corral.colorHex, roughness: 0.48 }));
    const cabinet = new THREE.Mesh(tracker.trackGeo(new THREE.BoxGeometry(5.6, 4.4, 2.8)), darkWoodMat);
    cabinet.position.set(0, 2.2, -corral.halfZ + 1.5);
    cabinet.castShadow = true;
    ward.add(cabinet);
    occludableMeshes.push(cabinet);

    const crown = new THREE.Mesh(tracker.trackGeo(new THREE.BoxGeometry(6.1, 0.55, 3.2)), teamMat);
    crown.position.set(0, 4.5, -corral.halfZ + 1.5);
    ward.add(crown);

    // Ojos luminosos del armario encantado
    for (const ex of [-0.85, 0.85]) {
      const eye = new THREE.Mesh(tracker.trackGeo(new THREE.SphereGeometry(0.26, 8, 8)), candleGlowMat);
      eye.position.set(ex, 3.1, -corral.halfZ + 2.95);
      ward.add(eye);
    }

    const pole = new THREE.Mesh(tracker.trackGeo(new THREE.CylinderGeometry(0.08, 0.1, 2.2, 8)), goldTrimMat);
    pole.position.set(0, 5.8, -corral.halfZ + 1.5);
    ward.add(pole);

    const fGeo = tracker.trackGeo(new THREE.PlaneGeometry(2.0, 1.0, 4, 1));
    fGeo.translate(1.0, 0, 0);
    const flag = new THREE.Mesh(
      fGeo,
      tracker.trackMat(new THREE.MeshStandardMaterial({ color: corral.colorHex, side: THREE.DoubleSide }))
    );
    flag.position.set(0, 6.5, -corral.halfZ + 1.5);
    ward.add(flag);
    flagMeshes.push({ mesh: flag, phase: rng() * Math.PI * 2 });

    const badge = createCorralFlagSprite(corral, tracker);
    badge.position.set(0, 7.8, -corral.halfZ + 1.5);
    ward.add(badge);

    group.add(ward);
    group.add(createCorralDeliveryMarker(corral, tracker, 0.08));
  }

  const debugGroup = buildDebugCollidersGroup(map, tracker);
  group.add(debugGroup);

  return {
    group,
    windmillHub,
    occludableMeshes,
    debugGroup,
    updateVisuals(elapsed: number): void {
      // Piano encantado abriendo/cerrando su tapa al compás
      pianoLid.rotation.z = 0.22 + Math.abs(Math.sin(elapsed * 2.4)) * 0.28;
      for (const b of floatingBooks) {
        b.mesh.position.y = b.baseY + Math.sin(elapsed * 2.1 + b.phase) * 0.55;
        b.mesh.rotation.y = elapsed * 0.9 + b.phase;
      }
      for (const g of ghosts) {
        const a = elapsed * g.speed + g.phase;
        g.node.position.set(Math.cos(a) * g.radius, 4.4 + Math.sin(elapsed * 2.3 + g.phase) * 0.9, Math.sin(a) * g.radius * 0.72);
      }
      for (const pr of portalRings) {
        pr.rotation.z = elapsed * 1.8;
      }
      for (const f of flagMeshes) {
        f.mesh.rotation.y = Math.sin(elapsed * 3.6 + f.phase) * 0.22;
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
