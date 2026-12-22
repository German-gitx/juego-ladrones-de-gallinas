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

function createFrostingGroundTexture(repeatX = 12, repeatY = 12): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#ffd6eb';
  ctx.fillRect(0, 0, 256, 256);
  const sprinkles = ['#ff595e', '#ffca3a', '#8ac926', '#1982c4', '#ffffff'];
  for (let i = 0; i < 90; i++) {
    ctx.fillStyle = sprinkles[i % sprinkles.length]!;
    ctx.save();
    ctx.translate((i * 71) % 256, (i * 43) % 256);
    ctx.rotate(i * 0.7);
    ctx.fillRect(-5, -2, 10, 4);
    ctx.restore();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  return tex;
}

/**
 * Escenario 12 — REINO DE LOS DULCES (Rediseño Integral)
 * Mundo fantástico de golosinas y repostería:
 * - Pastel central gigante escalonado con glaseado cremoso y rampas de galleta.
 * - 4 gelatinas elásticas rebotadoras, charcos de chocolate pegajoso y piruletas gigantes.
 * - Casas de galleta de jengibre con tejados de glaseado como corrales temáticos.
 * - Árboles de algodón de azúcar, donas gigantes y bastones de caramelo.
 */
export function buildCandyKingdomScene(map: FarmMapConfig): BuiltFarmScene {
  const group = new THREE.Group();
  group.name = 'CandyKingdomWorld';
  const tracker = createResourceTracker();
  const rng = createSeededRng(20261212);
  const occludableMeshes: THREE.Mesh[] = [];
  const windmillHub = new THREE.Group();
  const lollipops: { node: THREE.Object3D; phase: number }[] = [];
  const flagMeshes: { mesh: THREE.Mesh; phase: number }[] = [];

  const radius = map.boundsRadius ?? map.halfSize - 1;

  // Mar de crema de fresa + isla de glaseado con chispas de colores
  const creamSea = new THREE.Mesh(
    tracker.trackGeo(new THREE.PlaneGeometry(320, 320)),
    tracker.trackMat(new THREE.MeshStandardMaterial({ color: 0xffb3d9, roughness: 0.7 }))
  );
  creamSea.rotation.x = -Math.PI / 2;
  creamSea.position.y = -0.6;
  group.add(creamSea);

  const frostTex = tracker.trackTex(createFrostingGroundTexture(10, 10));
  const arena = new THREE.Mesh(
    tracker.trackGeo(new THREE.CylinderGeometry(radius + 1.5, radius + 2.5, 0.8, 56)),
    tracker.trackMat(new THREE.MeshStandardMaterial({ map: frostTex, roughness: 0.72 }))
  );
  arena.position.y = -0.4;
  arena.receiveShadow = true;
  group.add(arena);

  // Pastel central gigante (coincide con col-center-cake) + rampas de galleta
  const spongeMat = tracker.trackMat(new THREE.MeshStandardMaterial({ color: 0xf7d08a, roughness: 0.75 }));
  const icingMat = tracker.trackMat(new THREE.MeshStandardMaterial({ color: 0xfff5fa, roughness: 0.45 }));
  const chocoMat = tracker.trackMat(new THREE.MeshStandardMaterial({ color: 0x5e3018, roughness: 0.35 }));
  const waferMat = tracker.trackMat(new THREE.MeshStandardMaterial({ color: 0xd99b52, roughness: 0.8 }));

  const cakeBase = new THREE.Mesh(tracker.trackGeo(new THREE.CylinderGeometry(6.4, 6.6, 1.5, 32)), spongeMat);
  cakeBase.position.y = 0.75;
  cakeBase.receiveShadow = true;
  cakeBase.castShadow = true;
  const cakeIcing = new THREE.Mesh(tracker.trackGeo(new THREE.CylinderGeometry(6.5, 6.5, 0.25, 32)), icingMat);
  cakeIcing.position.y = 1.5;
  cakeIcing.receiveShadow = true;
  group.add(cakeBase, cakeIcing);

  for (const ramp of map.ramps ?? []) {
    const rLen = ramp.halfX * 2;
    const rH = ramp.highY - ramp.lowY;
    const hyp = Math.hypot(rLen, rH);
    const angle = Math.atan2(rH, rLen);
    const rMesh = new THREE.Mesh(tracker.trackGeo(new THREE.BoxGeometry(hyp, 0.25, ramp.halfZ * 2)), waferMat);
    rMesh.position.set(ramp.x, (ramp.lowY + ramp.highY) * 0.5 - 0.1, ramp.z);
    rMesh.rotation.z = ramp.axis === 'x+' ? angle : -angle;
    rMesh.receiveShadow = true;
    group.add(rMesh);
  }

  // Charcos de chocolate pegajoso (coinciden con surfaceZones)
  for (const zObj of map.surfaceZones ?? []) {
    const pGeo = tracker.trackGeo(new THREE.CircleGeometry(1, 28));
    pGeo.rotateX(-Math.PI / 2);
    const choco = new THREE.Mesh(pGeo, chocoMat);
    choco.position.set(zObj.x, 0.04, zObj.z);
    choco.scale.set(zObj.rx, 1, zObj.rz);
    group.add(choco);
  }

  // 4 gelatinas rebotadoras translúcidas (coinciden con map.jumpPads)
  const jellyColors = [0x38d9a9, 0xff6b6b, 0xffd43b, 0x748ffc];
  (map.jumpPads ?? []).forEach((pad, idx) => {
    const jelly = new THREE.Mesh(
      tracker.trackGeo(new THREE.CylinderGeometry(pad.radius * 0.9, pad.radius, 0.75, 20)),
      tracker.trackMat(
        new THREE.MeshStandardMaterial({
          color: jellyColors[idx % jellyColors.length],
          roughness: 0.15,
          transparent: true,
          opacity: 0.85,
        })
      )
    );
    jelly.position.set(pad.x, 0.35, pad.z);
    jelly.castShadow = true;
    group.add(jelly);
  });

  // Piruletas gigantes y árboles de algodón de azúcar alrededor del perímetro
  const stickMat = tracker.trackMat(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.5 }));
  const candyColors = [0xff477e, 0x00bbf9, 0x9b5de5, 0xfee440, 0x00f5d4];
  for (let i = 0; i < 20; i++) {
    const a = (i / 20) * Math.PI * 2;
    const d = radius + 4.5 + (i % 3) * 6;
    const lolli = new THREE.Group();
    lolli.position.set(Math.cos(a) * d, 0, Math.sin(a) * d);
    const stick = new THREE.Mesh(tracker.trackGeo(new THREE.CylinderGeometry(0.22, 0.22, 7.5, 8)), stickMat);
    stick.position.y = 3.75;
    const head = new THREE.Mesh(
      i % 2 === 0
        ? tracker.trackGeo(new THREE.CylinderGeometry(2.2, 2.2, 0.75, 18))
        : tracker.trackGeo(new THREE.SphereGeometry(2.3, 14, 12)),
      tracker.trackMat(new THREE.MeshStandardMaterial({ color: candyColors[i % candyColors.length], roughness: 0.35 }))
    );
    if (i % 2 === 0) head.rotation.x = Math.PI / 2;
    head.position.y = 7.8;
    lolli.add(stick, head);
    group.add(lolli);
    lollipops.push({ node: lolli, phase: i * 0.6 });
  }

  // Casas de galleta de jengibre como corrales temáticos
  for (const corral of map.corrals) {
    const house = new THREE.Group();
    house.position.set(corral.centerX, 0, corral.centerZ);
    const gateRot =
      corral.gateSide === 'south'
        ? 0
        : corral.gateSide === 'north'
          ? Math.PI
          : corral.gateSide === 'east'
            ? Math.PI * 0.5
            : -Math.PI * 0.5;
    house.rotation.y = gateRot;

    const teamMat = tracker.trackMat(new THREE.MeshStandardMaterial({ color: corral.colorHex, roughness: 0.45 }));
    const body = new THREE.Mesh(tracker.trackGeo(new THREE.BoxGeometry(5.5, 2.7, 3.2)), waferMat);
    body.position.set(0, 1.35, -1.8);
    body.castShadow = true;
    house.add(body);
    occludableMeshes.push(body);

    const roof = new THREE.Mesh(tracker.trackGeo(new THREE.ConeGeometry(4.2, 2.5, 4)), teamMat);
    roof.rotation.y = Math.PI * 0.25;
    roof.position.set(0, 3.8, -1.8);
    const icingRim = new THREE.Mesh(tracker.trackGeo(new THREE.BoxGeometry(5.8, 0.35, 3.5)), icingMat);
    icingRim.position.set(0, 2.7, -1.8);
    house.add(roof, icingRim);

    const pole = new THREE.Mesh(tracker.trackGeo(new THREE.CylinderGeometry(0.08, 0.1, 2.6, 8)), stickMat);
    pole.position.set(0, 5.4, -1.8);
    house.add(pole);

    const fGeo = tracker.trackGeo(new THREE.PlaneGeometry(2.0, 1.0, 4, 1));
    fGeo.translate(1.0, 0, 0);
    const flag = new THREE.Mesh(
      fGeo,
      tracker.trackMat(new THREE.MeshStandardMaterial({ color: corral.colorHex, side: THREE.DoubleSide }))
    );
    flag.position.set(0, 6.2, -1.8);
    house.add(flag);
    flagMeshes.push({ mesh: flag, phase: rng() * Math.PI * 2 });

    const badge = createCorralFlagSprite(corral, tracker);
    badge.position.set(0, 7.5, -1.8);
    house.add(badge);

    group.add(house);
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
      for (const lp of lollipops) {
        lp.node.rotation.z = Math.sin(elapsed * 1.8 + lp.phase) * 0.06;
      }
      for (const f of flagMeshes) {
        f.mesh.rotation.y = Math.sin(elapsed * 4.2 + f.phase) * 0.25;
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
