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

/**
 * Escenario 03 — TREN DE CARGA (Rediseño Integral)
 * Partida sobre un tren de vapor en movimiento atravesando cañones y montañas:
 * - Escenario alargado compuesto por vagones de carga interconectados + plataforma elevada central.
 * - Locomotora de vapor detallada al frente (+X) con caldera, domo de latón, faro, chimenea con humo/chispas y ruedas giratorias.
 * - Vagones de transporte de animales con tejados de color como corrales temáticos.
 * - Paisaje exterior en movimiento relativo (vías, traviesas, postes telegráficos, pinos, rocas y montañas desplazándose continuamente).
 * - Arco de túnel ferroviario periódico que cruza sobre el tren.
 */
export function buildCargoTrainScene(map: FarmMapConfig): BuiltFarmScene {
  const group = new THREE.Group();
  group.name = 'CargoTrainWorld';
  const tracker = createResourceTracker();
  const rng = createSeededRng(20260303);
  const occludableMeshes: THREE.Mesh[] = [];
  const windmillHub = new THREE.Group();

  const wheels: THREE.Object3D[] = [];
  const steamPuffs: { mesh: THREE.Mesh; phase: number; baseX: number; baseY: number; baseZ: number }[] = [];
  const flagMeshes: { mesh: THREE.Mesh; phase: number }[] = [];
  const scrollItems: { node: THREE.Object3D; speed: number; span: number }[] = [];

  const halfX = map.boundsHalfX ?? 42;
  const halfZ = map.boundsHalfZ ?? 14.5;

  // -------------------------------------------------------------------------
  // 1. SUELO DEL CAÑÓN / VALLE Y VÍAS FÉRREAS
  // -------------------------------------------------------------------------
  const valleyGeo = tracker.trackGeo(new THREE.PlaneGeometry(360, 260));
  valleyGeo.rotateX(-Math.PI / 2);
  const valleyMat = tracker.trackMat(
    new THREE.MeshStandardMaterial({ color: 0xb98a57, roughness: 0.94 })
  );
  const valley = new THREE.Mesh(valleyGeo, valleyMat);
  valley.position.y = -3.8;
  valley.receiveShadow = true;
  group.add(valley);

  // Balasto de grava bajo el tren
  const ballast = new THREE.Mesh(
    tracker.trackGeo(new THREE.BoxGeometry(340, 0.7, halfZ * 2 + 8)),
    tracker.trackMat(new THREE.MeshStandardMaterial({ color: 0x6b6761, roughness: 0.95 }))
  );
  ballast.position.y = -3.45;
  group.add(ballast);

  // Rieles de acero paralelos bajo el tren
  const steelMat = tracker.trackMat(
    new THREE.MeshStandardMaterial({ color: 0x454d58, roughness: 0.4, metalness: 0.72 })
  );
  const darkIronMat = tracker.trackMat(
    new THREE.MeshStandardMaterial({ color: 0x23272e, roughness: 0.52, metalness: 0.65 })
  );
  const brassMat = tracker.trackMat(
    new THREE.MeshStandardMaterial({ color: 0xf0be43, roughness: 0.3, metalness: 0.75 })
  );
  const locoRedMat = tracker.trackMat(
    new THREE.MeshStandardMaterial({ color: 0xc92a2a, roughness: 0.45 })
  );
  const glowLightMat = tracker.trackMat(new THREE.MeshBasicMaterial({ color: 0xffe48f }));

  for (const rz of [-halfZ * 0.72, -3.4, 3.4, halfZ * 0.72]) {
    const rail = new THREE.Mesh(tracker.trackGeo(new THREE.BoxGeometry(340, 0.35, 0.45)), steelMat);
    rail.position.set(0, -2.95, rz);
    group.add(rail);
  }

  // Traviesas de madera que se desplazan hacia -X simulando la velocidad del tren
  const tieGeo = tracker.trackGeo(new THREE.BoxGeometry(0.85, 0.28, halfZ * 2 + 5));
  const tieMat = tracker.trackMat(new THREE.MeshStandardMaterial({ color: 0x4d341f, roughness: 0.9 }));
  const tieSpan = 180;
  for (let i = 0; i < 36; i++) {
    const tie = new THREE.Mesh(tieGeo, tieMat);
    tie.position.set(-tieSpan * 0.5 + (i / 36) * tieSpan, -3.05, 0);
    group.add(tie);
    scrollItems.push({ node: tie, speed: 34, span: tieSpan });
  }

  // -------------------------------------------------------------------------
  // 2. PLATAFORMA DE VAGONES INTERCONECTADOS (CUBIERTA PRINCIPAL DEL TREN)
  // -------------------------------------------------------------------------
  const carDeckTex = tracker.trackTex(createWoodPlanksTexture('#8f6239', '#6e4725', '#422811', 12, 4));
  const carDeckMat = tracker.trackMat(new THREE.MeshStandardMaterial({ map: carDeckTex, roughness: 0.78 }));
  const rivetTex = tracker.trackTex(createMetalRivetsTexture('#3a4452', '#e09f24', 8, 1));
  const chassisMat = tracker.trackMat(new THREE.MeshStandardMaterial({ map: rivetTex, roughness: 0.55, metalness: 0.4 }));

  // Plataforma corrida de 3 grandes vagones planos acoplados
  const deckMesh = new THREE.Mesh(
    tracker.trackGeo(new THREE.BoxGeometry(halfX * 2, 1.35, halfZ * 2)),
    carDeckMat
  );
  deckMesh.position.set(0, -0.68, 0);
  deckMesh.receiveShadow = true;
  deckMesh.castShadow = true;
  group.add(deckMesh);

  // Chasis metálico con franja amarilla-negra + ruedas giratorias a ambos costados
  const chassis = new THREE.Mesh(
    tracker.trackGeo(new THREE.BoxGeometry(halfX * 2 + 0.6, 1.1, halfZ * 2 + 0.4)),
    chassisMat
  );
  chassis.position.set(0, -1.75, 0);
  group.add(chassis);

  const wheelGeo = tracker.trackGeo(new THREE.CylinderGeometry(1.15, 1.15, 0.45, 16));
  wheelGeo.rotateX(Math.PI / 2);
  const spokeGeo = tracker.trackGeo(new THREE.BoxGeometry(1.85, 0.22, 0.52));
  for (let wx = -halfX + 6; wx <= halfX - 4; wx += 9.5) {
    for (const side of [-1, 1]) {
      const wg = new THREE.Group();
      wg.position.set(wx, -2.05, side * (halfZ + 0.35));
      const rim = new THREE.Mesh(wheelGeo, darkIronMat);
      const sp = new THREE.Mesh(spokeGeo, locoRedMat);
      wg.add(rim, sp);
      group.add(wg);
      wheels.push(wg);
    }
  }

  // Juntas de acoplamiento metálicas transversales marcando la división entre vagones
  for (const jointX of [-halfX * 0.34, halfX * 0.34]) {
    const plate = new THREE.Mesh(
      tracker.trackGeo(new THREE.BoxGeometry(1.2, 0.14, halfZ * 2 + 0.2)),
      steelMat
    );
    plate.position.set(jointX, 0.05, 0);
    group.add(plate);
  }

  // Plataforma elevada central (techo de vagón de carga) + rampas sincronizadas con map.ramps
  const boxcarPlatform = new THREE.Mesh(
    tracker.trackGeo(new THREE.BoxGeometry(10.6, 1.35, 6.4)),
    chassisMat
  );
  boxcarPlatform.position.set(0, 0.675, 0);
  boxcarPlatform.castShadow = true;
  boxcarPlatform.receiveShadow = true;
  group.add(boxcarPlatform);

  for (const ramp of map.ramps ?? []) {
    const rLen = ramp.halfX * 2;
    const rH = ramp.highY - ramp.lowY;
    const hyp = Math.hypot(rLen, rH);
    const angle = Math.atan2(rH, rLen);
    const plank = new THREE.Mesh(
      tracker.trackGeo(new THREE.BoxGeometry(hyp, 0.24, ramp.halfZ * 2)),
      carDeckMat
    );
    plank.position.set(ramp.x, (ramp.lowY + ramp.highY) * 0.5 - 0.1, ramp.z);
    plank.rotation.z = ramp.axis === 'x+' ? angle : -angle;
    plank.receiveShadow = true;
    plank.castShadow = true;
    group.add(plank);
  }

  // Cajas de carga y equipaje sobre los vagones oeste y este
  for (const [cx, cz] of [
    [-18.5, 1.2],
    [16.5, -1.0],
  ]) {
    const crate = new THREE.Mesh(tracker.trackGeo(new THREE.BoxGeometry(4.0, 1.1, 3.2)), carDeckMat);
    crate.position.set(cx!, 0.55, cz!);
    crate.castShadow = true;
    crate.receiveShadow = true;
    group.add(crate);
  }

  // -------------------------------------------------------------------------
  // 3. TÉNDER DE CARBÓN Y LOCOMOTORA DE VAPOR DETALLADA EN EL FRENTE (+X)
  // -------------------------------------------------------------------------
  const coalMat = tracker.trackMat(
    new THREE.MeshStandardMaterial({ color: 0x1b1d22, roughness: 0.95, flatShading: true })
  );
  const tenderX = halfX - 4.0;
  const tenderBox = new THREE.Mesh(tracker.trackGeo(new THREE.BoxGeometry(6.8, 2.5, 9.0)), darkIronMat);
  tenderBox.position.set(tenderX, 1.25, 0);
  tenderBox.castShadow = true;
  group.add(tenderBox);
  const coalMound = new THREE.Mesh(tracker.trackGeo(new THREE.DodecahedronGeometry(3.1, 1)), coalMat);
  coalMound.scale.set(0.95, 0.48, 1.25);
  coalMound.position.set(tenderX, 2.6, 0);
  group.add(coalMound);

  // Locomotora monumental justo delante del ténder (+X)
  const locoGroup = new THREE.Group();
  locoGroup.position.set(halfX + 8.5, 0, 0);

  // Base del chasis de la locomotora
  const locoBase = new THREE.Mesh(tracker.trackGeo(new THREE.BoxGeometry(15.5, 2.1, 9.6)), darkIronMat);
  locoBase.position.set(0, -1.1, 0);
  locoGroup.add(locoBase);

  // Cabina roja del maquinista
  const cab = new THREE.Mesh(tracker.trackGeo(new THREE.BoxGeometry(5.2, 6.2, 8.6)), locoRedMat);
  cab.position.set(-4.8, 3.1, 0);
  cab.castShadow = true;
  locoGroup.add(cab);

  const cabRoof = new THREE.Mesh(tracker.trackGeo(new THREE.BoxGeometry(6.0, 0.65, 9.4)), darkIronMat);
  cabRoof.position.set(-4.8, 6.45, 0);
  locoGroup.add(cabRoof);

  for (const side of [-1, 1]) {
    const cabWin = new THREE.Mesh(tracker.trackGeo(new THREE.PlaneGeometry(2.4, 2.0)), glowLightMat);
    cabWin.position.set(-4.8, 4.1, side * 4.35);
    if (side < 0) cabWin.rotation.y = Math.PI;
    locoGroup.add(cabWin);
  }

  // Caldera cilíndrica horizontal
  const boilerGeo = tracker.trackGeo(new THREE.CylinderGeometry(3.1, 3.1, 10.4, 20));
  boilerGeo.rotateZ(Math.PI / 2);
  const boiler = new THREE.Mesh(boilerGeo, darkIronMat);
  boiler.position.set(2.8, 3.2, 0);
  boiler.castShadow = true;
  locoGroup.add(boiler);

  // Domo de vapor en latón brillante
  const dome = new THREE.Mesh(tracker.trackGeo(new THREE.SphereGeometry(1.35, 14, 10)), brassMat);
  dome.position.set(1.2, 6.2, 0);
  locoGroup.add(dome);

  // Chimenea alta de la locomotora + vapor animado
  const stack = new THREE.Mesh(tracker.trackGeo(new THREE.CylinderGeometry(1.15, 0.8, 3.6, 12)), darkIronMat);
  stack.position.set(5.6, 7.2, 0);
  locoGroup.add(stack);

  // Faro frontal dorado encendido
  const headlamp = new THREE.Mesh(tracker.trackGeo(new THREE.CylinderGeometry(0.95, 0.95, 0.7, 14)), glowLightMat);
  headlamp.rotation.z = Math.PI / 2;
  headlamp.position.set(8.2, 4.2, 0);
  locoGroup.add(headlamp);

  // Quitapiedras (cowcatcher) triangular delantero
  const cowcatcher = new THREE.Mesh(tracker.trackGeo(new THREE.ConeGeometry(4.2, 4.5, 4)), locoRedMat);
  cowcatcher.rotation.z = -Math.PI / 2;
  cowcatcher.rotation.x = Math.PI / 4;
  cowcatcher.position.set(9.6, -0.4, 0);
  locoGroup.add(cowcatcher);

  group.add(locoGroup);

  // Humo de vapor saliendo hacia atrás (-X) desde la chimenea
  const steamGeo = tracker.trackGeo(new THREE.SphereGeometry(0.95, 10, 8));
  const steamMat = tracker.trackMat(
    new THREE.MeshStandardMaterial({ color: 0xf4f6fa, transparent: true, opacity: 0.72, roughness: 1 })
  );
  for (let i = 0; i < 9; i++) {
    const puff = new THREE.Mesh(steamGeo, steamMat);
    const bx = halfX + 14.1;
    const by = 9.2;
    puff.position.set(bx, by, 0);
    group.add(puff);
    steamPuffs.push({ mesh: puff, phase: i / 9, baseX: bx, baseY: by, baseZ: 0 });
  }

  // -------------------------------------------------------------------------
  // 4. VAGONES DE TRANSPORTE ANIMAL COMO CORRALES TEMÁTICOS
  // -------------------------------------------------------------------------
  const hayMat = tracker.trackMat(new THREE.MeshStandardMaterial({ color: 0xe8bc43, roughness: 0.92 }));
  for (const corral of map.corrals) {
    const stall = new THREE.Group();
    stall.position.set(corral.centerX, 0, corral.centerZ);
    stall.rotation.y = corral.gateSide === 'south' ? 0 : Math.PI;

    const teamMat = tracker.trackMat(
      new THREE.MeshStandardMaterial({ color: corral.colorHex, roughness: 0.48 })
    );

    // Estructura de vagón de ganado con listones de madera y techo metálico del color del jugador
    const backWall = new THREE.Mesh(
      tracker.trackGeo(new THREE.BoxGeometry(corral.halfX * 1.9, 2.8, 0.5)),
      carDeckMat
    );
    backWall.position.set(0, 1.4, -corral.halfZ + 0.35);
    backWall.castShadow = true;
    stall.add(backWall);

    for (const side of [-1, 1]) {
      const sideWall = new THREE.Mesh(
        tracker.trackGeo(new THREE.BoxGeometry(0.42, 2.2, corral.halfZ * 1.85)),
        carDeckMat
      );
      sideWall.position.set(side * (corral.halfX - 0.3), 1.1, 0);
      sideWall.castShadow = true;
      stall.add(sideWall);
    }

    // Techo curvo metálico de vagón en el color del equipo
    const roof = new THREE.Mesh(
      tracker.trackGeo(new THREE.BoxGeometry(corral.halfX * 2.0, 0.42, corral.halfZ * 1.15)),
      teamMat
    );
    roof.position.set(0, 2.95, -corral.halfZ * 0.45);
    roof.castShadow = true;
    stall.add(roof);
    occludableMeshes.push(roof);

    // Paja dorada en el suelo del vagón corral
    const straw = new THREE.Mesh(
      tracker.trackGeo(new THREE.BoxGeometry(corral.halfX * 1.6, 0.16, corral.halfZ * 1.4)),
      hayMat
    );
    straw.position.set(0, 0.08, -0.3);
    stall.add(straw);

    // Banderín y emblema flotante
    const pole = new THREE.Mesh(tracker.trackGeo(new THREE.CylinderGeometry(0.08, 0.1, 3.2, 8)), steelMat);
    pole.position.set(0, 4.5, -corral.halfZ + 0.4);
    stall.add(pole);

    const fGeo = tracker.trackGeo(new THREE.PlaneGeometry(2.1, 1.0, 4, 1));
    fGeo.translate(1.05, 0, 0);
    const flag = new THREE.Mesh(
      fGeo,
      tracker.trackMat(new THREE.MeshStandardMaterial({ color: corral.colorHex, side: THREE.DoubleSide }))
    );
    flag.position.set(0, 5.6, -corral.halfZ + 0.4);
    stall.add(flag);
    flagMeshes.push({ mesh: flag, phase: rng() * Math.PI * 2 });

    const badge = createCorralFlagSprite(corral, tracker);
    badge.position.set(0, 6.9, -corral.halfZ + 0.4);
    stall.add(badge);

    group.add(stall);
    group.add(createCorralDeliveryMarker(corral, tracker, 0.17));
  }

  // -------------------------------------------------------------------------
  // 5. PAISAJE EXTERIOR EN MOVIMIENTO (POSTES, ÁRBOLES, ROCAS Y MONTAÑAS)
  // -------------------------------------------------------------------------
  const poleMat = tracker.trackMat(new THREE.MeshStandardMaterial({ color: 0x5c3e24, roughness: 0.9 }));
  const pineMat = tracker.trackMat(new THREE.MeshStandardMaterial({ color: 0x2d6a3e, roughness: 0.85 }));
  const canyonRockMat = tracker.trackMat(
    new THREE.MeshStandardMaterial({ color: 0x9c5c38, roughness: 0.9, flatShading: true })
  );

  // Postes telegráficos veloces junto a la vía
  const propSpan = 240;
  for (let i = 0; i < 14; i++) {
    for (const side of [-1, 1]) {
      const pole = new THREE.Group();
      const post = new THREE.Mesh(tracker.trackGeo(new THREE.CylinderGeometry(0.18, 0.24, 7.5, 7)), poleMat);
      post.position.y = 0;
      const bar = new THREE.Mesh(tracker.trackGeo(new THREE.BoxGeometry(0.24, 0.24, 2.4)), poleMat);
      bar.position.y = 3.2;
      pole.add(post, bar);
      pole.position.set(-propSpan * 0.5 + (i / 14) * propSpan, 0, side * (halfZ + 9.5));
      group.add(pole);
      scrollItems.push({ node: pole, speed: 34, span: propSpan });
    }
  }

  // Árboles y rocas del cañón pasando en plano medio
  for (let i = 0; i < 26; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const isTree = i % 3 !== 0;
    const obj = new THREE.Group();
    if (isTree) {
      const tr = new THREE.Mesh(tracker.trackGeo(new THREE.CylinderGeometry(0.35, 0.5, 2.8, 7)), poleMat);
      tr.position.y = -2.4;
      const cr = new THREE.Mesh(tracker.trackGeo(new THREE.ConeGeometry(2.6, 6.2, 7)), pineMat);
      cr.position.y = 1.6;
      obj.add(tr, cr);
    } else {
      const rk = new THREE.Mesh(tracker.trackGeo(new THREE.DodecahedronGeometry(3.2, 0)), canyonRockMat);
      rk.scale.set(1.4, 0.9, 1.1);
      rk.position.y = -2.2;
      obj.add(rk);
    }
    const zDist = halfZ + 18 + (i % 5) * 9;
    obj.position.set(-propSpan * 0.5 + rng() * propSpan, 0, side * zDist);
    group.add(obj);
    scrollItems.push({ node: obj, speed: 26, span: propSpan });
  }

  // Montañas del cañón desplazándose con paralaje lejano
  const mtnSpan = 320;
  for (let i = 0; i < 16; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const h = 16 + (i % 4) * 6;
    const r = 13 + (i % 3) * 4;
    const mtn = new THREE.Mesh(tracker.trackGeo(new THREE.ConeGeometry(r, h, 7)), canyonRockMat);
    mtn.position.set(-mtnSpan * 0.5 + (i / 16) * mtnSpan, h * 0.5 - 4.2, side * (halfZ + 62 + (i % 3) * 14));
    group.add(mtn);
    scrollItems.push({ node: mtn, speed: 12, span: mtnSpan });
  }

  // -------------------------------------------------------------------------
  // 6. ARCO DE TÚNEL FERROVIARIO PERIÓDICO
  // -------------------------------------------------------------------------
  const tunnelGroup = new THREE.Group();
  const tunnelStoneMat = tracker.trackMat(
    new THREE.MeshStandardMaterial({ color: 0x454952, roughness: 0.92, flatShading: true })
  );
  const archGeo = tracker.trackGeo(
    new THREE.TorusGeometry(halfZ + 4.5, 3.2, 8, 20, Math.PI)
  );
  archGeo.rotateY(Math.PI / 2);
  const tunnelArch = new THREE.Mesh(archGeo, tunnelStoneMat);
  tunnelArch.position.y = -2.5;
  tunnelGroup.add(tunnelArch);
  tunnelGroup.position.x = 190;
  group.add(tunnelGroup);

  const debugGroup = buildDebugCollidersGroup(map, tracker);
  group.add(debugGroup);

  return {
    group,
    windmillHub,
    occludableMeshes,
    debugGroup,
    updateVisuals(elapsed: number): void {
      // Ruedas ferroviarias girando a alta velocidad
      const wheelRot = -elapsed * 11.5;
      for (const w of wheels) {
        w.rotation.z = wheelRot;
      }

      // Desplazamiento continuo del paisaje exterior (traviesas, postes, pinos, montañas)
      for (const item of scrollItems) {
        const halfSpan = item.span * 0.5;
        let nx = item.node.position.x - item.speed * (1 / 60);
        if (nx < -halfSpan) nx += item.span;
        item.node.position.x = nx;
      }

      // Paso periódico del arco de túnel cada ~22 segundos
      const tunnelCycle = (elapsed * 32) % 720;
      tunnelGroup.position.x = 240 - tunnelCycle;

      // Vapor de la locomotora arrastrado hacia atrás por el viento
      for (const p of steamPuffs) {
        const t = (elapsed * 0.72 + p.phase) % 1;
        p.mesh.position.set(
          p.baseX - t * 24,
          p.baseY + t * 5.2 + Math.sin(elapsed * 4 + p.phase * 8) * 0.4,
          p.baseZ + Math.cos(elapsed * 3 + p.phase * 6) * 0.5
        );
        const s = 0.65 + t * 2.1;
        p.mesh.scale.set(s, s, s);
      }

      for (const f of flagMeshes) {
        f.mesh.rotation.y = Math.sin(elapsed * 8.5 + f.phase) * 0.22;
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
