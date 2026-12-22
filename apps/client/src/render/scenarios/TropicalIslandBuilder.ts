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
  createWoodPlanksTexture,
} from './ScenarioSharedHelpers.js';

function createSandTexture(repeatX = 10, repeatY = 10): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#f5d98e';
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 180; i++) {
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,248,220,0.45)' : 'rgba(210,165,86,0.28)';
    ctx.fillRect((i * 53) % 256, (i * 97) % 256, 4 + (i % 6), 2);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  return tex;
}

/**
 * Escenario 08 — ISLA TROPICAL (Rediseño Integral)
 * Isla paradisíaca rodeada por un océano turquesa animado:
 * - Playa de arena dorada, vegetación selvática central y laguna turquesa lateral (NO río central).
 * - Cabañas de palma sobre bambú con techos de paja y antorchas como corrales temáticos.
 * - Quiosco tiki central, palmeras curvas con cocos, sombrillas playeras, barca de madera y muelles.
 */
export function buildTropicalIslandScene(map: FarmMapConfig): BuiltFarmScene {
  const group = new THREE.Group();
  group.name = 'TropicalIslandWorld';
  const tracker = createResourceTracker();
  const rng = createSeededRng(20260808);
  const occludableMeshes: THREE.Mesh[] = [];
  const windmillHub = new THREE.Group();
  const palmCrowns: { node: THREE.Object3D; phase: number }[] = [];
  const flagMeshes: { mesh: THREE.Mesh; phase: number }[] = [];

  const radius = map.boundsRadius ?? map.halfSize - 1;

  // -------------------------------------------------------------------------
  // 1. OCÉANO TURQUESA ANIMADO CON ESPUMA EN LA ORILLA DE LA ISLA
  // -------------------------------------------------------------------------
  const seaUniforms = {
    uTime: { value: 0 },
    uIslandR: { value: radius + 2.4 },
  };
  const seaGeo = tracker.trackGeo(new THREE.PlaneGeometry(340, 340, 64, 64));
  seaGeo.rotateX(-Math.PI / 2);
  const seaMat = tracker.trackMat(
    new THREE.ShaderMaterial({
      uniforms: seaUniforms,
      vertexShader: `
        uniform float uTime;
        varying vec3 vWp;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          wp.y += sin(wp.x * 0.14 + uTime * 1.7) * 0.28 + cos(wp.z * 0.16 - uTime * 1.3) * 0.24;
          vWp = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform float uIslandR;
        varying vec3 vWp;
        void main() {
          float d = length(vWp.xz);
          vec3 shallow = vec3(0.14, 0.80, 0.85);
          vec3 deep = vec3(0.05, 0.42, 0.72);
          vec3 foam = vec3(0.95, 0.99, 1.0);
          vec3 col = mix(shallow, deep, smoothstep(uIslandR, uIslandR + 38.0, d));
          float shoreWave = sin((d - uIslandR) * 1.8 - uTime * 3.2) * 0.5 + 0.5;
          float shoreMask = smoothstep(uIslandR + 7.5, uIslandR - 0.5, d);
          col = mix(col, foam, shoreMask * shoreWave * 0.72);
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    })
  );
  const seaMesh = new THREE.Mesh(seaGeo, seaMat);
  seaMesh.position.y = -1.15;
  group.add(seaMesh);

  // -------------------------------------------------------------------------
  // 2. TERRENO DE LA ISLA (ARENA DORADA + CENTRO SELVÁTICO VERDE)
  // -------------------------------------------------------------------------
  const sandTex = tracker.trackTex(createSandTexture(10, 10));
  const islandGeo = tracker.trackGeo(new THREE.CircleGeometry(radius + 3.2, 64, 0, Math.PI * 2));
  // Usar malla densa plana recortada en disco para respetar colinas sampleBaseTerrainY
  const gridSpan = (radius + 3.5) * 2;
  const terrainGeo = tracker.trackGeo(new THREE.PlaneGeometry(gridSpan, gridSpan, 72, 72));
  terrainGeo.rotateX(-Math.PI / 2);
  const posAttr = terrainGeo.attributes.position as THREE.BufferAttribute;
  const colors = new Float32Array(posAttr.count * 3);
  const cSand = new THREE.Color(0xf7dc94);
  const cJungle = new THREE.Color(0x5bbf4c);
  const cWetSand = new THREE.Color(0xdcb86a);
  const tmp = new THREE.Color();

  for (let i = 0; i < posAttr.count; i++) {
    const x = posAttr.getX(i);
    const z = posAttr.getZ(i);
    const d = Math.hypot(x, z);
    let y = sampleBaseTerrainY(map, x, z);
    if (d > radius - 1.5) {
      const t = Math.min(1, (d - (radius - 1.5)) / 5.0);
      y -= t * 2.2;
    }
    posAttr.setY(i, y);

    if (d < radius * 0.55) {
      const mixT = Math.max(0, Math.min(1, (d - radius * 0.34) / (radius * 0.21)));
      tmp.copy(cJungle).lerp(cSand, mixT);
    } else if (d > radius - 3.5) {
      tmp.copy(cWetSand);
    } else {
      tmp.copy(cSand);
    }
    colors[i * 3] = tmp.r;
    colors[i * 3 + 1] = tmp.g;
    colors[i * 3 + 2] = tmp.b;
  }
  terrainGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  terrainGeo.computeVertexNormals();
  // Descartar geometría auxiliar no usada
  void islandGeo;

  const islandMesh = new THREE.Mesh(
    terrainGeo,
    tracker.trackMat(new THREE.MeshStandardMaterial({ map: sandTex, vertexColors: true, roughness: 0.88 }))
  );
  islandMesh.receiveShadow = true;
  group.add(islandMesh);

  // Laguna turquesa lateral (coincide con surfaceZones wetDeck)
  const lagoonMat = tracker.trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x18c4d8,
      roughness: 0.14,
      metalness: 0.18,
      transparent: true,
      opacity: 0.78,
    })
  );
  for (const zObj of map.surfaceZones ?? []) {
    if (zObj.kind !== 'wetDeck') continue;
    const lgGeo = tracker.trackGeo(new THREE.CircleGeometry(1, 36));
    lgGeo.rotateX(-Math.PI / 2);
    const lg = new THREE.Mesh(lgGeo, lagoonMat);
    lg.position.set(zObj.x, 0.05, zObj.z);
    lg.scale.set(zObj.rx, 1, zObj.rz);
    group.add(lg);
  }

  // Muelle de madera saliendo al mar en el borde sur
  const woodTex = tracker.trackTex(createWoodPlanksTexture('#a87340', '#7e5226', '#4c2e12', 4, 2));
  const woodMat = tracker.trackMat(new THREE.MeshStandardMaterial({ map: woodTex, roughness: 0.82 }));
  const thatchMat = tracker.trackMat(new THREE.MeshStandardMaterial({ color: 0xe3b857, roughness: 0.92 }));
  const bambooMat = tracker.trackMat(new THREE.MeshStandardMaterial({ color: 0xc2a153, roughness: 0.8 }));
  const palmLeafMat = tracker.trackMat(
    new THREE.MeshStandardMaterial({ color: 0x2ea043, roughness: 0.75, side: THREE.DoubleSide })
  );

  const pier = new THREE.Mesh(tracker.trackGeo(new THREE.BoxGeometry(5.5, 0.45, 14)), woodMat);
  pier.position.set(0, -0.35, radius + 5.5);
  pier.castShadow = true;
  group.add(pier);

  // -------------------------------------------------------------------------
  // 3. QUIOSCO TIKI CENTRAL Y PALMERAS CON COCOS
  // -------------------------------------------------------------------------
  const kiosk = new THREE.Group();
  const ky = sampleBaseTerrainY(map, -4.0, 2.0);
  kiosk.position.set(-4.0, ky, 2.0);
  const kCounter = new THREE.Mesh(tracker.trackGeo(new THREE.CylinderGeometry(2.1, 2.2, 1.4, 10)), bambooMat);
  kCounter.position.y = 0.7;
  kCounter.castShadow = true;
  const kRoof = new THREE.Mesh(tracker.trackGeo(new THREE.ConeGeometry(3.4, 2.2, 10)), thatchMat);
  kRoof.position.y = 4.2;
  kRoof.castShadow = true;
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2;
    const p = new THREE.Mesh(tracker.trackGeo(new THREE.CylinderGeometry(0.14, 0.16, 3.3, 8)), bambooMat);
    p.position.set(Math.cos(a) * 1.75, 1.65, Math.sin(a) * 1.75);
    kiosk.add(p);
  }
  kiosk.add(kCounter, kRoof);
  group.add(kiosk);

  // Helper de palmera tropical con tronco segmentado, hojas arqueadas y cocos
  const cocoMat = tracker.trackMat(new THREE.MeshStandardMaterial({ color: 0x5c3718, roughness: 0.85 }));
  const buildPalm = (px: number, pz: number, scale = 1.0): void => {
    const palm = new THREE.Group();
    const py = sampleBaseTerrainY(map, px, pz);
    palm.position.set(px, py, pz);
    const lean = (rng() - 0.5) * 0.25;
    const trunk = new THREE.Mesh(
      tracker.trackGeo(new THREE.CylinderGeometry(0.28 * scale, 0.48 * scale, 7.2 * scale, 8)),
      bambooMat
    );
    trunk.position.y = 3.6 * scale;
    trunk.rotation.z = lean;
    trunk.castShadow = true;
    palm.add(trunk);

    const crown = new THREE.Group();
    crown.position.set(-Math.sin(lean) * 3.4 * scale, 7.0 * scale, 0);
    for (let f = 0; f < 6; f++) {
      const a = (f / 6) * Math.PI * 2;
      const frond = new THREE.Mesh(
        tracker.trackGeo(new THREE.ConeGeometry(0.75 * scale, 3.8 * scale, 5)),
        palmLeafMat
      );
      frond.rotation.z = Math.PI * 0.62;
      frond.rotation.y = a;
      frond.position.set(Math.cos(a) * 1.6 * scale, -0.25 * scale, Math.sin(a) * 1.6 * scale);
      crown.add(frond);
    }
    for (let c = 0; c < 3; c++) {
      const ca = (c / 3) * Math.PI * 2;
      const coco = new THREE.Mesh(tracker.trackGeo(new THREE.SphereGeometry(0.32 * scale, 8, 8)), cocoMat);
      coco.position.set(Math.cos(ca) * 0.45 * scale, -0.45 * scale, Math.sin(ca) * 0.45 * scale);
      crown.add(coco);
    }
    palm.add(crown);
    group.add(palm);
    palmCrowns.push({ node: crown, phase: rng() * Math.PI * 2 });
  };

  // Palmeras interiores (coinciden con cylinderColliders) + palmeras perimetrales playeras
  buildPalm(-13.5, -5.0, 1.15);
  buildPalm(14.0, -10.5, 1.1);
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2 + 0.12;
    const d = radius - 2.2;
    buildPalm(Math.cos(a) * d, Math.sin(a) * d, 0.85 + rng() * 0.4);
  }

  // Sombrillas playeras coloridas
  const umbrellaColors = [0xff595e, 0xffca3a, 0x1982c4, 0x8ac926];
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + 0.6;
    const ux = Math.cos(a) * (radius * 0.46);
    const uz = Math.sin(a) * (radius * 0.46);
    const uy = sampleBaseTerrainY(map, ux, uz);
    const umb = new THREE.Group();
    umb.position.set(ux, uy, uz);
    const pole = new THREE.Mesh(tracker.trackGeo(new THREE.CylinderGeometry(0.08, 0.08, 2.8, 6)), woodMat);
    pole.position.y = 1.4;
    const top = new THREE.Mesh(
      tracker.trackGeo(new THREE.ConeGeometry(1.9, 0.75, 10)),
      tracker.trackMat(new THREE.MeshStandardMaterial({ color: umbrellaColors[i], roughness: 0.65 }))
    );
    top.position.y = 2.85;
    top.castShadow = true;
    umb.add(pole, top);
    group.add(umb);
  }

  // -------------------------------------------------------------------------
  // 4. CABAÑAS DE PALMA COMO CORRALES TEMÁTICOS
  // -------------------------------------------------------------------------
  for (const corral of map.corrals) {
    const hut = new THREE.Group();
    const hy = sampleBaseTerrainY(map, corral.centerX, corral.centerZ);
    hut.position.set(corral.centerX, hy, corral.centerZ);
    const gateRot =
      corral.gateSide === 'south'
        ? 0
        : corral.gateSide === 'north'
          ? Math.PI
          : corral.gateSide === 'east'
            ? Math.PI * 0.5
            : -Math.PI * 0.5;
    hut.rotation.y = gateRot;

    const teamMat = tracker.trackMat(new THREE.MeshStandardMaterial({ color: corral.colorHex, roughness: 0.55 }));

    // Cabaña de bambú + techo cónico de palma
    const baseHut = new THREE.Mesh(tracker.trackGeo(new THREE.BoxGeometry(5.4, 2.5, 3.2)), bambooMat);
    baseHut.position.set(0, 1.25, -1.8);
    baseHut.castShadow = true;
    hut.add(baseHut);
    occludableMeshes.push(baseHut);

    const hutRoof = new THREE.Mesh(tracker.trackGeo(new THREE.ConeGeometry(4.2, 2.6, 8)), thatchMat);
    hutRoof.position.set(0, 3.7, -1.8);
    hutRoof.castShadow = true;
    hut.add(hutRoof);

    // Cinta de color del jugador bajo el techo + cerca de bambú lateral
    const band = new THREE.Mesh(tracker.trackGeo(new THREE.BoxGeometry(5.6, 0.42, 3.4)), teamMat);
    band.position.set(0, 2.45, -1.8);
    hut.add(band);

    for (const side of [-1, 1]) {
      const fence = new THREE.Mesh(
        tracker.trackGeo(new THREE.BoxGeometry(0.28, 1.0, corral.halfZ * 1.7)),
        bambooMat
      );
      fence.position.set(side * (corral.halfX - 0.35), 0.5, 0.3);
      hut.add(fence);
    }

    const pole = new THREE.Mesh(tracker.trackGeo(new THREE.CylinderGeometry(0.08, 0.1, 3.2, 8)), bambooMat);
    pole.position.set(0, 5.4, -1.8);
    hut.add(pole);

    const fGeo = tracker.trackGeo(new THREE.PlaneGeometry(2.0, 1.0, 4, 1));
    fGeo.translate(1.0, 0, 0);
    const flag = new THREE.Mesh(
      fGeo,
      tracker.trackMat(new THREE.MeshStandardMaterial({ color: corral.colorHex, side: THREE.DoubleSide }))
    );
    flag.position.set(0, 6.4, -1.8);
    hut.add(flag);
    flagMeshes.push({ mesh: flag, phase: rng() * Math.PI * 2 });

    const badge = createCorralFlagSprite(corral, tracker);
    badge.position.set(0, 7.6, -1.8);
    hut.add(badge);

    group.add(hut);
    group.add(createCorralDeliveryMarker(corral, tracker, hy + 0.08));
  }

  const debugGroup = buildDebugCollidersGroup(map, tracker);
  group.add(debugGroup);

  return {
    group,
    windmillHub,
    occludableMeshes,
    debugGroup,
    updateVisuals(elapsed: number): void {
      seaUniforms.uTime.value = elapsed;
      for (const pc of palmCrowns) {
        pc.node.rotation.z = Math.sin(elapsed * 1.9 + pc.phase) * 0.07;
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
