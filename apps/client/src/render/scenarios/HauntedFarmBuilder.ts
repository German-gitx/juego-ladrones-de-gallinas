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
 * Escenario 15 — GRANJA EMBRUJADA (Rediseño Integral)
 * Aldea nocturna de terror cómico:
 * - Árbol encantado gigante retorcido en el centro con ojos brillantes.
 * - Calabazas Jack-o'-lantern iluminadas, lápidas cómicas, portales espectrales y fantasmas flotantes.
 * - Pequeñas mansiones embrujadas góticas con tejados puntiagudos como corrales temáticos.
 */
export function buildHauntedFarmScene(map: FarmMapConfig): BuiltFarmScene {
  const group = new THREE.Group();
  group.name = 'HauntedFarmWorld';
  const tracker = createResourceTracker();
  const rng = createSeededRng(20261515);
  const occludableMeshes: THREE.Mesh[] = [];
  const windmillHub = new THREE.Group();
  const ghosts: { group: THREE.Group; radius: number; speed: number; phase: number }[] = [];
  const portalRings: THREE.Mesh[] = [];
  const flagMeshes: { mesh: THREE.Mesh; phase: number }[] = [];

  const radius = map.boundsRadius ?? map.halfSize - 1;

  const groundMat = tracker.trackMat(new THREE.MeshStandardMaterial({ color: 0x3b3554, roughness: 0.94 }));
  const stoneMat = tracker.trackMat(new THREE.MeshStandardMaterial({ color: 0x5c5b70, roughness: 0.9, flatShading: true }));
  const barkMat = tracker.trackMat(new THREE.MeshStandardMaterial({ color: 0x382833, roughness: 0.92 }));
  const pumpkinMat = tracker.trackMat(
    new THREE.MeshStandardMaterial({ color: 0xff7b1c, emissive: 0xd9480f, emissiveIntensity: 0.45, roughness: 0.6 })
  );
  const violetGlowMat = tracker.trackMat(new THREE.MeshBasicMaterial({ color: 0xc77dff }));
  const spookyRoofMat = tracker.trackMat(new THREE.MeshStandardMaterial({ color: 0x261f38, roughness: 0.78 }));

  const ground = new THREE.Mesh(tracker.trackGeo(new THREE.PlaneGeometry(320, 320)), groundMat);
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  group.add(ground);

  // Camino de losas de piedra circular alrededor del árbol encantado
  const pathRing = new THREE.Mesh(
    tracker.trackGeo(new THREE.RingGeometry(radius * 0.36, radius * 0.5, 48)),
    stoneMat
  );
  pathRing.rotation.x = -Math.PI / 2;
  pathRing.position.y = 0.04;
  group.add(pathRing);

  // Árbol encantado gigante central con ramas retorcidas y ojos amarillos brillantes
  const tree = new THREE.Group();
  const trunk = new THREE.Mesh(tracker.trackGeo(new THREE.CylinderGeometry(1.5, 2.5, 7.5, 9)), barkMat);
  trunk.position.y = 3.75;
  trunk.castShadow = true;
  tree.add(trunk);
  for (let b = 0; b < 5; b++) {
    const a = (b / 5) * Math.PI * 2;
    const branch = new THREE.Mesh(tracker.trackGeo(new THREE.CylinderGeometry(0.28, 0.75, 5.5, 7)), barkMat);
    branch.position.set(Math.cos(a) * 2.1, 7.6, Math.sin(a) * 2.1);
    branch.rotation.z = -Math.cos(a) * 0.7;
    branch.rotation.x = Math.sin(a) * 0.7;
    tree.add(branch);
  }
  const eyeGlow = tracker.trackMat(new THREE.MeshBasicMaterial({ color: 0xffe066 }));
  for (const ex of [-0.65, 0.65]) {
    const eye = new THREE.Mesh(tracker.trackGeo(new THREE.SphereGeometry(0.26, 8, 8)), eyeGlow);
    eye.position.set(ex, 4.4, 1.85);
    tree.add(eye);
  }
  group.add(tree);

  // Calabazas iluminadas + lápidas cómicas alrededor del patio
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2 + 0.15;
    const d = 9.5 + (i % 2) * 4.5;
    const px = Math.cos(a) * d;
    const pz = Math.sin(a) * d;
    if (i % 2 === 0) {
      const pump = new THREE.Mesh(tracker.trackGeo(new THREE.SphereGeometry(0.75, 10, 8)), pumpkinMat);
      pump.scale.set(1.15, 0.85, 1.15);
      pump.position.set(px, 0.6, pz);
      group.add(pump);
    } else {
      const tomb = new THREE.Mesh(tracker.trackGeo(new THREE.BoxGeometry(1.2, 1.8, 0.35)), stoneMat);
      tomb.position.set(px, 0.9, pz);
      tomb.rotation.y = a;
      tomb.rotation.z = (rng() - 0.5) * 0.2;
      group.add(tomb);
    }
  }

  // Portales fantasmales misteriosos (coinciden con map.portals)
  for (const p of map.portals ?? []) {
    const ring = new THREE.Mesh(tracker.trackGeo(new THREE.TorusGeometry(p.radius, 0.24, 8, 24)), violetGlowMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.set(p.x, 0.12, p.z);
    const arch = new THREE.Mesh(tracker.trackGeo(new THREE.TorusGeometry(p.radius * 0.85, 0.15, 8, 20)), violetGlowMat);
    arch.position.set(p.x, 1.5, p.z);
    group.add(ring, arch);
    portalRings.push(arch);
  }

  // Fantasmas amigables flotando suavemente por la aldea
  const ghostMat = tracker.trackMat(
    new THREE.MeshBasicMaterial({ color: 0xd8f3ff, transparent: true, opacity: 0.65 })
  );
  for (let i = 0; i < 5; i++) {
    const g = new THREE.Group();
    const body = new THREE.Mesh(tracker.trackGeo(new THREE.ConeGeometry(0.95, 2.2, 10)), ghostMat);
    const head = new THREE.Mesh(tracker.trackGeo(new THREE.SphereGeometry(0.75, 10, 8)), ghostMat);
    head.position.y = 0.85;
    g.add(body, head);
    group.add(g);
    ghosts.push({ group: g, radius: 12 + i * 4.2, speed: 0.45 + (i % 2) * 0.15, phase: i * 1.3 });
  }

  // Pequeñas mansiones embrujadas góticas como corrales temáticos
  for (const corral of map.corrals) {
    const manor = new THREE.Group();
    manor.position.set(corral.centerX, 0, corral.centerZ);
    const gateRot =
      corral.gateSide === 'south'
        ? 0
        : corral.gateSide === 'north'
          ? Math.PI
          : corral.gateSide === 'east'
            ? Math.PI * 0.5
            : -Math.PI * 0.5;
    manor.rotation.y = gateRot;

    const teamMat = tracker.trackMat(new THREE.MeshStandardMaterial({ color: corral.colorHex, roughness: 0.5 }));
    const walls = new THREE.Mesh(tracker.trackGeo(new THREE.BoxGeometry(5.5, 3.2, 3.2)), stoneMat);
    walls.position.set(0, 1.6, -1.8);
    walls.castShadow = true;
    manor.add(walls);
    occludableMeshes.push(walls);

    const spire = new THREE.Mesh(tracker.trackGeo(new THREE.ConeGeometry(4.0, 3.6, 4)), spookyRoofMat);
    spire.rotation.y = Math.PI * 0.25;
    spire.position.set(0, 4.9, -1.8);
    const trim = new THREE.Mesh(tracker.trackGeo(new THREE.BoxGeometry(5.8, 0.35, 3.5)), teamMat);
    trim.position.set(0, 3.2, -1.8);
    manor.add(spire, trim);

    const pole = new THREE.Mesh(tracker.trackGeo(new THREE.CylinderGeometry(0.08, 0.1, 2.4, 8)), barkMat);
    pole.position.set(0, 6.8, -1.8);
    manor.add(pole);

    const fGeo = tracker.trackGeo(new THREE.PlaneGeometry(2.0, 1.0, 4, 1));
    fGeo.translate(1.0, 0, 0);
    const flag = new THREE.Mesh(
      fGeo,
      tracker.trackMat(new THREE.MeshStandardMaterial({ color: corral.colorHex, side: THREE.DoubleSide }))
    );
    flag.position.set(0, 7.6, -1.8);
    manor.add(flag);
    flagMeshes.push({ mesh: flag, phase: rng() * Math.PI * 2 });

    const badge = createCorralFlagSprite(corral, tracker);
    badge.position.set(0, 8.8, -1.8);
    manor.add(badge);

    group.add(manor);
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
      for (const gh of ghosts) {
        const a = elapsed * gh.speed + gh.phase;
        gh.group.position.set(
          Math.cos(a) * gh.radius,
          4.2 + Math.sin(elapsed * 2.5 + gh.phase) * 1.1,
          Math.sin(a) * gh.radius
        );
      }
      for (const pr of portalRings) {
        pr.rotation.y = elapsed * 2.1;
      }
      for (const f of flagMeshes) {
        f.mesh.rotation.y = Math.sin(elapsed * 4.0 + f.phase) * 0.25;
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
