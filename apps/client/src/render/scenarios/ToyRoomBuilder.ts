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

function createPlaymatTexture(repeatX = 1, repeatY = 1): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#fef3c7';
  ctx.fillRect(0, 0, 512, 512);
  // Carreterita de juguete pintada en la alfombra infantil
  ctx.strokeStyle = '#64748b';
  ctx.lineWidth = 42;
  ctx.strokeRect(70, 70, 372, 372);
  ctx.strokeStyle = '#fde047';
  ctx.lineWidth = 4;
  ctx.setLineDash([18, 16]);
  ctx.strokeRect(70, 70, 372, 372);
  ctx.setLineDash([]);
  // Parches de parque verde y lago azul
  ctx.fillStyle = '#86efac';
  ctx.fillRect(120, 120, 272, 272);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.repeat.set(repeatX, repeatY);
  return tex;
}

/**
 * Escenario 25 — HABITACIÓN DE JUGUETES (Escala Diminuta)
 * Los participantes son diminutos dentro de un dormitorio infantil gigante:
 * - Gran alfombra de juegos con carreteras pintadas, castillo de bloques de colores, libro gigante y lápices.
 * - 2 pelotas de goma gigantes rebotadoras (map.jumpPads) y tren de juguete circulando por el borde.
 * - Cama gigante al fondo y cajas de juguetes con tapas abiertas como corrales temáticos.
 */
export function buildToyRoomScene(map: FarmMapConfig): BuiltFarmScene {
  const group = new THREE.Group();
  group.name = 'ToyRoomWorld';
  const tracker = createResourceTracker();
  const rng = createSeededRng(20262525);
  const occludableMeshes: THREE.Mesh[] = [];
  const windmillHub = new THREE.Group();
  const flagMeshes: { mesh: THREE.Mesh; phase: number }[] = [];

  const halfX = map.boundsHalfX ?? map.halfSize;
  const halfZ = map.boundsHalfZ ?? Math.round(map.halfSize * 0.85);

  // Piso de madera infantil + enorme alfombra de juegos
  const floor = new THREE.Mesh(
    tracker.trackGeo(new THREE.PlaneGeometry(320, 320)),
    tracker.trackMat(new THREE.MeshStandardMaterial({ color: 0xe6be8a, roughness: 0.8 }))
  );
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -0.15;
  group.add(floor);

  const matTex = tracker.trackTex(createPlaymatTexture(1, 1));
  const playmat = new THREE.Mesh(
    tracker.trackGeo(new THREE.BoxGeometry(halfX * 2 + 2, 0.3, halfZ * 2 + 2)),
    tracker.trackMat(new THREE.MeshStandardMaterial({ map: matTex, roughness: 0.92 }))
  );
  playmat.position.y = -0.15;
  playmat.receiveShadow = true;
  group.add(playmat);

  // Castillo central de bloques de construcción de colores (coincide con col-toy-castle)
  const cRed = tracker.trackMat(new THREE.MeshStandardMaterial({ color: 0xff595e, roughness: 0.45 }));
  const cBlue = tracker.trackMat(new THREE.MeshStandardMaterial({ color: 0x1982c4, roughness: 0.45 }));
  const cYellow = tracker.trackMat(new THREE.MeshStandardMaterial({ color: 0xffca3a, roughness: 0.45 }));
  const cGreen = tracker.trackMat(new THREE.MeshStandardMaterial({ color: 0x8ac926, roughness: 0.45 }));

  const castleBase = new THREE.Mesh(tracker.trackGeo(new THREE.BoxGeometry(9.0, 1.5, 7.6)), cYellow);
  castleBase.position.set(0, 0.75, 0);
  castleBase.receiveShadow = true;
  castleBase.castShadow = true;
  group.add(castleBase);
  for (const [bx, bz, mat] of [
    [-3.6, -3.0, cRed],
    [3.6, -3.0, cBlue],
    [-3.6, 3.0, cGreen],
    [3.6, 3.0, cRed],
  ] as const) {
    const turret = new THREE.Mesh(tracker.trackGeo(new THREE.CylinderGeometry(0.95, 0.95, 2.2, 12)), mat);
    turret.position.set(bx, 2.6, bz);
    const roof = new THREE.Mesh(tracker.trackGeo(new THREE.ConeGeometry(1.15, 1.4, 12)), cYellow);
    roof.position.set(bx, 4.4, bz);
    group.add(turret, roof);
  }

  // Libro gigante saltable (-20, -2)
  const book = new THREE.Mesh(tracker.trackGeo(new THREE.BoxGeometry(6.4, 1.1, 4.8)), cBlue);
  book.position.set(-20, 0.55, -2);
  book.receiveShadow = true;
  book.castShadow = true;
  group.add(book);

  // 2 Pelotas gigantes de goma rebotadoras (coinciden con map.jumpPads)
  (map.jumpPads ?? []).forEach((pad, idx) => {
    const ball = new THREE.Mesh(
      tracker.trackGeo(new THREE.SphereGeometry(pad.radius, 18, 14)),
      idx === 0 ? cRed : cGreen
    );
    ball.scale.set(1, 0.45, 1);
    ball.position.set(pad.x, pad.radius * 0.36, pad.z);
    ball.castShadow = true;
    group.add(ball);
  });

  // Tren de juguete animado recorriendo el perímetro exterior de la alfombra
  const toyTrain = new THREE.Group();
  const loco = new THREE.Mesh(tracker.trackGeo(new THREE.BoxGeometry(4.2, 2.2, 2.4)), cRed);
  loco.position.y = 1.4;
  const car1 = new THREE.Mesh(tracker.trackGeo(new THREE.BoxGeometry(3.6, 1.8, 2.2)), cBlue);
  car1.position.set(-4.6, 1.2, 0);
  const car2 = new THREE.Mesh(tracker.trackGeo(new THREE.BoxGeometry(3.6, 1.8, 2.2)), cYellow);
  car2.position.set(-9.0, 1.2, 0);
  toyTrain.add(loco, car1, car2);
  group.add(toyTrain);

  // Lápices gigantes decorativos al norte
  for (let i = 0; i < 3; i++) {
    const pencil = new THREE.Mesh(tracker.trackGeo(new THREE.CylinderGeometry(0.85, 0.85, 16, 6)), i % 2 === 0 ? cYellow : cGreen);
    pencil.rotation.z = Math.PI / 2;
    pencil.position.set(-16 + i * 16, 0.85, -(halfZ + 8));
    group.add(pencil);
  }

  // Cajas de juguetes con tapa abierta como corrales temáticos
  for (const corral of map.corrals) {
    const tbox = new THREE.Group();
    tbox.position.set(corral.centerX, 0, corral.centerZ);
    tbox.rotation.y = corral.gateSide === 'south' ? 0 : Math.PI;

    const teamMat = tracker.trackMat(new THREE.MeshStandardMaterial({ color: corral.colorHex, roughness: 0.45 }));
    const chest = new THREE.Mesh(tracker.trackGeo(new THREE.BoxGeometry(5.6, 2.6, 3.0)), teamMat);
    chest.position.set(0, 1.3, -corral.halfZ + 1.5);
    chest.castShadow = true;
    const lid = new THREE.Mesh(tracker.trackGeo(new THREE.BoxGeometry(5.8, 0.42, 3.2)), cYellow);
    lid.position.set(0, 3.2, -corral.halfZ + 0.4);
    lid.rotation.x = -0.8;
    tbox.add(chest, lid);
    occludableMeshes.push(chest);

    const pole = new THREE.Mesh(tracker.trackGeo(new THREE.CylinderGeometry(0.08, 0.1, 2.6, 8)), cYellow);
    pole.position.set(0, 4.9, -corral.halfZ + 1.5);
    tbox.add(pole);

    const fGeo = tracker.trackGeo(new THREE.PlaneGeometry(2.0, 1.0, 4, 1));
    fGeo.translate(1.0, 0, 0);
    const flag = new THREE.Mesh(
      fGeo,
      tracker.trackMat(new THREE.MeshStandardMaterial({ color: corral.colorHex, side: THREE.DoubleSide }))
    );
    flag.position.set(0, 5.8, -corral.halfZ + 1.5);
    tbox.add(flag);
    flagMeshes.push({ mesh: flag, phase: rng() * Math.PI * 2 });

    const badge = createCorralFlagSprite(corral, tracker);
    badge.position.set(0, 7.1, -corral.halfZ + 1.5);
    tbox.add(badge);

    group.add(tbox);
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
      const a = elapsed * 0.35;
      toyTrain.position.set(Math.cos(a) * (halfX + 6), 0, Math.sin(a) * (halfZ + 6));
      toyTrain.rotation.y = -a;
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
