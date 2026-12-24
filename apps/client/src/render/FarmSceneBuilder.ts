import * as THREE from 'three';
import { createSeededRng } from '@chicken-heist/shared';
import { getScenarioDefinition, type FarmMapConfig } from '@chicken-heist/game-config';
import {
  getRiverCenterZ,
  getRiverHalfWidth,
  sampleBaseTerrainY,
  sampleBridgeDeckY,
} from '@chicken-heist/simulation';
import { createFarmMaterials, type FarmMaterialLibrary } from './materials.js';
import { buildScenarioDecorations } from './ScenarioEnvironmentBuilder.js';

export interface BuiltFarmScene {
  readonly group: THREE.Group;
  readonly windmillHub: THREE.Group;
  readonly occludableMeshes: THREE.Mesh[];
  readonly debugGroup: THREE.Group;
  updateVisuals(elapsed: number, windmillAngle: number, enableSway: boolean): void;
  setDebugCollidersVisible(visible: boolean): void;
  dispose(): void;
}

function createRoundedBoxGeometry(
  w: number,
  h: number,
  d: number,
  radius: number
): THREE.ExtrudeGeometry {
  const hw = w * 0.5 - radius;
  const hh = h * 0.5 - radius;
  const shape = new THREE.Shape();
  shape.moveTo(-hw, -hh - radius);
  shape.lineTo(hw, -hh - radius);
  shape.quadraticCurveTo(hw + radius, -hh - radius, hw + radius, -hh);
  shape.lineTo(hw + radius, hh);
  shape.quadraticCurveTo(hw + radius, hh + radius, hw, hh + radius);
  shape.lineTo(-hw, hh + radius);
  shape.quadraticCurveTo(-hw - radius, hh + radius, -hw - radius, hh);
  shape.lineTo(-hw - radius, -hh);
  shape.quadraticCurveTo(-hw - radius, -hh - radius, -hw, -hh - radius);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: Math.max(0.05, d - radius * 2),
    bevelEnabled: true,
    bevelThickness: radius,
    bevelSize: radius,
    bevelSegments: 3,
  });
  geo.center();
  return geo;
}

function fbm2D(x: number, z: number): number {
  return (
    Math.sin(x * 0.11 + z * 0.08) * 0.5 +
    Math.cos(x * 0.23 - z * 0.19) * 0.3 +
    Math.sin(x * 0.41 + z * 0.37) * 0.2
  );
}

export function buildFarmScene(map: FarmMapConfig): BuiltFarmScene {
  const group = new THREE.Group();
  group.name = 'LaGranjaWorld_v2';

  const rng = createSeededRng(20260425);
  const mats: FarmMaterialLibrary = createFarmMaterials();
  const geometries: THREE.BufferGeometry[] = [];
  const extraMaterials: THREE.Material[] = [];
  const occludableMeshes: THREE.Mesh[] = [];
  const swayingNodes: { node: THREE.Object3D; phase: number; amp: number }[] = [];
  const clouds: { mesh: THREE.Object3D; speed: number }[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geometries.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    extraMaterials.push(m);
    return m;
  };

  const castRecv = (m: THREE.Mesh, occludable = false): THREE.Mesh => {
    m.castShadow = true;
    m.receiveShadow = true;
    if (occludable) occludableMeshes.push(m);
    return m;
  };

  // Helper para saber si (x, z) cae sobre un camino principal de tierra
  const getDirtRoadWeight = (x: number, z: number): number => {
    const wobbleX = Math.sin(z * 0.16) * 0.65;
    const wobbleZ = Math.sin(x * 0.15) * 0.55;
    let w = 0;

    // Camino Norte-Sur principal que cruza el puente
    const dNS = Math.abs(x - wobbleX * 0.6);
    if (Math.abs(z) < 28.5 && dNS < 3.4) {
      w = Math.max(w, 1 - dNS / 3.4);
    }
    // Camino transversal Sur hacia corrales Rojo y Azul
    const dSouth = Math.abs(z - 19.5 - wobbleZ);
    if (Math.abs(x) < 20.5 && dSouth < 2.6) {
      w = Math.max(w, 1 - dSouth / 2.6);
    }
    // Camino transversal Norte hacia corrales Morado y Amarillo
    const dNorth = Math.abs(z + 19.5 - wobbleZ);
    if (Math.abs(x) < 20.5 && dNorth < 2.6) {
      w = Math.max(w, 1 - dNorth / 2.6);
    }
    // Sendero hacia el molino
    const dWind = Math.abs((z + 16.0) - (x - 10) * 0.42);
    if (x > 6 && x < 28 && dWind < 2.3) {
      w = Math.max(w, 1 - dWind / 2.3);
    }
    return Math.min(1, w * 1.35);
  };

  // =========================================================================
  // 1. TERRENO ORGÁNICO CON TEXTURE BLENDING Y VERTEX COLORS
  // =========================================================================
  const terrainSize = map.halfSize * 2 + 44;
  const terrainSegs = 120;
  const terrainGeo = trackGeo(
    new THREE.PlaneGeometry(terrainSize, terrainSize, terrainSegs, terrainSegs)
  );
  terrainGeo.rotateX(-Math.PI * 0.5);

  const posAttr = terrainGeo.attributes.position!;
  const colors = new Float32Array(posAttr.count * 3);
  const grassBright = new THREE.Color(map.isFrozen ? 0xf2f9ff : 0x78cf48);
  const grassRich = new THREE.Color(map.isFrozen ? 0xd9ecff : 0x57b33c);
  const grassWarm = new THREE.Color(map.isFrozen ? 0xffffff : 0x93d64d);
  const dirtWarm = new THREE.Color(map.isFrozen ? 0xc2d6e8 : 0xd9ae6c);
  const dirtEdge = new THREE.Color(map.isFrozen ? 0xb0c8de : 0xc49a5c);
  const sandBank = new THREE.Color(map.isFrozen ? 0xcfe8ff : 0xe5cb8e);
  const isFarmVisual =
    map.scenarioId === 'la-granja' ||
    map.scenarioId === 'granja-congelada' ||
    map.scenarioId === 'navidad-granja' ||
    map.scenarioId === 'granja-embrujada';

  const scenTheme = getScenarioDefinition(map.scenarioId);
  const tintGround = new THREE.Color(scenTheme.groundHex);
  const tintGroundDark = tintGround.clone().multiplyScalar(0.84);
  const tintPath = tintGround.clone().lerp(new THREE.Color(0xfff5e0), 0.25);
  const riverBed = new THREE.Color(scenTheme.riverHex).multiplyScalar(0.75);
  const tmpColor = new THREE.Color();

  for (let i = 0; i < posAttr.count; i++) {
    const x = posAttr.getX(i);
    const z = posAttr.getZ(i);
    const y = sampleBaseTerrainY(map, x, z);
    posAttr.setY(i, y);

    const n = fbm2D(x, z) * 0.5 + 0.5;
    if (isFarmVisual) {
      tmpColor.copy(grassRich).lerp(grassBright, n);
      if (n > 0.62) {
        tmpColor.lerp(grassWarm, (n - 0.62) * 1.4);
      }
      const roadW = getDirtRoadWeight(x, z);
      if (roadW > 0.02) {
        const roadShade = fbm2D(x * 1.7, z * 1.7) * 0.5 + 0.5;
        const roadCol = tmpColor.clone().copy(dirtEdge).lerp(dirtWarm, roadShade);
        tmpColor.lerp(roadCol, roadW * 0.88);
      }
    } else {
      // Escenario completamente distinto a La Granja: paleta pura del bioma (sin césped verde)
      tmpColor.copy(tintGroundDark).lerp(tintGround, n);
      const roadW = getDirtRoadWeight(x, z);
      if (roadW > 0.02) {
        tmpColor.lerp(tintPath, roadW * 0.55);
      }
    }

    // Orillas naturales y lecho del río
    const riverZ = getRiverCenterZ(map, x);
    const localHalfW = getRiverHalfWidth(map, x);
    const distRiver = Math.abs(z - riverZ);
    if (distRiver < localHalfW + 2.4 && isFarmVisual) {
      const bankT = Math.max(0, 1 - distRiver / (localHalfW + 2.4));
      tmpColor.lerp(sandBank, Math.min(1, bankT * 1.25));
    }
    if (distRiver < localHalfW - 0.25) {
      tmpColor.lerp(riverBed, 0.82);
    } else if (map.scenarioId === 'granja-embrujada') {
      tmpColor.lerp(tintGround, 0.72);
    }

    colors[i * 3] = tmpColor.r;
    colors[i * 3 + 1] = tmpColor.g;
    colors[i * 3 + 2] = tmpColor.b;
  }

  terrainGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  terrainGeo.computeVertexNormals();

  // Cargar textura hand-painted de césped ÚNICAMENTE para La Granja
  const texLoader = new THREE.TextureLoader();
  const handPaintedGrass = texLoader.load('/textures/grass_handpainted.jpg');
  handPaintedGrass.wrapS = THREE.RepeatWrapping;
  handPaintedGrass.wrapT = THREE.RepeatWrapping;
  handPaintedGrass.repeat.set(14, 14);
  handPaintedGrass.colorSpace = THREE.SRGBColorSpace;
  handPaintedGrass.anisotropy = 4;

  const terrainMat = trackMat(
    new THREE.MeshToonMaterial({
      map: map.scenarioId === 'la-granja' ? handPaintedGrass : undefined,
      vertexColors: true,
      gradientMap: mats.toonGradient,
    })
  );
  const terrainMesh = new THREE.Mesh(terrainGeo, terrainMat);
  terrainMesh.receiveShadow = true;
  group.add(terrainMesh);

  // =========================================================================
  // 2. RÍO CURVO ORGÁNICO CON SHADER, NENÚFARES, ROCAS Y VEGETACIÓN DE ORILLA
  // =========================================================================
  const riverLenX = map.halfSize * 2 + 44;
  const riverSegX = 96;
  const riverSegZ = 10;
  const riverGeo = trackGeo(new THREE.PlaneGeometry(riverLenX, 1, riverSegX, riverSegZ));
  riverGeo.rotateX(-Math.PI * 0.5);
  const rPos = riverGeo.attributes.position!;
  for (let i = 0; i < rPos.count; i++) {
    const x = rPos.getX(i);
    const normZ = rPos.getZ(i); // [-0.5, 0.5]
    const centerZ = getRiverCenterZ(map, x);
    const halfW = getRiverHalfWidth(map, x) + 0.75;
    rPos.setZ(i, centerZ + normZ * halfW * 2);
    rPos.setY(i, map.river.waterSurfaceY);
  }
  riverGeo.computeVertexNormals();
  const isLava = map.scenarioId === 'el-volcan';
  const isAlien = map.scenarioId === 'invasion-extraterrestre';
  const riverMat =
    map.scenarioId === 'la-granja'
      ? mats.waterShader
      : trackMat(
          new THREE.MeshToonMaterial({
            color: scenTheme.riverHex,
            emissive: isLava ? 0xff4500 : isAlien ? 0x7b2cbf : 0x000000,
            emissiveIntensity: isLava ? 0.72 : isAlien ? 0.45 : 0,
            transparent: !isLava && map.scenarioId !== 'reino-dulces',
            opacity: map.isFrozen ? 0.9 : 0.88,
            gradientMap: mats.toonGradient,
          })
        );
  const riverMesh = new THREE.Mesh(riverGeo, riverMat);
  group.add(riverMesh);

  // Mini cascadas orgánicas con racimos de burbujas espumosas en el río
  const cascadeFoamMat = trackMat(
    new THREE.MeshBasicMaterial({ color: 0xf7fdff, transparent: true, opacity: 0.78 })
  );
  const bubbleGeo = trackGeo(new THREE.SphereGeometry(0.45, 8, 6));
  const cascadeMatrices: THREE.Matrix4[] = [];
  const cascDummy = new THREE.Object3D();
  for (const cx of [-24, -12, 13, 25]) {
    const cz = getRiverCenterZ(map, cx);
    const hw = getRiverHalfWidth(map, cx);
    for (let bIdx = 0; bIdx < 9; bIdx++) {
      const frac = -0.82 + (bIdx / 8) * 1.64;
      cascDummy.position.set(
        cx + Math.sin(bIdx * 1.9) * 0.45,
        map.river.waterSurfaceY + 0.03,
        cz + frac * hw
      );
      const s = 0.65 + (bIdx % 3) * 0.28;
      cascDummy.scale.set(s * 1.1, 0.25, s * 1.3);
      cascDummy.updateMatrix();
      cascadeMatrices.push(cascDummy.matrix.clone());
    }
  }
  const cascadeInst = new THREE.InstancedMesh(bubbleGeo, cascadeFoamMat, cascadeMatrices.length);
  cascadeMatrices.forEach((m, idx) => cascadeInst.setMatrixAt(idx, m));
  group.add(cascadeInst);

  // Piedras redondeadas densas bordeando ambas orillas del río (instanciadas en 1 draw call)
  const bankRockMatrices: THREE.Matrix4[] = [];
  const bankDummy = new THREE.Object3D();
  for (let rx = -map.halfSize - 10; rx <= map.halfSize + 10; rx += 2.3) {
    if (Math.abs(rx) < 4.5) continue;
    const cz = getRiverCenterZ(map, rx);
    const hw = getRiverHalfWidth(map, rx);
    for (const side of [-1, 1]) {
      const rz = cz + side * (hw + 0.35 + (rng() - 0.5) * 0.65);
      const ry = sampleBaseTerrainY(map, rx, rz);
      bankDummy.position.set(rx + (rng() - 0.5) * 0.6, ry + 0.16, rz);
      bankDummy.rotation.set(0, rng() * Math.PI * 2, 0);
      const s = 0.52 + rng() * 0.48;
      bankDummy.scale.set(s * 1.15, s * 0.65, s);
      bankDummy.updateMatrix();
      bankRockMatrices.push(bankDummy.matrix.clone());
    }
  }
  const bankRocksInst = new THREE.InstancedMesh(
    trackGeo(new THREE.IcosahedronGeometry(0.65, 1)),
    mats.stone,
    bankRockMatrices.length
  );
  bankRocksInst.receiveShadow = true;
  bankRockMatrices.forEach((m, idx) => bankRocksInst.setMatrixAt(idx, m));
  group.add(bankRocksInst);

  // Nenúfares con flores acuáticas flotando sobre el río
  const lilyPadGeo = trackGeo(new THREE.CylinderGeometry(0.62, 0.62, 0.05, 14, 1, false, 0.2, Math.PI * 1.85));
  const lilyPadMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x3ea84b, roughness: 0.65 }));
  const lilyFlowerMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xff9ec4, roughness: 0.5 }));
  const lilyCenterMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xffe066, roughness: 0.45 }));
  const lilyPetalGeo = trackGeo(new THREE.ConeGeometry(0.14, 0.24, 6));

  const lilyPositions = [-28, -22, -14, -9.5, 10.5, 17, 24, 30];
  for (let idx = 0; idx < lilyPositions.length; idx++) {
    const lx = lilyPositions[idx]!;
    const lz = getRiverCenterZ(map, lx) + (idx % 2 === 0 ? 1.4 : -1.5);
    const padGroup = new THREE.Group();
    padGroup.position.set(lx, map.river.waterSurfaceY + 0.04, lz);
    padGroup.rotation.y = rng() * Math.PI * 2;
    const pad = new THREE.Mesh(lilyPadGeo, lilyPadMat);
    pad.scale.setScalar(0.75 + rng() * 0.45);
    padGroup.add(pad);

    if (idx % 2 === 0) {
      for (let p = 0; p < 5; p++) {
        const petal = new THREE.Mesh(lilyPetalGeo, lilyFlowerMat);
        const a = (p / 5) * Math.PI * 2;
        petal.position.set(Math.cos(a) * 0.14, 0.1, Math.sin(a) * 0.14);
        petal.rotation.z = -Math.cos(a) * 0.45;
        petal.rotation.x = Math.sin(a) * 0.45;
        padGroup.add(petal);
      }
      const center = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.1, 8, 8)), lilyCenterMat);
      center.position.y = 0.14;
      padGroup.add(center);
    }
    group.add(padGroup);
    swayingNodes.push({ node: padGroup, phase: lx * 0.4, amp: 0.04 });
  }

  // =========================================================================
  // 3. PUENTE DE MADERA ARQUEADO CON BARANDILLAS CURVAS, CUERDAS Y CLAVOS
  // =========================================================================
  const bridgeGroup = new THREE.Group();
  group.add(bridgeGroup);
  const b = map.bridge;
  const plankCount = 24;
  const plankGeo = trackGeo(
    createRoundedBoxGeometry(b.widthX - 0.35, 0.24, b.lengthZ / plankCount - 0.05, 0.06)
  );
  const nailGeo = trackGeo(new THREE.CylinderGeometry(0.045, 0.045, 0.04, 6));

  // Clavos decorativos instanciados (1 draw call en vez de 24)
  const nailMatrices: THREE.Matrix4[] = [];
  const nailDummy = new THREE.Object3D();

  for (let i = 0; i < plankCount; i++) {
    const z = b.centerZ - b.lengthZ * 0.5 + ((i + 0.5) * b.lengthZ) / plankCount;
    const deckY = sampleBridgeDeckY(map, b.centerX, z) ?? b.deckHeight;
    const yNext = sampleBridgeDeckY(map, b.centerX, z + 0.25) ?? deckY;
    const yPrev = sampleBridgeDeckY(map, b.centerX, z - 0.25) ?? deckY;
    const pitch = Math.atan2(yNext - yPrev, 0.5);

    const plank = castRecv(
      new THREE.Mesh(plankGeo, i % 3 === 0 ? mats.woodWarm : mats.woodPlank)
    );
    plank.position.set(b.centerX, deckY - 0.12, z);
    plank.rotation.x = -pitch;
    bridgeGroup.add(plank);

    if (i % 2 === 0) {
      for (const nx of [-b.widthX * 0.4, b.widthX * 0.4]) {
        nailDummy.position.set(b.centerX + nx, deckY + 0.01, z);
        nailDummy.updateMatrix();
        nailMatrices.push(nailDummy.matrix.clone());
      }
    }
  }
  const nailsInst = new THREE.InstancedMesh(nailGeo, mats.metal, nailMatrices.length);
  nailMatrices.forEach((m, idx) => nailsInst.setMatrixAt(idx, m));
  bridgeGroup.add(nailsInst);

  // Postes redondeados, barandillas arqueadas (TubeGeometry) y cuerdas
  const bridgePostGeo = trackGeo(new THREE.CylinderGeometry(0.16, 0.2, 1.5, 10));
  const bridgeCapGeo = trackGeo(new THREE.SphereGeometry(0.2, 10, 8));
  const ropeRingGeo = trackGeo(new THREE.TorusGeometry(0.2, 0.05, 6, 12));

  for (const side of [-1, 1]) {
    const rx = b.centerX + side * (b.widthX * 0.5 - 0.18);
    const topCurvePts: THREE.Vector3[] = [];
    const midCurvePts: THREE.Vector3[] = [];

    const posts = 6;
    for (let i = 0; i <= posts; i++) {
      const pz = b.centerZ - b.lengthZ * 0.48 + (i * b.lengthZ * 0.96) / posts;
      const py = sampleBridgeDeckY(map, b.centerX, pz) ?? b.deckHeight;

      const post = castRecv(new THREE.Mesh(bridgePostGeo, mats.woodDark));
      post.position.set(rx, py + 0.55, pz);
      bridgeGroup.add(post);

      const cap = castRecv(new THREE.Mesh(bridgeCapGeo, mats.woodWarm));
      cap.position.set(rx, py + 1.32, pz);
      bridgeGroup.add(cap);

      // Amarre de cuerda en postes principales
      const ropeTie = new THREE.Mesh(ropeRingGeo, mats.rope);
      ropeTie.rotation.x = Math.PI * 0.5;
      ropeTie.position.set(rx, py + 1.05, pz);
      bridgeGroup.add(ropeTie);

      topCurvePts.push(new THREE.Vector3(rx, py + 1.08, pz));
      midCurvePts.push(new THREE.Vector3(rx, py + 0.58, pz));
    }

    const topCurve = new THREE.CatmullRomCurve3(topCurvePts);
    const midCurve = new THREE.CatmullRomCurve3(midCurvePts);
    const topRail = castRecv(
      new THREE.Mesh(trackGeo(new THREE.TubeGeometry(topCurve, 24, 0.11, 8, false)), mats.woodPlank)
    );
    const midRail = castRecv(
      new THREE.Mesh(trackGeo(new THREE.TubeGeometry(midCurve, 24, 0.08, 8, false)), mats.rope)
    );
    bridgeGroup.add(topRail, midRail);

    // Vigas inferiores arqueadas del puente
    const beamPts = topCurvePts.map((pt) => new THREE.Vector3(pt.x - side * 0.25, pt.y - 1.35, pt.z));
    const beam = castRecv(
      new THREE.Mesh(
        trackGeo(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(beamPts), 20, 0.2, 8, false)),
        mats.woodDark
      )
    );
    bridgeGroup.add(beam);
  }

  // Pilares de madera en el río
  const pillarGeo = trackGeo(new THREE.CylinderGeometry(0.32, 0.4, 2.5, 10));
  for (const sx of [-b.widthX * 0.36, b.widthX * 0.36]) {
    for (const sz of [-2.4, 2.4]) {
      const pillar = castRecv(new THREE.Mesh(pillarGeo, mats.woodDark));
      pillar.position.set(b.centerX + sx, 0.1, b.centerZ + sz);
      bridgeGroup.add(pillar);
    }
  }

  // =========================================================================
  // 4. GRANERO ROJO DETALLADO (NORTE-CENTRO)
  // =========================================================================
  const barnGroup = new THREE.Group();
  barnGroup.position.set(map.barn.x, 0, map.barn.z);
  group.add(barnGroup);

  const barnBody = castRecv(
    new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(map.barn.widthX, map.barn.wallHeight, map.barn.depthZ)),
      mats.barnRed
    ),
    true
  );
  barnBody.position.y = map.barn.wallHeight * 0.5;
  barnGroup.add(barnBody);

  // Zócalo de piedra alrededor del granero
  const barnBase = castRecv(
    new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(map.barn.widthX + 0.4, 0.7, map.barn.depthZ + 0.4)),
      mats.cobblestone
    )
  );
  barnBase.position.y = 0.35;
  barnGroup.add(barnBase);

  // Techo gambrel con textura de tejas y aleros
  const roofShape = new THREE.Shape();
  const rw = map.barn.widthX * 0.58;
  roofShape.moveTo(-rw, 0);
  roofShape.lineTo(-rw * 0.68, 2.75);
  roofShape.lineTo(0, 4.35);
  roofShape.lineTo(rw * 0.68, 2.75);
  roofShape.lineTo(rw, 0);
  roofShape.closePath();

  const roofGeo = trackGeo(
    new THREE.ExtrudeGeometry(roofShape, {
      depth: map.barn.depthZ + 1.5,
      bevelEnabled: true,
      bevelThickness: 0.15,
      bevelSize: 0.12,
      bevelSegments: 2,
    })
  );
  roofGeo.translate(0, map.barn.wallHeight - 0.15, -(map.barn.depthZ + 1.5) * 0.5);
  barnGroup.add(castRecv(new THREE.Mesh(roofGeo, mats.barnRoof), true));

  // Columnas blancas en las 4 esquinas
  const cornerTrimGeo = trackGeo(new THREE.BoxGeometry(0.42, map.barn.wallHeight + 0.1, 0.42));
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const trim = castRecv(new THREE.Mesh(cornerTrimGeo, mats.barnTrim));
      trim.position.set(sx * (map.barn.widthX * 0.5 + 0.04), map.barn.wallHeight * 0.5, sz * (map.barn.depthZ * 0.5 + 0.04));
      barnGroup.add(trim);
    }
  }

  // Puertas dobles con crucetas blancas en X
  const frontZ = map.barn.depthZ * 0.5 + 0.06;
  const doorOuter = castRecv(new THREE.Mesh(trackGeo(new THREE.BoxGeometry(4.8, 4.0, 0.24)), mats.barnTrim));
  doorOuter.position.set(0, 2.1, frontZ);
  barnGroup.add(doorOuter);

  const doorPanel = castRecv(new THREE.Mesh(trackGeo(new THREE.BoxGeometry(4.2, 3.55, 0.26)), mats.barnRed));
  doorPanel.position.set(0, 2.05, frontZ + 0.04);
  barnGroup.add(doorPanel);

  // Refuerzos en X de las puertas
  const braceGeo = trackGeo(new THREE.BoxGeometry(0.18, 3.6, 0.08));
  for (const side of [-1.05, 1.05]) {
    for (const ang of [0.46, -0.46]) {
      const brace = new THREE.Mesh(braceGeo, mats.barnTrim);
      brace.position.set(side, 2.05, frontZ + 0.19);
      brace.rotation.z = ang;
      barnGroup.add(brace);
    }
  }

  // Ventana superior del pajar + viga saliente
  const loftFrame = castRecv(new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.3, 1.9, 0.24)), mats.barnTrim));
  loftFrame.position.set(0, 5.15, frontZ);
  barnGroup.add(loftFrame);
  const loftDark = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(1.8, 1.4, 0.26)),
    trackMat(new THREE.MeshStandardMaterial({ color: 0x352216, roughness: 0.9 }))
  );
  loftDark.position.set(0, 5.15, frontZ + 0.04);
  barnGroup.add(loftDark);

  const hoistBeam = castRecv(new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.32, 0.32, 2.2)), mats.woodDark));
  hoistBeam.position.set(0, 8.9, frontZ + 0.6);
  barnGroup.add(hoistBeam);

  // Cúpula con veleta
  const cupola = castRecv(new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.1, 1.6, 2.1)), mats.barnTrim));
  cupola.position.set(0, map.barn.wallHeight + 4.4, 0);
  barnGroup.add(cupola);
  const cupolaRoof = castRecv(new THREE.Mesh(trackGeo(new THREE.ConeGeometry(1.75, 1.4, 4)), mats.barnRoof));
  cupolaRoof.rotation.y = Math.PI * 0.25;
  cupolaRoof.position.set(0, map.barn.wallHeight + 5.85, 0);
  barnGroup.add(cupolaRoof);

  // =========================================================================
  // 5. MOLINO DE VIENTO CON BASE DE PIEDRA Y ASPAS DE CELOSÍA
  // =========================================================================
  const wm = map.windmill;
  const wmY = sampleBaseTerrainY(map, wm.x, wm.z);
  const windmillGroup = new THREE.Group();
  windmillGroup.position.set(wm.x, wmY, wm.z);
  group.add(windmillGroup);

  const stoneBase = castRecv(
    new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(wm.baseRadius * 0.86, wm.baseRadius * 1.06, 3.6, 14)),
      mats.cobblestone
    ),
    true
  );
  stoneBase.position.y = 1.8;
  windmillGroup.add(stoneBase);

  const plasterMat = trackMat(
    new THREE.MeshToonMaterial({ color: 0xfff5e0, gradientMap: mats.toonGradient })
  );
  const upperTower = castRecv(
    new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(wm.baseRadius * 0.54, wm.baseRadius * 0.85, wm.towerHeight - 3.2, 14)),
      plasterMat
    ),
    true
  );
  upperTower.position.y = 3.4 + (wm.towerHeight - 3.2) * 0.5;
  windmillGroup.add(upperTower);

  // Anillo de madera decorativo y ventanas
  const wmRing = castRecv(
    new THREE.Mesh(trackGeo(new THREE.TorusGeometry(wm.baseRadius * 0.86, 0.16, 8, 18)), mats.woodDark)
  );
  wmRing.rotation.x = Math.PI * 0.5;
  wmRing.position.y = 3.6;
  windmillGroup.add(wmRing);

  const wmRoof = castRecv(
    new THREE.Mesh(trackGeo(new THREE.ConeGeometry(wm.baseRadius * 0.72, 3.1, 14)), mats.barnRoof),
    true
  );
  wmRoof.position.y = wm.towerHeight + 1.5;
  windmillGroup.add(wmRoof);

  const wmDoor = castRecv(new THREE.Mesh(trackGeo(createRoundedBoxGeometry(1.5, 2.4, 0.45, 0.15)), mats.woodDark));
  wmDoor.position.set(-wm.baseRadius * 0.9, 1.25, 0);
  wmDoor.rotation.y = Math.PI * 0.5;
  windmillGroup.add(wmDoor);

  // Ventana iluminada cálida
  const winGlowMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xffe49c, emissive: 0xffb84d, emissiveIntensity: 0.35 })
  );
  const wmWin = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.9, 1.1, 0.3)), winGlowMat);
  wmWin.position.set(-wm.baseRadius * 0.72, 6.4, 0);
  wmWin.rotation.y = Math.PI * 0.5;
  windmillGroup.add(wmWin);

  const windmillHub = new THREE.Group();
  windmillHub.position.set(-wm.baseRadius * 0.62, wm.towerHeight - 1.0, 0);
  windmillHub.rotation.y = -Math.PI * 0.5;
  windmillGroup.add(windmillHub);

  const hubCap = castRecv(new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.48, 0.55, 0.95, 12)), mats.woodDark));
  hubCap.rotation.x = Math.PI * 0.5;
  windmillHub.add(hubCap);

  const sailMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xfff8e6, roughness: 0.74 }));
  const armGeo = trackGeo(new THREE.BoxGeometry(0.24, 5.6, 0.18));
  const sailGeo = trackGeo(new THREE.BoxGeometry(1.5, 4.1, 0.08));
  const ribGeo = trackGeo(new THREE.BoxGeometry(1.58, 0.1, 0.12));

  for (let i = 0; i < 4; i++) {
    const bladePivot = new THREE.Group();
    bladePivot.rotation.z = (i * Math.PI) / 2;
    windmillHub.add(bladePivot);

    const arm = castRecv(new THREE.Mesh(armGeo, mats.woodDark));
    arm.position.set(0, 2.8, 0.25);
    bladePivot.add(arm);

    const sail = castRecv(new THREE.Mesh(sailGeo, sailMat));
    sail.position.set(0.76, 3.2, 0.28);
    bladePivot.add(sail);

    for (let r = 0; r < 4; r++) {
      const rib = new THREE.Mesh(ribGeo, mats.woodDark);
      rib.position.set(0.76, 1.6 + r * 1.1, 0.32);
      bladePivot.add(rib);
    }
  }

  // =========================================================================
  // 6. CUATRO GALLINEROS Y CORRALES CARTOON (ROJO, AZUL, MORADO, AMARILLO)
  // =========================================================================
  const fencePostGeo = trackGeo(createRoundedBoxGeometry(0.28, 1.45, 0.28, 0.05));
  const fenceCapGeo = trackGeo(new THREE.SphereGeometry(0.2, 10, 8));
  const emblemBodyGeo = trackGeo(new THREE.SphereGeometry(0.26, 10, 8));
  const emblemCombGeo = trackGeo(new THREE.SphereGeometry(0.09, 6, 6));
  const corralPostMatrices: THREE.Matrix4[] = [];
  const corralDummy = new THREE.Object3D();

  for (const corral of map.corrals) {
    const corralGroup = new THREE.Group();
    group.add(corralGroup);

    const accentMat = trackMat(
      new THREE.MeshToonMaterial({ color: corral.colorHex, gradientMap: mats.toonGradient })
    );
    const roofShingleMat = trackMat(
      new THREE.MeshToonMaterial({
        map: mats.shingleTexture,
        color: corral.colorHex,
        gradientMap: mats.toonGradient,
      })
    );

    // Zona de entrega iluminada suavemente en el suelo
    const floorMark = new THREE.Mesh(
      trackGeo(new THREE.RingGeometry(2.6, 3.25, 28)),
      trackMat(
        new THREE.MeshBasicMaterial({
          color: corral.colorHex,
          transparent: true,
          opacity: 0.42,
          side: THREE.DoubleSide,
          depthWrite: false,
        })
      )
    );
    floorMark.rotation.x = -Math.PI * 0.5;
    floorMark.position.set(
      corral.centerX + (corral.gateSide === 'east' ? 1.0 : -1.0),
      sampleBaseTerrainY(map, corral.centerX, corral.centerZ) + 0.04,
      corral.centerZ
    );
    corralGroup.add(floorMark);

    const buildFenceSegment = (x1: number, z1: number, x2: number, z2: number): void => {
      const length = Math.hypot(x2 - x1, z2 - z1);
      const midX = (x1 + x2) * 0.5;
      const midZ = (z1 + z2) * 0.5;
      const angle = Math.atan2(x2 - x1, z2 - z1);
      const y = sampleBaseTerrainY(map, midX, midZ);

      const railG = trackGeo(new THREE.BoxGeometry(0.15, 0.2, length));
      for (const ry of [0.46, 0.98]) {
        const rail = castRecv(new THREE.Mesh(railG, mats.woodPlank));
        rail.position.set(midX, y + ry, midZ);
        rail.rotation.y = angle;
        corralGroup.add(rail);
      }

      const posts = Math.max(2, Math.round(length / 2.5));
      for (let i = 0; i <= posts; i++) {
        const t = i / posts;
        const px = x1 + (x2 - x1) * t;
        const pz = z1 + (z2 - z1) * t;
        const py = sampleBaseTerrainY(map, px, pz);
        corralDummy.position.set(px, py + 0.72, pz);
        corralDummy.rotation.set(0, 0, 0);
        corralDummy.updateMatrix();
        corralPostMatrices.push(corralDummy.matrix.clone());

        if (i === 0 || i === posts) {
          const cap = castRecv(new THREE.Mesh(fenceCapGeo, accentMat));
          cap.position.set(px, py + 1.54, pz);
          corralGroup.add(cap);
        }
      }
    };

    const minX = corral.centerX - corral.halfX;
    const maxX = corral.centerX + corral.halfX;
    const minZ = corral.centerZ - corral.halfZ;
    const maxZ = corral.centerZ + corral.halfZ;

    if (corral.gateSide !== 'north') buildFenceSegment(minX, minZ, maxX, minZ);
    if (corral.gateSide !== 'south') buildFenceSegment(minX, maxZ, maxX, maxZ);
    if (corral.gateSide !== 'west') buildFenceSegment(minX, minZ, minX, maxZ);
    if (corral.gateSide !== 'east') buildFenceSegment(maxX, minZ, maxX, maxZ);

    // Gallinero 3D elaborado con tejas, marco de color, paja interior y emblema 3D de gallina
    const coopOffsetX = corral.gateSide === 'east' ? -corral.halfX + 2.1 : corral.halfX - 2.1;
    const coopOffsetZ = corral.centerZ > 0 ? corral.halfZ - 2.0 : -corral.halfZ + 2.0;
    const cx = corral.centerX + coopOffsetX;
    const cz = corral.centerZ + coopOffsetZ;
    const cy = sampleBaseTerrainY(map, cx, cz);

    const coopGroup = new THREE.Group();
    coopGroup.position.set(cx, cy, cz);
    coopGroup.scale.setScalar(1.34);
    coopGroup.rotation.y = corral.gateSide === 'east' ? Math.PI * 0.5 : -Math.PI * 0.5;
    corralGroup.add(coopGroup);

    // Sombra de contacto
    const contactShadow = new THREE.Mesh(
      trackGeo(new THREE.CircleGeometry(2.15, 18)),
      trackMat(new THREE.MeshBasicMaterial({ color: 0x162412, transparent: true, opacity: 0.25, depthWrite: false }))
    );
    contactShadow.rotation.x = -Math.PI * 0.5;
    contactShadow.position.y = 0.03;
    coopGroup.add(contactShadow);

    // Cuerpo principal de madera con esquinas de color
    const coopBody = castRecv(
      new THREE.Mesh(trackGeo(createRoundedBoxGeometry(2.8, 2.05, 2.4, 0.12)), mats.woodPlank),
      true
    );
    coopBody.position.y = 1.05;
    coopGroup.add(coopBody);

    // Marcos de color en fachada
    const trimFrame = castRecv(
      new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.92, 0.22, 2.52)), accentMat)
    );
    trimFrame.position.y = 2.05;
    coopGroup.add(trimFrame);

    // Tejado a dos aguas con textura de tejas del color del corral
    const cRoofShape = new THREE.Shape();
    cRoofShape.moveTo(-1.85, 0);
    cRoofShape.lineTo(0, 1.45);
    cRoofShape.lineTo(1.85, 0);
    cRoofShape.closePath();
    const cRoofGeo = trackGeo(
      new THREE.ExtrudeGeometry(cRoofShape, {
        depth: 2.95,
        bevelEnabled: true,
        bevelThickness: 0.1,
        bevelSize: 0.08,
        bevelSegments: 2,
      })
    );
    cRoofGeo.translate(0, 2.05, -1.48);
    coopGroup.add(castRecv(new THREE.Mesh(cRoofGeo, roofShingleMat), true));

    // Entrada oscura del gallinero con marco y cama de paja saliendo
    const doorHole = new THREE.Mesh(
      trackGeo(createRoundedBoxGeometry(1.1, 1.25, 0.2, 0.25)),
      trackMat(new THREE.MeshStandardMaterial({ color: 0x26180f, roughness: 0.95 }))
    );
    doorHole.position.set(0, 0.68, 1.18);
    coopGroup.add(doorHole);

    const strawBed = castRecv(
      new THREE.Mesh(trackGeo(createRoundedBoxGeometry(1.3, 0.22, 0.7, 0.08)), mats.hay)
    );
    strawBed.position.set(0, 0.12, 1.32);
    coopGroup.add(strawBed);

    // Emblema 3D de gallina sobre el gablete frontal
    const emblemGroup = new THREE.Group();
    emblemGroup.position.set(0, 2.75, 1.56);
    const eMedallion = castRecv(new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.46, 0.46, 0.12, 16)), mats.barnTrim));
    eMedallion.rotation.x = Math.PI * 0.5;
    emblemGroup.add(eMedallion);
    const eChicken = new THREE.Mesh(emblemBodyGeo, mats.barnTrim);
    eChicken.scale.set(0.9, 0.9, 0.45);
    eChicken.position.z = 0.08;
    emblemGroup.add(eChicken);
    const eComb = new THREE.Mesh(emblemCombGeo, accentMat);
    eComb.position.set(0, 0.24, 0.1);
    emblemGroup.add(eComb);
    coopGroup.add(emblemGroup);

    // Banderín alto ondeante
    const pole = castRecv(new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.06, 0.08, 4.1, 8)), mats.woodDark));
    pole.position.set(1.65, 2.05, 0.4);
    coopGroup.add(pole);
    const banner = castRecv(new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.35, 0.72, 0.08)), accentMat));
    banner.position.set(2.3, 3.55, 0.4);
    coopGroup.add(banner);
    swayingNodes.push({ node: banner, phase: cx * 0.25, amp: 0.14 });
  }

  // Instanciar todos los postes de los 4 corrales en 1 solo draw call
  if (corralPostMatrices.length > 0) {
    const corralPostsInst = new THREE.InstancedMesh(
      fencePostGeo,
      mats.woodDark,
      corralPostMatrices.length
    );
    corralPostsInst.castShadow = true;
    corralPostsInst.receiveShadow = true;
    corralPostMatrices.forEach((m, idx) => corralPostsInst.setMatrixAt(idx, m));
    group.add(corralPostsInst);
  }

  // =========================================================================
  // 7. CERCA PERIMETRAL INSTANCIADA (REDUCE ~160 DRAW CALLS A SOLO 2!)
  // =========================================================================
  const perim = map.halfSize + 0.5;
  const perimPostMatrices: THREE.Matrix4[] = [];
  const perimRailMatrices: THREE.Matrix4[] = [];
  const dummy = new THREE.Object3D();

  const collectPerimWall = (isX: boolean, fixedCoord: number): void => {
    for (let d = -perim; d < perim; d += 4) {
      const px = isX ? d : fixedCoord;
      const pz = isX ? fixedCoord : d;
      const y = sampleBaseTerrainY(map, px, pz);
      dummy.position.set(px, y + 0.75, pz);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      perimPostMatrices.push(dummy.matrix.clone());

      const mx = isX ? d + 2 : fixedCoord;
      const mz = isX ? fixedCoord : d + 2;
      const my = sampleBaseTerrainY(map, mx, mz);
      for (const ry of [0.5, 1.0]) {
        dummy.position.set(mx, my + ry, mz);
        dummy.rotation.set(0, isX ? 0 : Math.PI * 0.5, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        perimRailMatrices.push(dummy.matrix.clone());
      }
    }
  };
  collectPerimWall(true, -perim);
  collectPerimWall(true, perim);
  collectPerimWall(false, -perim);
  collectPerimWall(false, perim);

  const perimPostsInst = new THREE.InstancedMesh(
    trackGeo(createRoundedBoxGeometry(0.32, 1.55, 0.32, 0.05)),
    mats.woodDark,
    perimPostMatrices.length
  );
  perimPostsInst.castShadow = true;
  perimPostsInst.receiveShadow = true;
  perimPostMatrices.forEach((m, i) => perimPostsInst.setMatrixAt(i, m));
  group.add(perimPostsInst);

  const perimRailsInst = new THREE.InstancedMesh(
    trackGeo(new THREE.BoxGeometry(4.05, 0.18, 0.14)),
    mats.woodPlank,
    perimRailMatrices.length
  );
  perimRailsInst.castShadow = true;
  perimRailsInst.receiveShadow = true;
  perimRailMatrices.forEach((m, i) => perimRailsInst.setMatrixAt(i, m));
  group.add(perimRailsInst);

  // =========================================================================
  // 8. CULTIVOS ESCULPIDOS (MAÍZ CON HOJAS CURVAS, CALABAZAS CON SURCOS,
  //    ZANAHORIAS, TOMATES, LECHUGAS Y TRIGO DORADO)
  // =========================================================================
  const soilMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x6b4528, roughness: 0.95 }));
  const furrowGeo = trackGeo(new THREE.CylinderGeometry(0.28, 0.34, 1, 8));
  furrowGeo.rotateZ(Math.PI * 0.5);

  const leafShape = new THREE.Shape();
  leafShape.moveTo(0, 0);
  leafShape.quadraticCurveTo(0.25, 0.35, 0.55, 0.15);
  leafShape.quadraticCurveTo(0.25, 0.15, 0, -0.08);
  const curvedLeafGeo = trackGeo(new THREE.ShapeGeometry(leafShape, 5));
  const stalkGeo = trackGeo(new THREE.CylinderGeometry(0.06, 0.1, 2.0, 7));
  const cobGeo = trackGeo(new THREE.CapsuleGeometry(0.11, 0.24, 5, 8));
  const pumpkinLobeGeo = trackGeo(new THREE.SphereGeometry(0.34, 10, 8));
  const stemGeo = trackGeo(new THREE.CylinderGeometry(0.04, 0.07, 0.25, 6));
  const carrotBodyGeo = trackGeo(new THREE.ConeGeometry(0.14, 0.34, 8));
  const frondGeo = trackGeo(new THREE.ConeGeometry(0.18, 0.48, 6));

  for (const crop of isFarmVisual ? map.crops : []) {
    const cy = sampleBaseTerrainY(map, crop.x, crop.z);
    // Parcela con surcos de tierra
    const bedBase = new THREE.Mesh(
      trackGeo(createRoundedBoxGeometry(crop.halfX * 2 + 0.3, 0.18, crop.halfZ * 2 + 0.3, 0.06)),
      soilMat
    );
    bedBase.position.set(crop.x, cy + 0.05, crop.z);
    bedBase.receiveShadow = true;
    group.add(bedBase);

    const rows = 3;
    const cols = 4;
    for (let r = 0; r < rows; r++) {
      const rz = crop.z - crop.halfZ + 0.75 + (r * (crop.halfZ * 2 - 1.5)) / (rows - 1);
      const furrow = new THREE.Mesh(furrowGeo, soilMat);
      furrow.scale.set(crop.halfX * 1.85, 0.45, 0.9);
      furrow.position.set(crop.x, cy + 0.14, rz);
      furrow.receiveShadow = true;
      group.add(furrow);

      for (let c = 0; c < cols; c++) {
        const px = crop.x - crop.halfX + 0.8 + (c * (crop.halfX * 2 - 1.6)) / (cols - 1);
        const py = sampleBaseTerrainY(map, px, rz);

        if (crop.kind === 'corn') {
          const stalkGroup = new THREE.Group();
          stalkGroup.position.set(px, py + 0.12, rz);
          const stalk = castRecv(new THREE.Mesh(stalkGeo, mats.cornLeaf));
          stalk.position.y = 0.95;
          stalkGroup.add(stalk);

          // 3 hojas curvas por planta de maíz
          for (let lf = 0; lf < 3; lf++) {
            const leaf = new THREE.Mesh(curvedLeafGeo, mats.cornLeaf);
            leaf.position.y = 0.65 + lf * 0.42;
            leaf.rotation.y = (lf * Math.PI * 2) / 3 + px;
            stalkGroup.add(leaf);
          }

          const cob = castRecv(new THREE.Mesh(cobGeo, mats.cornCob));
          cob.position.set(0.14, 1.18, 0.04);
          cob.rotation.z = -0.38;
          stalkGroup.add(cob);

          group.add(stalkGroup);
          swayingNodes.push({ node: stalkGroup, phase: px + rz, amp: 0.05 });
        } else if (crop.kind === 'pumpkin') {
          // Calabaza lobulada con surcos + tallo verde
          const pGroup = new THREE.Group();
          pGroup.position.set(px, py + 0.36, rz);
          for (let l = 0; l < 5; l++) {
            const a = (l / 5) * Math.PI * 2;
            const lobe = castRecv(new THREE.Mesh(pumpkinLobeGeo, mats.pumpkin));
            lobe.scale.set(0.85, 0.78, 0.85);
            lobe.position.set(Math.cos(a) * 0.14, 0, Math.sin(a) * 0.14);
            pGroup.add(lobe);
          }
          const stem = new THREE.Mesh(stemGeo, mats.foliageMid);
          stem.position.y = 0.28;
          stem.rotation.z = 0.25;
          pGroup.add(stem);
          group.add(pGroup);
        } else {
          // Alternar zanahorias con hojas, lechugas y matas de tomate para variedad visual
          if (r === 1 && c % 2 === 0) {
            // Lechuga frondosa
            const letGroup = new THREE.Group();
            letGroup.position.set(px, py + 0.24, rz);
            for (let k = 0; k < 4; k++) {
              const a = (k / 4) * Math.PI * 2;
              const lMesh = castRecv(new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.24, 8, 6)), mats.lettuce));
              lMesh.scale.set(1.1, 0.65, 1.1);
              lMesh.position.set(Math.cos(a) * 0.1, 0, Math.sin(a) * 0.1);
              letGroup.add(lMesh);
            }
            group.add(letGroup);
          } else if (r === 2) {
            // Planta de tomate con frutos rojos
            const tomGroup = new THREE.Group();
            tomGroup.position.set(px, py + 0.15, rz);
            const bush = castRecv(new THREE.Mesh(trackGeo(new THREE.DodecahedronGeometry(0.36, 1)), mats.foliageMid));
            bush.position.y = 0.34;
            tomGroup.add(bush);
            for (let t = 0; t < 3; t++) {
              const a = (t / 3) * Math.PI * 2;
              const fruit = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.11, 8, 8)), mats.tomato);
              fruit.position.set(Math.cos(a) * 0.26, 0.32 + (t % 2) * 0.14, Math.sin(a) * 0.26);
              tomGroup.add(fruit);
            }
            group.add(tomGroup);
          } else {
            // Zanahoria con penacho de hojas
            const car = castRecv(new THREE.Mesh(carrotBodyGeo, mats.carrot));
            car.rotation.x = Math.PI;
            car.position.set(px, py + 0.18, rz);
            group.add(car);
            for (let f = 0; f < 3; f++) {
              const frond = new THREE.Mesh(frondGeo, mats.foliageLight);
              frond.position.set(px, py + 0.38, rz);
              frond.rotation.z = (f - 1) * 0.35;
              group.add(frond);
            }
          }
        }
      }
    }
  }

  // =========================================================================
  // 9. PROPS DETALLADOS (HENO REDONDEADO, BARRILES, CARRETAS, ÁRBOLES ORGÁNICOS)
  // =========================================================================
  const hayGeo = trackGeo(createRoundedBoxGeometry(2.1, 1.16, 1.44, 0.18));
  const hayStrapGeo = trackGeo(new THREE.TorusGeometry(0.68, 0.045, 6, 16));
  const barrelGeo = trackGeo(
    new THREE.LatheGeometry(
      [
        new THREE.Vector2(0.38, 0),
        new THREE.Vector2(0.49, 0.3),
        new THREE.Vector2(0.51, 0.58),
        new THREE.Vector2(0.49, 0.86),
        new THREE.Vector2(0.38, 1.16),
      ],
      14
    )
  );
  const barrelBandGeo = trackGeo(new THREE.TorusGeometry(0.49, 0.036, 6, 16));
  const rockGeo = trackGeo(new THREE.IcosahedronGeometry(0.95, 1));
  const trunkGeo = trackGeo(
    new THREE.LatheGeometry(
      [
        new THREE.Vector2(0.68, 0),
        new THREE.Vector2(0.48, 0.55),
        new THREE.Vector2(0.38, 1.8),
        new THREE.Vector2(0.32, 3.0),
      ],
      10
    )
  );
  const canopyPuffGeo = trackGeo(new THREE.IcosahedronGeometry(1.45, 2));
  const bushGeo = trackGeo(new THREE.IcosahedronGeometry(0.72, 1));

  for (const prop of isFarmVisual ? map.props : []) {
    const py = sampleBaseTerrainY(map, prop.x, prop.z);
    const holder = new THREE.Group();
    holder.position.set(prop.x, py, prop.z);
    holder.rotation.y = prop.rotationY;
    holder.scale.setScalar(prop.scale);
    group.add(holder);

    if (prop.kind === 'hayBale') {
      const bale = castRecv(new THREE.Mesh(hayGeo, mats.hay));
      bale.position.y = 0.58;
      holder.add(bale);
      for (const sx of [-0.52, 0.52]) {
        const rope = new THREE.Mesh(hayStrapGeo, mats.rope);
        rope.rotation.y = Math.PI * 0.5;
        rope.scale.set(1.06, 0.86, 1.0);
        rope.position.set(sx, 0.58, 0);
        holder.add(rope);
      }
    } else if (prop.kind === 'barrel') {
      const barrel = castRecv(new THREE.Mesh(barrelGeo, mats.woodPlank));
      holder.add(barrel);
      for (const by of [0.26, 0.9]) {
        const band = new THREE.Mesh(barrelBandGeo, mats.metal);
        band.rotation.x = Math.PI * 0.5;
        band.position.y = by;
        holder.add(band);
      }
    } else if (prop.kind === 'cart') {
      const bed = castRecv(new THREE.Mesh(trackGeo(createRoundedBoxGeometry(2.7, 0.55, 1.7, 0.08)), mats.woodPlank));
      bed.position.y = 0.95;
      holder.add(bed);
      // Sacos de alimento y frutas dentro de la carreta
      const sack = castRecv(new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.52, 10, 8)), mats.rope));
      sack.scale.set(1.2, 0.8, 0.9);
      sack.position.set(-0.45, 1.38, 0);
      holder.add(sack);
      const wheelGeo = trackGeo(new THREE.TorusGeometry(0.48, 0.1, 8, 16));
      for (const sx of [-0.85, 0.85]) {
        for (const sz of [-0.92, 0.92]) {
          const w = castRecv(new THREE.Mesh(wheelGeo, mats.woodDark));
          w.position.set(sx, 0.56, sz);
          holder.add(w);
        }
      }
    } else if (prop.kind === 'rock') {
      const rock = castRecv(new THREE.Mesh(rockGeo, mats.stone));
      rock.scale.set(1.12, 0.62, 0.96);
      rock.position.y = 0.42;
      holder.add(rock);
    } else if (prop.kind === 'tree') {
      const trunk = castRecv(new THREE.Mesh(trunkGeo, mats.treeBark), true);
      holder.add(trunk);

      const crownGroup = new THREE.Group();
      crownGroup.position.y = 3.15;
      holder.add(crownGroup);

      const puffs: [number, number, number, number, THREE.Material][] = [
        [0, 0.2, 0, 1.08, mats.foliageMid],
        [0.95, 0.5, 0.4, 0.78, mats.foliageLight],
        [-0.9, 0.35, -0.35, 0.76, mats.foliageLight],
        [0.1, 1.15, 0.1, 0.72, mats.foliageWarm],
        [-0.35, -0.15, 0.85, 0.68, mats.foliageMid],
      ];
      for (const [px, py2, pz, sc, mat] of puffs) {
        const puff = castRecv(new THREE.Mesh(canopyPuffGeo, mat), true);
        puff.scale.setScalar(sc);
        puff.position.set(px, py2, pz);
        crownGroup.add(puff);
      }

      swayingNodes.push({ node: crownGroup, phase: prop.x * 0.3 + prop.z * 0.2, amp: 0.028 });
    } else if (prop.kind === 'bush') {
      const b1 = castRecv(new THREE.Mesh(bushGeo, mats.foliageMid));
      b1.position.y = 0.52;
      holder.add(b1);
      const b2 = castRecv(new THREE.Mesh(bushGeo, mats.foliageLight));
      b2.scale.setScalar(0.74);
      b2.position.set(0.55, 0.42, 0.25);
      holder.add(b2);
      const b3 = castRecv(new THREE.Mesh(bushGeo, mats.foliageWarm));
      b3.scale.setScalar(0.6);
      b3.position.set(-0.42, 0.4, -0.2);
      holder.add(b3);
    }
  }

  // =========================================================================
  // 10. FLORA Y DETALLES INSTANCIADOS (HIERBA 3D, FLORES, PIEDRAS, HONGOS, JUNCOS)
  // =========================================================================
  const grassTuftMatrices: THREE.Matrix4[] = [];
  const flowerWhiteMatrices: THREE.Matrix4[] = [];
  const flowerYellowMatrices: THREE.Matrix4[] = [];
  const pathStoneMatrices: THREE.Matrix4[] = [];
  const mushroomMatrices: THREE.Matrix4[] = [];
  const reedMatrices: THREE.Matrix4[] = [];

  // Distribución procedural controlada con semilla
  for (let i = 0; i < 420; i++) {
    const x = (rng() * 2 - 1) * (map.halfSize - 1.5);
    const z = (rng() * 2 - 1) * (map.halfSize - 1.5);
    const riverZ = getRiverCenterZ(map, x);
    const localHalfW = getRiverHalfWidth(map, x);
    const distRiver = Math.abs(z - riverZ);

    // Juncos y piedras redondeadas justo en las orillas del río (fuera del puente)
    if (distRiver >= localHalfW + 0.2 && distRiver <= localHalfW + 1.8 && Math.abs(x) > 4.6) {
      const y = sampleBaseTerrainY(map, x, z);
      dummy.position.set(x, y + 0.45, z);
      dummy.rotation.set((rng() - 0.5) * 0.2, rng() * Math.PI * 2, (rng() - 0.5) * 0.2);
      const s = 0.75 + rng() * 0.55;
      dummy.scale.set(s, s, s);
      dummy.updateMatrix();
      reedMatrices.push(dummy.matrix.clone());
      continue;
    }

    if (distRiver < localHalfW + 1.4) continue;

    // Piedras ornamentales sobre los caminos de tierra
    const roadW = getDirtRoadWeight(x, z);
    if (roadW > 0.35) {
      if (rng() < 0.26) {
        const y = sampleBaseTerrainY(map, x, z);
        dummy.position.set(x, y + 0.04, z);
        dummy.rotation.set(0, rng() * Math.PI * 2, 0);
        dummy.scale.set(0.32 + rng() * 0.28, 0.12, 0.26 + rng() * 0.24);
        dummy.updateMatrix();
        pathStoneMatrices.push(dummy.matrix.clone());
      }
      continue;
    }

    // Evitar interior del granero
    if (Math.abs(x - map.barn.x) < map.barn.widthX * 0.55 && Math.abs(z - map.barn.z) < map.barn.depthZ * 0.55) {
      continue;
    }

    const y = sampleBaseTerrainY(map, x, z);
    const roll = rng();
    if (roll < 0.58) {
      dummy.position.set(x, y + 0.16, z);
      dummy.rotation.set(0, rng() * Math.PI * 2, 0);
      const s = 0.7 + rng() * 0.65;
      dummy.scale.set(s, s, s);
      dummy.updateMatrix();
      grassTuftMatrices.push(dummy.matrix.clone());
    } else if (roll < 0.78) {
      dummy.position.set(x, y + 0.14, z);
      dummy.rotation.set(0, rng() * Math.PI * 2, 0);
      const s = 0.75 + rng() * 0.45;
      dummy.scale.set(s, s, s);
      dummy.updateMatrix();
      flowerWhiteMatrices.push(dummy.matrix.clone());
    } else if (roll < 0.94) {
      dummy.position.set(x, y + 0.14, z);
      dummy.rotation.set(0, rng() * Math.PI * 2, 0);
      const s = 0.75 + rng() * 0.45;
      dummy.scale.set(s, s, s);
      dummy.updateMatrix();
      flowerYellowMatrices.push(dummy.matrix.clone());
    } else {
      // Hongos cartoon cerca de bordes/árboles
      dummy.position.set(x, y + 0.16, z);
      dummy.rotation.set(0, rng() * Math.PI * 2, 0);
      const s = 0.7 + rng() * 0.4;
      dummy.scale.set(s, s, s);
      dummy.updateMatrix();
      mushroomMatrices.push(dummy.matrix.clone());
    }
  }

  const addInstanced = (
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    matrices: THREE.Matrix4[],
    castShadow = false
  ): THREE.InstancedMesh | null => {
    if (matrices.length === 0) return null;
    const mesh = new THREE.InstancedMesh(geo, mat, matrices.length);
    mesh.castShadow = castShadow;
    mesh.receiveShadow = true;
    matrices.forEach((m, idx) => mesh.setMatrixAt(idx, m));
    group.add(mesh);
    return mesh;
  };

  if (isFarmVisual) {
    addInstanced(trackGeo(new THREE.ConeGeometry(0.18, 0.42, 5)), mats.foliageWarm, grassTuftMatrices);
    addInstanced(
      trackGeo(new THREE.DodecahedronGeometry(0.16, 0)),
      trackMat(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.5 })),
      flowerWhiteMatrices
    );
    addInstanced(
      trackGeo(new THREE.DodecahedronGeometry(0.16, 0)),
      trackMat(new THREE.MeshStandardMaterial({ color: 0xffe047, roughness: 0.5 })),
      flowerYellowMatrices
    );
    addInstanced(trackGeo(new THREE.DodecahedronGeometry(0.55, 1)), mats.stone, pathStoneMatrices);
    addInstanced(
      trackGeo(new THREE.SphereGeometry(0.22, 8, 6, 0, Math.PI * 2, 0, Math.PI * 0.6)),
      mats.tomato,
      mushroomMatrices
    );
    addInstanced(
      trackGeo(new THREE.CylinderGeometry(0.04, 0.08, 1.05, 5)),
      mats.foliageMid,
      reedMatrices,
      true
    );

    const wheatMatrices: THREE.Matrix4[] = [];
    const outerBushMatrices: THREE.Matrix4[] = [];
    for (let wx = -54; wx <= -42; wx += 1.45) {
      for (let wz = 8; wz <= 36; wz += 1.45) {
        const wy = sampleBaseTerrainY(map, wx, wz);
        dummy.position.set(wx + (rng() - 0.5) * 0.35, wy + 0.65, wz + (rng() - 0.5) * 0.35);
        dummy.rotation.set((rng() - 0.5) * 0.16, rng() * Math.PI, (rng() - 0.5) * 0.16);
        const s = 0.85 + rng() * 0.35;
        dummy.scale.set(s, s, s);
        dummy.updateMatrix();
        wheatMatrices.push(dummy.matrix.clone());
      }
    }
    for (let i = 0; i < 110; i++) {
      const side = i % 4;
      let ox = 0;
      let oz = 0;
      if (side === 0) {
        ox = -43 - rng() * 14;
        oz = -38 + rng() * 36;
      } else if (side === 1) {
        ox = 43 + rng() * 14;
        oz = -38 + rng() * 76;
      } else if (side === 2) {
        ox = -38 + rng() * 76;
        oz = 43 + rng() * 14;
      } else {
        ox = -38 + rng() * 76;
        oz = -43 - rng() * 14;
      }
      const rZ = getRiverCenterZ(map, ox);
      if (Math.abs(oz - rZ) < getRiverHalfWidth(map, ox) + 2.5) continue;
      const oy = sampleBaseTerrainY(map, ox, oz);
      dummy.position.set(ox, oy + 0.55, oz);
      dummy.rotation.set(0, rng() * Math.PI * 2, 0);
      const s = 0.85 + rng() * 0.85;
      dummy.scale.set(s * 1.15, s * 0.85, s);
      dummy.updateMatrix();
      outerBushMatrices.push(dummy.matrix.clone());
    }
    addInstanced(trackGeo(new THREE.ConeGeometry(0.28, 1.35, 6)), mats.wheat, wheatMatrices);
    addInstanced(trackGeo(new THREE.IcosahedronGeometry(0.82, 1)), mats.foliageLight, outerBushMatrices);
  }

  // =========================================================================
  // 11. COLINAS REDONDEADAS DE FONDO Y NUBES CARTOON
  // =========================================================================
  const bgHillLight = trackMat(
    new THREE.MeshToonMaterial({
      color: map.isFrozen ? 0xe6f4ff : 0x6ec953,
      gradientMap: mats.toonGradient,
    })
  );
  const bgHillDeep = trackMat(
    new THREE.MeshToonMaterial({
      color: map.isFrozen ? 0xc5e0f7 : 0x52ab54,
      gradientMap: mats.toonGradient,
    })
  );
  const bgPeakMat = trackMat(
    new THREE.MeshToonMaterial({ color: 0x7ba3cc, gradientMap: mats.toonGradient })
  );

  const bgCount = 16;
  for (let i = 0; i < bgCount; i++) {
    const a = (i / bgCount) * Math.PI * 2;
    const dist = 74 + (i % 3) * 14;
    const r = 20 + (i % 3) * 7;
    const h = 11 + (i % 4) * 4.5;
    const hill = new THREE.Mesh(
      trackGeo(new THREE.SphereGeometry(r, 16, 12)),
      i % 2 === 0 ? bgHillLight : bgHillDeep
    );
    hill.scale.set(1.35, h / r, 1.15);
    hill.position.set(Math.cos(a) * dist, -3, Math.sin(a) * dist);
    group.add(hill);

    if (i % 3 === 0) {
      const mDist = 116 + (i % 2) * 12;
      const peak = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(28, 14, 12)), bgPeakMat);
      peak.scale.set(1.2, 1.15, 1.0);
      peak.position.set(Math.cos(a + 0.15) * mDist, -6, Math.sin(a + 0.15) * mDist);
      group.add(peak);
    }
  }

  // Nubes únicamente en el horizonte exterior para no tapar la arena en vista isométrica
  const cloudMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.92 }));
  const cloudGeo = trackGeo(new THREE.SphereGeometry(2.8, 12, 10));
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const cGroup = new THREE.Group();
    cGroup.position.set(Math.cos(a) * 86, 44 + (i % 2) * 5, Math.sin(a) * 86);
    const p1 = new THREE.Mesh(cloudGeo, cloudMat);
    const p2 = new THREE.Mesh(cloudGeo, cloudMat);
    p2.scale.setScalar(0.76);
    p2.position.set(2.4, -0.25, 0.4);
    const p3 = new THREE.Mesh(cloudGeo, cloudMat);
    p3.scale.setScalar(0.66);
    p3.position.set(-2.2, -0.35, -0.25);
    cGroup.add(p1, p2, p3);
    group.add(cGroup);
    clouds.push({ mesh: cGroup, speed: 0.25 + (i % 2) * 0.15 });
  }

  // =========================================================================
  // Decoraciones y arquitectura 3D exclusiva para cada uno de los 16 escenarios
  const scenarioDecor = buildScenarioDecorations(map);
  group.add(scenarioDecor.group);
  if (scenarioDecor.hideDefaultBarnAndWindmill) {
    barnGroup.visible = false;
    windmillGroup.visible = false;
  }

  // 12. GRUPO DE DEPURACIÓN DE COLISIONES (ACTIVABLE CON F3)
  // =========================================================================
  const debugGroup = new THREE.Group();
  debugGroup.visible = false;
  group.add(debugGroup);

  const debugBoxMat = trackMat(new THREE.MeshBasicMaterial({ color: 0x00ff88, wireframe: true }));
  const debugCylMat = trackMat(new THREE.MeshBasicMaterial({ color: 0xffcc00, wireframe: true }));

  for (const box of map.boxColliders) {
    const m = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(box.halfX * 2, box.halfY * 2, box.halfZ * 2)),
      debugBoxMat
    );
    m.position.set(box.x, box.y, box.z);
    debugGroup.add(m);
  }
  for (const cyl of map.cylinderColliders) {
    const m = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(cyl.radius, cyl.radius, cyl.halfY * 2, 12)),
      debugCylMat
    );
    m.position.set(cyl.x, cyl.y, cyl.z);
    debugGroup.add(m);
  }

  // -------------------------------------------------------------------------
  // REMASTERIZACIÓN DE LA GRANJA: TRACTOR ANIMADO, PATOS EN EL RÍO Y MARIPOSAS
  // -------------------------------------------------------------------------
  const tractor = new THREE.Group();
  const tractorRed = trackMat(new THREE.MeshStandardMaterial({ color: 0xd93829, roughness: 0.45 }));
  const tractorTire = trackMat(new THREE.MeshStandardMaterial({ color: 0x1e222a, roughness: 0.85 }));
  const tBody = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(3.6, 1.6, 2.2)), tractorRed);
  tBody.position.y = 1.4;
  tBody.castShadow = true;
  const tCab = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.7, 1.5, 2.0)), tractorRed);
  tCab.position.set(-0.8, 2.75, 0);
  const bigWheelGeo = trackGeo(new THREE.CylinderGeometry(0.95, 0.95, 0.45, 12));
  bigWheelGeo.rotateX(Math.PI / 2);
  const smallWheelGeo = trackGeo(new THREE.CylinderGeometry(0.58, 0.58, 0.38, 10));
  smallWheelGeo.rotateX(Math.PI / 2);
  for (const s of [-1.2, 1.2]) {
    const bw = new THREE.Mesh(bigWheelGeo, tractorTire);
    bw.position.set(-1.0, 0.95, s);
    const sw = new THREE.Mesh(smallWheelGeo, tractorTire);
    sw.position.set(1.2, 0.58, s);
    tractor.add(bw, sw);
  }
  tractor.add(tBody, tCab);
  if (map.scenarioId === 'la-granja') {
    group.add(tractor);
  }

  // Patitos amarillos nadando suavemente en el río de La Granja
  const duckYellow = trackMat(new THREE.MeshStandardMaterial({ color: 0xffe047, roughness: 0.5 }));
  const duckBeak = trackMat(new THREE.MeshStandardMaterial({ color: 0xff7b1c, roughness: 0.5 }));
  const ducks: { node: THREE.Group; phase: number; speed: number }[] = [];
  if (map.scenarioId === 'la-granja') {
    for (let i = 0; i < 4; i++) {
      const dk = new THREE.Group();
      const db = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.42, 10, 8)), duckYellow);
      db.scale.set(1.25, 0.85, 0.9);
      const dh = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.28, 8, 8)), duckYellow);
      dh.position.set(0.36, 0.34, 0);
      const bk = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.09, 0.24, 6)), duckBeak);
      bk.rotation.z = -Math.PI / 2;
      bk.position.set(0.64, 0.32, 0);
      dk.add(db, dh, bk);
      group.add(dk);
      ducks.push({ node: dk, phase: i * 16 - 24, speed: 1.8 + (i % 2) * 0.5 });
    }
  }

  // Mariposas coloridas revoloteando sobre los prados
  const butterflies: { mesh: THREE.Mesh; bx: number; bz: number; phase: number }[] = [];
  const bfColors = [0xff6b9d, 0xffe066, 0x72efdd, 0xc77dff];
  for (let i = 0; i < 8; i++) {
    const bf = new THREE.Mesh(
      trackGeo(new THREE.PlaneGeometry(0.45, 0.32)),
      trackMat(new THREE.MeshBasicMaterial({ color: bfColors[i % bfColors.length], side: THREE.DoubleSide }))
    );
    const bx = (i % 4 - 1.5) * 14;
    const bz = i < 4 ? -12 : 12;
    bf.position.set(bx, 2.2, bz);
    group.add(bf);
    butterflies.push({ mesh: bf, bx, bz, phase: i * 1.1 });
  }

  return {
    group,
    windmillHub,
    occludableMeshes,
    debugGroup,
    updateVisuals(elapsed: number, windmillAngle: number, enableSway: boolean): void {
      windmillHub.rotation.z = windmillAngle;
      mats.updateWaterTime(elapsed);

      if (map.scenarioId === 'la-granja') {
        const ta = elapsed * 0.18;
        const tr = map.halfSize + 6.5;
        tractor.position.set(Math.cos(ta) * tr, 0, Math.sin(ta) * tr);
        tractor.rotation.y = -ta;

        for (const dk of ducks) {
          const span = map.halfSize * 1.7;
          const x = (((elapsed * dk.speed + dk.phase + span * 0.5) % span) + span) % span - span * 0.5;
          const z = getRiverCenterZ(map, x);
          dk.node.position.set(x, map.river.waterSurfaceY + 0.12 + Math.sin(elapsed * 4 + dk.phase) * 0.05, z);
        }
      }

      for (const bf of butterflies) {
        bf.mesh.position.set(
          bf.bx + Math.sin(elapsed * 2.1 + bf.phase) * 2.4,
          1.9 + Math.sin(elapsed * 4.5 + bf.phase) * 0.55,
          bf.bz + Math.cos(elapsed * 1.8 + bf.phase) * 2.4
        );
        bf.mesh.rotation.y = elapsed * 3.5 + bf.phase;
      }

      if (enableSway) {
        for (const item of swayingNodes) {
          item.node.rotation.z = Math.sin(elapsed * 1.9 + item.phase) * item.amp;
        }
      }

      for (const anim of scenarioDecor.animatedNodes) {
        if (anim.kind === 'spin') {
          anim.node.rotation.y = elapsed * anim.speed;
        } else if (anim.kind === 'spinZ') {
          anim.node.rotation.z = elapsed * anim.speed;
        } else {
          anim.node.position.y = anim.baseY + Math.sin(elapsed * anim.speed) * 0.65;
        }
      }

      for (const cloud of clouds) {
        cloud.mesh.position.x += cloud.speed * 0.016;
        if (cloud.mesh.position.x > 96) {
          cloud.mesh.position.x = -96;
        }
      }
    },
    setDebugCollidersVisible(visible: boolean): void {
      debugGroup.visible = visible;
    },
    dispose(): void {
      scenarioDecor.dispose();
      mats.dispose();
      for (const g of geometries) g.dispose();
      for (const m of extraMaterials) m.dispose();
    },
  };
}
