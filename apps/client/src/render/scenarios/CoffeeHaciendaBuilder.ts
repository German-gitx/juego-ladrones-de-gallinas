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

/**
 * Escenario 28 — HACIENDA CAFETERA COLOMBIANA (Escenario Insignia de Yermain Games)
 * Paisaje Cultural Cafetero lleno de alegría, color y tradición:
 * - Gran hacienda cafetera blanca con balcones de madera coloridos y tejas de barro al norte.
 * - Altas Palmas de Cera del Quindío, cafetales con cerezas rojas, secadero central de café y caminos empedrados.
 * - Yipao caricaturesco colorido (sin marcas comerciales) cargado de bultos recorriendo el camino exterior.
 * - Colibríes y guacamayas volando sobre las montañas cafeteras verdes.
 * - Casitas cafeteras tradicionales blancas con zócalos y balcones del color del jugador como corrales.
 */
export function buildCoffeeHaciendaScene(map: FarmMapConfig): BuiltFarmScene {
  const group = new THREE.Group();
  group.name = 'CoffeeHaciendaWorld';
  const tracker = createResourceTracker();
  const rng = createSeededRng(20262828);
  const occludableMeshes: THREE.Mesh[] = [];
  const windmillHub = new THREE.Group();
  const macaws: { node: THREE.Group; radius: number; height: number; speed: number; phase: number }[] = [];
  const flagMeshes: { mesh: THREE.Mesh; phase: number }[] = [];

  const half = map.halfSize;

  // Terreno verde cafetero montañoso con colinas suaves y camino empedrado
  const span = half * 2 + 88;
  const terrainGeo = tracker.trackGeo(new THREE.PlaneGeometry(span, span, 76, 76));
  terrainGeo.rotateX(-Math.PI / 2);
  const pos = terrainGeo.attributes.position as THREE.BufferAttribute;
  const colors = new Float32Array(pos.count * 3);
  const cLush = new THREE.Color(0x52a641);
  const cCoffeeGreen = new THREE.Color(0x367a32);
  const cCobble = new THREE.Color(0xc9b79c);
  const tmp = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const d = Math.hypot(x, z);
    let y = sampleBaseTerrainY(map, x, z);
    if (Math.abs(x) > half + 4 || Math.abs(z) > half + 4) {
      const ed = Math.max(Math.abs(x) - half - 4, Math.abs(z) - half - 4);
      y += Math.sin(x * 0.08) * Math.cos(z * 0.07) * 2.2 + Math.min(ed * 0.16, 7.5);
    }
    pos.setY(i, y);

    const onRingRoad = Math.abs(d - half * 0.42) < 3.4;
    if (onRingRoad) {
      tmp.copy(cCobble);
    } else {
      const n = (Math.sin(x * 0.16) * Math.cos(z * 0.16) + 1) * 0.5;
      tmp.copy(cLush).lerp(cCoffeeGreen, n * 0.52);
    }
    colors[i * 3] = tmp.r;
    colors[i * 3 + 1] = tmp.g;
    colors[i * 3 + 2] = tmp.b;
  }
  terrainGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  terrainGeo.computeVertexNormals();
  const terrain = new THREE.Mesh(
    terrainGeo,
    tracker.trackMat(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 }))
  );
  terrain.receiveShadow = true;
  group.add(terrain);

  const whiteWallMat = tracker.trackMat(new THREE.MeshStandardMaterial({ color: 0xfbf8f1, roughness: 0.82 }));
  const terracottaMat = tracker.trackMat(new THREE.MeshStandardMaterial({ color: 0xc95232, roughness: 0.8 }));
  const woodTex = tracker.trackTex(createWoodPlanksTexture('#8f5932', '#6b3e1d', '#42240e', 4, 2));
  const woodMat = tracker.trackMat(new THREE.MeshStandardMaterial({ map: woodTex, roughness: 0.82 }));
  const coffeeBeanMat = tracker.trackMat(new THREE.MeshStandardMaterial({ color: 0x5c3317, roughness: 0.65 }));
  const cherryRedMat = tracker.trackMat(new THREE.MeshStandardMaterial({ color: 0xd92638, roughness: 0.45 }));
  const bushMat = tracker.trackMat(new THREE.MeshStandardMaterial({ color: 0x266b2d, roughness: 0.85 }));

  // Secadero de café central (plataforma de madera con granos secándose, coincide con col-coffee-dryer)
  const dryer = new THREE.Mesh(tracker.trackGeo(new THREE.BoxGeometry(8.8, 0.9, 6.4)), woodMat);
  dryer.position.set(0, 0.45, 0);
  dryer.receiveShadow = true;
  dryer.castShadow = true;
  const beansBed = new THREE.Mesh(tracker.trackGeo(new THREE.PlaneGeometry(7.6, 5.2)), coffeeBeanMat);
  beansBed.rotation.x = -Math.PI / 2;
  beansBed.position.set(0, 0.92, 0);
  group.add(dryer, beansBed);

  // Zonas energizantes de granos de café recién tostados (coinciden con surfaceZones)
  for (const zObj of map.surfaceZones ?? []) {
    const pad = new THREE.Mesh(
      tracker.trackGeo(new THREE.CircleGeometry(1, 24)),
      tracker.trackMat(new THREE.MeshBasicMaterial({ color: 0x8b4513, transparent: true, opacity: 0.42, side: THREE.DoubleSide }))
    );
    pad.rotation.x = -Math.PI / 2;
    pad.position.set(zObj.x, 0.06, zObj.z);
    pad.scale.set(zObj.rx, 1, zObj.rz);
    group.add(pad);
  }

  // Cafetales con cerezas rojas distribuidos en hileras decorativas
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * Math.PI * 2 + 0.1;
    const d = half * 0.28 + (i % 2) * 5.2;
    const cx = Math.cos(a) * d;
    const cz = Math.sin(a) * d;
    if (Math.abs(cx) < 6 && Math.abs(cz) < 5) continue;
    const cy = sampleBaseTerrainY(map, cx, cz);
    const shrub = new THREE.Group();
    shrub.position.set(cx, cy, cz);
    const leaves = new THREE.Mesh(tracker.trackGeo(new THREE.SphereGeometry(0.95, 8, 8)), bushMat);
    leaves.position.y = 0.75;
    shrub.add(leaves);
    for (let c = 0; c < 4; c++) {
      const ca = (c / 4) * Math.PI * 2;
      const cherry = new THREE.Mesh(tracker.trackGeo(new THREE.SphereGeometry(0.18, 6, 6)), cherryRedMat);
      cherry.position.set(Math.cos(ca) * 0.85, 0.85 + (c % 2) * 0.25, Math.sin(ca) * 0.85);
      shrub.add(cherry);
    }
    group.add(shrub);
  }

  // Palmas de Cera del Quindío (troncos esbeltos y altísimos con penacho verde)
  const palmTrunkMat = tracker.trackMat(new THREE.MeshStandardMaterial({ color: 0xd8cfc0, roughness: 0.85 }));
  const buildWaxPalm = (px: number, pz: number, h = 13.5): void => {
    const py = sampleBaseTerrainY(map, px, pz);
    const wp = new THREE.Group();
    wp.position.set(px, py, pz);
    const trunk = new THREE.Mesh(tracker.trackGeo(new THREE.CylinderGeometry(0.28, 0.45, h, 8)), palmTrunkMat);
    trunk.position.y = h * 0.5;
    trunk.castShadow = true;
    wp.add(trunk);
    for (let f = 0; f < 6; f++) {
      const a = (f / 6) * Math.PI * 2;
      const frond = new THREE.Mesh(tracker.trackGeo(new THREE.ConeGeometry(0.7, 3.6, 5)), bushMat);
      frond.rotation.z = Math.PI * 0.62;
      frond.rotation.y = a;
      frond.position.set(Math.cos(a) * 1.5, h - 0.2, Math.sin(a) * 1.5);
      wp.add(frond);
    }
    group.add(wp);
  };
  buildWaxPalm(-14, -8, 12.5);
  buildWaxPalm(14, 8, 13.0);
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2;
    const d = half + 9 + (i % 3) * 8;
    buildWaxPalm(Math.cos(a) * d, Math.sin(a) * d, 14 + (i % 4) * 2.5);
  }

  // Gran Hacienda Cafetera blanca con balcones coloridos al norte
  const hacienda = new THREE.Group();
  hacienda.position.set(0, 0, -(half + 13));
  const hWalls = new THREE.Mesh(tracker.trackGeo(new THREE.BoxGeometry(20, 7.2, 10)), whiteWallMat);
  hWalls.position.y = 3.6;
  hWalls.castShadow = true;
  const hRoof = new THREE.Mesh(tracker.trackGeo(new THREE.ConeGeometry(15.5, 4.4, 4)), terracottaMat);
  hRoof.rotation.y = Math.PI * 0.25;
  hRoof.scale.set(1.05, 1.0, 0.72);
  hRoof.position.y = 9.2;
  const hBalcony = new THREE.Mesh(
    tracker.trackGeo(new THREE.BoxGeometry(19.6, 1.2, 1.8)),
    tracker.trackMat(new THREE.MeshStandardMaterial({ color: 0x1e88e5, roughness: 0.6 }))
  );
  hBalcony.position.set(0, 4.1, 5.4);
  const hPlinth = new THREE.Mesh(
    tracker.trackGeo(new THREE.BoxGeometry(20.2, 1.4, 10.2)),
    tracker.trackMat(new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.75 }))
  );
  hPlinth.position.y = 0.7;
  hacienda.add(hWalls, hRoof, hBalcony, hPlinth);
  group.add(hacienda);

  // Yipao caricaturesco colorido (sin marcas) recorriendo el camino exterior
  const yipao = new THREE.Group();
  const yBody = new THREE.Mesh(
    tracker.trackGeo(new THREE.BoxGeometry(4.6, 2.0, 2.6)),
    tracker.trackMat(new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.5 }))
  );
  yBody.position.y = 1.4;
  const yStripe = new THREE.Mesh(
    tracker.trackGeo(new THREE.BoxGeometry(4.7, 0.55, 2.68)),
    tracker.trackMat(new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.5 }))
  );
  yStripe.position.y = 1.85;
  const yLoad = new THREE.Mesh(
    tracker.trackGeo(new THREE.BoxGeometry(2.6, 1.6, 2.2)),
    tracker.trackMat(new THREE.MeshStandardMaterial({ color: 0xd6b588, roughness: 0.9 }))
  );
  yLoad.position.set(-0.8, 3.1, 0);
  const yTireMat = tracker.trackMat(new THREE.MeshStandardMaterial({ color: 0x1f2937, roughness: 0.85 }));
  for (const wx of [-1.5, 1.5]) {
    for (const wz of [-1.35, 1.35]) {
      const tire = new THREE.Mesh(tracker.trackGeo(new THREE.CylinderGeometry(0.65, 0.65, 0.4, 12)), yTireMat);
      tire.rotation.x = Math.PI / 2;
      tire.position.set(wx, 0.65, wz);
      yipao.add(tire);
    }
  }
  yipao.add(yBody, yStripe, yLoad);
  group.add(yipao);

  // Guacamayas coloridas sobrevolando la hacienda
  const macawCols = [0xe63946, 0x2563eb, 0xfacc15];
  for (let i = 0; i < 4; i++) {
    const bird = new THREE.Group();
    const bMat = tracker.trackMat(new THREE.MeshBasicMaterial({ color: macawCols[i % macawCols.length] }));
    const wL = new THREE.Mesh(tracker.trackGeo(new THREE.BoxGeometry(1.2, 0.12, 0.42)), bMat);
    wL.position.x = -0.6;
    const wR = new THREE.Mesh(tracker.trackGeo(new THREE.BoxGeometry(1.2, 0.12, 0.42)), bMat);
    wR.position.x = 0.6;
    bird.add(wL, wR);
    group.add(bird);
    macaws.push({ node: bird, radius: 18 + i * 5, height: 12 + (i % 2) * 3, speed: 0.45 + i * 0.08, phase: i * 1.6 });
  }

  // Casitas cafeteras tradicionales como corrales temáticos (fachada blanca + zócalo/balcón de color + teja de barro)
  for (const corral of map.corrals) {
    const casita = new THREE.Group();
    const cy = sampleBaseTerrainY(map, corral.centerX, corral.centerZ);
    casita.position.set(corral.centerX, cy, corral.centerZ);
    const gateRot =
      corral.gateSide === 'south'
        ? 0
        : corral.gateSide === 'north'
          ? Math.PI
          : corral.gateSide === 'east'
            ? Math.PI * 0.5
            : -Math.PI * 0.5;
    casita.rotation.y = gateRot;

    const teamMat = tracker.trackMat(new THREE.MeshStandardMaterial({ color: corral.colorHex, roughness: 0.5 }));
    const walls = new THREE.Mesh(tracker.trackGeo(new THREE.BoxGeometry(5.6, 3.0, 3.2)), whiteWallMat);
    walls.position.set(0, 1.5, -1.8);
    walls.castShadow = true;
    casita.add(walls);
    occludableMeshes.push(walls);

    // Zócalo y marco de ventana/balcón del color del propietario
    const zocalo = new THREE.Mesh(tracker.trackGeo(new THREE.BoxGeometry(5.72, 0.95, 3.32)), teamMat);
    zocalo.position.set(0, 0.48, -1.8);
    const balcony = new THREE.Mesh(tracker.trackGeo(new THREE.BoxGeometry(5.8, 0.45, 0.9)), teamMat);
    balcony.position.set(0, 2.2, -0.05);
    const roof = new THREE.Mesh(tracker.trackGeo(new THREE.ConeGeometry(4.4, 2.2, 4)), terracottaMat);
    roof.rotation.y = Math.PI * 0.25;
    roof.position.set(0, 4.0, -1.8);
    casita.add(zocalo, balcony, roof);

    const pole = new THREE.Mesh(tracker.trackGeo(new THREE.CylinderGeometry(0.08, 0.1, 2.6, 8)), woodMat);
    pole.position.set(0, 5.4, -1.8);
    casita.add(pole);

    const fGeo = tracker.trackGeo(new THREE.PlaneGeometry(2.0, 1.0, 4, 1));
    fGeo.translate(1.0, 0, 0);
    const flag = new THREE.Mesh(
      fGeo,
      tracker.trackMat(new THREE.MeshStandardMaterial({ color: corral.colorHex, side: THREE.DoubleSide }))
    );
    flag.position.set(0, 6.2, -1.8);
    casita.add(flag);
    flagMeshes.push({ mesh: flag, phase: rng() * Math.PI * 2 });

    const badge = createCorralFlagSprite(corral, tracker);
    badge.position.set(0, 7.5, -1.8);
    casita.add(badge);

    group.add(casita);
    group.add(createCorralDeliveryMarker(corral, tracker, cy + 0.08));
  }

  const debugGroup = buildDebugCollidersGroup(map, tracker);
  group.add(debugGroup);

  return {
    group,
    windmillHub,
    occludableMeshes,
    debugGroup,
    updateVisuals(elapsed: number): void {
      // Yipao recorriendo la carretera panorámica alrededor de la hacienda
      const ya = elapsed * 0.24;
      const yr = half + 6.5;
      yipao.position.set(Math.cos(ya) * yr, 0, Math.sin(ya) * yr);
      yipao.rotation.y = -ya;

      for (const m of macaws) {
        const a = elapsed * m.speed + m.phase;
        m.node.position.set(Math.cos(a) * m.radius, m.height + Math.sin(elapsed * 2.5 + m.phase) * 0.8, Math.sin(a) * m.radius);
        m.node.rotation.y = -a;
      }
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
