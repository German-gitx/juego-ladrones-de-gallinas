import * as THREE from 'three';
import { createSeededRng } from '@chicken-heist/shared';
import type { FarmMapConfig } from '@chicken-heist/game-config';
import { sampleBaseTerrainY } from '@chicken-heist/simulation';
import type { BuiltFarmScene } from '../FarmSceneBuilder.js';
import {
  buildDebugCollidersGroup,
  createCorralDeliveryMarker,
  createCorralFlagSprite,
  createResourceTracker,
  createSnowGroundTexture,
  createWoodPlanksTexture,
} from './ScenarioSharedHelpers.js';

/**
 * Escenario 02 — GRANJA CONGELADA (Rediseño Integral)
 * Aldea invernal radial alrededor de un lago congelado irregular central:
 * - SIN río ni puente de La Granja.
 * - Lago congelado central con shader de hielo translúcido y grietas animadas.
 * - Iglús temáticos como corrales con banderines de color e interior cálido.
 * - Gran cabaña alpina con chimenea y humo animado.
 * - Pinos nevados instanciados, muñecos de nieve, trineos, faroles cálidos, cristales de hielo y montañas nevadas.
 */
export function buildFrozenVillageScene(map: FarmMapConfig): BuiltFarmScene {
  const group = new THREE.Group();
  group.name = 'FrozenVillageWorld';
  const tracker = createResourceTracker();
  const rng = createSeededRng(20260202);
  const occludableMeshes: THREE.Mesh[] = [];
  const smokePuffs: { mesh: THREE.Mesh; phase: number; baseX: number; baseY: number; baseZ: number }[] = [];
  const flagMeshes: { mesh: THREE.Mesh; phase: number }[] = [];
  const crystalMeshes: { mesh: THREE.Mesh; phase: number }[] = [];
  const windmillHub = new THREE.Group(); // dummy for interface compatibility

  const half = map.halfSize;

  // -------------------------------------------------------------------------
  // 1. TERRENO NEVADO CON RELIEVE Y CAMINOS HELADOS
  // -------------------------------------------------------------------------
  const snowTex = tracker.trackTex(createSnowGroundTexture(14, 14));
  const terrainSpan = half * 2 + 88;
  const segs = 96;
  const terrainGeo = tracker.trackGeo(new THREE.PlaneGeometry(terrainSpan, terrainSpan, segs, segs));
  terrainGeo.rotateX(-Math.PI / 2);

  const posAttr = terrainGeo.attributes.position as THREE.BufferAttribute;
  const colors = new Float32Array(posAttr.count * 3);
  const cSnow = new THREE.Color(0xf2f9ff);
  const cShadowSnow = new THREE.Color(0xcce4f7);
  const cDeepSnow = new THREE.Color(0xb8dcf5);
  const cPath = new THREE.Color(0xd9e9f5);
  const tmpColor = new THREE.Color();

  for (let i = 0; i < posAttr.count; i++) {
    const x = posAttr.getX(i);
    const z = posAttr.getZ(i);
    const distFromCenter = Math.hypot(x, z);

    let y = sampleBaseTerrainY(map, x, z);

    // Depresión muy suave en el lago central para encajar la placa de hielo
    const lakeScale = half / 40;
    const dLakeMain = Math.hypot(x / (13.5 * lakeScale), z / (10.2 * lakeScale));
    if (dLakeMain < 1.15) {
      const t = Math.max(0, 1 - dLakeMain / 1.15);
      y -= t * 0.22;
    }

    // Colinas exteriores suaves fuera del límite jugable
    if (Math.abs(x) > half + 4 || Math.abs(z) > half + 4) {
      const edgeDist = Math.max(Math.abs(x) - half - 4, Math.abs(z) - half - 4);
      y += Math.sin(x * 0.08) * Math.cos(z * 0.08) * 1.4 + Math.min(edgeDist * 0.14, 5.5);
    }
    posAttr.setY(i, y);

    // Color por zona: nieve profunda, camino circular alrededor del lago o nieve pura
    const inDeepSnow =
      map.surfaceZones?.some(
        (zObj) =>
          zObj.kind === 'deepSnow' &&
          Math.hypot((x - zObj.x) / zObj.rx, (z - zObj.z) / zObj.rz) <= 1.05
      ) ?? false;

    const ringPathDist = Math.abs(distFromCenter - half * 0.44);
    if (inDeepSnow) {
      tmpColor.copy(cDeepSnow);
    } else if (ringPathDist < 3.6 && distFromCenter < half) {
      tmpColor.copy(cPath);
    } else {
      const n = (Math.sin(x * 0.13 + z * 0.11) + 1) * 0.5;
      tmpColor.copy(cSnow).lerp(cShadowSnow, n * 0.42);
    }
    colors[i * 3] = tmpColor.r;
    colors[i * 3 + 1] = tmpColor.g;
    colors[i * 3 + 2] = tmpColor.b;
  }
  terrainGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  terrainGeo.computeVertexNormals();

  const terrainMat = tracker.trackMat(
    new THREE.MeshStandardMaterial({
      map: snowTex,
      vertexColors: true,
      roughness: 0.86,
      metalness: 0.04,
    })
  );
  const terrainMesh = new THREE.Mesh(terrainGeo, terrainMat);
  terrainMesh.receiveShadow = true;
  group.add(terrainMesh);

  // -------------------------------------------------------------------------
  // 2. LAGO CONGELADO CENTRAL IRREGULAR CON SHADER DE HIELO Y GRIETAS
  // -------------------------------------------------------------------------
  const iceUniforms = {
    uTime: { value: 0 },
  };
  const iceShaderMat = tracker.trackMat(
    new THREE.ShaderMaterial({
      uniforms: iceUniforms,
      transparent: true,
      vertexShader: `
        varying vec2 vUv;
        varying vec3 vWorldPos;
        void main() {
          vUv = uv;
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform float uTime;
        varying vec2 vUv;
        varying vec3 vWorldPos;
        void main() {
          vec2 p = (vUv - 0.5) * 2.0;
          float r = length(p);
          if (r > 1.0) discard;

          // Gradiente translúcido turquesa profundo -> borde escarchado
          vec3 deepIce = vec3(0.32, 0.74, 0.94);
          vec3 midIce = vec3(0.58, 0.87, 0.98);
          vec3 rimFrost = vec3(0.90, 0.97, 1.0);
          vec3 col = mix(deepIce, midIce, smoothstep(0.15, 0.75, r));
          col = mix(col, rimFrost, smoothstep(0.76, 0.98, r));

          // Destellos especulares deslizantes sobre el hielo
          float sheen = sin(vWorldPos.x * 0.45 + vWorldPos.z * 0.35 + uTime * 1.1) * 0.5 + 0.5;
          col += vec3(0.16, 0.22, 0.28) * pow(sheen, 4.0);

          // Líneas de grietas concéntricas y radiales que pulsan sutilmente
          float angle = atan(p.y, p.x);
          float crack1 = abs(sin(angle * 7.0 + r * 9.0));
          float crack2 = abs(sin(r * 14.0 - angle * 3.0));
          float crackMask = (1.0 - smoothstep(0.0, 0.055, crack1)) * 0.45 +
                            (1.0 - smoothstep(0.0, 0.045, crack2)) * 0.3;
          float pulse = 0.65 + 0.35 * sin(uTime * 1.8 + r * 3.0);
          col = mix(col, vec3(0.96, 0.99, 1.0), clamp(crackMask * pulse, 0.0, 0.75));

          float alpha = mix(0.88, 0.98, smoothstep(0.6, 1.0, r));
          gl_FragColor = vec4(col, alpha);
        }
      `,
    })
  );

  // Construir los 3 lóbulos elípticos del lago helado que coinciden con map.surfaceZones
  const iceZones = (map.surfaceZones ?? []).filter((z) => z.kind === 'ice');
  for (const iz of iceZones) {
    const lakeGeo = tracker.trackGeo(new THREE.CircleGeometry(1, 48));
    lakeGeo.rotateX(-Math.PI / 2);
    const lakeMesh = new THREE.Mesh(lakeGeo, iceShaderMat);
    lakeMesh.position.set(iz.x, 0.03, iz.z);
    lakeMesh.scale.set(iz.rx, 1, iz.rz);
    lakeMesh.receiveShadow = true;
    group.add(lakeMesh);
  }

  // Rocas escarchadas bordeando el lago helado
  const rockGeo = tracker.trackGeo(new THREE.DodecahedronGeometry(0.9, 1));
  const rockMat = tracker.trackMat(
    new THREE.MeshStandardMaterial({ color: 0x7c97ad, roughness: 0.78, flatShading: true })
  );
  const snowCapMat = tracker.trackMat(
    new THREE.MeshStandardMaterial({ color: 0xf4faff, roughness: 0.85 })
  );
  const mainLake = iceZones[0];
  if (mainLake) {
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2 + rng() * 0.18;
      const rx = mainLake.x + Math.cos(a) * (mainLake.rx + 0.7);
      const rz = mainLake.z + Math.sin(a) * (mainLake.rz + 0.7);
      const rock = new THREE.Mesh(rockGeo, rockMat);
      const s = 0.7 + rng() * 0.7;
      rock.scale.set(s * 1.2, s * 0.65, s);
      rock.position.set(rx, 0.25, rz);
      rock.rotation.y = rng() * Math.PI;
      rock.castShadow = true;
      rock.receiveShadow = true;
      group.add(rock);
    }
  }

  // Cristales de hielo gigantes translúcidos (coinciden con cylinderColliders)
  const crystalMat = tracker.trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x7ee7ff,
      emissive: 0x1e6b94,
      emissiveIntensity: 0.35,
      roughness: 0.15,
      metalness: 0.25,
      transparent: true,
      opacity: 0.86,
      flatShading: true,
    })
  );
  for (const col of map.cylinderColliders) {
    const cluster = new THREE.Group();
    cluster.position.set(col.x, 0, col.z);
    for (let j = 0; j < 4; j++) {
      const h = j === 0 ? 3.2 : 1.7 + rng() * 1.1;
      const r = j === 0 ? 0.65 : 0.35 + rng() * 0.2;
      const shardGeo = tracker.trackGeo(new THREE.ConeGeometry(r, h, 6));
      const shard = new THREE.Mesh(shardGeo, crystalMat);
      const ang = (j / 4) * Math.PI * 2;
      shard.position.set(j === 0 ? 0 : Math.cos(ang) * 0.55, h * 0.45, j === 0 ? 0 : Math.sin(ang) * 0.55);
      shard.rotation.z = j === 0 ? 0.08 : (rng() - 0.5) * 0.45;
      shard.rotation.x = j === 0 ? -0.05 : (rng() - 0.5) * 0.45;
      shard.castShadow = true;
      cluster.add(shard);
      crystalMeshes.push({ mesh: shard, phase: rng() * Math.PI * 2 });
    }
    group.add(cluster);
  }

  // -------------------------------------------------------------------------
  // 3. IGLÚS TEMÁTICOS COMO CORRALES (2 a 12 escalables)
  // -------------------------------------------------------------------------
  const iglooDomeGeo = tracker.trackGeo(
    new THREE.SphereGeometry(3.4, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.54)
  );
  const iglooTunnelGeo = tracker.trackGeo(
    new THREE.CylinderGeometry(1.45, 1.6, 2.3, 14, 1, false, 0, Math.PI)
  );
  iglooTunnelGeo.rotateZ(Math.PI / 2);
  iglooTunnelGeo.rotateY(Math.PI / 2);
  const iglooIceMat = tracker.trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xe8f6ff,
      roughness: 0.42,
      metalness: 0.08,
    })
  );
  const iglooGlowMat = tracker.trackMat(
    new THREE.MeshBasicMaterial({ color: 0xffc66b })
  );
  const poleMat = tracker.trackMat(
    new THREE.MeshStandardMaterial({ color: 0x6b4423, roughness: 0.8 })
  );

  for (const corral of map.corrals) {
    const iglooGroup = new THREE.Group();
    const gy = sampleBaseTerrainY(map, corral.centerX, corral.centerZ);
    iglooGroup.position.set(corral.centerX, gy, corral.centerZ);

    // Orientar la entrada del iglú hacia el gateSide
    const gateRot =
      corral.gateSide === 'south'
        ? 0
        : corral.gateSide === 'north'
          ? Math.PI
          : corral.gateSide === 'east'
            ? Math.PI * 0.5
            : -Math.PI * 0.5;
    iglooGroup.rotation.y = gateRot;

    // Domo de bloques de hielo en la parte trasera del corral
    const dome = new THREE.Mesh(iglooDomeGeo, iglooIceMat);
    dome.position.set(0, -0.1, -1.6);
    dome.castShadow = true;
    dome.receiveShadow = true;
    iglooGroup.add(dome);
    occludableMeshes.push(dome);

    // Anillos de color del equipo alrededor de la base y cúpula del iglú
    const teamMat = tracker.trackMat(
      new THREE.MeshStandardMaterial({ color: corral.colorHex, roughness: 0.45 })
    );
    const bandGeo = tracker.trackGeo(new THREE.TorusGeometry(3.32, 0.2, 8, 24));
    bandGeo.rotateX(Math.PI / 2);
    const band = new THREE.Mesh(bandGeo, teamMat);
    band.position.set(0, 0.38, -1.6);
    iglooGroup.add(band);

    // Túnel arqueado de entrada + resplandor cálido interior
    const tunnel = new THREE.Mesh(iglooTunnelGeo, iglooIceMat);
    tunnel.position.set(0, 0.05, 1.35);
    tunnel.castShadow = true;
    iglooGroup.add(tunnel);

    const doorGlowGeo = tracker.trackGeo(new THREE.CircleGeometry(1.15, 14));
    const doorGlow = new THREE.Mesh(doorGlowGeo, iglooGlowMat);
    doorGlow.position.set(0, 1.0, 1.0);
    iglooGroup.add(doorGlow);

    // Muro bajo de bloques de nieve delimitando el patio frontal del corral
    const blockGeo = tracker.trackGeo(new THREE.BoxGeometry(1.05, 0.85, 0.55));
    for (let s = -4; s <= 4; s += 1.4) {
      const bLeft = new THREE.Mesh(blockGeo, iglooIceMat);
      bLeft.position.set(-corral.halfX + 0.35, 0.4, s);
      bLeft.rotation.y = Math.PI / 2;
      bLeft.castShadow = true;
      iglooGroup.add(bLeft);

      const bRight = new THREE.Mesh(blockGeo, iglooIceMat);
      bRight.position.set(corral.halfX - 0.35, 0.4, s);
      bRight.rotation.y = Math.PI / 2;
      bRight.castShadow = true;
      iglooGroup.add(bRight);
    }

    // Mástil + banderín ondeante del color del jugador
    const pole = new THREE.Mesh(tracker.trackGeo(new THREE.CylinderGeometry(0.1, 0.12, 4.4, 8)), poleMat);
    pole.position.set(0, 4.2, -1.6);
    iglooGroup.add(pole);

    const flagGeo = tracker.trackGeo(new THREE.PlaneGeometry(2.1, 1.1, 4, 1));
    flagGeo.translate(1.05, 0, 0);
    const flagMat = tracker.trackMat(
      new THREE.MeshStandardMaterial({ color: corral.colorHex, side: THREE.DoubleSide, roughness: 0.6 })
    );
    const flag = new THREE.Mesh(flagGeo, flagMat);
    flag.position.set(0, 5.7, -1.6);
    iglooGroup.add(flag);
    flagMeshes.push({ mesh: flag, phase: rng() * Math.PI * 2 });

    // Emblema flotante de identificación
    const badge = createCorralFlagSprite(corral, tracker);
    badge.position.set(0, 7.2, -1.6);
    iglooGroup.add(badge);

    group.add(iglooGroup);
    group.add(createCorralDeliveryMarker(corral, tracker, gy + 0.08));
  }

  // -------------------------------------------------------------------------
  // 4. GRAN CABAÑA ALPINA DE MADERA CON CHIMENEA Y HUMO ANIMADO
  // -------------------------------------------------------------------------
  const cabinWoodTex = tracker.trackTex(createWoodPlanksTexture('#7c4d2b', '#5a3419', '#3d220e', 3, 3));
  const cabinWoodMat = tracker.trackMat(
    new THREE.MeshStandardMaterial({ map: cabinWoodTex, roughness: 0.78 })
  );
  const darkRoofMat = tracker.trackMat(
    new THREE.MeshStandardMaterial({ color: 0x3b4d63, roughness: 0.7 })
  );
  const warmWindowMat = tracker.trackMat(
    new THREE.MeshBasicMaterial({ color: 0xffd275 })
  );
  const stoneMat = tracker.trackMat(
    new THREE.MeshStandardMaterial({ color: 0x7a8594, roughness: 0.88, flatShading: true })
  );

  const cabinGroup = new THREE.Group();
  const cabinY = sampleBaseTerrainY(map, map.barn.x, map.barn.z);
  cabinGroup.position.set(map.barn.x, cabinY, map.barn.z);

  // Cuerpo de la cabaña
  const cabinBody = new THREE.Mesh(
    tracker.trackGeo(new THREE.BoxGeometry(map.barn.widthX, map.barn.wallHeight, map.barn.depthZ)),
    cabinWoodMat
  );
  cabinBody.position.y = map.barn.wallHeight * 0.5;
  cabinBody.castShadow = true;
  cabinBody.receiveShadow = true;
  cabinGroup.add(cabinBody);
  occludableMeshes.push(cabinBody);

  // Tejado inclinado a dos aguas con manta de nieve espesa
  const roofGeo = tracker.trackGeo(new THREE.ConeGeometry(map.barn.widthX * 0.74, 4.4, 4));
  roofGeo.rotateY(Math.PI * 0.25);
  const roofMesh = new THREE.Mesh(roofGeo, darkRoofMat);
  roofMesh.scale.set(1.08, 1.0, 0.78);
  roofMesh.position.y = map.barn.wallHeight + 2.0;
  roofMesh.castShadow = true;
  cabinGroup.add(roofMesh);

  const snowRoof = new THREE.Mesh(roofGeo, snowCapMat);
  snowRoof.scale.set(1.12, 0.94, 0.82);
  snowRoof.position.y = map.barn.wallHeight + 2.38;
  cabinGroup.add(snowRoof);

  // Ventanas iluminadas cálidas + puerta de madera
  for (const wx of [-3.6, 3.6]) {
    const win = new THREE.Mesh(tracker.trackGeo(new THREE.PlaneGeometry(2.1, 1.9)), warmWindowMat);
    win.position.set(wx, 3.2, map.barn.depthZ * 0.5 + 0.06);
    cabinGroup.add(win);
  }
  const door = new THREE.Mesh(
    tracker.trackGeo(new THREE.BoxGeometry(2.4, 3.3, 0.3)),
    tracker.trackMat(new THREE.MeshStandardMaterial({ color: 0x4f2c14, roughness: 0.8 }))
  );
  door.position.set(0, 1.65, map.barn.depthZ * 0.5 + 0.08);
  cabinGroup.add(door);

  // Chimenea de piedra + bocanadas de humo animado
  const chimney = new THREE.Mesh(tracker.trackGeo(new THREE.BoxGeometry(1.7, 4.6, 1.7)), stoneMat);
  chimney.position.set(4.0, map.barn.wallHeight + 2.2, -1.2);
  chimney.castShadow = true;
  cabinGroup.add(chimney);

  const smokeGeo = tracker.trackGeo(new THREE.SphereGeometry(0.65, 10, 8));
  const smokeMat = tracker.trackMat(
    new THREE.MeshStandardMaterial({ color: 0xffffff, transparent: true, opacity: 0.58, roughness: 1 })
  );
  for (let i = 0; i < 6; i++) {
    const puff = new THREE.Mesh(smokeGeo, smokeMat);
    const bx = map.barn.x + 4.0;
    const by = cabinY + map.barn.wallHeight + 4.7;
    const bz = map.barn.z - 1.2;
    puff.position.set(bx, by, bz);
    group.add(puff);
    smokePuffs.push({ mesh: puff, phase: i / 6, baseX: bx, baseY: by, baseZ: bz });
  }
  group.add(cabinGroup);

  // -------------------------------------------------------------------------
  // 5. PINOS NEVADOS INSTANCIADOS + MUÑECOS DE NIEVE + TRINEOS + FAROLES CÁLIDOS
  // -------------------------------------------------------------------------
  const pinePositions: { x: number; z: number; s: number }[] = [];
  for (let i = 0; i < 58; i++) {
    const angle = (i / 58) * Math.PI * 2 + (rng() - 0.5) * 0.14;
    const radius = half + 3.5 + rng() * 24;
    pinePositions.push({
      x: Math.cos(angle) * radius,
      z: Math.sin(angle) * radius,
      s: 0.85 + rng() * 0.75,
    });
  }

  const trunkGeo = tracker.trackGeo(new THREE.CylinderGeometry(0.28, 0.44, 2.2, 7));
  const trunkMat = tracker.trackMat(new THREE.MeshStandardMaterial({ color: 0x5c3a21, roughness: 0.9 }));
  const pineConeGeo = tracker.trackGeo(new THREE.ConeGeometry(2.1, 3.2, 7));
  const pineMat = tracker.trackMat(new THREE.MeshStandardMaterial({ color: 0x1e5c48, roughness: 0.82 }));

  const instTrunks = new THREE.InstancedMesh(trunkGeo, trunkMat, pinePositions.length);
  const instFoliage1 = new THREE.InstancedMesh(pineConeGeo, pineMat, pinePositions.length);
  const instFoliage2 = new THREE.InstancedMesh(pineConeGeo, snowCapMat, pinePositions.length);
  instFoliage1.castShadow = true;
  const dummy = new THREE.Object3D();

  pinePositions.forEach((p, idx) => {
    const py = sampleBaseTerrainY(map, p.x, p.z);
    dummy.position.set(p.x, py + 1.1 * p.s, p.z);
    dummy.scale.set(p.s, p.s, p.s);
    dummy.rotation.y = idx * 1.1;
    dummy.updateMatrix();
    instTrunks.setMatrixAt(idx, dummy.matrix);

    dummy.position.set(p.x, py + 3.2 * p.s, p.z);
    dummy.scale.set(p.s, p.s * 1.1, p.s);
    dummy.updateMatrix();
    instFoliage1.setMatrixAt(idx, dummy.matrix);

    dummy.position.set(p.x, py + 4.9 * p.s, p.z);
    dummy.scale.set(p.s * 0.72, p.s * 0.82, p.s * 0.72);
    dummy.updateMatrix();
    instFoliage2.setMatrixAt(idx, dummy.matrix);
  });
  group.add(instTrunks, instFoliage1, instFoliage2);

  // Muñecos de nieve expresivos alrededor de la aldea
  const carrotMat = tracker.trackMat(new THREE.MeshStandardMaterial({ color: 0xff7b1c, roughness: 0.5 }));
  const hatMat = tracker.trackMat(new THREE.MeshStandardMaterial({ color: 0x222630, roughness: 0.7 }));
  const scarfMat = tracker.trackMat(new THREE.MeshStandardMaterial({ color: 0xe63946, roughness: 0.6 }));
  const snowmanCoords = [
    [-half * 0.58, -half * 0.52],
    [half * 0.56, half * 0.52],
    [-half * 0.68, half * 0.12],
    [half * 0.66, -half * 0.18],
  ];
  for (const [sx, sz] of snowmanCoords) {
    const sm = new THREE.Group();
    const sy = sampleBaseTerrainY(map, sx!, sz!);
    sm.position.set(sx!, sy, sz!);
    sm.rotation.y = Math.atan2(-sx!, -sz!);

    const b1 = new THREE.Mesh(tracker.trackGeo(new THREE.SphereGeometry(0.95, 12, 10)), snowCapMat);
    b1.position.y = 0.85;
    b1.castShadow = true;
    const b2 = new THREE.Mesh(tracker.trackGeo(new THREE.SphereGeometry(0.68, 12, 10)), snowCapMat);
    b2.position.y = 1.95;
    const b3 = new THREE.Mesh(tracker.trackGeo(new THREE.SphereGeometry(0.48, 12, 10)), snowCapMat);
    b3.position.y = 2.82;

    const scarf = new THREE.Mesh(tracker.trackGeo(new THREE.TorusGeometry(0.46, 0.12, 6, 14)), scarfMat);
    scarf.rotation.x = Math.PI / 2;
    scarf.position.y = 2.42;

    const nose = new THREE.Mesh(tracker.trackGeo(new THREE.ConeGeometry(0.11, 0.55, 8)), carrotMat);
    nose.rotation.x = Math.PI / 2;
    nose.position.set(0, 2.82, 0.58);

    const hatBrim = new THREE.Mesh(tracker.trackGeo(new THREE.CylinderGeometry(0.55, 0.55, 0.1, 12)), hatMat);
    hatBrim.position.y = 3.22;
    const hatTop = new THREE.Mesh(tracker.trackGeo(new THREE.CylinderGeometry(0.35, 0.38, 0.55, 12)), hatMat);
    hatTop.position.y = 3.52;

    sm.add(b1, b2, b3, scarf, nose, hatBrim, hatTop);
    group.add(sm);
  }

  // Faroles cálidos alrededor del lago congelado
  const lanternPostMat = tracker.trackMat(new THREE.MeshStandardMaterial({ color: 0x2c3645, roughness: 0.6 }));
  const lanternGlowMat = tracker.trackMat(new THREE.MeshBasicMaterial({ color: 0xffd778 }));
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + 0.2;
    const lx = Math.cos(a) * (half * 0.46);
    const lz = Math.sin(a) * (half * 0.46);
    const ly = sampleBaseTerrainY(map, lx, lz);
    const post = new THREE.Group();
    post.position.set(lx, ly, lz);
    const stem = new THREE.Mesh(tracker.trackGeo(new THREE.CylinderGeometry(0.1, 0.14, 3.6, 8)), lanternPostMat);
    stem.position.y = 1.8;
    const bulb = new THREE.Mesh(tracker.trackGeo(new THREE.OctahedronGeometry(0.42, 0)), lanternGlowMat);
    bulb.position.y = 3.75;
    post.add(stem, bulb);
    group.add(post);
  }

  // -------------------------------------------------------------------------
  // 6. CORDILLERA DE MONTAÑAS NEVADAS EN EL HORIZONTE
  // -------------------------------------------------------------------------
  const mtnRockMat = tracker.trackMat(
    new THREE.MeshStandardMaterial({ color: 0x5c7694, roughness: 0.9, flatShading: true })
  );
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * Math.PI * 2;
    const dist = half + 32 + (i % 3) * 8;
    const h = 16 + (i % 4) * 5.5;
    const r = 11 + (i % 3) * 3.5;
    const mtn = new THREE.Group();
    mtn.position.set(Math.cos(a) * dist, 0, Math.sin(a) * dist);
    const base = new THREE.Mesh(tracker.trackGeo(new THREE.ConeGeometry(r, h, 7)), mtnRockMat);
    base.position.y = h * 0.5 - 1;
    const peak = new THREE.Mesh(tracker.trackGeo(new THREE.ConeGeometry(r * 0.52, h * 0.46, 7)), snowCapMat);
    peak.position.y = h * 0.77 - 1;
    mtn.add(base, peak);
    group.add(mtn);
  }

  // -------------------------------------------------------------------------
  // 7. REMASTERIZACIÓN: AURORA BOREAL Y PINGÜINOS CARICATURESCOS ANIMADOS
  // -------------------------------------------------------------------------
  const auroraMat = tracker.trackMat(
    new THREE.MeshBasicMaterial({
      color: 0x4ef2c2,
      transparent: true,
      opacity: 0.28,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  const auroraBand = new THREE.Mesh(tracker.trackGeo(new THREE.PlaneGeometry(110, 14, 12, 1)), auroraMat);
  auroraBand.position.set(0, 26, -(half + 34));
  group.add(auroraBand);

  const pengBlack = tracker.trackMat(new THREE.MeshStandardMaterial({ color: 0x1e2430, roughness: 0.6 }));
  const pengWhite = tracker.trackMat(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.7 }));
  const pengBeak = tracker.trackMat(new THREE.MeshStandardMaterial({ color: 0xff922b, roughness: 0.5 }));
  const penguins: { node: THREE.Group; phase: number }[] = [];
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + 0.4;
    const px = Math.cos(a) * 14.8;
    const pz = Math.sin(a) * 11.4;
    const pg = new THREE.Group();
    pg.position.set(px, sampleBaseTerrainY(map, px, pz), pz);
    pg.rotation.y = Math.atan2(-px, -pz);
    const body = new THREE.Mesh(tracker.trackGeo(new THREE.CylinderGeometry(0.36, 0.48, 1.15, 10)), pengBlack);
    body.position.y = 0.58;
    const belly = new THREE.Mesh(tracker.trackGeo(new THREE.SphereGeometry(0.34, 8, 8)), pengWhite);
    belly.position.set(0, 0.55, 0.24);
    const head = new THREE.Mesh(tracker.trackGeo(new THREE.SphereGeometry(0.34, 10, 8)), pengBlack);
    head.position.y = 1.28;
    const beak = new THREE.Mesh(tracker.trackGeo(new THREE.ConeGeometry(0.11, 0.28, 6)), pengBeak);
    beak.rotation.x = Math.PI / 2;
    beak.position.set(0, 1.24, 0.36);
    pg.add(body, belly, head, beak);
    group.add(pg);
    penguins.push({ node: pg, phase: i * 1.3 });
  }

  const debugGroup = buildDebugCollidersGroup(map, tracker);
  group.add(debugGroup);

  return {
    group,
    windmillHub,
    occludableMeshes,
    debugGroup,
    updateVisuals(elapsed: number): void {
      iceUniforms.uTime.value = elapsed;
      auroraMat.opacity = 0.22 + Math.sin(elapsed * 1.1) * 0.08;
      auroraBand.position.y = 26 + Math.sin(elapsed * 0.7) * 1.6;
      for (const pg of penguins) {
        pg.node.rotation.z = Math.sin(elapsed * 5.2 + pg.phase) * 0.14;
      }

      // Humo animado saliendo de la chimenea de la cabaña
      for (const puff of smokePuffs) {
        const t = (elapsed * 0.32 + puff.phase) % 1;
        puff.mesh.position.set(
          puff.baseX + Math.sin(elapsed * 1.4 + puff.phase * 6) * 0.65 + t * 1.6,
          puff.baseY + t * 6.5,
          puff.baseZ - t * 1.2
        );
        const s = 0.55 + t * 1.5;
        puff.mesh.scale.set(s, s, s);
      }

      // Banderines de iglús ondeando con el viento helado
      for (const f of flagMeshes) {
        f.mesh.rotation.y = Math.sin(elapsed * 4.5 + f.phase) * 0.24;
      }

      // Brillo pulsante sutil en los cristales de hielo
      for (const c of crystalMeshes) {
        c.mesh.scale.y = 1 + Math.sin(elapsed * 2.2 + c.phase) * 0.03;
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
