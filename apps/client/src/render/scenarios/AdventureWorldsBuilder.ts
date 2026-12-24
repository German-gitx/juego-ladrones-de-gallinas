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
 * Escenario 18 — LA ISLA DEL TESORO
 * Montaña de calavera central, barco naufragado, monedas de oro, pasadizos secretos y cofres gigantes como corrales.
 */
export function buildTreasureIslandScene(map: FarmMapConfig): BuiltFarmScene {
  const group = new THREE.Group();
  group.name = 'TreasureIslandWorld';
  const tracker = createResourceTracker();
  const rng = createSeededRng(20261818);
  const occludableMeshes: THREE.Mesh[] = [];
  const windmillHub = new THREE.Group();
  const flagMeshes: { mesh: THREE.Mesh; phase: number }[] = [];
  const radius = map.boundsRadius ?? map.halfSize - 1;

  // Océano tropical + isla dorada
  const sea = new THREE.Mesh(
    tracker.trackGeo(new THREE.PlaneGeometry(340, 340)),
    tracker.trackMat(new THREE.MeshStandardMaterial({ color: 0x0b7fab, roughness: 0.35 }))
  );
  sea.rotation.x = -Math.PI / 2;
  sea.position.y = -0.8;
  group.add(sea);

  const island = new THREE.Mesh(
    tracker.trackGeo(new THREE.CylinderGeometry(radius + 1.5, radius + 4.5, 1.4, 52)),
    tracker.trackMat(new THREE.MeshStandardMaterial({ color: 0xebd18e, roughness: 0.9 }))
  );
  island.position.y = -0.7;
  island.receiveShadow = true;
  group.add(island);

  // Roca Calavera central (coincide con col-skull-rock)
  const rockMat = tracker.trackMat(new THREE.MeshStandardMaterial({ color: 0x7b7870, roughness: 0.9, flatShading: true }));
  const darkHoleMat = tracker.trackMat(new THREE.MeshBasicMaterial({ color: 0x16141a }));
  const goldMat = tracker.trackMat(new THREE.MeshStandardMaterial({ color: 0xffc83d, roughness: 0.25, metalness: 0.7 }));
  const woodMat = tracker.trackMat(
    new THREE.MeshStandardMaterial({ map: tracker.trackTex(createWoodPlanksTexture('#6e4423', '#4d2d14', '#2e1808', 3, 2)), roughness: 0.85 })
  );

  const skull = new THREE.Group();
  const cranium = new THREE.Mesh(tracker.trackGeo(new THREE.SphereGeometry(3.4, 12, 10)), rockMat);
  cranium.position.y = 3.2;
  cranium.castShadow = true;
  const jaw = new THREE.Mesh(tracker.trackGeo(new THREE.BoxGeometry(3.4, 2.2, 3.0)), rockMat);
  jaw.position.set(0, 1.1, 1.0);
  for (const ex of [-1.2, 1.2]) {
    const eye = new THREE.Mesh(tracker.trackGeo(new THREE.SphereGeometry(0.75, 8, 8)), darkHoleMat);
    eye.position.set(ex, 3.5, 2.9);
    skull.add(eye);
  }
  skull.add(cranium, jaw);
  group.add(skull);

  // Pasadizos secretos dorados (coinciden con map.portals)
  const portalRings: THREE.Mesh[] = [];
  for (const p of map.portals ?? []) {
    const ring = new THREE.Mesh(tracker.trackGeo(new THREE.TorusGeometry(p.radius, 0.24, 8, 22)), goldMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.set(p.x, 0.12, p.z);
    group.add(ring);
    portalRings.push(ring);
  }

  // Barco naufragado decorativo en la orilla norte
  const wreck = new THREE.Mesh(tracker.trackGeo(new THREE.BoxGeometry(14, 4.5, 6.5)), woodMat);
  wreck.position.set(-14, 1.0, -(radius + 5));
  wreck.rotation.z = 0.26;
  wreck.rotation.y = 0.4;
  group.add(wreck);

  // Cofres gigantes del tesoro como corrales temáticos
  for (const corral of map.corrals) {
    const chest = new THREE.Group();
    chest.position.set(corral.centerX, 0, corral.centerZ);
    const gateRot =
      corral.gateSide === 'south' ? 0 : corral.gateSide === 'north' ? Math.PI : corral.gateSide === 'east' ? Math.PI * 0.5 : -Math.PI * 0.5;
    chest.rotation.y = gateRot;

    const teamMat = tracker.trackMat(new THREE.MeshStandardMaterial({ color: corral.colorHex, roughness: 0.45 }));
    const box = new THREE.Mesh(tracker.trackGeo(new THREE.BoxGeometry(5.6, 2.6, 3.2)), woodMat);
    box.position.set(0, 1.3, -1.8);
    box.castShadow = true;
    const band = new THREE.Mesh(tracker.trackGeo(new THREE.BoxGeometry(5.8, 0.45, 3.4)), goldMat);
    band.position.set(0, 2.5, -1.8);
    const lid = new THREE.Mesh(tracker.trackGeo(new THREE.CylinderGeometry(1.6, 1.6, 5.6, 12, 1, false, 0, Math.PI)), teamMat);
    lid.rotation.z = Math.PI / 2;
    lid.position.set(0, 2.6, -2.5);
    chest.add(box, band, lid);
    occludableMeshes.push(box);

    const pole = new THREE.Mesh(tracker.trackGeo(new THREE.CylinderGeometry(0.08, 0.1, 2.6, 8)), goldMat);
    pole.position.set(0, 5.0, -1.8);
    chest.add(pole);

    const fGeo = tracker.trackGeo(new THREE.PlaneGeometry(2.0, 1.0, 4, 1));
    fGeo.translate(1.0, 0, 0);
    const flag = new THREE.Mesh(fGeo, tracker.trackMat(new THREE.MeshStandardMaterial({ color: corral.colorHex, side: THREE.DoubleSide })));
    flag.position.set(0, 5.9, -1.8);
    chest.add(flag);
    flagMeshes.push({ mesh: flag, phase: rng() * Math.PI * 2 });

    const badge = createCorralFlagSprite(corral, tracker);
    badge.position.set(0, 7.2, -1.8);
    chest.add(badge);

    group.add(chest);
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
      for (const pr of portalRings) pr.rotation.z = elapsed * 1.6;
      for (const f of flagMeshes) f.mesh.rotation.y = Math.sin(elapsed * 4.2 + f.phase) * 0.25;
    },
    setDebugCollidersVisible(v: boolean): void { debugGroup.visible = v; },
    dispose(): void { tracker.dispose(); },
  };
}

/**
 * Escenario 21 — ALDEA NINJA
 * Pagoda japonesa central, puertas torii rojas, cerezos en flor con pétalos animados, estanque koi y templos como corrales.
 */
export function buildNinjaVillageScene(map: FarmMapConfig): BuiltFarmScene {
  const group = new THREE.Group();
  group.name = 'NinjaVillageWorld';
  const tracker = createResourceTracker();
  const rng = createSeededRng(20262121);
  const occludableMeshes: THREE.Mesh[] = [];
  const windmillHub = new THREE.Group();
  const petals: { mesh: THREE.Mesh; baseX: number; baseZ: number; phase: number }[] = [];
  const flagMeshes: { mesh: THREE.Mesh; phase: number }[] = [];
  const half = map.halfSize;

  const ground = new THREE.Mesh(
    tracker.trackGeo(new THREE.PlaneGeometry(320, 320)),
    tracker.trackMat(new THREE.MeshStandardMaterial({ color: 0x7cb862, roughness: 0.9 }))
  );
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  group.add(ground);

  const toriiRed = tracker.trackMat(new THREE.MeshStandardMaterial({ color: 0xd62828, roughness: 0.55 }));
  const darkRoof = tracker.trackMat(new THREE.MeshStandardMaterial({ color: 0x262938, roughness: 0.65 }));
  const creamWall = tracker.trackMat(new THREE.MeshStandardMaterial({ color: 0xfbf3e4, roughness: 0.85 }));
  const sakuraMat = tracker.trackMat(new THREE.MeshStandardMaterial({ color: 0xffa6c9, roughness: 0.7 }));
  const barkMat = tracker.trackMat(new THREE.MeshStandardMaterial({ color: 0x5c3c28, roughness: 0.9 }));

  // Pagoda japonesa central (coincide con col-ninja-pagoda)
  const pagoda = new THREE.Group();
  for (let tier = 0; tier < 3; tier++) {
    const s = 1 - tier * 0.22;
    const body = new THREE.Mesh(tracker.trackGeo(new THREE.BoxGeometry(6.4 * s, 2.2, 6.4 * s)), creamWall);
    body.position.y = 1.1 + tier * 2.8;
    body.castShadow = true;
    const roof = new THREE.Mesh(tracker.trackGeo(new THREE.ConeGeometry(5.6 * s, 1.5, 4)), darkRoof);
    roof.rotation.y = Math.PI * 0.25;
    roof.position.y = 2.7 + tier * 2.8;
    pagoda.add(body, roof);
  }
  group.add(pagoda);

  // Puertas Torii rojas en los 4 ejes
  for (const [tx, tz, ry] of [
    [0, -14, 0],
    [0, 14, 0],
    [-14, 0, Math.PI / 2],
    [14, 0, Math.PI / 2],
  ]) {
    const torii = new THREE.Group();
    torii.position.set(tx!, 0, tz!);
    torii.rotation.y = ry!;
    for (const px of [-2.4, 2.4]) {
      const p = new THREE.Mesh(tracker.trackGeo(new THREE.CylinderGeometry(0.28, 0.34, 5.4, 8)), toriiRed);
      p.position.set(px, 2.7, 0);
      torii.add(p);
    }
    const topBar = new THREE.Mesh(tracker.trackGeo(new THREE.BoxGeometry(6.8, 0.55, 0.65)), toriiRed);
    topBar.position.y = 5.4;
    const midBar = new THREE.Mesh(tracker.trackGeo(new THREE.BoxGeometry(5.4, 0.35, 0.45)), toriiRed);
    midBar.position.y = 4.4;
    torii.add(topBar, midBar);
    group.add(torii);
  }

  // Estanque koi (coincide con surfaceZones)
  for (const zObj of map.surfaceZones ?? []) {
    const pond = new THREE.Mesh(
      tracker.trackGeo(new THREE.CircleGeometry(1, 28)),
      tracker.trackMat(new THREE.MeshStandardMaterial({ color: 0x2ec4b6, roughness: 0.16, transparent: true, opacity: 0.82 }))
    );
    pond.rotation.x = -Math.PI / 2;
    pond.position.set(zObj.x, 0.05, zObj.z);
    pond.scale.set(zObj.rx, 1, zObj.rz);
    group.add(pond);
  }

  // Cerezos en flor en el perímetro + pétalos flotando
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * Math.PI * 2;
    const d = half + 6 + (i % 3) * 8;
    const tr = new THREE.Mesh(tracker.trackGeo(new THREE.CylinderGeometry(0.35, 0.55, 4.0, 7)), barkMat);
    tr.position.set(Math.cos(a) * d, 2.0, Math.sin(a) * d);
    const cr = new THREE.Mesh(tracker.trackGeo(new THREE.SphereGeometry(3.2, 10, 8)), sakuraMat);
    cr.position.set(Math.cos(a) * d, 5.2, Math.sin(a) * d);
    group.add(tr, cr);
  }
  const petalGeo = tracker.trackGeo(new THREE.PlaneGeometry(0.42, 0.28));
  for (let i = 0; i < 24; i++) {
    const pt = new THREE.Mesh(petalGeo, sakuraMat);
    const bx = (rng() * 2 - 1) * half * 0.85;
    const bz = (rng() * 2 - 1) * half * 0.85;
    pt.position.set(bx, 2 + rng() * 10, bz);
    group.add(pt);
    petals.push({ mesh: pt, baseX: bx, baseZ: bz, phase: rng() * 6 });
  }

  // Pequeños templos japoneses como corrales temáticos
  for (const corral of map.corrals) {
    const dojo = new THREE.Group();
    dojo.position.set(corral.centerX, 0, corral.centerZ);
    const gateRot =
      corral.gateSide === 'south' ? 0 : corral.gateSide === 'north' ? Math.PI : corral.gateSide === 'east' ? Math.PI * 0.5 : -Math.PI * 0.5;
    dojo.rotation.y = gateRot;

    const teamMat = tracker.trackMat(new THREE.MeshStandardMaterial({ color: corral.colorHex, roughness: 0.45 }));
    const walls = new THREE.Mesh(tracker.trackGeo(new THREE.BoxGeometry(5.6, 2.8, 3.2)), creamWall);
    walls.position.set(0, 1.4, -1.8);
    walls.castShadow = true;
    const roof = new THREE.Mesh(tracker.trackGeo(new THREE.ConeGeometry(4.6, 2.0, 4)), darkRoof);
    roof.rotation.y = Math.PI * 0.25;
    roof.position.set(0, 3.6, -1.8);
    const trim = new THREE.Mesh(tracker.trackGeo(new THREE.BoxGeometry(5.9, 0.36, 3.4)), teamMat);
    trim.position.set(0, 2.8, -1.8);
    dojo.add(walls, roof, trim);
    occludableMeshes.push(walls);

    const pole = new THREE.Mesh(tracker.trackGeo(new THREE.CylinderGeometry(0.08, 0.1, 2.4, 8)), toriiRed);
    pole.position.set(0, 5.2, -1.8);
    dojo.add(pole);

    const fGeo = tracker.trackGeo(new THREE.PlaneGeometry(2.0, 1.0, 4, 1));
    fGeo.translate(1.0, 0, 0);
    const flag = new THREE.Mesh(fGeo, tracker.trackMat(new THREE.MeshStandardMaterial({ color: corral.colorHex, side: THREE.DoubleSide })));
    flag.position.set(0, 6.0, -1.8);
    dojo.add(flag);
    flagMeshes.push({ mesh: flag, phase: rng() * Math.PI * 2 });

    const badge = createCorralFlagSprite(corral, tracker);
    badge.position.set(0, 7.3, -1.8);
    dojo.add(badge);

    group.add(dojo);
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
      for (const pt of petals) {
        const y = 12 - ((elapsed * 1.4 + pt.phase * 2) % 12);
        pt.mesh.position.set(pt.baseX + Math.sin(elapsed * 2 + pt.phase) * 1.2, y, pt.baseZ);
        pt.mesh.rotation.set(elapsed * 2, elapsed * 1.5, pt.phase);
      }
      for (const f of flagMeshes) f.mesh.rotation.y = Math.sin(elapsed * 4.0 + f.phase) * 0.24;
    },
    setDebugCollidersVisible(v: boolean): void { debugGroup.visible = v; },
    dispose(): void { tracker.dispose(); },
  };
}

/**
 * Escenario 27 — MINA DE ORO
 * Caverna subterránea con rieles centrales, vagoneta minera animada, cristales y vetas de oro y bóvedas mineras como corrales.
 */
export function buildGoldMineScene(map: FarmMapConfig): BuiltFarmScene {
  const group = new THREE.Group();
  group.name = 'GoldMineWorld';
  const tracker = createResourceTracker();
  const rng = createSeededRng(20262727);
  const occludableMeshes: THREE.Mesh[] = [];
  const windmillHub = new THREE.Group();
  const flagMeshes: { mesh: THREE.Mesh; phase: number }[] = [];
  const halfX = map.boundsHalfX ?? map.halfSize;
  const halfZ = map.boundsHalfZ ?? Math.round(map.halfSize * 0.82);

  const rockFloorMat = tracker.trackMat(new THREE.MeshStandardMaterial({ color: 0x5c4b3c, roughness: 0.94 }));
  const cavernWallMat = tracker.trackMat(new THREE.MeshStandardMaterial({ color: 0x3b2f26, roughness: 0.95, flatShading: true }));
  const goldMat = tracker.trackMat(
    new THREE.MeshStandardMaterial({ color: 0xffd43b, emissive: 0xa67400, emissiveIntensity: 0.35, roughness: 0.25, metalness: 0.78 })
  );
  const steelMat = tracker.trackMat(new THREE.MeshStandardMaterial({ color: 0x4b5563, roughness: 0.45, metalness: 0.7 }));
  const beamMat = tracker.trackMat(new THREE.MeshStandardMaterial({ color: 0x6b4226, roughness: 0.88 }));

  const floor = new THREE.Mesh(tracker.trackGeo(new THREE.BoxGeometry(halfX * 2 + 4, 1.0, halfZ * 2 + 4)), rockFloorMat);
  floor.position.y = -0.5;
  floor.receiveShadow = true;
  group.add(floor);

  // Rieles centrales de la mina (coinciden con conveyor mine-rail-center)
  for (const rz of [-1.8, 1.8]) {
    const rail = new THREE.Mesh(tracker.trackGeo(new THREE.BoxGeometry(halfX * 2 - 14, 0.22, 0.35)), steelMat);
    rail.position.set(0, 0.11, rz);
    group.add(rail);
  }

  // Vagoneta cargada de oro circulando por el riel central
  const minecart = new THREE.Group();
  const cartBody = new THREE.Mesh(tracker.trackGeo(new THREE.BoxGeometry(3.8, 1.7, 2.6)), steelMat);
  cartBody.position.y = 1.0;
  const goldPile = new THREE.Mesh(tracker.trackGeo(new THREE.DodecahedronGeometry(1.3, 0)), goldMat);
  goldPile.scale.set(1.2, 0.65, 0.9);
  goldPile.position.y = 1.9;
  minecart.add(cartBody, goldPile);
  group.add(minecart);

  // Columnas de madera y vetas de oro brillante (coinciden con cylinderColliders)
  for (const col of map.cylinderColliders) {
    const pillar = new THREE.Mesh(tracker.trackGeo(new THREE.CylinderGeometry(1.2, 1.5, 6.0, 8)), beamMat);
    pillar.position.set(col.x, 3.0, col.z);
    pillar.castShadow = true;
    const nugget = new THREE.Mesh(tracker.trackGeo(new THREE.OctahedronGeometry(1.1, 0)), goldMat);
    nugget.position.set(col.x + 1.1, 2.2, col.z);
    group.add(pillar, nugget);
  }

  // Rocas de caverna con vetas doradas en el perímetro norte/oeste
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    const d = halfX + 12;
    const bx = Math.cos(a) * d;
    const bz = Math.sin(a) * (halfZ + 12);
    if (bx > 0 && bz > 0) continue; // dejar libre primer plano de cámara
    const rock = new THREE.Mesh(tracker.trackGeo(new THREE.DodecahedronGeometry(6.5, 0)), cavernWallMat);
    rock.position.set(bx, 3.5, bz);
    group.add(rock);
  }

  // Bóvedas mineras metálicas como corrales temáticos
  for (const corral of map.corrals) {
    const vault = new THREE.Group();
    vault.position.set(corral.centerX, 0, corral.centerZ);
    vault.rotation.y = corral.gateSide === 'south' ? 0 : Math.PI;

    const teamMat = tracker.trackMat(new THREE.MeshStandardMaterial({ color: corral.colorHex, roughness: 0.45 }));
    const frame = new THREE.Mesh(tracker.trackGeo(new THREE.BoxGeometry(5.6, 3.2, 3.0)), steelMat);
    frame.position.set(0, 1.6, -corral.halfZ + 1.5);
    frame.castShadow = true;
    const trim = new THREE.Mesh(tracker.trackGeo(new THREE.BoxGeometry(6.0, 0.5, 3.3)), teamMat);
    trim.position.set(0, 3.3, -corral.halfZ + 1.5);
    vault.add(frame, trim);
    occludableMeshes.push(frame);

    const pole = new THREE.Mesh(tracker.trackGeo(new THREE.CylinderGeometry(0.08, 0.1, 2.4, 8)), goldMat);
    pole.position.set(0, 4.9, -corral.halfZ + 1.5);
    vault.add(pole);

    const fGeo = tracker.trackGeo(new THREE.PlaneGeometry(2.0, 1.0, 4, 1));
    fGeo.translate(1.0, 0, 0);
    const flag = new THREE.Mesh(fGeo, tracker.trackMat(new THREE.MeshStandardMaterial({ color: corral.colorHex, side: THREE.DoubleSide })));
    flag.position.set(0, 5.7, -corral.halfZ + 1.5);
    vault.add(flag);
    flagMeshes.push({ mesh: flag, phase: rng() * Math.PI * 2 });

    const badge = createCorralFlagSprite(corral, tracker);
    badge.position.set(0, 7.0, -corral.halfZ + 1.5);
    vault.add(badge);

    group.add(vault);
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
      minecart.position.x = Math.sin(elapsed * 0.55) * (halfX - 11);
      for (const f of flagMeshes) f.mesh.rotation.y = Math.sin(elapsed * 3.8 + f.phase) * 0.22;
    },
    setDebugCollidersVisible(v: boolean): void { debugGroup.visible = v; },
    dispose(): void { tracker.dispose(); },
  };
}
