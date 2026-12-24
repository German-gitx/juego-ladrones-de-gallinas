import * as THREE from 'three';
import { createSeededRng } from '@chicken-heist/shared';
import type { FarmMapConfig } from '@chicken-heist/game-config';
import type { BuiltFarmScene } from '../FarmSceneBuilder.js';
import {
  buildDebugCollidersGroup,
  createCorralDeliveryMarker,
  createCorralFlagSprite,
  createMetalRivetsTexture,
  createResourceTracker,
} from './ScenarioSharedHelpers.js';

/**
 * Escenario 20 — ESTACIÓN ESPACIAL
 * Interior orbital metálico con reactor central pulsante, bandas magnéticas, portales de esclusa y módulos de contención.
 */
export function buildSpaceStationScene(map: FarmMapConfig): BuiltFarmScene {
  const group = new THREE.Group();
  group.name = 'SpaceStationWorld';
  const tracker = createResourceTracker();
  const occludableMeshes: THREE.Mesh[] = [];
  const windmillHub = new THREE.Group();
  const radius = map.boundsRadius ?? map.halfSize - 1;

  const hullTex = tracker.trackTex(createMetalRivetsTexture('#2d3748', '#38bdf8', 10, 10));
  const deck = new THREE.Mesh(
    tracker.trackGeo(new THREE.CylinderGeometry(radius + 1.5, radius + 3.0, 2.6, 48)),
    tracker.trackMat(new THREE.MeshStandardMaterial({ map: hullTex, roughness: 0.42, metalness: 0.6 }))
  );
  deck.position.y = -1.3;
  deck.receiveShadow = true;
  group.add(deck);

  const cyanGlow = tracker.trackMat(new THREE.MeshBasicMaterial({ color: 0x38bdf8 }));
  const metalMat = tracker.trackMat(new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.35, metalness: 0.72 }));

  // Reactor central orbital pulsante (coincide con col-orbital-reactor)
  const reactorCore = new THREE.Mesh(
    tracker.trackGeo(new THREE.CylinderGeometry(2.2, 2.2, 7.5, 18)),
    tracker.trackMat(new THREE.MeshStandardMaterial({ color: 0x00f5d4, emissive: 0x00bbf9, emissiveIntensity: 0.8, roughness: 0.15 }))
  );
  reactorCore.position.y = 3.75;
  const reactorRing = new THREE.Mesh(tracker.trackGeo(new THREE.TorusGeometry(3.3, 0.38, 8, 28)), metalMat);
  reactorRing.rotation.x = Math.PI / 2;
  reactorRing.position.y = 3.8;
  group.add(reactorCore, reactorRing);

  // Bandas aceleradoras magnéticas (coinciden con surfaceZones)
  for (const zObj of map.surfaceZones ?? []) {
    const strip = new THREE.Mesh(
      tracker.trackGeo(new THREE.PlaneGeometry(zObj.rx * 2, zObj.rz * 2)),
      tracker.trackMat(new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.45, side: THREE.DoubleSide }))
    );
    strip.rotation.x = -Math.PI / 2;
    strip.position.set(zObj.x, 0.05, zObj.z);
    group.add(strip);
  }

  // Portales de esclusa (coinciden con map.portals)
  const portalRings: THREE.Mesh[] = [];
  for (const p of map.portals ?? []) {
    const pr = new THREE.Mesh(tracker.trackGeo(new THREE.TorusGeometry(p.radius, 0.22, 8, 22)), cyanGlow);
    pr.position.set(p.x, 1.5, p.z);
    group.add(pr);
    portalRings.push(pr);
  }

  // Módulos de contención tecnológica como corrales temáticos
  for (const corral of map.corrals) {
    const mod = new THREE.Group();
    mod.position.set(corral.centerX, 0, corral.centerZ);
    const gateRot =
      corral.gateSide === 'south' ? 0 : corral.gateSide === 'north' ? Math.PI : corral.gateSide === 'east' ? Math.PI * 0.5 : -Math.PI * 0.5;
    mod.rotation.y = gateRot;

    const teamMat = tracker.trackMat(new THREE.MeshStandardMaterial({ color: corral.colorHex, emissive: corral.colorHex, emissiveIntensity: 0.35 }));
    const pod = new THREE.Mesh(tracker.trackGeo(new THREE.BoxGeometry(5.6, 3.0, 3.0)), metalMat);
    pod.position.set(0, 1.5, -1.8);
    pod.castShadow = true;
    const strip = new THREE.Mesh(tracker.trackGeo(new THREE.BoxGeometry(5.8, 0.45, 3.2)), teamMat);
    strip.position.set(0, 2.9, -1.8);
    mod.add(pod, strip);
    occludableMeshes.push(pod);

    const badge = createCorralFlagSprite(corral, tracker);
    badge.position.set(0, 5.8, -1.8);
    mod.add(badge);

    group.add(mod);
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
      reactorRing.rotation.z = elapsed * 1.4;
      reactorRing.position.y = 3.8 + Math.sin(elapsed * 2.4) * 0.6;
      for (const pr of portalRings) pr.rotation.y = elapsed * 2.0;
    },
    setDebugCollidersVisible(v: boolean): void { debugGroup.visible = v; },
    dispose(): void { tracker.dispose(); },
  };
}

/**
 * Escenario 22 — FÁBRICA DE ROBOTS
 * Cintas transportadoras activas que cambian de sentido, engranajes giratorios, brazos robóticos y máquinas clasificadoras.
 */
export function buildRobotFactoryScene(map: FarmMapConfig): BuiltFarmScene {
  const group = new THREE.Group();
  group.name = 'RobotFactoryWorld';
  const tracker = createResourceTracker();
  const occludableMeshes: THREE.Mesh[] = [];
  const windmillHub = new THREE.Group();
  const gears: THREE.Mesh[] = [];
  const halfX = map.boundsHalfX ?? map.halfSize;
  const halfZ = map.boundsHalfZ ?? Math.round(map.halfSize * 0.8);

  const floorTex = tracker.trackTex(createMetalRivetsTexture('#374151', '#f59e0b', 10, 8));
  const floor = new THREE.Mesh(
    tracker.trackGeo(new THREE.BoxGeometry(halfX * 2 + 2, 1.0, halfZ * 2 + 2)),
    tracker.trackMat(new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.55, metalness: 0.45 }))
  );
  floor.position.y = -0.5;
  floor.receiveShadow = true;
  group.add(floor);

  const beltMat = tracker.trackMat(new THREE.MeshStandardMaterial({ color: 0x1f2937, roughness: 0.75 }));
  const hazardMat = tracker.trackMat(new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.45 }));
  const steelMat = tracker.trackMat(new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.35, metalness: 0.7 }));

  // Cintas transportadoras visibles (coinciden con map.conveyors)
  for (const belt of map.conveyors ?? []) {
    const mesh = new THREE.Mesh(tracker.trackGeo(new THREE.BoxGeometry(belt.halfX * 2, 0.24, belt.halfZ * 2)), beltMat);
    mesh.position.set(belt.x, 0.12, belt.z);
    mesh.receiveShadow = true;
    const trim = new THREE.Mesh(tracker.trackGeo(new THREE.BoxGeometry(belt.halfX * 2 + 0.4, 0.18, belt.halfZ * 2 + 0.4)), hazardMat);
    trim.position.set(belt.x, 0.08, belt.z);
    group.add(trim, mesh);
  }

  // Brazos robóticos y engranajes giratorios (coinciden con cylinderColliders)
  for (const col of map.cylinderColliders) {
    const base = new THREE.Mesh(tracker.trackGeo(new THREE.CylinderGeometry(1.4, 1.6, 2.2, 12)), hazardMat);
    base.position.set(col.x, 1.1, col.z);
    const gear = new THREE.Mesh(tracker.trackGeo(new THREE.TorusGeometry(2.1, 0.4, 6, 12)), steelMat);
    gear.rotation.x = Math.PI / 2;
    gear.position.set(col.x, 2.6, col.z);
    group.add(base, gear);
    gears.push(gear);
  }

  // Máquinas clasificadoras de gallinas como corrales temáticos
  for (const corral of map.corrals) {
    const sorter = new THREE.Group();
    sorter.position.set(corral.centerX, 0, corral.centerZ);
    sorter.rotation.y = corral.gateSide === 'south' ? 0 : Math.PI;

    const teamMat = tracker.trackMat(new THREE.MeshStandardMaterial({ color: corral.colorHex, roughness: 0.45 }));
    const body = new THREE.Mesh(tracker.trackGeo(new THREE.BoxGeometry(5.6, 3.2, 3.0)), steelMat);
    body.position.set(0, 1.6, -corral.halfZ + 1.5);
    body.castShadow = true;
    const cap = new THREE.Mesh(tracker.trackGeo(new THREE.BoxGeometry(5.8, 0.65, 3.2)), teamMat);
    cap.position.set(0, 3.3, -corral.halfZ + 1.5);
    sorter.add(body, cap);
    occludableMeshes.push(body);

    const badge = createCorralFlagSprite(corral, tracker);
    badge.position.set(0, 6.2, -corral.halfZ + 1.5);
    sorter.add(badge);

    group.add(sorter);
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
      gears.forEach((g, idx) => { g.rotation.z = elapsed * (idx % 2 === 0 ? 1.8 : -1.8); });
    },
    setDebugCollidersVisible(v: boolean): void { debugGroup.visible = v; },
    dispose(): void { tracker.dispose(); },
  };
}

/**
 * Escenario 23 — BOSQUE ENCANTADO
 * Gran árbol mágico luminoso central, 4 hongos gigantes trampolín, luciérnagas y casitas de hongos como corrales.
 */
export function buildEnchantedForestScene(map: FarmMapConfig): BuiltFarmScene {
  const group = new THREE.Group();
  group.name = 'EnchantedForestWorld';
  const tracker = createResourceTracker();
  const rng = createSeededRng(20262323);
  const occludableMeshes: THREE.Mesh[] = [];
  const windmillHub = new THREE.Group();
  const fireflies: { mesh: THREE.Mesh; baseX: number; baseZ: number; phase: number }[] = [];
  const radius = map.boundsRadius ?? map.halfSize - 1;

  const ground = new THREE.Mesh(
    tracker.trackGeo(new THREE.CircleGeometry(radius + 45, 52)),
    tracker.trackMat(new THREE.MeshStandardMaterial({ color: 0x2d6a4f, roughness: 0.92 }))
  );
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  group.add(ground);

  const barkMat = tracker.trackMat(new THREE.MeshStandardMaterial({ color: 0x5c3d2e, roughness: 0.9 }));
  const glowLeafMat = tracker.trackMat(
    new THREE.MeshStandardMaterial({ color: 0x52b788, emissive: 0x1b4332, emissiveIntensity: 0.45, roughness: 0.7 })
  );
  const stemMat = tracker.trackMat(new THREE.MeshStandardMaterial({ color: 0xfefae0, roughness: 0.8 }));
  const shroomRed = tracker.trackMat(new THREE.MeshStandardMaterial({ color: 0xe63946, roughness: 0.45 }));

  // Gran árbol mágico central (coincide con col-magic-tree)
  const trunk = new THREE.Mesh(tracker.trackGeo(new THREE.CylinderGeometry(2.2, 3.2, 8.5, 10)), barkMat);
  trunk.position.y = 4.25;
  trunk.castShadow = true;
  const canopy = new THREE.Mesh(tracker.trackGeo(new THREE.SphereGeometry(6.8, 14, 12)), glowLeafMat);
  canopy.position.y = 10.5;
  group.add(trunk, canopy);

  // 4 Hongos gigantes trampolín (coinciden con map.jumpPads)
  for (const pad of map.jumpPads ?? []) {
    const stem = new THREE.Mesh(tracker.trackGeo(new THREE.CylinderGeometry(1.1, 1.3, 1.1, 10)), stemMat);
    stem.position.set(pad.x, 0.55, pad.z);
    const cap = new THREE.Mesh(
      tracker.trackGeo(new THREE.SphereGeometry(pad.radius, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.5)),
      shroomRed
    );
    cap.scale.set(1, 0.45, 1);
    cap.position.set(pad.x, 1.0, pad.z);
    group.add(stem, cap);
  }

  // Luciérnagas mágicas doradas
  const ffMat = tracker.trackMat(new THREE.MeshBasicMaterial({ color: 0xffe066 }));
  for (let i = 0; i < 20; i++) {
    const ff = new THREE.Mesh(tracker.trackGeo(new THREE.SphereGeometry(0.24, 6, 6)), ffMat);
    const bx = (rng() * 2 - 1) * radius * 0.8;
    const bz = (rng() * 2 - 1) * radius * 0.8;
    ff.position.set(bx, 2.5 + rng() * 4, bz);
    group.add(ff);
    fireflies.push({ mesh: ff, baseX: bx, baseZ: bz, phase: rng() * 6 });
  }

  // Casitas de hongos como corrales temáticos
  for (const corral of map.corrals) {
    const mh = new THREE.Group();
    mh.position.set(corral.centerX, 0, corral.centerZ);
    const gateRot =
      corral.gateSide === 'south' ? 0 : corral.gateSide === 'north' ? Math.PI : corral.gateSide === 'east' ? Math.PI * 0.5 : -Math.PI * 0.5;
    mh.rotation.y = gateRot;

    const teamMat = tracker.trackMat(new THREE.MeshStandardMaterial({ color: corral.colorHex, roughness: 0.45 }));
    const baseStem = new THREE.Mesh(tracker.trackGeo(new THREE.CylinderGeometry(2.4, 2.8, 2.8, 12)), stemMat);
    baseStem.position.set(0, 1.4, -1.8);
    baseStem.castShadow = true;
    const cap = new THREE.Mesh(
      tracker.trackGeo(new THREE.SphereGeometry(3.8, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.55)),
      teamMat
    );
    cap.position.set(0, 2.5, -1.8);
    mh.add(baseStem, cap);
    occludableMeshes.push(baseStem);

    const badge = createCorralFlagSprite(corral, tracker);
    badge.position.set(0, 7.2, -1.8);
    mh.add(badge);

    group.add(mh);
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
      for (const ff of fireflies) {
        ff.mesh.position.set(
          ff.baseX + Math.sin(elapsed * 1.6 + ff.phase) * 1.5,
          2.5 + Math.sin(elapsed * 2.4 + ff.phase) * 1.2,
          ff.baseZ + Math.cos(elapsed * 1.3 + ff.phase) * 1.5
        );
      }
    },
    setDebugCollidersVisible(v: boolean): void { debugGroup.visible = v; },
    dispose(): void { tracker.dispose(); },
  };
}

/**
 * Escenario 24 — REINO DE LOS DRAGONES
 * Fortaleza sobre montañas flotantes entre nubes, corrientes ascendentes, dragón alado volando y nidos de dragón como corrales.
 */
export function buildDragonKingdomScene(map: FarmMapConfig): BuiltFarmScene {
  const group = new THREE.Group();
  group.name = 'DragonKingdomWorld';
  const tracker = createResourceTracker();
  const occludableMeshes: THREE.Mesh[] = [];
  const windmillHub = new THREE.Group();
  const radius = map.boundsRadius ?? map.halfSize - 1;

  // Isla flotante principal sobre un mar de nubes
  const stoneMat = tracker.trackMat(new THREE.MeshStandardMaterial({ color: 0x7c746c, roughness: 0.88, flatShading: true }));
  const cloudMat = tracker.trackMat(new THREE.MeshStandardMaterial({ color: 0xf8fbff, roughness: 0.95 }));
  const goldMat = tracker.trackMat(new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.35, metalness: 0.6 }));

  const island = new THREE.Mesh(tracker.trackGeo(new THREE.CylinderGeometry(radius + 1.5, radius * 0.55, 10, 24)), stoneMat);
  island.position.y = -5.0;
  island.receiveShadow = true;
  group.add(island);

  // Nubes mullidas alrededor del abismo aéreo
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * Math.PI * 2;
    const d = radius + 16 + (i % 3) * 12;
    const cloud = new THREE.Mesh(tracker.trackGeo(new THREE.SphereGeometry(7.5 + (i % 3) * 2, 10, 8)), cloudMat);
    cloud.scale.set(1.5, 0.55, 1.2);
    cloud.position.set(Math.cos(a) * d, -6 - (i % 3) * 2, Math.sin(a) * d);
    group.add(cloud);
  }

  // Altar central elevado del dragón (coincide con col-dragon-altar y map.ramps)
  const altar = new THREE.Mesh(tracker.trackGeo(new THREE.BoxGeometry(12.0, 1.5, 9.0)), stoneMat);
  altar.position.y = 0.75;
  altar.receiveShadow = true;
  altar.castShadow = true;
  group.add(altar);

  for (const ramp of map.ramps ?? []) {
    const rLen = ramp.halfX * 2;
    const rH = ramp.highY - ramp.lowY;
    const hyp = Math.hypot(rLen, rH);
    const angle = Math.atan2(rH, rLen);
    const rMesh = new THREE.Mesh(tracker.trackGeo(new THREE.BoxGeometry(hyp, 0.28, ramp.halfZ * 2)), stoneMat);
    rMesh.position.set(ramp.x, (ramp.lowY + ramp.highY) * 0.5 - 0.1, ramp.z);
    rMesh.rotation.z = ramp.axis === 'x+' ? angle : -angle;
    group.add(rMesh);
  }

  // Corrientes ascendentes luminosas (coinciden con map.jumpPads)
  for (const pad of map.jumpPads ?? []) {
    const ring = new THREE.Mesh(
      tracker.trackGeo(new THREE.TorusGeometry(pad.radius, 0.25, 8, 22)),
      tracker.trackMat(new THREE.MeshBasicMaterial({ color: 0x93c5fd }))
    );
    ring.rotation.x = Math.PI / 2;
    ring.position.set(pad.x, 0.12, pad.z);
    group.add(ring);
  }

  // Dragón caricaturesco alado sobrevolando el reino
  const dragon = new THREE.Group();
  const dragonMat = tracker.trackMat(new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.45 }));
  const dBody = new THREE.Mesh(tracker.trackGeo(new THREE.BoxGeometry(2.6, 1.8, 6.2)), dragonMat);
  const wingL = new THREE.Mesh(tracker.trackGeo(new THREE.BoxGeometry(6.5, 0.22, 2.8)), dragonMat);
  wingL.position.x = -4.2;
  const wingR = new THREE.Mesh(tracker.trackGeo(new THREE.BoxGeometry(6.5, 0.22, 2.8)), dragonMat);
  wingR.position.x = 4.2;
  dragon.add(dBody, wingL, wingR);
  group.add(dragon);

  // Nidos ornamentados de dragón como corrales temáticos
  for (const corral of map.corrals) {
    const nest = new THREE.Group();
    nest.position.set(corral.centerX, 0, corral.centerZ);
    const teamMat = tracker.trackMat(new THREE.MeshStandardMaterial({ color: corral.colorHex, roughness: 0.5 }));
    const rim = new THREE.Mesh(tracker.trackGeo(new THREE.TorusGeometry(3.5, 0.75, 8, 18)), goldMat);
    rim.rotation.x = Math.PI / 2;
    rim.position.y = 0.6;
    const egg = new THREE.Mesh(tracker.trackGeo(new THREE.SphereGeometry(1.1, 10, 8)), teamMat);
    egg.scale.set(1, 1.35, 1);
    egg.position.set(0, 1.2, -1.6);
    nest.add(rim, egg);

    const badge = createCorralFlagSprite(corral, tracker);
    badge.position.set(0, 5.2, -1.6);
    nest.add(badge);

    group.add(nest);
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
      const a = elapsed * 0.42;
      dragon.position.set(Math.cos(a) * (radius * 0.72), 14.5 + Math.sin(elapsed * 2.2) * 1.4, Math.sin(a) * (radius * 0.72));
      dragon.rotation.y = -a;
      const flap = Math.sin(elapsed * 7.5) * 0.35;
      wingL.rotation.z = flap;
      wingR.rotation.z = -flap;
    },
    setDebugCollidersVisible(v: boolean): void { debugGroup.visible = v; },
    dispose(): void { tracker.dispose(); },
  };
}
