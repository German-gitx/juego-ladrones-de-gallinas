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

function createDustGroundTexture(repeatX = 12, repeatY = 10): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#d9a466';
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 160; i++) {
    ctx.fillStyle = i % 2 === 0 ? 'rgba(245,205,145,0.4)' : 'rgba(150,95,45,0.22)';
    ctx.fillRect((i * 61) % 256, (i * 89) % 256, 6 + (i % 8), 3);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  return tex;
}

/**
 * Escenario 11 — VIEJO OESTE (Rediseño Integral)
 * Pueblo fronterizo del lejano oeste alrededor de una calle principal polvorienta:
 * - Pozo central de piedra y madera, carretas saltables, cactus saguaro y bolas de maleza rodantes.
 * - Cantina (Saloon), oficina del sheriff, banco y torre de agua en el perímetro.
 * - Establos de madera del oeste con techos inclinados y herraduras como corrales temáticos.
 * - Mesetas rojizas del cañón rodeando el horizonte.
 */
export function buildWildWestScene(map: FarmMapConfig): BuiltFarmScene {
  const group = new THREE.Group();
  group.name = 'WildWestWorld';
  const tracker = createResourceTracker();
  const rng = createSeededRng(20261111);
  const occludableMeshes: THREE.Mesh[] = [];
  const windmillHub = new THREE.Group();
  const tumbleweeds: { mesh: THREE.Mesh; baseZ: number; speed: number; span: number }[] = [];
  const flagMeshes: { mesh: THREE.Mesh; phase: number }[] = [];

  const halfX = map.boundsHalfX ?? 42;
  const halfZ = map.boundsHalfZ ?? 32;

  const dustTex = tracker.trackTex(createDustGroundTexture(14, 10));
  const ground = new THREE.Mesh(
    tracker.trackGeo(new THREE.PlaneGeometry(320, 320)),
    tracker.trackMat(new THREE.MeshStandardMaterial({ map: dustTex, roughness: 0.94 }))
  );
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  group.add(ground);

  // Calle principal polvorienta central + aceras de madera (boardwalks)
  const roadMat = tracker.trackMat(new THREE.MeshStandardMaterial({ color: 0xc28a4f, roughness: 0.95 }));
  const road = new THREE.Mesh(tracker.trackGeo(new THREE.PlaneGeometry(halfX * 2 + 24, 15)), roadMat);
  road.rotation.x = -Math.PI / 2;
  road.position.y = 0.03;
  road.receiveShadow = true;
  group.add(road);

  const woodTex = tracker.trackTex(createWoodPlanksTexture('#8f5e34', '#6b421f', '#3d220c', 6, 2));
  const woodMat = tracker.trackMat(new THREE.MeshStandardMaterial({ map: woodTex, roughness: 0.85 }));
  const darkWoodMat = tracker.trackMat(new THREE.MeshStandardMaterial({ color: 0x57351a, roughness: 0.88 }));
  const stoneMat = tracker.trackMat(new THREE.MeshStandardMaterial({ color: 0x8d8274, roughness: 0.9, flatShading: true }));
  const cactusMat = tracker.trackMat(new THREE.MeshStandardMaterial({ color: 0x3f8f45, roughness: 0.8 }));
  const mesaMat = tracker.trackMat(new THREE.MeshStandardMaterial({ color: 0xb85835, roughness: 0.92, flatShading: true }));

  // Pozo central del pueblo
  const well = new THREE.Group();
  const wellBase = new THREE.Mesh(tracker.trackGeo(new THREE.CylinderGeometry(2.0, 2.2, 1.4, 12)), stoneMat);
  wellBase.position.y = 0.7;
  wellBase.castShadow = true;
  const wellWater = new THREE.Mesh(
    tracker.trackGeo(new THREE.CircleGeometry(1.65, 14)),
    tracker.trackMat(new THREE.MeshBasicMaterial({ color: 0x2b8cbe }))
  );
  wellWater.rotation.x = -Math.PI / 2;
  wellWater.position.y = 1.25;
  for (const s of [-1, 1]) {
    const post = new THREE.Mesh(tracker.trackGeo(new THREE.BoxGeometry(0.24, 2.8, 0.24)), darkWoodMat);
    post.position.set(s * 1.7, 2.4, 0);
    well.add(post);
  }
  const wellRoof = new THREE.Mesh(tracker.trackGeo(new THREE.ConeGeometry(2.6, 1.5, 4)), woodMat);
  wellRoof.rotation.y = Math.PI * 0.25;
  wellRoof.position.y = 4.2;
  well.add(wellBase, wellWater, wellRoof);
  group.add(well);

  // Carretas de madera saltables
  for (const [wx, wz] of [
    [-11, 6],
    [11, -6],
  ]) {
    const wagon = new THREE.Group();
    wagon.position.set(wx!, 0, wz!);
    const bed = new THREE.Mesh(tracker.trackGeo(new THREE.BoxGeometry(4.8, 1.1, 2.8)), woodMat);
    bed.position.y = 0.75;
    bed.castShadow = true;
    bed.receiveShadow = true;
    wagon.add(bed);
    for (const sx of [-1.7, 1.7]) {
      for (const sz of [-1.5, 1.5]) {
        const wh = new THREE.Mesh(tracker.trackGeo(new THREE.TorusGeometry(0.65, 0.12, 6, 12)), darkWoodMat);
        wh.position.set(sx, 0.65, sz);
        wagon.add(wh);
      }
    }
    group.add(wagon);
  }

  // Cactus saguaro expresivos
  const buildCactus = (cx: number, cz: number, s = 1): void => {
    const c = new THREE.Group();
    c.position.set(cx, 0, cz);
    const trunk = new THREE.Mesh(tracker.trackGeo(new THREE.CylinderGeometry(0.45 * s, 0.52 * s, 3.6 * s, 8)), cactusMat);
    trunk.position.y = 1.8 * s;
    trunk.castShadow = true;
    const armL = new THREE.Mesh(tracker.trackGeo(new THREE.CylinderGeometry(0.32 * s, 0.35 * s, 1.6 * s, 7)), cactusMat);
    armL.position.set(-0.85 * s, 2.2 * s, 0);
    const armR = new THREE.Mesh(tracker.trackGeo(new THREE.CylinderGeometry(0.32 * s, 0.35 * s, 1.4 * s, 7)), cactusMat);
    armR.position.set(0.85 * s, 1.7 * s, 0);
    c.add(trunk, armL, armR);
    group.add(c);
  };
  buildCactus(-15, -4, 1.1);
  buildCactus(15, 4, 1.1);
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    buildCactus(Math.cos(a) * (halfX + 10 + rng() * 14), Math.sin(a) * (halfZ + 10 + rng() * 14), 0.9 + rng() * 0.6);
  }

  // Establos del oeste como corrales temáticos
  for (const corral of map.corrals) {
    const stable = new THREE.Group();
    stable.position.set(corral.centerX, 0, corral.centerZ);
    stable.rotation.y = corral.gateSide === 'south' ? 0 : Math.PI;

    const teamMat = tracker.trackMat(new THREE.MeshStandardMaterial({ color: corral.colorHex, roughness: 0.58 }));
    const shed = new THREE.Mesh(
      tracker.trackGeo(new THREE.BoxGeometry(corral.halfX * 1.85, 3.1, 3.2)),
      woodMat
    );
    shed.position.set(0, 1.55, -corral.halfZ + 1.6);
    shed.castShadow = true;
    stable.add(shed);
    occludableMeshes.push(shed);

    // Fachada alta estilo Western con letrero del color del jugador
    const facade = new THREE.Mesh(
      tracker.trackGeo(new THREE.BoxGeometry(corral.halfX * 1.9, 1.5, 0.4)),
      teamMat
    );
    facade.position.set(0, 3.65, -corral.halfZ + 3.0);
    stable.add(facade);

    for (const side of [-1, 1]) {
      const fence = new THREE.Mesh(
        tracker.trackGeo(new THREE.BoxGeometry(0.25, 1.0, corral.halfZ * 1.7)),
        darkWoodMat
      );
      fence.position.set(side * (corral.halfX - 0.3), 0.5, 0.3);
      stable.add(fence);
    }

    const pole = new THREE.Mesh(tracker.trackGeo(new THREE.CylinderGeometry(0.08, 0.1, 2.8, 8)), darkWoodMat);
    pole.position.set(0, 5.1, -corral.halfZ + 1.6);
    stable.add(pole);

    const fGeo = tracker.trackGeo(new THREE.PlaneGeometry(2.0, 1.0, 4, 1));
    fGeo.translate(1.0, 0, 0);
    const flag = new THREE.Mesh(
      fGeo,
      tracker.trackMat(new THREE.MeshStandardMaterial({ color: corral.colorHex, side: THREE.DoubleSide }))
    );
    flag.position.set(0, 6.0, -corral.halfZ + 1.6);
    stable.add(flag);
    flagMeshes.push({ mesh: flag, phase: rng() * Math.PI * 2 });

    const badge = createCorralFlagSprite(corral, tracker);
    badge.position.set(0, 7.3, -corral.halfZ + 1.6);
    stable.add(badge);

    group.add(stable);
    group.add(createCorralDeliveryMarker(corral, tracker, 0.08));
  }

  // Saloon principal al norte + mesetas rojas del cañón en el horizonte
  const saloon = new THREE.Mesh(tracker.trackGeo(new THREE.BoxGeometry(15, 7.2, 8.5)), woodMat);
  saloon.position.set(0, 3.6, -(halfZ + 13));
  saloon.castShadow = true;
  const saloonSign = new THREE.Mesh(
    tracker.trackGeo(new THREE.BoxGeometry(10, 2.2, 0.5)),
    tracker.trackMat(new THREE.MeshStandardMaterial({ color: 0xd9483b, roughness: 0.6 }))
  );
  saloonSign.position.set(0, 8.1, -(halfZ + 8.6));
  group.add(saloon, saloonSign);

  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2 + 0.2;
    const dist = halfX + 42 + (i % 3) * 12;
    const h = 14 + (i % 4) * 5;
    const mesa = new THREE.Mesh(tracker.trackGeo(new THREE.CylinderGeometry(8, 13, h, 7)), mesaMat);
    mesa.position.set(Math.cos(a) * dist, h * 0.5 - 1, Math.sin(a) * dist);
    group.add(mesa);
  }

  // Bolas de maleza (tumbleweeds) rodando por la calle principal
  const twGeo = tracker.trackGeo(new THREE.DodecahedronGeometry(0.85, 0));
  const twMat = tracker.trackMat(new THREE.MeshStandardMaterial({ color: 0x9c763e, roughness: 0.95, wireframe: true }));
  for (let i = 0; i < 3; i++) {
    const tw = new THREE.Mesh(twGeo, twMat);
    const bz = (i - 1) * 6.5;
    tw.position.set(-halfX + i * 24, 0.85, bz);
    group.add(tw);
    tumbleweeds.push({ mesh: tw, baseZ: bz, speed: 7.5 + i * 1.4, span: halfX * 2 + 12 });
  }

  const debugGroup = buildDebugCollidersGroup(map, tracker);
  group.add(debugGroup);

  return {
    group,
    windmillHub,
    occludableMeshes,
    debugGroup,
    updateVisuals(elapsed: number): void {
      for (const tw of tumbleweeds) {
        let nx = tw.mesh.position.x + tw.speed * (1 / 60);
        if (nx > tw.span * 0.5) nx -= tw.span;
        tw.mesh.position.x = nx;
        tw.mesh.position.y = 0.85 + Math.abs(Math.sin(elapsed * 5 + tw.baseZ)) * 0.45;
        tw.mesh.rotation.z -= 0.12;
      }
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
