import * as THREE from 'three';
import { createSeededRng } from '@chicken-heist/shared';
import type { FarmMapConfig } from '@chicken-heist/game-config';
import type { BuiltFarmScene } from '../FarmSceneBuilder.js';
import {
  buildDebugCollidersGroup,
  createCorralDeliveryMarker,
  createCorralFlagSprite,
  createResourceTracker,
  createSnowGroundTexture,
} from './ScenarioSharedHelpers.js';

/**
 * Escenario 16 — NAVIDAD EN LA GRANJA (Rediseño Integral)
 * Aldea navideña mágica alrededor de un gigantesco árbol de Navidad iluminado:
 * - Gran árbol navideño central con esferas de colores y estrella dorada giratoria.
 * - Pista de patinaje circular helada alrededor del árbol, cajas de regalos saltables y bastones de caramelo.
 * - Trineo de Santa volando sobre la plaza.
 * - Casitas navideñas con tejados nevados y guirnaldas como corrales temáticos.
 */
export function buildChristmasFarmScene(map: FarmMapConfig): BuiltFarmScene {
  const group = new THREE.Group();
  group.name = 'ChristmasFarmWorld';
  const tracker = createResourceTracker();
  const rng = createSeededRng(20261616);
  const occludableMeshes: THREE.Mesh[] = [];
  const windmillHub = new THREE.Group();
  const flagMeshes: { mesh: THREE.Mesh; phase: number }[] = [];

  const radius = map.boundsRadius ?? map.halfSize - 1;

  const snowTex = tracker.trackTex(createSnowGroundTexture(12, 12));
  const ground = new THREE.Mesh(
    tracker.trackGeo(new THREE.PlaneGeometry(320, 320)),
    tracker.trackMat(new THREE.MeshStandardMaterial({ map: snowTex, roughness: 0.85 }))
  );
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  group.add(ground);

  // Pista de hielo circular alrededor del árbol navideño (coincide con surfaceZones)
  const rink = new THREE.Mesh(
    tracker.trackGeo(new THREE.CircleGeometry(12.5, 48)),
    tracker.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x8be0ff,
        roughness: 0.16,
        metalness: 0.15,
        transparent: true,
        opacity: 0.84,
      })
    )
  );
  rink.rotation.x = -Math.PI / 2;
  rink.position.y = 0.05;
  group.add(rink);

  // Gigantesco Árbol de Navidad central con esferas y estrella dorada giratoria
  const pineMat = tracker.trackMat(new THREE.MeshStandardMaterial({ color: 0x166b3c, roughness: 0.78 }));
  const goldMat = tracker.trackMat(new THREE.MeshStandardMaterial({ color: 0xffd43b, emissive: 0xc98a00, emissiveIntensity: 0.4, roughness: 0.25 }));
  const redMat = tracker.trackMat(new THREE.MeshStandardMaterial({ color: 0xd92638, roughness: 0.45 }));
  const snowMat = tracker.trackMat(new THREE.MeshStandardMaterial({ color: 0xf7fbff, roughness: 0.85 }));
  const woodMat = tracker.trackMat(new THREE.MeshStandardMaterial({ color: 0x7c4a26, roughness: 0.82 }));

  const xmasTree = new THREE.Group();
  const trunk = new THREE.Mesh(tracker.trackGeo(new THREE.CylinderGeometry(0.9, 1.3, 2.4, 10)), woodMat);
  trunk.position.y = 1.2;
  const tier1 = new THREE.Mesh(tracker.trackGeo(new THREE.ConeGeometry(4.4, 4.6, 12)), pineMat);
  tier1.position.y = 4.2;
  tier1.castShadow = true;
  const tier2 = new THREE.Mesh(tracker.trackGeo(new THREE.ConeGeometry(3.4, 4.0, 12)), pineMat);
  tier2.position.y = 7.0;
  const tier3 = new THREE.Mesh(tracker.trackGeo(new THREE.ConeGeometry(2.3, 3.2, 12)), pineMat);
  tier3.position.y = 9.5;
  const star = new THREE.Mesh(tracker.trackGeo(new THREE.OctahedronGeometry(1.1, 0)), goldMat);
  star.position.y = 11.7;
  xmasTree.add(trunk, tier1, tier2, tier3, star);

  // Esferas luminosas navideñas alrededor del árbol
  const orbColors = [0xff4757, 0xffd43b, 0x2ed573, 0x1e90ff, 0xff6b81];
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    const h = 3.0 + (i % 4) * 1.9;
    const r = 3.8 - (i % 4) * 0.72;
    const orb = new THREE.Mesh(
      tracker.trackGeo(new THREE.SphereGeometry(0.36, 8, 8)),
      tracker.trackMat(new THREE.MeshBasicMaterial({ color: orbColors[i % orbColors.length] }))
    );
    orb.position.set(Math.cos(a) * r, h, Math.sin(a) * r);
    xmasTree.add(orb);
  }
  group.add(xmasTree);

  // Cajas de regalos gigantes saltables (coinciden con boxColliders)
  for (const [gx, gz, cHex] of [
    [-14.5, -4, 0xe63946],
    [14.5, 4, 0x2a9d8f],
  ]) {
    const gift = new THREE.Group();
    gift.position.set(gx!, 0.8, gz!);
    const box = new THREE.Mesh(
      tracker.trackGeo(new THREE.BoxGeometry(3.2, 1.6, 3.2)),
      tracker.trackMat(new THREE.MeshStandardMaterial({ color: cHex!, roughness: 0.45 }))
    );
    box.castShadow = true;
    box.receiveShadow = true;
    const rib1 = new THREE.Mesh(tracker.trackGeo(new THREE.BoxGeometry(3.28, 1.66, 0.45)), goldMat);
    const rib2 = new THREE.Mesh(tracker.trackGeo(new THREE.BoxGeometry(0.45, 1.66, 3.28)), goldMat);
    gift.add(box, rib1, rib2);
    group.add(gift);
  }

  // Trineo de Santa volando en círculos sobre la aldea navideña
  const sleigh = new THREE.Group();
  const sleighBody = new THREE.Mesh(tracker.trackGeo(new THREE.BoxGeometry(4.2, 1.5, 2.2)), redMat);
  const sleighRunner = new THREE.Mesh(tracker.trackGeo(new THREE.BoxGeometry(4.8, 0.25, 2.5)), goldMat);
  sleighRunner.position.y = -0.85;
  sleigh.add(sleighBody, sleighRunner);
  group.add(sleigh);

  // Casitas navideñas iluminadas como corrales temáticos
  const warmWinMat = tracker.trackMat(new THREE.MeshBasicMaterial({ color: 0xffe07d }));
  for (const corral of map.corrals) {
    const cottage = new THREE.Group();
    cottage.position.set(corral.centerX, 0, corral.centerZ);
    const gateRot =
      corral.gateSide === 'south'
        ? 0
        : corral.gateSide === 'north'
          ? Math.PI
          : corral.gateSide === 'east'
            ? Math.PI * 0.5
            : -Math.PI * 0.5;
    cottage.rotation.y = gateRot;

    const teamMat = tracker.trackMat(new THREE.MeshStandardMaterial({ color: corral.colorHex, roughness: 0.45 }));
    const walls = new THREE.Mesh(tracker.trackGeo(new THREE.BoxGeometry(5.6, 2.8, 3.2)), woodMat);
    walls.position.set(0, 1.4, -1.8);
    walls.castShadow = true;
    cottage.add(walls);
    occludableMeshes.push(walls);

    const roof = new THREE.Mesh(tracker.trackGeo(new THREE.ConeGeometry(4.3, 2.5, 4)), teamMat);
    roof.rotation.y = Math.PI * 0.25;
    roof.position.set(0, 3.8, -1.8);
    const snowRoof = new THREE.Mesh(tracker.trackGeo(new THREE.ConeGeometry(4.4, 1.2, 4)), snowMat);
    snowRoof.rotation.y = Math.PI * 0.25;
    snowRoof.position.set(0, 4.5, -1.8);
    const win = new THREE.Mesh(tracker.trackGeo(new THREE.PlaneGeometry(1.4, 1.2)), warmWinMat);
    win.position.set(0, 1.5, -0.18);
    cottage.add(roof, snowRoof, win);

    const pole = new THREE.Mesh(tracker.trackGeo(new THREE.CylinderGeometry(0.08, 0.1, 2.6, 8)), goldMat);
    pole.position.set(0, 5.6, -1.8);
    cottage.add(pole);

    const fGeo = tracker.trackGeo(new THREE.PlaneGeometry(2.0, 1.0, 4, 1));
    fGeo.translate(1.0, 0, 0);
    const flag = new THREE.Mesh(
      fGeo,
      tracker.trackMat(new THREE.MeshStandardMaterial({ color: corral.colorHex, side: THREE.DoubleSide }))
    );
    flag.position.set(0, 6.4, -1.8);
    cottage.add(flag);
    flagMeshes.push({ mesh: flag, phase: rng() * Math.PI * 2 });

    const badge = createCorralFlagSprite(corral, tracker);
    badge.position.set(0, 7.7, -1.8);
    cottage.add(badge);

    group.add(cottage);
    group.add(createCorralDeliveryMarker(corral, tracker, 0.08));
  }

  // Pinos nevados navideños en el perímetro exterior
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    const d = radius + 6 + (i % 3) * 8;
    const pTree = new THREE.Mesh(tracker.trackGeo(new THREE.ConeGeometry(2.6, 6.2, 7)), pineMat);
    pTree.position.set(Math.cos(a) * d, 3.1, Math.sin(a) * d);
    group.add(pTree);
  }

  const debugGroup = buildDebugCollidersGroup(map, tracker);
  group.add(debugGroup);

  return {
    group,
    windmillHub,
    occludableMeshes,
    debugGroup,
    updateVisuals(elapsed: number): void {
      star.rotation.y = elapsed * 2.2;
      const sa = elapsed * 0.48;
      sleigh.position.set(
        Math.cos(sa) * (radius * 0.62),
        14.5 + Math.sin(elapsed * 2.0) * 1.1,
        Math.sin(sa) * (radius * 0.62)
      );
      sleigh.rotation.y = -sa;
      for (const f of flagMeshes) {
        f.mesh.rotation.y = Math.sin(elapsed * 4.2 + f.phase) * 0.24;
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
