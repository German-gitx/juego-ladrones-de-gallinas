import * as THREE from 'three';
import { createSeededRng } from '@chicken-heist/shared';
import type { FarmMapConfig } from '@chicken-heist/game-config';
import { sampleBaseTerrainY } from '@chicken-heist/simulation';
import type { BuiltFarmScene } from '../FarmSceneBuilder.js';
import {
  buildDebugCollidersGroup,
  createCorralDeliveryMarker,
  createCorralFlagSprite,
  createResourceTracker,
} from './ScenarioSharedHelpers.js';

/**
 * Escenario 13 — VALLE JURÁSICO (Rediseño Integral)
 * Valle prehistórico selvático:
 * - Esqueleto gigante de dinosaurio con costillas arqueadas en el centro.
 * - 3 géiseres prehistóricos impulsores con vapor, huevos gigantes moteados y helechos gigantes.
 * - Refugios de piedra y troncos prehistóricos como corrales temáticos.
 * - Dinosaurio caricaturesco animado asomando por el borde norte del valle.
 */
export function buildJurassicValleyScene(map: FarmMapConfig): BuiltFarmScene {
  const group = new THREE.Group();
  group.name = 'JurassicValleyWorld';
  const tracker = createResourceTracker();
  const rng = createSeededRng(20261313);
  const occludableMeshes: THREE.Mesh[] = [];
  const windmillHub = new THREE.Group();
  const flagMeshes: { mesh: THREE.Mesh; phase: number }[] = [];

  const radius = map.boundsRadius ?? map.halfSize - 1;

  // Terreno prehistórico frondoso con colinas suaves
  const span = radius * 2 + 70;
  const terrainGeo = tracker.trackGeo(new THREE.PlaneGeometry(span, span, 68, 68));
  terrainGeo.rotateX(-Math.PI / 2);
  const pos = terrainGeo.attributes.position as THREE.BufferAttribute;
  const colors = new Float32Array(pos.count * 3);
  const cMoss = new THREE.Color(0x4c8c3a);
  const cDirt = new THREE.Color(0x8a6d46);
  const tmp = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    pos.setY(i, sampleBaseTerrainY(map, x, z));
    const n = (Math.sin(x * 0.14) * Math.cos(z * 0.14) + 1) * 0.5;
    tmp.copy(cMoss).lerp(cDirt, n * 0.45);
    colors[i * 3] = tmp.r;
    colors[i * 3 + 1] = tmp.g;
    colors[i * 3 + 2] = tmp.b;
  }
  terrainGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  terrainGeo.computeVertexNormals();
  const terrain = new THREE.Mesh(
    terrainGeo,
    tracker.trackMat(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92 }))
  );
  terrain.receiveShadow = true;
  group.add(terrain);

  // Esqueleto gigante de dinosaurio en el centro (arcos de costillas transitables por debajo)
  const boneMat = tracker.trackMat(new THREE.MeshStandardMaterial({ color: 0xf4ecd8, roughness: 0.72 }));
  const stoneMat = tracker.trackMat(new THREE.MeshStandardMaterial({ color: 0x6b6a66, roughness: 0.9, flatShading: true }));
  const fernMat = tracker.trackMat(new THREE.MeshStandardMaterial({ color: 0x2a7a3b, roughness: 0.8 }));

  const skeleton = new THREE.Group();
  for (let r = -2; r <= 2; r++) {
    const ribArch = new THREE.Mesh(
      tracker.trackGeo(new THREE.TorusGeometry(4.6 - Math.abs(r) * 0.4, 0.36, 8, 18, Math.PI)),
      boneMat
    );
    ribArch.position.set(r * 2.1, 0, 0);
    ribArch.rotation.y = Math.PI / 2;
    ribArch.castShadow = true;
    skeleton.add(ribArch);
  }
  const spine = new THREE.Mesh(tracker.trackGeo(new THREE.CylinderGeometry(0.32, 0.38, 12, 8)), boneMat);
  spine.rotation.z = Math.PI / 2;
  spine.position.y = 4.6;
  skeleton.add(spine);
  group.add(skeleton);

  // Huevos gigantes de dinosaurio (coinciden con cylinderColliders)
  const eggMat = tracker.trackMat(new THREE.MeshStandardMaterial({ color: 0xf7f1dc, roughness: 0.65 }));
  for (const col of map.cylinderColliders) {
    const egg = new THREE.Mesh(tracker.trackGeo(new THREE.SphereGeometry(col.radius, 14, 12)), eggMat);
    egg.scale.set(1, 1.32, 1);
    egg.position.set(col.x, col.radius * 1.1, col.z);
    egg.castShadow = true;
    group.add(egg);
  }

  // Géiseres termales prehistóricos (coinciden con map.jumpPads)
  const steamMat = tracker.trackMat(
    new THREE.MeshBasicMaterial({ color: 0xb8f2ff, transparent: true, opacity: 0.55, side: THREE.DoubleSide })
  );
  for (const pad of map.jumpPads ?? []) {
    const gey = new THREE.Group();
    gey.position.set(pad.x, 0.05, pad.z);
    const rim = new THREE.Mesh(tracker.trackGeo(new THREE.TorusGeometry(pad.radius, 0.45, 8, 18)), stoneMat);
    rim.rotation.x = Math.PI / 2;
    const pool = new THREE.Mesh(tracker.trackGeo(new THREE.CircleGeometry(pad.radius * 0.85, 18)), steamMat);
    pool.rotation.x = -Math.PI / 2;
    pool.position.y = 0.06;
    gey.add(rim, pool);
    group.add(gey);
  }

  // Dinosaurio caricaturesco amigable asomándose en el borde norte del valle
  const dinoGroup = new THREE.Group();
  dinoGroup.position.set(0, 0, -(radius + 13));
  const dinoSkin = tracker.trackMat(new THREE.MeshStandardMaterial({ color: 0x3da35d, roughness: 0.7 }));
  const dBody = new THREE.Mesh(tracker.trackGeo(new THREE.SphereGeometry(5.5, 14, 12)), dinoSkin);
  dBody.scale.set(1.2, 0.9, 1.4);
  dBody.position.y = 4.5;
  const dNeck = new THREE.Mesh(tracker.trackGeo(new THREE.CylinderGeometry(1.4, 2.2, 7.5, 10)), dinoSkin);
  dNeck.position.set(0, 9.2, 3.8);
  dNeck.rotation.x = 0.35;
  const dHead = new THREE.Mesh(tracker.trackGeo(new THREE.BoxGeometry(3.4, 2.6, 4.8)), dinoSkin);
  dHead.position.set(0, 12.6, 6.2);
  dinoGroup.add(dBody, dNeck, dHead);
  group.add(dinoGroup);

  // Helechos gigantes y volcanes en el horizonte
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    const d = radius + 4 + (i % 3) * 8;
    const fern = new THREE.Mesh(tracker.trackGeo(new THREE.ConeGeometry(2.6, 4.2, 6)), fernMat);
    fern.position.set(Math.cos(a) * d, 2.0, Math.sin(a) * d);
    group.add(fern);
  }

  // Refugios de piedra prehistórica como corrales temáticos
  for (const corral of map.corrals) {
    const cave = new THREE.Group();
    const cy = sampleBaseTerrainY(map, corral.centerX, corral.centerZ);
    cave.position.set(corral.centerX, cy, corral.centerZ);
    const gateRot =
      corral.gateSide === 'south'
        ? 0
        : corral.gateSide === 'north'
          ? Math.PI
          : corral.gateSide === 'east'
            ? Math.PI * 0.5
            : -Math.PI * 0.5;
    cave.rotation.y = gateRot;

    const rockArch = new THREE.Mesh(tracker.trackGeo(new THREE.DodecahedronGeometry(3.5, 1)), stoneMat);
    rockArch.scale.set(1.3, 0.95, 0.85);
    rockArch.position.set(0, 1.8, -1.8);
    rockArch.castShadow = true;
    cave.add(rockArch);
    occludableMeshes.push(rockArch);

    const pole = new THREE.Mesh(tracker.trackGeo(new THREE.CylinderGeometry(0.1, 0.14, 3.8, 8)), boneMat);
    pole.position.set(0, 4.4, -1.8);
    cave.add(pole);

    const fGeo = tracker.trackGeo(new THREE.PlaneGeometry(2.1, 1.1, 4, 1));
    fGeo.translate(1.05, 0, 0);
    const flag = new THREE.Mesh(
      fGeo,
      tracker.trackMat(new THREE.MeshStandardMaterial({ color: corral.colorHex, side: THREE.DoubleSide }))
    );
    flag.position.set(0, 5.6, -1.8);
    cave.add(flag);
    flagMeshes.push({ mesh: flag, phase: rng() * Math.PI * 2 });

    const badge = createCorralFlagSprite(corral, tracker);
    badge.position.set(0, 7.0, -1.8);
    cave.add(badge);

    group.add(cave);
    group.add(createCorralDeliveryMarker(corral, tracker, cy + 0.08));
  }

  const debugGroup = buildDebugCollidersGroup(map, tracker);
  group.add(debugGroup);

  return {
    group,
    windmillHub,
    occludableMeshes,
    debugGroup,
    updateVisuals(elapsed: number): void {
      dinoGroup.rotation.y = Math.sin(elapsed * 0.7) * 0.25;
      dHead.rotation.x = Math.sin(elapsed * 1.8) * 0.12;
      for (const f of flagMeshes) {
        f.mesh.rotation.y = Math.sin(elapsed * 4.0 + f.phase) * 0.24;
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
