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

/**
 * Escenario 04 — BARCO PIRATA (Rediseño Integral)
 * Gran galeón pirata navegando en alta mar:
 * - Océano infinito animado con shader GLSL de olas, espuma y estela.
 * - Casco de madera naval con proa, bauprés, ancla, alcázar de popa con timón y camarote del capitán.
 * - Escaleras de madera transitables (sincronizadas con map.ramps) hacia popa y proa.
 * - Mástil mayor con velas hinchadas por el viento, cofa de vigía, cuerdas y bandera pirata original.
 * - Camarotes pequeños con ojos de buey y faroles como corrales temáticos.
 * - Cañones, cofres del tesoro, barriles rodantes, gaviotas e islas lejanas.
 */
export function buildPirateShipScene(map: FarmMapConfig): BuiltFarmScene {
  const group = new THREE.Group();
  group.name = 'PirateShipWorld';
  const tracker = createResourceTracker();
  const rng = createSeededRng(20260404);
  const occludableMeshes: THREE.Mesh[] = [];
  const windmillHub = new THREE.Group();
  const flagMeshes: { mesh: THREE.Mesh; phase: number }[] = [];
  const seagulls: { group: THREE.Group; radius: number; height: number; speed: number; phase: number }[] = [];
  const rollingBarrels: { mesh: THREE.Mesh; baseX: number; baseZ: number; span: number; phase: number }[] = [];

  const halfX = map.boundsHalfX ?? 36;
  const halfZ = map.boundsHalfZ ?? 19;

  // -------------------------------------------------------------------------
  // 1. OCÉANO INFINITO ANIMADO (SHADER GLSL DE OLAS Y ESPUMA)
  // -------------------------------------------------------------------------
  const oceanUniforms = {
    uTime: { value: 0 },
    uHullHalfX: { value: halfX + 2.5 },
    uHullHalfZ: { value: halfZ + 1.8 },
  };
  const oceanGeo = tracker.trackGeo(new THREE.PlaneGeometry(360, 360, 72, 72));
  oceanGeo.rotateX(-Math.PI / 2);
  const oceanMat = tracker.trackMat(
    new THREE.ShaderMaterial({
      uniforms: oceanUniforms,
      vertexShader: `
        uniform float uTime;
        varying vec3 vWorldPos;
        varying float vWave;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          float w = sin(wp.x * 0.14 + uTime * 1.9) * 0.45 +
                    cos(wp.z * 0.17 - uTime * 1.45) * 0.38;
          wp.y += w;
          vWorldPos = wp.xyz;
          vWave = w;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform float uHullHalfX;
        uniform float uHullHalfZ;
        varying vec3 vWorldPos;
        varying float vWave;
        void main() {
          vec3 deepSea = vec3(0.05, 0.30, 0.56);
          vec3 tropicalSea = vec3(0.10, 0.56, 0.78);
          vec3 foamCol = vec3(0.92, 0.98, 1.0);

          float t = smoothstep(-0.75, 0.75, vWave);
          vec3 col = mix(deepSea, tropicalSea, t);

          // Espuma blanca rodeando el casco del barco + estela hacia popa (-X)
          vec2 d = abs(vWorldPos.xz) - vec2(uHullHalfX, uHullHalfZ);
          float hullDist = length(max(d, 0.0));
          float wakeMask = smoothstep(5.5, 0.2, hullDist);
          float foamRipple = sin(hullDist * 2.4 - uTime * 4.2 + vWorldPos.x * 0.3) * 0.5 + 0.5;
          col = mix(col, foamCol, wakeMask * (0.45 + 0.45 * foamRipple));

          // Crestas suaves en mar abierto
          float crest = smoothstep(0.62, 0.85, vWave);
          col = mix(col, foamCol, crest * 0.35);

          gl_FragColor = vec4(col, 1.0);
        }
      `,
    })
  );
  const oceanMesh = new THREE.Mesh(oceanGeo, oceanMat);
  oceanMesh.position.y = -3.4;
  group.add(oceanMesh);

  // -------------------------------------------------------------------------
  // 2. CASCO Y CUBIERTA PRINCIPAL DEL GALEÓN
  // -------------------------------------------------------------------------
  const deckTex = tracker.trackTex(createWoodPlanksTexture('#b07a47', '#8a592d', '#5c3818', 10, 5));
  const darkHullTex = tracker.trackTex(createWoodPlanksTexture('#5c381c', '#40240f', '#291508', 6, 3));
  const deckMat = tracker.trackMat(new THREE.MeshStandardMaterial({ map: deckTex, roughness: 0.75 }));
  const hullMat = tracker.trackMat(new THREE.MeshStandardMaterial({ map: darkHullTex, roughness: 0.82 }));
  const trimGoldMat = tracker.trackMat(
    new THREE.MeshStandardMaterial({ color: 0xf0be43, roughness: 0.35, metalness: 0.55 })
  );
  const ironMat = tracker.trackMat(
    new THREE.MeshStandardMaterial({ color: 0x2d323a, roughness: 0.55, metalness: 0.65 })
  );
  const ropeMat = tracker.trackMat(
    new THREE.MeshStandardMaterial({ color: 0xd8bd8a, roughness: 0.92 })
  );
  const sailMat = tracker.trackMat(
    new THREE.MeshStandardMaterial({ color: 0xfbf3e0, roughness: 0.88, side: THREE.DoubleSide })
  );

  // Cubierta principal transitable (y = 0)
  const mainDeck = new THREE.Mesh(
    tracker.trackGeo(new THREE.BoxGeometry(halfX * 2 + 1.2, 4.2, halfZ * 2 + 1.2)),
    deckMat
  );
  mainDeck.position.set(0, -2.1, 0);
  mainDeck.receiveShadow = true;
  group.add(mainDeck);

  // Costados curvos del casco naval (babor y estribor) con moldura dorada
  const sideWallGeo = tracker.trackGeo(new THREE.BoxGeometry(halfX * 2 + 2.4, 5.2, 1.4));
  for (const side of [-1, 1]) {
    const hullWall = new THREE.Mesh(sideWallGeo, hullMat);
    hullWall.position.set(0, -1.2, side * (halfZ + 0.8));
    hullWall.castShadow = true;
    hullWall.receiveShadow = true;
    group.add(hullWall);

    // Moldura dorada decorativa
    const goldStrip = new THREE.Mesh(
      tracker.trackGeo(new THREE.BoxGeometry(halfX * 2 + 2.6, 0.32, 1.55)),
      trimGoldMat
    );
    goldStrip.position.set(0, 0.75, side * (halfZ + 0.8));
    group.add(goldStrip);

    // Cañones asomando por los costados
    for (let cx = -halfX + 12; cx <= halfX - 12; cx += 11) {
      const cannon = new THREE.Mesh(
        tracker.trackGeo(new THREE.CylinderGeometry(0.32, 0.42, 2.3, 10)),
        ironMat
      );
      cannon.rotation.x = Math.PI / 2;
      cannon.position.set(cx, 0.45, side * (halfZ + 1.55));
      cannon.castShadow = true;
      group.add(cannon);
    }
  }

  // Proa puntiaguda (+X) + bauprés inclinado + ancla
  const prowGroup = new THREE.Group();
  prowGroup.position.set(halfX + 0.6, 0, 0);
  const prowShape = new THREE.Shape();
  prowShape.moveTo(0, -halfZ - 0.8);
  prowShape.quadraticCurveTo(11, -halfZ * 0.55, 16, 0);
  prowShape.quadraticCurveTo(11, halfZ * 0.55, 0, halfZ + 0.8);
  prowShape.closePath();
  const prowGeo = tracker.trackGeo(
    new THREE.ExtrudeGeometry(prowShape, { depth: 4.8, bevelEnabled: true, bevelThickness: 0.4, bevelSize: 0.4 })
  );
  prowGeo.rotateX(Math.PI / 2);
  const prowMesh = new THREE.Mesh(prowGeo, hullMat);
  prowMesh.position.y = 1.65;
  prowMesh.castShadow = true;
  prowGroup.add(prowMesh);

  // Bauprés largo apuntando hacia el mar
  const bowsprit = new THREE.Mesh(
    tracker.trackGeo(new THREE.CylinderGeometry(0.35, 0.65, 18, 10)),
    hullMat
  );
  bowsprit.rotation.z = -Math.PI * 0.38;
  bowsprit.position.set(17, 4.8, 0);
  bowsprit.castShadow = true;
  prowGroup.add(bowsprit);

  // Vela triangular del bauprés (foque)
  const jibGeo = tracker.trackGeo(new THREE.BufferGeometry());
  jibGeo.setAttribute(
    'position',
    new THREE.BufferAttribute(new Float32Array([2, 12.5, 0, 22, 6.2, 0, 8, 3.2, 0.8]), 3)
  );
  jibGeo.computeVertexNormals();
  prowGroup.add(new THREE.Mesh(jibGeo, sailMat));
  group.add(prowGroup);

  // -------------------------------------------------------------------------
  // 3. ALCÁZAR DE POPA (-X), CASTILLO DE PROA (+X) Y ESCALERAS TRANSITABLES
  // -------------------------------------------------------------------------
  const deckY = 1.65;
  // Alcázar de popa (-X)
  const poopDeck = new THREE.Mesh(
    tracker.trackGeo(new THREE.BoxGeometry(9.5, deckY, halfZ * 2 - 1.2)),
    deckMat
  );
  poopDeck.position.set(-(halfX - 4.75), deckY * 0.5, 0);
  poopDeck.castShadow = true;
  poopDeck.receiveShadow = true;
  group.add(poopDeck);

  // Camarote ornamental del capitán en el extremo de popa con ventanales dorados
  const sternCabin = new THREE.Mesh(
    tracker.trackGeo(new THREE.BoxGeometry(4.2, 4.4, halfZ * 1.45)),
    hullMat
  );
  sternCabin.position.set(-(halfX + 2.2), 1.4, 0);
  sternCabin.castShadow = true;
  group.add(sternCabin);

  const glowWinMat = tracker.trackMat(new THREE.MeshBasicMaterial({ color: 0xffd56e }));
  for (let wz = -6; wz <= 6; wz += 4) {
    const win = new THREE.Mesh(tracker.trackGeo(new THREE.PlaneGeometry(2.0, 2.0)), glowWinMat);
    win.rotation.y = -Math.PI / 2;
    win.position.set(-(halfX + 4.35), 2.1, wz);
    group.add(win);
  }

  // Timón pirata en el alcázar de popa
  const wheelGroup = new THREE.Group();
  wheelGroup.position.set(-(halfX - 3.6), deckY + 1.4, 0);
  const wheelRim = new THREE.Mesh(tracker.trackGeo(new THREE.TorusGeometry(1.15, 0.14, 8, 18)), hullMat);
  wheelRim.rotation.y = Math.PI / 2;
  wheelGroup.add(wheelRim);
  for (let s = 0; s < 4; s++) {
    const spoke = new THREE.Mesh(tracker.trackGeo(new THREE.CylinderGeometry(0.07, 0.07, 2.8, 6)), hullMat);
    spoke.rotation.x = (s / 4) * Math.PI;
    wheelGroup.add(spoke);
  }
  const wheelPost = new THREE.Mesh(tracker.trackGeo(new THREE.BoxGeometry(0.45, 1.5, 0.45)), hullMat);
  wheelPost.position.set(-0.5, -0.65, 0);
  wheelGroup.add(wheelPost);
  group.add(wheelGroup);

  // Castillo de proa (+X)
  const forecastle = new THREE.Mesh(
    tracker.trackGeo(new THREE.BoxGeometry(9.5, deckY, halfZ * 2 - 1.2)),
    deckMat
  );
  forecastle.position.set(halfX - 4.75, deckY * 0.5, 0);
  forecastle.castShadow = true;
  forecastle.receiveShadow = true;
  group.add(forecastle);

  // Escaleras de madera sincronizadas con map.ramps
  for (const ramp of map.ramps ?? []) {
    const steps = 6;
    for (let s = 0; s < steps; s++) {
      const t = (s + 0.5) / steps;
      const stepH = ramp.lowY + (ramp.highY - ramp.lowY) * t;
      const stepW = (ramp.halfX * 2) / steps;
      const sx =
        ramp.axis === 'x+'
          ? ramp.x - ramp.halfX + t * ramp.halfX * 2
          : ramp.x + ramp.halfX - t * ramp.halfX * 2;
      const stepMesh = new THREE.Mesh(
        tracker.trackGeo(new THREE.BoxGeometry(stepW + 0.05, stepH, ramp.halfZ * 2)),
        deckMat
      );
      stepMesh.position.set(sx, stepH * 0.5, ramp.z);
      stepMesh.receiveShadow = true;
      stepMesh.castShadow = true;
      group.add(stepMesh);
    }
  }

  // -------------------------------------------------------------------------
  // 4. MÁSTIL CENTRAL, VELAS HINCHADAS, COFA DE VIGÍA Y BANDERA PIRATA
  // -------------------------------------------------------------------------
  const mastGroup = new THREE.Group();
  const mainMast = new THREE.Mesh(
    tracker.trackGeo(new THREE.CylinderGeometry(0.75, 1.15, 22, 12)),
    hullMat
  );
  mainMast.position.y = 11;
  mainMast.castShadow = true;
  mastGroup.add(mainMast);
  occludableMeshes.push(mainMast);

  // Verga horizontal + vela mayor ligeramente translúcida/alta para no tapar a los jugadores
  const yard = new THREE.Mesh(tracker.trackGeo(new THREE.CylinderGeometry(0.28, 0.34, 17, 10)), hullMat);
  yard.rotation.x = Math.PI / 2;
  yard.position.set(0.6, 15.2, 0);
  mastGroup.add(yard);

  const sailGeo = tracker.trackGeo(new THREE.PlaneGeometry(15.5, 7.2, 8, 4));
  const sp = sailGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < sp.count; i++) {
    const sx = sp.getX(i);
    const sy = sp.getY(i);
    const billow = Math.cos((sy / 7.2) * Math.PI) * 1.9 + Math.cos((sx / 15.5) * Math.PI) * 0.6;
    sp.setZ(i, billow);
  }
  sailGeo.computeVertexNormals();
  const mainSail = new THREE.Mesh(sailGeo, sailMat);
  mainSail.rotation.y = Math.PI / 2;
  mainSail.position.set(1.2, 11.4, 0);
  mainSail.castShadow = true;
  mastGroup.add(mainSail);
  occludableMeshes.push(mainSail);

  // Cofa de vigía
  const crowsNest = new THREE.Mesh(
    tracker.trackGeo(new THREE.CylinderGeometry(1.85, 1.45, 1.6, 12)),
    hullMat
  );
  crowsNest.position.y = 18.2;
  mastGroup.add(crowsNest);

  // Bandera pirata negra en la cima
  const pirateFlagGeo = tracker.trackGeo(new THREE.PlaneGeometry(4.2, 2.3, 4, 1));
  pirateFlagGeo.translate(2.1, 0, 0);
  const pirateFlagMat = tracker.trackMat(
    new THREE.MeshStandardMaterial({ color: 0x1a1c22, side: THREE.DoubleSide, roughness: 0.7 })
  );
  const pirateFlag = new THREE.Mesh(pirateFlagGeo, pirateFlagMat);
  pirateFlag.position.set(0, 21.0, 0);
  mastGroup.add(pirateFlag);
  flagMeshes.push({ mesh: pirateFlag, phase: 0 });
  group.add(mastGroup);

  // Escotilla de bodega, cabrestante, cofres del tesoro y charcos húmedos
  const hatch = new THREE.Mesh(tracker.trackGeo(new THREE.BoxGeometry(6.2, 0.76, 4.8)), hullMat);
  hatch.position.set(-7.5, 0.38, 0);
  hatch.receiveShadow = true;
  hatch.castShadow = true;
  group.add(hatch);

  const capstan = new THREE.Mesh(tracker.trackGeo(new THREE.CylinderGeometry(0.95, 1.15, 1.5, 10)), hullMat);
  capstan.position.set(11.5, 0.75, 0);
  capstan.castShadow = true;
  group.add(capstan);

  // Cajas piratas + cofre dorado
  const crateMesh = new THREE.Mesh(tracker.trackGeo(new THREE.BoxGeometry(3.0, 1.1, 2.6)), deckMat);
  crateMesh.position.set(8.2, 0.55, 4.2);
  crateMesh.castShadow = true;
  crateMesh.receiveShadow = true;
  group.add(crateMesh);

  const chest = new THREE.Mesh(tracker.trackGeo(new THREE.BoxGeometry(2.1, 1.25, 1.4)), hullMat);
  chest.position.set(8.2, 1.72, 4.2);
  chest.castShadow = true;
  const chestGold = new THREE.Mesh(tracker.trackGeo(new THREE.BoxGeometry(2.16, 0.2, 1.46)), trimGoldMat);
  chestGold.position.set(8.2, 1.88, 4.2);
  group.add(chest, chestGold);

  // Charcos de agua sobre cubierta (coinciden con surfaceZones wetDeck)
  const puddleMat = tracker.trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x2c8ec9,
      roughness: 0.12,
      metalness: 0.35,
      transparent: true,
      opacity: 0.42,
    })
  );
  for (const zObj of map.surfaceZones ?? []) {
    const pGeo = tracker.trackGeo(new THREE.CircleGeometry(1, 24));
    pGeo.rotateX(-Math.PI / 2);
    const puddle = new THREE.Mesh(pGeo, puddleMat);
    puddle.position.set(zObj.x, 0.04, zObj.z);
    puddle.scale.set(zObj.rx, 1, zObj.rz);
    group.add(puddle);
  }

  // Barriles rodantes decorativos cerca de la cubierta
  const barrelGeo = tracker.trackGeo(new THREE.CylinderGeometry(0.55, 0.55, 1.3, 12));
  barrelGeo.rotateZ(Math.PI / 2);
  for (let i = 0; i < 3; i++) {
    const b = new THREE.Mesh(barrelGeo, hullMat);
    b.castShadow = true;
    const bx = -14 + i * 14;
    const bz = i % 2 === 0 ? -halfZ + 3.0 : halfZ - 3.0;
    b.position.set(bx, 0.56, bz);
    group.add(b);
    rollingBarrels.push({ mesh: b, baseX: bx, baseZ: bz, span: 1.8, phase: i * 2.1 });
  }

  // -------------------------------------------------------------------------
  // 5. CAMAROTES PIRATAS COMO CORRALES TEMÁTICOS
  // -------------------------------------------------------------------------
  for (const corral of map.corrals) {
    const cabin = new THREE.Group();
    cabin.position.set(corral.centerX, 0, corral.centerZ);
    const gateRot = corral.gateSide === 'south' ? 0 : Math.PI;
    cabin.rotation.y = gateRot;

    const teamMat = tracker.trackMat(
      new THREE.MeshStandardMaterial({ color: corral.colorHex, roughness: 0.48 })
    );

    // Caseta de camarote naval al fondo del corral
    const booth = new THREE.Mesh(
      tracker.trackGeo(new THREE.BoxGeometry(corral.halfX * 1.75, 2.9, 3.0)),
      hullMat
    );
    booth.position.set(0, 1.45, -corral.halfZ + 1.5);
    booth.castShadow = true;
    booth.receiveShadow = true;
    cabin.add(booth);
    occludableMeshes.push(booth);

    // Toldo/techo de color del jugador
    const roof = new THREE.Mesh(
      tracker.trackGeo(new THREE.BoxGeometry(corral.halfX * 1.9, 0.45, 3.6)),
      teamMat
    );
    roof.position.set(0, 3.05, -corral.halfZ + 1.65);
    roof.castShadow = true;
    cabin.add(roof);

    // Ojos de buey de latón brillante + farol cálido
    for (const px of [-2.0, 2.0]) {
      const porthole = new THREE.Mesh(tracker.trackGeo(new THREE.TorusGeometry(0.45, 0.1, 6, 14)), trimGoldMat);
      porthole.position.set(px, 1.8, -corral.halfZ + 3.02);
      const glass = new THREE.Mesh(tracker.trackGeo(new THREE.CircleGeometry(0.38, 12)), glowWinMat);
      glass.position.set(px, 1.8, -corral.halfZ + 3.04);
      cabin.add(porthole, glass);
    }

    // Barandillas de cuerdas a los costados del corral
    for (const side of [-1, 1]) {
      const post = new THREE.Mesh(tracker.trackGeo(new THREE.CylinderGeometry(0.14, 0.16, 1.35, 8)), hullMat);
      post.position.set(side * (corral.halfX - 0.35), 0.68, corral.halfZ - 0.4);
      const ropeRail = new THREE.Mesh(
        tracker.trackGeo(new THREE.CylinderGeometry(0.08, 0.08, corral.halfZ * 1.6, 8)),
        ropeMat
      );
      ropeRail.rotation.x = Math.PI / 2;
      ropeRail.position.set(side * (corral.halfX - 0.35), 0.95, 0.3);
      cabin.add(post, ropeRail);
    }

    // Mástil y banderín pirata del color del participante
    const fPole = new THREE.Mesh(tracker.trackGeo(new THREE.CylinderGeometry(0.09, 0.11, 3.6, 8)), hullMat);
    fPole.position.set(0, 4.6, -corral.halfZ + 1.5);
    cabin.add(fPole);

    const fGeo = tracker.trackGeo(new THREE.PlaneGeometry(2.2, 1.1, 4, 1));
    fGeo.translate(1.1, 0, 0);
    const fMesh = new THREE.Mesh(
      fGeo,
      tracker.trackMat(new THREE.MeshStandardMaterial({ color: corral.colorHex, side: THREE.DoubleSide }))
    );
    fMesh.position.set(0, 5.8, -corral.halfZ + 1.5);
    cabin.add(fMesh);
    flagMeshes.push({ mesh: fMesh, phase: rng() * Math.PI * 2 });

    const badge = createCorralFlagSprite(corral, tracker);
    badge.position.set(0, 7.2, -corral.halfZ + 1.5);
    cabin.add(badge);

    group.add(cabin);
    group.add(createCorralDeliveryMarker(corral, tracker, 0.08));
  }

  // -------------------------------------------------------------------------
  // 6. ISLAS LEJANAS Y GAVIOTAS CIRCULANDO
  // -------------------------------------------------------------------------
  const sandMat = tracker.trackMat(new THREE.MeshStandardMaterial({ color: 0xf0d28b, roughness: 0.9 }));
  const palmMat = tracker.trackMat(new THREE.MeshStandardMaterial({ color: 0x2b8a44, roughness: 0.8 }));
  const islandCoords = [
    [-78, -58, 16],
    [82, -52, 19],
    [68, 66, 15],
    [-74, 62, 17],
  ];
  for (const [ix, iz, ir] of islandCoords) {
    const isl = new THREE.Group();
    isl.position.set(ix!, -3.6, iz!);
    const mound = new THREE.Mesh(
      tracker.trackGeo(new THREE.SphereGeometry(ir!, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.5)),
      sandMat
    );
    mound.scale.set(1, 0.35, 0.85);
    const hill = new THREE.Mesh(tracker.trackGeo(new THREE.ConeGeometry(ir! * 0.45, ir! * 0.55, 7)), palmMat);
    hill.position.set(0, ir! * 0.25, 0);
    isl.add(mound, hill);
    group.add(isl);
  }

  const gullMat = tracker.trackMat(new THREE.MeshBasicMaterial({ color: 0xffffff }));
  for (let i = 0; i < 6; i++) {
    const gull = new THREE.Group();
    const wL = new THREE.Mesh(tracker.trackGeo(new THREE.BoxGeometry(1.1, 0.1, 0.35)), gullMat);
    wL.position.x = -0.55;
    const wR = new THREE.Mesh(tracker.trackGeo(new THREE.BoxGeometry(1.1, 0.1, 0.35)), gullMat);
    wR.position.x = 0.55;
    gull.add(wL, wR);
    group.add(gull);
    seagulls.push({
      group: gull,
      radius: 26 + i * 5.5,
      height: 15 + (i % 3) * 3.2,
      speed: 0.35 + (i % 3) * 0.08,
      phase: i * 1.15,
    });
  }

  // -------------------------------------------------------------------------
  // 7. REMASTERIZACIÓN: TENTÁCULOS DEL KRAKEN Y ALETAS DE TIBURÓN EN EL OCÉANO
  // -------------------------------------------------------------------------
  const krakenMat = tracker.trackMat(new THREE.MeshStandardMaterial({ color: 0x9b2c6b, roughness: 0.45 }));
  const tentacles: { node: THREE.Group; baseY: number; phase: number }[] = [];
  const tentacleCoords = [
    [-halfX * 0.55, -(halfZ + 6.5)],
    [halfX * 0.45, -(halfZ + 7.2)],
    [-halfX * 0.35, halfZ + 6.8],
    [halfX * 0.52, halfZ + 6.4],
  ];
  tentacleCoords.forEach(([tx, tz], idx) => {
    const tGroup = new THREE.Group();
    tGroup.position.set(tx!, -3.2, tz!);
    const seg1 = new THREE.Mesh(tracker.trackGeo(new THREE.CylinderGeometry(0.65, 1.35, 6.8, 10)), krakenMat);
    seg1.position.y = 3.4;
    const tip = new THREE.Mesh(tracker.trackGeo(new THREE.ConeGeometry(0.65, 3.2, 10)), krakenMat);
    tip.position.set(0.6, 8.0, 0);
    tip.rotation.z = -0.35;
    tGroup.add(seg1, tip);
    group.add(tGroup);
    tentacles.push({ node: tGroup, baseY: -3.2, phase: idx * 1.55 });
  });

  const sharkMat = tracker.trackMat(new THREE.MeshStandardMaterial({ color: 0x52657a, roughness: 0.5 }));
  const sharks: { mesh: THREE.Mesh; radiusX: number; radiusZ: number; speed: number; phase: number }[] = [];
  for (let i = 0; i < 3; i++) {
    const fin = new THREE.Mesh(tracker.trackGeo(new THREE.ConeGeometry(0.95, 2.4, 4)), sharkMat);
    fin.scale.set(0.35, 1, 1);
    group.add(fin);
    sharks.push({ mesh: fin, radiusX: halfX + 12 + i * 6, radiusZ: halfZ + 11 + i * 5, speed: 0.32 + i * 0.06, phase: i * 2.1 });
  }

  const debugGroup = buildDebugCollidersGroup(map, tracker);
  group.add(debugGroup);

  return {
    group,
    windmillHub,
    occludableMeshes,
    debugGroup,
    updateVisuals(elapsed: number): void {
      oceanUniforms.uTime.value = elapsed;

      // Tentáculos del Kraken agitándose junto al galeón + tiburones patrullando
      for (const tn of tentacles) {
        tn.node.position.y = tn.baseY + Math.sin(elapsed * 2.2 + tn.phase) * 1.8;
        tn.node.rotation.z = Math.sin(elapsed * 3.1 + tn.phase) * 0.28;
      }
      for (const sh of sharks) {
        const a = elapsed * sh.speed + sh.phase;
        sh.mesh.position.set(Math.cos(a) * sh.radiusX, -2.5, Math.sin(a) * sh.radiusZ);
        sh.mesh.rotation.y = -a;
      }

      // Balanceo marino sutil en mástil y velas (sin marear la cámara)
      mastGroup.rotation.x = Math.sin(elapsed * 1.15) * 0.025;
      mastGroup.rotation.z = Math.cos(elapsed * 0.85) * 0.014;

      for (const f of flagMeshes) {
        f.mesh.rotation.y = Math.sin(elapsed * 5.2 + f.phase) * 0.28;
      }

      // Barriles rodando suavemente con el oleaje
      for (const rb of rollingBarrels) {
        const offset = Math.sin(elapsed * 1.15 + rb.phase) * rb.span;
        rb.mesh.position.z = rb.baseZ + offset;
        rb.mesh.rotation.x = offset * 1.8;
      }

      // Gaviotas planeando sobre el galeón
      for (const g of seagulls) {
        const a = elapsed * g.speed + g.phase;
        g.group.position.set(
          Math.cos(a) * g.radius,
          g.height + Math.sin(elapsed * 2.4 + g.phase) * 0.9,
          Math.sin(a) * (g.radius * 0.65)
        );
        g.group.rotation.y = -a;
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
