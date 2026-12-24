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

/**
 * Escenario 19 — REINO SUBMARINO
 * Ciudad submarina fantástica en el fondo del océano:
 * - Palacio de coral central con torres nacaradas y perla brillante.
 * - Burbujas ascendentes animadas, chorros de burbujas impulsores, algas ondulantes, peces y medusas luminosas.
 * - Conchas marinas gigantes con perla como corrales temáticos.
 */
export function buildUnderwaterKingdomScene(map: FarmMapConfig): BuiltFarmScene {
  const group = new THREE.Group();
  group.name = 'UnderwaterKingdomWorld';
  const tracker = createResourceTracker();
  const rng = createSeededRng(20261919);
  const occludableMeshes: THREE.Mesh[] = [];
  const windmillHub = new THREE.Group();
  const bubbles: { mesh: THREE.Mesh; baseX: number; baseZ: number; speed: number; phase: number }[] = [];
  const jellyfish: { node: THREE.Group; radius: number; speed: number; phase: number }[] = [];
  const kelps: { mesh: THREE.Mesh; phase: number }[] = [];
  const flagMeshes: { mesh: THREE.Mesh; phase: number }[] = [];

  const radius = map.boundsRadius ?? map.halfSize - 1;

  // Fondo arenoso submarino turquesa
  const seabed = new THREE.Mesh(
    tracker.trackGeo(new THREE.CircleGeometry(radius + 45, 56)),
    tracker.trackMat(new THREE.MeshStandardMaterial({ color: 0x3ba8c4, roughness: 0.88 }))
  );
  seabed.rotation.x = -Math.PI / 2;
  seabed.position.y = -0.25;
  seabed.receiveShadow = true;
  group.add(seabed);

  const arenaDisk = new THREE.Mesh(
    tracker.trackGeo(new THREE.CylinderGeometry(radius + 1.2, radius + 2.4, 0.5, 56)),
    tracker.trackMat(new THREE.MeshStandardMaterial({ color: 0x56cfe1, roughness: 0.82 }))
  );
  arenaDisk.position.y = -0.25;
  arenaDisk.receiveShadow = true;
  group.add(arenaDisk);

  // Palacio de coral central (coincide con col-coral-palace)
  const coralPink = tracker.trackMat(new THREE.MeshStandardMaterial({ color: 0xff6b9d, roughness: 0.55 }));
  const coralOrange = tracker.trackMat(new THREE.MeshStandardMaterial({ color: 0xff9f1c, roughness: 0.55 }));
  const pearlMat = tracker.trackMat(
    new THREE.MeshStandardMaterial({ color: 0xfff8f0, emissive: 0x72efdd, emissiveIntensity: 0.35, roughness: 0.15 })
  );

  const palace = new THREE.Group();
  palace.position.set(0, 0, -2);
  const pCore = new THREE.Mesh(tracker.trackGeo(new THREE.CylinderGeometry(2.6, 3.2, 5.2, 12)), coralPink);
  pCore.position.y = 2.6;
  pCore.castShadow = true;
  const pSpire = new THREE.Mesh(tracker.trackGeo(new THREE.ConeGeometry(2.8, 4.2, 12)), coralOrange);
  pSpire.position.y = 7.2;
  const giantPearl = new THREE.Mesh(tracker.trackGeo(new THREE.SphereGeometry(1.3, 14, 12)), pearlMat);
  giantPearl.position.y = 9.8;
  palace.add(pCore, pSpire, giantPearl);
  group.add(palace);

  // Chorros de burbujas impulsores (coinciden con map.jumpPads)
  const jetMat = tracker.trackMat(
    new THREE.MeshBasicMaterial({ color: 0x90f1ef, transparent: true, opacity: 0.55, side: THREE.DoubleSide })
  );
  for (const pad of map.jumpPads ?? []) {
    const ring = new THREE.Mesh(tracker.trackGeo(new THREE.TorusGeometry(pad.radius, 0.3, 8, 22)), coralOrange);
    ring.rotation.x = Math.PI / 2;
    ring.position.set(pad.x, 0.15, pad.z);
    const pool = new THREE.Mesh(tracker.trackGeo(new THREE.CircleGeometry(pad.radius * 0.85, 20)), jetMat);
    pool.rotation.x = -Math.PI / 2;
    pool.position.set(pad.x, 0.08, pad.z);
    group.add(ring, pool);
  }

  // Algas marinas ondulantes + corales en el perímetro
  const kelpMat = tracker.trackMat(new THREE.MeshStandardMaterial({ color: 0x10b981, roughness: 0.75 }));
  for (let i = 0; i < 28; i++) {
    const a = (i / 28) * Math.PI * 2;
    const d = radius + 2.5 + (i % 3) * 5;
    const h = 5 + (i % 4) * 2.2;
    const kelp = new THREE.Mesh(tracker.trackGeo(new THREE.CylinderGeometry(0.22, 0.45, h, 7)), kelpMat);
    kelp.position.set(Math.cos(a) * d, h * 0.5, Math.sin(a) * d);
    group.add(kelp);
    kelps.push({ mesh: kelp, phase: i * 0.7 });
  }

  // Burbujas ascendentes + medusas luminosas flotando
  const bubbleMat = tracker.trackMat(
    new THREE.MeshBasicMaterial({ color: 0xe0fbfc, transparent: true, opacity: 0.58 })
  );
  for (let i = 0; i < 24; i++) {
    const b = new THREE.Mesh(tracker.trackGeo(new THREE.SphereGeometry(0.32 + rng() * 0.38, 8, 8)), bubbleMat);
    const bx = (rng() * 2 - 1) * radius * 0.8;
    const bz = (rng() * 2 - 1) * radius * 0.8;
    b.position.set(bx, rng() * 14, bz);
    group.add(b);
    bubbles.push({ mesh: b, baseX: bx, baseZ: bz, speed: 1.8 + rng() * 1.4, phase: rng() * 6 });
  }

  const jellyMat = tracker.trackMat(
    new THREE.MeshBasicMaterial({ color: 0xf72585, transparent: true, opacity: 0.68 })
  );
  for (let i = 0; i < 5; i++) {
    const j = new THREE.Group();
    const bell = new THREE.Mesh(
      tracker.trackGeo(new THREE.SphereGeometry(1.15, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.55)),
      jellyMat
    );
    j.add(bell);
    group.add(j);
    jellyfish.push({ node: j, radius: 13 + i * 4.2, speed: 0.36 + i * 0.06, phase: i * 1.25 });
  }

  // Conchas marinas gigantes como corrales temáticos
  for (const corral of map.corrals) {
    const shell = new THREE.Group();
    shell.position.set(corral.centerX, 0, corral.centerZ);
    const gateRot =
      corral.gateSide === 'south'
        ? 0
        : corral.gateSide === 'north'
          ? Math.PI
          : corral.gateSide === 'east'
            ? Math.PI * 0.5
            : -Math.PI * 0.5;
    shell.rotation.y = gateRot;

    const teamMat = tracker.trackMat(new THREE.MeshStandardMaterial({ color: corral.colorHex, roughness: 0.4 }));
    const lowerShell = new THREE.Mesh(
      tracker.trackGeo(new THREE.CylinderGeometry(3.3, 2.8, 0.9, 14)),
      teamMat
    );
    lowerShell.position.set(0, 0.45, -1.6);
    const upperShell = new THREE.Mesh(
      tracker.trackGeo(new THREE.SphereGeometry(3.2, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.5)),
      teamMat
    );
    upperShell.rotation.x = -0.65;
    upperShell.position.set(0, 1.3, -2.5);
    upperShell.castShadow = true;
    const pearl = new THREE.Mesh(tracker.trackGeo(new THREE.SphereGeometry(0.85, 10, 8)), pearlMat);
    pearl.position.set(0, 1.3, -1.4);
    shell.add(lowerShell, upperShell, pearl);
    occludableMeshes.push(upperShell);

    const pole = new THREE.Mesh(tracker.trackGeo(new THREE.CylinderGeometry(0.08, 0.1, 2.8, 8)), pearlMat);
    pole.position.set(0, 4.8, -1.8);
    shell.add(pole);

    const fGeo = tracker.trackGeo(new THREE.PlaneGeometry(2.0, 1.0, 4, 1));
    fGeo.translate(1.0, 0, 0);
    const flag = new THREE.Mesh(
      fGeo,
      tracker.trackMat(new THREE.MeshStandardMaterial({ color: corral.colorHex, side: THREE.DoubleSide }))
    );
    flag.position.set(0, 5.7, -1.8);
    shell.add(flag);
    flagMeshes.push({ mesh: flag, phase: rng() * Math.PI * 2 });

    const badge = createCorralFlagSprite(corral, tracker);
    badge.position.set(0, 7.0, -1.8);
    shell.add(badge);

    group.add(shell);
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
      for (const b of bubbles) {
        const y = (elapsed * b.speed + b.phase * 2) % 16;
        b.mesh.position.set(b.baseX + Math.sin(elapsed * 2 + b.phase) * 0.6, y, b.baseZ);
      }
      for (const j of jellyfish) {
        const a = elapsed * j.speed + j.phase;
        j.node.position.set(Math.cos(a) * j.radius, 5.5 + Math.sin(elapsed * 2.4 + j.phase) * 1.4, Math.sin(a) * j.radius);
      }
      for (const k of kelps) {
        k.mesh.rotation.z = Math.sin(elapsed * 1.6 + k.phase) * 0.14;
      }
      for (const f of flagMeshes) {
        f.mesh.rotation.y = Math.sin(elapsed * 3.0 + f.phase) * 0.25;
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
