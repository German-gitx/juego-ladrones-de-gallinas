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
  createWoodPlanksTexture,
} from './ScenarioSharedHelpers.js';

function createConcreteRoofTexture(repeatX = 10, repeatY = 10): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#8b93a1';
  ctx.fillRect(0, 0, 256, 256);

  // Baldosas de concreto urbano + juntas de dilatación
  ctx.strokeStyle = '#68707d';
  ctx.lineWidth = 3;
  ctx.strokeRect(2, 2, 124, 124);
  ctx.strokeRect(130, 2, 124, 124);
  ctx.strokeRect(2, 130, 124, 124);
  ctx.strokeRect(130, 130, 124, 124);

  // Grano sutil de grava
  for (let i = 0; i < 160; i++) {
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.12)' : 'rgba(30,35,45,0.12)';
    ctx.fillRect((i * 71) % 256, (i * 43) % 256, 3, 3);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  return tex;
}

/**
 * Escenario 09 — LOS TEJADOS (Rediseño Integral)
 * Azoteas urbanas caricaturescas rodeadas por una ciudad de rascacielos:
 * - Terraza principal de concreto con parapeto de ladrillo, azotea central elevada y rampas metálicas.
 * - 4 ventiladores industriales giratorios que impulsan a los jugadores hacia arriba.
 * - Tanques de agua sobre patas de acero, unidades de aire acondicionado, antenas y ropa tendida.
 * - Casetas de azotea con tejado del color del jugador como corrales temáticos.
 * - Rascacielos coloridos con ventanas iluminadas rodeando el horizonte.
 */
export function buildRooftopsScene(map: FarmMapConfig): BuiltFarmScene {
  const group = new THREE.Group();
  group.name = 'RooftopsWorld';
  const tracker = createResourceTracker();
  const rng = createSeededRng(20260909);
  const occludableMeshes: THREE.Mesh[] = [];
  const windmillHub = new THREE.Group();
  const fanBlades: THREE.Object3D[] = [];
  const flagMeshes: { mesh: THREE.Mesh; phase: number }[] = [];

  const half = map.halfSize;

  // -------------------------------------------------------------------------
  // 1. EDIFICIO PRINCIPAL Y TERRAZA DE CONCRETO CON PARAPETO DE LADRILLO
  // -------------------------------------------------------------------------
  const roofTex = tracker.trackTex(createConcreteRoofTexture(10, 10));
  const roofMat = tracker.trackMat(new THREE.MeshStandardMaterial({ map: roofTex, roughness: 0.85 }));
  const brickMat = tracker.trackMat(new THREE.MeshStandardMaterial({ color: 0xb8523c, roughness: 0.88 }));
  const steelTex = tracker.trackTex(createMetalRivetsTexture('#546070', '#f5b82e', 4, 2));
  const steelMat = tracker.trackMat(new THREE.MeshStandardMaterial({ map: steelTex, roughness: 0.5, metalness: 0.45 }));
  const darkMetalMat = tracker.trackMat(new THREE.MeshStandardMaterial({ color: 0x323946, roughness: 0.5, metalness: 0.6 }));
  const tankWoodTex = tracker.trackTex(createWoodPlanksTexture('#9c6b3d', '#754c24', '#4d3015', 3, 2));
  const tankWoodMat = tracker.trackMat(new THREE.MeshStandardMaterial({ map: tankWoodTex, roughness: 0.82 }));

  // Gran bloque de edificio principal bajo la azotea
  const mainTower = new THREE.Mesh(
    tracker.trackGeo(new THREE.BoxGeometry(half * 2 + 2, 34, half * 2 + 2)),
    brickMat
  );
  mainTower.position.y = -17.2;
  group.add(mainTower);

  // Superficie transitable de la azotea (y = 0)
  const deck = new THREE.Mesh(
    tracker.trackGeo(new THREE.BoxGeometry(half * 2 + 1, 0.5, half * 2 + 1)),
    roofMat
  );
  deck.position.y = -0.25;
  deck.receiveShadow = true;
  group.add(deck);

  // Parapeto perimetral bajo de ladrillo con remate de concreto
  const parapetH = 1.15;
  for (const side of [-1, 1]) {
    const pNS = new THREE.Mesh(tracker.trackGeo(new THREE.BoxGeometry(half * 2 + 2, parapetH, 1.0)), brickMat);
    pNS.position.set(0, parapetH * 0.5, side * (half + 0.5));
    pNS.castShadow = true;
    const pEW = new THREE.Mesh(tracker.trackGeo(new THREE.BoxGeometry(1.0, parapetH, half * 2 + 2)), brickMat);
    pEW.position.set(side * (half + 0.5), parapetH * 0.5, 0);
    pEW.castShadow = true;
    group.add(pNS, pEW);
  }

  // -------------------------------------------------------------------------
  // 2. AZOTEA CENTRAL ELEVADA + RAMPAS METÁLICAS + UNIDADES DE AIRE ACONDICIONADO
  // -------------------------------------------------------------------------
  const penthouse = new THREE.Mesh(
    tracker.trackGeo(new THREE.BoxGeometry(11.8, 1.7, 9.6)),
    roofMat
  );
  penthouse.position.set(0, 0.85, 0);
  penthouse.castShadow = true;
  penthouse.receiveShadow = true;
  group.add(penthouse);

  // Borde amarillo de seguridad en la azotea central
  const trim = new THREE.Mesh(tracker.trackGeo(new THREE.BoxGeometry(12.0, 0.18, 9.8)), steelMat);
  trim.position.set(0, 1.65, 0);
  group.add(trim);

  for (const ramp of map.ramps ?? []) {
    const rLen = ramp.halfX * 2;
    const rH = ramp.highY - ramp.lowY;
    const hyp = Math.hypot(rLen, rH);
    const angle = Math.atan2(rH, rLen);
    const rMesh = new THREE.Mesh(
      tracker.trackGeo(new THREE.BoxGeometry(hyp, 0.24, ramp.halfZ * 2)),
      steelMat
    );
    rMesh.position.set(ramp.x, (ramp.lowY + ramp.highY) * 0.5 - 0.1, ramp.z);
    rMesh.rotation.z = ramp.axis === 'x+' ? angle : -angle;
    rMesh.receiveShadow = true;
    rMesh.castShadow = true;
    group.add(rMesh);
  }

  // Unidades de aire acondicionado saltables
  for (const acX of [-21, 21]) {
    const ac = new THREE.Mesh(tracker.trackGeo(new THREE.BoxGeometry(4.4, 1.4, 3.6)), steelMat);
    ac.position.set(acX, 0.7, 0);
    ac.castShadow = true;
    ac.receiveShadow = true;
    group.add(ac);
  }

  // -------------------------------------------------------------------------
  // 3. VENTILADORES GIGANTES IMPULSORES (map.jumpPads)
  // -------------------------------------------------------------------------
  const windRingMat = tracker.trackMat(
    new THREE.MeshBasicMaterial({ color: 0x90e0ef, transparent: true, opacity: 0.45, side: THREE.DoubleSide })
  );
  for (const pad of map.jumpPads ?? []) {
    const fanGroup = new THREE.Group();
    fanGroup.position.set(pad.x, 0.05, pad.z);

    const housing = new THREE.Mesh(
      tracker.trackGeo(new THREE.CylinderGeometry(pad.radius, pad.radius + 0.3, 0.6, 18)),
      darkMetalMat
    );
    housing.position.y = 0.25;
    fanGroup.add(housing);

    const rotor = new THREE.Group();
    rotor.position.y = 0.56;
    for (let b = 0; b < 4; b++) {
      const blade = new THREE.Mesh(
        tracker.trackGeo(new THREE.BoxGeometry(pad.radius * 1.75, 0.08, 0.52)),
        steelMat
      );
      blade.rotation.y = (b / 4) * Math.PI;
      rotor.add(blade);
    }
    fanGroup.add(rotor);
    fanBlades.push(rotor);

    const windRing = new THREE.Mesh(
      tracker.trackGeo(new THREE.RingGeometry(pad.radius * 0.7, pad.radius * 0.95, 24)),
      windRingMat
    );
    windRing.rotation.x = -Math.PI / 2;
    windRing.position.y = 0.75;
    fanGroup.add(windRing);

    group.add(fanGroup);
  }

  // -------------------------------------------------------------------------
  // 4. TANQUES DE AGUA CLÁSICOS DE AZOTEA (coinciden con cylinderColliders)
  // -------------------------------------------------------------------------
  for (const col of map.cylinderColliders) {
    const wt = new THREE.Group();
    wt.position.set(col.x, 0, col.z);
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + Math.PI * 0.25;
      const leg = new THREE.Mesh(tracker.trackGeo(new THREE.CylinderGeometry(0.14, 0.18, 3.4, 6)), darkMetalMat);
      leg.position.set(Math.cos(a) * 1.4, 1.7, Math.sin(a) * 1.4);
      wt.add(leg);
    }
    const tank = new THREE.Mesh(tracker.trackGeo(new THREE.CylinderGeometry(2.1, 2.1, 3.6, 14)), tankWoodMat);
    tank.position.y = 4.9;
    tank.castShadow = true;
    const cap = new THREE.Mesh(tracker.trackGeo(new THREE.ConeGeometry(2.4, 1.6, 14)), darkMetalMat);
    cap.position.y = 7.5;
    wt.add(tank, cap);
    group.add(wt);
  }

  // -------------------------------------------------------------------------
  // 5. CASETAS DE AZOTEA COMO CORRALES TEMÁTICOS
  // -------------------------------------------------------------------------
  for (const corral of map.corrals) {
    const shed = new THREE.Group();
    shed.position.set(corral.centerX, 0, corral.centerZ);
    shed.rotation.y = corral.gateSide === 'south' ? 0 : Math.PI;

    const teamMat = tracker.trackMat(new THREE.MeshStandardMaterial({ color: corral.colorHex, roughness: 0.45 }));

    const body = new THREE.Mesh(
      tracker.trackGeo(new THREE.BoxGeometry(corral.halfX * 1.7, 3.0, 3.2)),
      roofMat
    );
    body.position.set(0, 1.5, -corral.halfZ + 1.6);
    body.castShadow = true;
    shed.add(body);
    occludableMeshes.push(body);

    const shedRoof = new THREE.Mesh(
      tracker.trackGeo(new THREE.BoxGeometry(corral.halfX * 1.9, 0.45, 3.8)),
      teamMat
    );
    shedRoof.position.set(0, 3.15, -corral.halfZ + 1.6);
    shed.add(shedRoof);

    // Barandillas metálicas industriales en los laterales
    for (const side of [-1, 1]) {
      const rail = new THREE.Mesh(
        tracker.trackGeo(new THREE.BoxGeometry(0.16, 0.9, corral.halfZ * 1.7)),
        darkMetalMat
      );
      rail.position.set(side * (corral.halfX - 0.3), 0.45, 0.2);
      shed.add(rail);
    }

    const pole = new THREE.Mesh(tracker.trackGeo(new THREE.CylinderGeometry(0.08, 0.1, 3.2, 8)), darkMetalMat);
    pole.position.set(0, 4.7, -corral.halfZ + 1.6);
    shed.add(pole);

    const fGeo = tracker.trackGeo(new THREE.PlaneGeometry(2.1, 1.0, 4, 1));
    fGeo.translate(1.05, 0, 0);
    const flag = new THREE.Mesh(
      fGeo,
      tracker.trackMat(new THREE.MeshStandardMaterial({ color: corral.colorHex, side: THREE.DoubleSide }))
    );
    flag.position.set(0, 5.8, -corral.halfZ + 1.6);
    shed.add(flag);
    flagMeshes.push({ mesh: flag, phase: rng() * Math.PI * 2 });

    const badge = createCorralFlagSprite(corral, tracker);
    badge.position.set(0, 7.1, -corral.halfZ + 1.6);
    shed.add(badge);

    group.add(shed);
    group.add(createCorralDeliveryMarker(corral, tracker, 0.08));
  }

  // -------------------------------------------------------------------------
  // 6. CIUDAD DE FONDO (RASCACIELOS POR DEBAJO DE LA AZOTEA EN PRIMER PLANO PARA CERO OCLUSIÓN)
  // -------------------------------------------------------------------------
  const bldgColors = [0x4a6fa5, 0xc86b51, 0x5c7f67, 0x7b6d8d, 0x6c8ead, 0xb88b4a];
  const winGlowMat = tracker.trackMat(new THREE.MeshBasicMaterial({ color: 0xffe89e }));
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2 + 0.08;
    const dist = half + 26 + (i % 3) * 14;
    const bx = Math.cos(a) * dist;
    const bz = Math.sin(a) * dist;
    const bw = 11 + (i % 4) * 3;
    // En la mitad sur/este (lado de la cámara isométrica), mantener las azoteas vecinas por debajo de y=-3
    const isCameraForeground = bx > -8 && bz > -8;
    const bh = isCameraForeground ? 22 + (i % 3) * 3 : 28 + (i % 5) * 7;
    const topY = isCameraForeground ? -3.5 - (i % 3) * 3.5 : bh - 34;
    const bMat = tracker.trackMat(
      new THREE.MeshStandardMaterial({ color: bldgColors[i % bldgColors.length], roughness: 0.85 })
    );
    const bldg = new THREE.Mesh(tracker.trackGeo(new THREE.BoxGeometry(bw, bh, bw)), bMat);
    bldg.position.set(bx, topY - bh * 0.5, bz);
    group.add(bldg);

    // Franja luminosa de ventanas cerca de la parte superior del rascacielos
    const winBand = new THREE.Mesh(tracker.trackGeo(new THREE.BoxGeometry(bw + 0.2, 1.4, bw + 0.2)), winGlowMat);
    winBand.position.set(bx, topY - 2.6, bz);
    group.add(winBand);
  }

  const debugGroup = buildDebugCollidersGroup(map, tracker);
  group.add(debugGroup);

  return {
    group,
    windmillHub,
    occludableMeshes,
    debugGroup,
    updateVisuals(elapsed: number): void {
      for (const rotor of fanBlades) {
        rotor.rotation.y = elapsed * 10.5;
      }
      for (const f of flagMeshes) {
        f.mesh.rotation.y = Math.sin(elapsed * 5.0 + f.phase) * 0.26;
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
