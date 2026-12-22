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
 * Escenario 14 — DESIERTO EGIPCIO (Rediseño Integral)
 * Zona arqueológica dorada alrededor de una pirámide escalonada central:
 * - Pirámide escalonada transitable con 4 escalinatas de arenisca, oasis lateral con palmeras y obeliscos dorados.
 * - Pasadizos ocultos (portales dorados) entre cuadrantes.
 * - Pequeños templos egipcios con columnas y dinteles como corrales temáticos.
 * - Grandes pirámides monumentales en el horizonte del desierto.
 */
export function buildEgyptianDesertScene(map: FarmMapConfig): BuiltFarmScene {
  const group = new THREE.Group();
  group.name = 'EgyptianDesertWorld';
  const tracker = createResourceTracker();
  const rng = createSeededRng(20261414);
  const occludableMeshes: THREE.Mesh[] = [];
  const windmillHub = new THREE.Group();
  const portalRings: THREE.Mesh[] = [];
  const flagMeshes: { mesh: THREE.Mesh; phase: number }[] = [];

  const half = map.halfSize;

  const sandMat = tracker.trackMat(new THREE.MeshStandardMaterial({ color: 0xedd08a, roughness: 0.92 }));
  const sandstoneMat = tracker.trackMat(new THREE.MeshStandardMaterial({ color: 0xd9af62, roughness: 0.85 }));
  const goldMat = tracker.trackMat(new THREE.MeshStandardMaterial({ color: 0xffc83d, roughness: 0.3, metalness: 0.65 }));
  const oasisMat = tracker.trackMat(
    new THREE.MeshStandardMaterial({ color: 0x18b7c9, roughness: 0.15, transparent: true, opacity: 0.82 })
  );

  // Suelo desértico con dunas exteriores
  const ground = new THREE.Mesh(tracker.trackGeo(new THREE.PlaneGeometry(340, 340)), sandMat);
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  group.add(ground);

  // Pirámide escalonada central transitable + 4 escalinatas sincronizadas con map.ramps
  const pyrBase = new THREE.Mesh(tracker.trackGeo(new THREE.BoxGeometry(12.0, 1.6, 12.0)), sandstoneMat);
  pyrBase.position.y = 0.8;
  pyrBase.castShadow = true;
  pyrBase.receiveShadow = true;
  const pyrCap = new THREE.Mesh(tracker.trackGeo(new THREE.ConeGeometry(2.4, 2.2, 4)), goldMat);
  pyrCap.rotation.y = Math.PI * 0.25;
  pyrCap.position.y = 2.7;
  group.add(pyrBase, pyrCap);

  for (const ramp of map.ramps ?? []) {
    const isX = ramp.axis === 'x+' || ramp.axis === 'x-';
    const rLen = (isX ? ramp.halfX : ramp.halfZ) * 2;
    const rH = ramp.highY - ramp.lowY;
    const hyp = Math.hypot(rLen, rH);
    const angle = Math.atan2(rH, rLen);
    const rMesh = new THREE.Mesh(
      tracker.trackGeo(new THREE.BoxGeometry(isX ? hyp : ramp.halfX * 2, 0.28, isX ? ramp.halfZ * 2 : hyp)),
      sandstoneMat
    );
    rMesh.position.set(ramp.x, (ramp.lowY + ramp.highY) * 0.5 - 0.1, ramp.z);
    if (ramp.axis === 'x+') rMesh.rotation.z = angle;
    else if (ramp.axis === 'x-') rMesh.rotation.z = -angle;
    else if (ramp.axis === 'z+') rMesh.rotation.x = -angle;
    else rMesh.rotation.x = angle;
    rMesh.receiveShadow = true;
    group.add(rMesh);
  }

  // Oasis lateral (coincide con surfaceZones)
  for (const zObj of map.surfaceZones ?? []) {
    const oGeo = tracker.trackGeo(new THREE.CircleGeometry(1, 28));
    oGeo.rotateX(-Math.PI / 2);
    const oasis = new THREE.Mesh(oGeo, oasisMat);
    oasis.position.set(zObj.x, 0.05, zObj.z);
    oasis.scale.set(zObj.rx, 1, zObj.rz);
    group.add(oasis);
  }

  // Obeliscos con punta de oro (coinciden con cylinderColliders)
  for (const col of map.cylinderColliders) {
    const ob = new THREE.Group();
    ob.position.set(col.x, 0, col.z);
    const shaft = new THREE.Mesh(tracker.trackGeo(new THREE.CylinderGeometry(0.65, 1.15, 7.2, 4)), sandstoneMat);
    shaft.rotation.y = Math.PI * 0.25;
    shaft.position.y = 3.6;
    shaft.castShadow = true;
    const tip = new THREE.Mesh(tracker.trackGeo(new THREE.ConeGeometry(0.65, 1.3, 4)), goldMat);
    tip.rotation.y = Math.PI * 0.25;
    tip.position.y = 7.85;
    ob.add(shaft, tip);
    group.add(ob);
  }

  // Pasadizos ocultos egipcios (portales dorados)
  for (const p of map.portals ?? []) {
    const ring = new THREE.Mesh(
      tracker.trackGeo(new THREE.TorusGeometry(p.radius, 0.24, 8, 24)),
      goldMat
    );
    ring.rotation.x = Math.PI / 2;
    ring.position.set(p.x, 0.12, p.z);
    const arch = new THREE.Mesh(tracker.trackGeo(new THREE.TorusGeometry(p.radius * 0.85, 0.16, 8, 20)), goldMat);
    arch.position.set(p.x, 1.5, p.z);
    group.add(ring, arch);
    portalRings.push(arch);
  }

  // Pequeños templos egipcios como corrales temáticos
  for (const corral of map.corrals) {
    const temple = new THREE.Group();
    temple.position.set(corral.centerX, 0, corral.centerZ);
    const gateRot =
      corral.gateSide === 'south'
        ? 0
        : corral.gateSide === 'north'
          ? Math.PI
          : corral.gateSide === 'east'
            ? Math.PI * 0.5
            : -Math.PI * 0.5;
    temple.rotation.y = gateRot;

    const teamMat = tracker.trackMat(new THREE.MeshStandardMaterial({ color: corral.colorHex, roughness: 0.45 }));
    const sanctum = new THREE.Mesh(tracker.trackGeo(new THREE.BoxGeometry(5.6, 3.0, 3.0)), sandstoneMat);
    sanctum.position.set(0, 1.5, -1.8);
    sanctum.castShadow = true;
    temple.add(sanctum);
    occludableMeshes.push(sanctum);

    // Cornisa de color + 2 columnas frontales egipcias
    const cornice = new THREE.Mesh(tracker.trackGeo(new THREE.BoxGeometry(6.2, 0.55, 3.6)), teamMat);
    cornice.position.set(0, 3.2, -1.8);
    temple.add(cornice);

    for (const sx of [-2.2, 2.2]) {
      const colMesh = new THREE.Mesh(tracker.trackGeo(new THREE.CylinderGeometry(0.32, 0.38, 3.0, 10)), sandstoneMat);
      colMesh.position.set(sx, 1.5, 0.2);
      temple.add(colMesh);
    }

    const pole = new THREE.Mesh(tracker.trackGeo(new THREE.CylinderGeometry(0.08, 0.1, 2.8, 8)), goldMat);
    pole.position.set(0, 4.8, -1.8);
    temple.add(pole);

    const fGeo = tracker.trackGeo(new THREE.PlaneGeometry(2.0, 1.0, 4, 1));
    fGeo.translate(1.0, 0, 0);
    const flag = new THREE.Mesh(
      fGeo,
      tracker.trackMat(new THREE.MeshStandardMaterial({ color: corral.colorHex, side: THREE.DoubleSide }))
    );
    flag.position.set(0, 5.7, -1.8);
    temple.add(flag);
    flagMeshes.push({ mesh: flag, phase: rng() * Math.PI * 2 });

    const badge = createCorralFlagSprite(corral, tracker);
    badge.position.set(0, 7.0, -1.8);
    temple.add(badge);

    group.add(temple);
    group.add(createCorralDeliveryMarker(corral, tracker, 0.08));
  }

  // Grandes pirámides monumentales en el horizonte norte y oeste (sin tapar la cámara)
  for (const [px, pz, s] of [
    [-half - 34, -half - 28, 26],
    [10, -half - 40, 32],
    [-half - 42, 8, 22],
  ]) {
    const bigPyr = new THREE.Mesh(tracker.trackGeo(new THREE.ConeGeometry(s!, s! * 0.95, 4)), sandstoneMat);
    bigPyr.rotation.y = Math.PI * 0.25;
    bigPyr.position.set(px!, s! * 0.45, pz!);
    group.add(bigPyr);
  }

  const debugGroup = buildDebugCollidersGroup(map, tracker);
  group.add(debugGroup);

  return {
    group,
    windmillHub,
    occludableMeshes,
    debugGroup,
    updateVisuals(elapsed: number): void {
      for (const pr of portalRings) {
        pr.rotation.y = elapsed * 1.8;
      }
      for (const f of flagMeshes) {
        f.mesh.rotation.y = Math.sin(elapsed * 3.8 + f.phase) * 0.24;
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
