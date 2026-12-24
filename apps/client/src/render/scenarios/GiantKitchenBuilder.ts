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

function createKitchenTileTexture(repeatX = 12, repeatY = 10): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#fff9f0';
  ctx.fillRect(0, 0, 256, 256);
  ctx.fillStyle = '#d9ecf2';
  ctx.fillRect(0, 0, 128, 128);
  ctx.fillRect(128, 128, 128, 128);
  ctx.strokeStyle = 'rgba(130,150,170,0.35)';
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
 * Escenario 26 — COCINA GIGANTE (Escala Diminuta)
 * Los jugadores corren a escala miniatura sobre una enorme encimera de cocina:
 * - Tostadora cromada gigante impulsora (con pan tostado saltando), 2 cucharas catapulta, tabla de cortar.
 * - Mantequilla dorada resbaladiza y charco de leche ralentizante.
 * - Robot aspirador circulando, tazas/frutas gigantes y gato gigante asomándose al fondo.
 * - Canastas de huevos trenzadas como corrales temáticos.
 */
export function buildGiantKitchenScene(map: FarmMapConfig): BuiltFarmScene {
  const group = new THREE.Group();
  group.name = 'GiantKitchenWorld';
  const tracker = createResourceTracker();
  const rng = createSeededRng(20262626);
  const occludableMeshes: THREE.Mesh[] = [];
  const windmillHub = new THREE.Group();
  const flagMeshes: { mesh: THREE.Mesh; phase: number }[] = [];

  const halfX = map.boundsHalfX ?? map.halfSize;
  const halfZ = map.boundsHalfZ ?? Math.round(map.halfSize * 0.82);

  const tileTex = tracker.trackTex(createKitchenTileTexture(12, 10));
  const counter = new THREE.Mesh(
    tracker.trackGeo(new THREE.BoxGeometry(halfX * 2 + 2, 4, halfZ * 2 + 2)),
    tracker.trackMat(new THREE.MeshStandardMaterial({ map: tileTex, roughness: 0.45 }))
  );
  counter.position.y = -2.0;
  counter.receiveShadow = true;
  group.add(counter);

  const chromeMat = tracker.trackMat(new THREE.MeshStandardMaterial({ color: 0xdce3ec, roughness: 0.18, metalness: 0.82 }));
  const woodTex = tracker.trackTex(createWoodPlanksTexture('#d49a59', '#b07838', '#85531f', 4, 3));
  const woodMat = tracker.trackMat(new THREE.MeshStandardMaterial({ map: woodTex, roughness: 0.78 }));
  const butterMat = tracker.trackMat(new THREE.MeshStandardMaterial({ color: 0xffe066, roughness: 0.18 }));
  const milkMat = tracker.trackMat(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.15, transparent: true, opacity: 0.88 }));
  const basketMat = tracker.trackMat(new THREE.MeshStandardMaterial({ color: 0xc9934b, roughness: 0.9 }));

  // Tabla de cortar gigante saltable (coincide con col-cutting-board)
  const board = new THREE.Mesh(tracker.trackGeo(new THREE.BoxGeometry(10.0, 1.0, 6.0)), woodMat);
  board.position.set(0, 0.5, 6);
  board.receiveShadow = true;
  board.castShadow = true;
  group.add(board);

  // Tostadora cromada gigante en el centro-norte (0, -4) con rebanada de pan saltando
  const toaster = new THREE.Group();
  toaster.position.set(0, 0, -4);
  const tBody = new THREE.Mesh(tracker.trackGeo(new THREE.BoxGeometry(5.2, 2.4, 3.6)), chromeMat);
  tBody.position.y = 1.2;
  tBody.castShadow = true;
  const toast = new THREE.Mesh(
    tracker.trackGeo(new THREE.BoxGeometry(3.8, 1.4, 0.7)),
    tracker.trackMat(new THREE.MeshStandardMaterial({ color: 0xd98a36, roughness: 0.85 }))
  );
  toast.position.y = 2.6;
  toaster.add(tBody, toast);
  group.add(toaster);

  // 2 Cucharas gigantes catapulta (-15, 3) y (15, 3)
  for (const sx of [-15, 15]) {
    const spoon = new THREE.Group();
    spoon.position.set(sx, 0.15, 3);
    const bowl = new THREE.Mesh(tracker.trackGeo(new THREE.CylinderGeometry(2.3, 1.6, 0.45, 18)), chromeMat);
    const handle = new THREE.Mesh(tracker.trackGeo(new THREE.BoxGeometry(5.5, 0.25, 0.85)), chromeMat);
    handle.position.x = sx < 0 ? -3.8 : 3.8;
    spoon.add(bowl, handle);
    group.add(spoon);
  }

  // Charco de mantequilla resbaladiza y charco de leche (coinciden con surfaceZones)
  for (const zObj of map.surfaceZones ?? []) {
    const pGeo = tracker.trackGeo(new THREE.CircleGeometry(1, 28));
    pGeo.rotateX(-Math.PI / 2);
    const spill = new THREE.Mesh(pGeo, zObj.kind === 'ice' ? butterMat : milkMat);
    spill.position.set(zObj.x, 0.05, zObj.z);
    spill.scale.set(zObj.rx, 1, zObj.rz);
    group.add(spill);
  }

  // Robot aspirador circulando por la cocina
  const roomba = new THREE.Mesh(
    tracker.trackGeo(new THREE.CylinderGeometry(2.2, 2.3, 0.75, 20)),
    tracker.trackMat(new THREE.MeshStandardMaterial({ color: 0x2b303a, roughness: 0.35, metalness: 0.5 }))
  );
  roomba.position.set(0, 0.38, 12);
  group.add(roomba);

  // Gato gigante caricaturesco asomándose detrás de la encimera norte
  const cat = new THREE.Group();
  cat.position.set(0, 0, -(halfZ + 12));
  const catFur = tracker.trackMat(new THREE.MeshStandardMaterial({ color: 0xf4a261, roughness: 0.75 }));
  const catHead = new THREE.Mesh(tracker.trackGeo(new THREE.SphereGeometry(7.2, 16, 14)), catFur);
  catHead.position.y = 7.5;
  for (const ex of [-4.5, 4.5]) {
    const ear = new THREE.Mesh(tracker.trackGeo(new THREE.ConeGeometry(2.4, 4.2, 4)), catFur);
    ear.position.set(ex, 14.5, 0);
    cat.add(ear);
  }
  cat.add(catHead);
  group.add(cat);

  // Canastas de huevos como corrales temáticos
  for (const corral of map.corrals) {
    const basket = new THREE.Group();
    basket.position.set(corral.centerX, 0, corral.centerZ);
    basket.rotation.y = corral.gateSide === 'south' ? 0 : Math.PI;

    const teamMat = tracker.trackMat(new THREE.MeshStandardMaterial({ color: corral.colorHex, roughness: 0.5 }));
    const wall = new THREE.Mesh(tracker.trackGeo(new THREE.BoxGeometry(5.6, 2.2, 3.0)), basketMat);
    wall.position.set(0, 1.1, -corral.halfZ + 1.5);
    wall.castShadow = true;
    const rim = new THREE.Mesh(tracker.trackGeo(new THREE.BoxGeometry(5.9, 0.45, 3.3)), teamMat);
    rim.position.set(0, 2.3, -corral.halfZ + 1.5);
    const handleArch = new THREE.Mesh(tracker.trackGeo(new THREE.TorusGeometry(2.6, 0.25, 8, 18, Math.PI)), basketMat);
    handleArch.position.set(0, 2.3, -corral.halfZ + 1.5);
    basket.add(wall, rim, handleArch);
    occludableMeshes.push(wall);

    const pole = new THREE.Mesh(tracker.trackGeo(new THREE.CylinderGeometry(0.08, 0.1, 2.4, 8)), chromeMat);
    pole.position.set(0, 5.1, -corral.halfZ + 1.5);
    basket.add(pole);

    const fGeo = tracker.trackGeo(new THREE.PlaneGeometry(2.0, 1.0, 4, 1));
    fGeo.translate(1.0, 0, 0);
    const flag = new THREE.Mesh(
      fGeo,
      tracker.trackMat(new THREE.MeshStandardMaterial({ color: corral.colorHex, side: THREE.DoubleSide }))
    );
    flag.position.set(0, 5.9, -corral.halfZ + 1.5);
    basket.add(flag);
    flagMeshes.push({ mesh: flag, phase: rng() * Math.PI * 2 });

    const badge = createCorralFlagSprite(corral, tracker);
    badge.position.set(0, 7.2, -corral.halfZ + 1.5);
    basket.add(badge);

    group.add(basket);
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
      toast.position.y = 2.4 + Math.abs(Math.sin(elapsed * 2.6)) * 1.4;
      roomba.position.x = Math.sin(elapsed * 0.55) * (halfX * 0.45);
      roomba.position.z = 11 + Math.cos(elapsed * 0.9) * 2.5;
      cat.rotation.y = Math.sin(elapsed * 0.8) * 0.22;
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
