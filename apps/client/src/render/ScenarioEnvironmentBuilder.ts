import * as THREE from 'three';
import type { ScenarioId } from '@chicken-heist/shared';
import type { FarmMapConfig } from '@chicken-heist/game-config';

export interface ScenarioDecorations {
  readonly group: THREE.Group;
  readonly animatedNodes: { node: THREE.Object3D; kind: 'spin' | 'bob' | 'spinZ'; speed: number; baseY: number }[];
  readonly hideDefaultBarnAndWindmill: boolean;
  dispose(): void;
}

/**
 * Construye hitos 3D temáticos, vegetación y arquitectura exclusiva para cada uno de los 16 escenarios
 * (conservando La Granja intacta con su granero rojo y molino originales).
 */
export function buildScenarioDecorations(map: FarmMapConfig): ScenarioDecorations {
  const group = new THREE.Group();
  const animatedNodes: ScenarioDecorations['animatedNodes'] = [];
  const geos: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geos.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    mats.push(m);
    return m;
  };

  const sid: ScenarioId = map.scenarioId;
  if (sid === 'la-granja') {
    return {
      group,
      animatedNodes,
      hideDefaultBarnAndWindmill: false,
      dispose: () => {},
    };
  }

  const edge = map.halfSize + 6;
  const barnX = map.barn.x;
  const barnZ = map.barn.z;
  const millX = map.windmill.x;
  const millZ = map.windmill.z;

  const toon = (color: number, emissive = 0x000000, emissiveIntensity = 0): THREE.MeshToonMaterial =>
    trackMat(
      new THREE.MeshToonMaterial({
        color,
        emissive,
        emissiveIntensity,
      })
    );

  // Helper: palmera tropical / jurásica
  const addPalmTree = (x: number, z: number, scale = 1): void => {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    g.scale.setScalar(scale);
    const trunk = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.32, 0.55, 7.5, 7)), toon(0x9c6644));
    trunk.position.y = 3.75;
    trunk.rotation.z = 0.14;
    trunk.castShadow = true;
    g.add(trunk);
    const frondMat = toon(0x2d9e48);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const frond = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.95, 4.2, 5)), frondMat);
      frond.position.set(Math.cos(a) * 1.6 - 0.5, 7.3, Math.sin(a) * 1.6);
      frond.rotation.z = Math.PI * 0.42;
      frond.rotation.y = -a;
      g.add(frond);
    }
    group.add(g);
  };

  // Helper: pino nevado / navideño
  const addPineTree = (x: number, z: number, festive: boolean): void => {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    const trunk = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.4, 0.55, 2.2, 7)), toon(0x6b3e26));
    trunk.position.y = 1.1;
    g.add(trunk);
    const leafMat = toon(festive ? 0x1b6e35 : 0x2a6f5b);
    const snowMat = toon(0xf4fbff);
    for (let i = 0; i < 3; i++) {
      const cone = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(2.6 - i * 0.55, 2.8, 8)), leafMat);
      cone.position.y = 3.2 + i * 1.9;
      cone.castShadow = true;
      g.add(cone);
      const cap = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(1.7 - i * 0.35, 0.9, 8)), snowMat);
      cap.position.y = 4.3 + i * 1.9;
      g.add(cap);
    }
    if (festive) {
      const star = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.65, 0)), toon(0xffe047, 0xffaa00, 0.7));
      star.position.y = 8.9;
      g.add(star);
      const ornColors = [0xe63946, 0xffe047, 0x4cc9f0, 0xff5ca8];
      for (let k = 0; k < 6; k++) {
        const a = (k / 6) * Math.PI * 2;
        const orn = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.32, 8, 8)), toon(ornColors[k % ornColors.length]!, ornColors[k % ornColors.length]!, 0.45));
        orn.position.set(Math.cos(a) * 1.7, 3.6 + (k % 3) * 1.6, Math.sin(a) * 1.7);
        g.add(orn);
      }
    }
    group.add(g);
  };

  if (sid === 'granja-congelada' || sid === 'navidad-granja') {
    const festive = sid === 'navidad-granja';
    for (const [tx, tz] of [[-edge + 4, -18], [edge - 4, -16], [-edge + 4, 18], [edge - 4, 18], [barnX - 10, barnZ], [millX + 8, millZ]] as const) {
      addPineTree(tx, tz, festive);
    }
    // Muñecos de nieve cartoon
    for (const [sx, sz] of [[barnX + 10, barnZ + 4], [-18, edge - 6]] as const) {
      const sm = new THREE.Group();
      sm.position.set(sx, 0, sz);
      const b1 = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(1.4, 12, 10)), toon(0xf5fbff));
      b1.position.y = 1.2;
      const b2 = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(1.0, 12, 10)), toon(0xf5fbff));
      b2.position.y = 3.0;
      const nose = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.22, 0.9, 6)), toon(0xff7b00));
      nose.position.set(0, 3.0, 1.0);
      nose.rotation.x = Math.PI * 0.5;
      const hat = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.75, 0.75, 1.1, 10)), toon(0x232933));
      hat.position.y = 4.2;
      sm.add(b1, b2, nose, hat);
      group.add(sm);
    }
    if (festive) {
      // Cajas de regalos gigantes
      const giftColors = [0xe63946, 0x2ec4b6, 0xffbe0b, 0x8338ec];
      for (let i = 0; i < 4; i++) {
        const gx = -18 + i * 12;
        const box = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.6, 2.6, 2.6)), toon(giftColors[i]!));
        box.position.set(gx, 1.3, barnZ + 4);
        const rib = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.72, 2.72, 0.45)), toon(0xffe047));
        rib.position.copy(box.position);
        group.add(box, rib);
      }
    }
  } else if (sid === 'el-volcan' || sid === 'valle-jurasico') {
    // Volcán gigante 3D con cráter de lava brillante
    const volc = new THREE.Group();
    volc.position.set(barnX, 0, barnZ - 4);
    const cone = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(13, 18, 10)), toon(0x4a3b3c));
    cone.position.y = 9;
    cone.castShadow = true;
    const lavaTop = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(3.4, 4.2, 1.4, 10)), toon(0xff5400, 0xff4500, 0.95));
    lavaTop.position.y = 17.6;
    volc.add(cone, lavaTop);
    group.add(volc);

    // Agujas de obsidiana / rocas volcánicas
    for (const [rx, rz] of [[millX, millZ], [-edge + 4, 14], [edge - 4, 16], [-edge + 5, -14]] as const) {
      const spire = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(2.6, 7.5, 6)), toon(0x3a2d2f));
      spire.position.set(rx, 3.7, rz);
      group.add(spire);
    }
    if (sid === 'valle-jurasico') {
      addPalmTree(millX - 6, millZ + 6, 1.3);
      addPalmTree(-edge + 6, -12, 1.25);
      addPalmTree(edge - 6, -10, 1.35);
    }
  } else if (sid === 'desierto-egipcio' || sid === 'viejo-oeste') {
    if (sid === 'desierto-egipcio') {
      // Pirámides doradas monumentales
      const pyr1 = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(12.5, 16, 4)), toon(0xe6b85c));
      pyr1.position.set(barnX, 8, barnZ - 2);
      pyr1.rotation.y = Math.PI * 0.25;
      const pyr2 = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(8.5, 11.5, 4)), toon(0xdca84c));
      pyr2.position.set(millX, 5.75, millZ - 2);
      pyr2.rotation.y = Math.PI * 0.25;
      group.add(pyr1, pyr2);
      addPalmTree(-edge + 5, 14, 1.1);
      addPalmTree(edge - 5, -14, 1.15);
    } else {
      // Saloon del Viejo Oeste + cactus saguaro 3D
      const saloon = new THREE.Group();
      saloon.position.set(barnX, 0, barnZ);
      const body = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(11, 7.5, 6.5)), toon(0xb5763a));
      body.position.y = 3.75;
      const sign = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(11.6, 2.4, 0.7)), toon(0x8c5320));
      sign.position.set(0, 8.6, 3.0);
      saloon.add(body, sign);
      group.add(saloon);

      const cactusMat = toon(0x3a9d4a);
      for (const [cx, cz] of [[millX, millZ], [-edge + 4, 16], [edge - 4, 16], [-edge + 5, -16], [edge - 5, -12]] as const) {
        const cac = new THREE.Group();
        cac.position.set(cx, 0, cz);
        const main = new THREE.Mesh(trackGeo(new THREE.CapsuleGeometry(0.65, 3.8, 6, 8)), cactusMat);
        main.position.y = 2.4;
        const armL = new THREE.Mesh(trackGeo(new THREE.CapsuleGeometry(0.42, 1.6, 5, 6)), cactusMat);
        armL.position.set(-1.1, 2.7, 0);
        armL.rotation.z = 0.5;
        const armR = new THREE.Mesh(trackGeo(new THREE.CapsuleGeometry(0.42, 1.4, 5, 6)), cactusMat);
        armR.position.set(1.1, 3.2, 0);
        armR.rotation.z = -0.5;
        cac.add(main, armL, armR);
        group.add(cac);
      }
    }
  } else if (sid === 'invasion-extraterrestre') {
    // OVNI gigante girando con rayo tractor neón
    const ufo = new THREE.Group();
    ufo.position.set(barnX, 13, barnZ);
    const saucer = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(3.2, 7.5, 2.2, 16)), toon(0x8c9eb0));
    const dome = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(3.4, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.5)), toon(0x55efc4, 0x00d2d3, 0.7));
    dome.position.y = 1.0;
    const beam = new THREE.Mesh(
      trackGeo(new THREE.ConeGeometry(5.5, 13, 14, 1, true)),
      trackMat(new THREE.MeshBasicMaterial({ color: 0x55efc4, transparent: true, opacity: 0.25, side: THREE.DoubleSide, depthWrite: false }))
    );
    beam.position.y = -6.5;
    ufo.add(saucer, dome, beam);
    group.add(ufo);
    animatedNodes.push({ node: ufo, kind: 'spin', speed: 0.85, baseY: 13 });

    // Cristales alienígenas luminosos
    for (const [cx, cz] of [[millX, millZ], [-edge + 4, 16], [edge - 4, 14], [-edge + 5, -14]] as const) {
      const crys = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(2.6, 0)), toon(0x9b5de5, 0x7b2cbf, 0.6));
      crys.scale.set(0.7, 1.8, 0.7);
      crys.position.set(cx, 3.2, cz);
      group.add(crys);
      animatedNodes.push({ node: crys, kind: 'bob', speed: 2.2, baseY: 3.2 });
    }
  } else if (sid === 'castillo-encantado' || sid === 'granja-embrujada') {
    // Castillo medieval con torres almenadas
    const castle = new THREE.Group();
    castle.position.set(barnX, 0, barnZ);
    const keep = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(11, 8, 7)), toon(0x6e7889));
    keep.position.y = 4;
    castle.add(keep);
    for (const tx of [-5.5, 5.5]) {
      const tower = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(2.1, 2.3, 12, 10)), toon(0x5b6475));
      tower.position.set(tx, 6, 1);
      const roof = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(2.7, 4.2, 10)), toon(0x4a235a));
      roof.position.set(tx, 14, 1);
      castle.add(tower, roof);
    }
    group.add(castle);

    // Fantasmas flotantes caricaturescos y calabazas iluminadas
    for (const [gx, gz] of [[millX, millZ], [-edge + 5, 16], [edge - 5, 16]] as const) {
      const ghost = new THREE.Mesh(
        trackGeo(new THREE.CapsuleGeometry(1.2, 1.6, 6, 10)),
        trackMat(new THREE.MeshBasicMaterial({ color: 0xe8f4ff, transparent: true, opacity: 0.72 }))
      );
      ghost.position.set(gx, 4.5, gz);
      group.add(ghost);
      animatedNodes.push({ node: ghost, kind: 'bob', speed: 2.4, baseY: 4.5 });
    }
  } else if (sid === 'barco-pirata' || sid === 'isla-tropical') {
    if (sid === 'barco-pirata') {
      // Mástil pirata gigante con vela desplegada
      const mast = new THREE.Group();
      mast.position.set(barnX, 0, barnZ);
      const pole = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.6, 0.85, 16, 8)), toon(0x6e3b1b));
      pole.position.y = 8;
      const sail = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(10.5, 8.5, 0.45)), toon(0xfaf0dc));
      sail.position.set(0, 10.5, 0.8);
      const skull = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(1.5, 10, 10)), toon(0x1f242b));
      skull.position.set(0, 10.5, 1.2);
      mast.add(pole, sail, skull);
      group.add(mast);
    }
    for (const [tx, tz] of [[millX, millZ], [-edge + 4, 16], [edge - 4, 16], [-edge + 5, -14]] as const) {
      addPalmTree(tx, tz, 1.2);
    }
  } else if (sid === 'reino-dulces') {
    // Paletas gigantes de caramelo y gomitas
    const candyColors = [0xff5ca8, 0x4cc9f0, 0xffe047, 0x9b5de5, 0x55efc4];
    const pts = [[barnX, barnZ], [millX, millZ], [-edge + 4, 16], [edge - 4, 16], [-edge + 5, -16], [edge - 5, -12]] as const;
    pts.forEach(([lx, lz], i) => {
      const lolli = new THREE.Group();
      lolli.position.set(lx, 0, lz);
      const stick = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.28, 0.28, 7.2, 8)), toon(0xffffff));
      stick.position.y = 3.6;
      const candy = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(2.6, 2.6, 0.9, 16)), toon(candyColors[i % candyColors.length]!));
      candy.rotation.x = Math.PI * 0.5;
      candy.position.y = 7.6;
      const swirl = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(1.4, 0.26, 8, 18)), toon(0xffffff));
      swirl.position.set(0, 7.6, 0.48);
      lolli.add(stick, candy, swirl);
      group.add(lolli);
    });
  } else if (sid === 'parque-diversiones') {
    // Rueda de la Fortuna giratoria gigante + carpa de circo
    const ferris = new THREE.Group();
    ferris.position.set(millX, 9.5, millZ);
    const wheel = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(7.2, 0.45, 8, 24)), toon(0xffbe0b));
    ferris.add(wheel);
    const cabColors = [0xe63946, 0x4cc9f0, 0x2ec4b6, 0xff5ca8, 0x8338ec, 0xffe047];
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const cab = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.6, 1.6, 1.6)), toon(cabColors[i % cabColors.length]!));
      cab.position.set(Math.cos(a) * 7.2, Math.sin(a) * 7.2, 0);
      ferris.add(cab);
    }
    group.add(ferris);
    animatedNodes.push({ node: ferris, kind: 'spinZ', speed: 0.55, baseY: 9.5 });

    const tent = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(7.5, 9.5, 10)), toon(0xe63946));
    tent.position.set(barnX, 4.75, barnZ);
    group.add(tent);
  } else if (sid === 'tren-carga' || sid === 'los-tejados') {
    // Edificios urbanos con ventanas iluminadas o vagones de carga
    const buildingColor = sid === 'tren-carga' ? 0x9c4221 : 0x5c677d;
    for (const [bx, bz, bh] of [[barnX, barnZ, 12], [millX, millZ, 15], [-edge + 5, 16, 11], [edge - 5, 16, 13]] as const) {
      const bldg = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(8.5, bh, 6.5)), toon(buildingColor));
      bldg.position.set(bx, bh * 0.5, bz);
      group.add(bldg);
      const win = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(5.5, 1.4, 6.7)), toon(0xffe066, 0xffc300, 0.6));
      win.position.set(bx, bh * 0.65, bz);
      group.add(win);
    }
  }

  // =========================================================================
  // DECORACIÓN INTERIOR DE LA ARENA (reemplaza cultivos y fardos de granja)
  // =========================================================================
  const isNonFarm =
    sid !== 'granja-congelada' && sid !== 'navidad-granja' && sid !== 'granja-embrujada';

  if (isNonFarm) {
    // Reemplazar cada parcela de cultivo con un elemento icónico 3D del bioma
    for (let i = 0; i < map.crops.length; i++) {
      const zone = map.crops[i]!;
      const zx = zone.x;
      const zz = zone.z;

      if (sid === 'el-volcan' || sid === 'valle-jurasico') {
        // Cráteres/géiseres humeantes con brillo de magma
        const ring = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(2.1, 0.45, 8, 16)), toon(0x3a2d2f));
        ring.rotation.x = Math.PI * 0.5;
        ring.position.set(zx, 0.25, zz);
        const core = new THREE.Mesh(
          trackGeo(new THREE.CircleGeometry(1.85, 14)),
          toon(sid === 'el-volcan' ? 0xff5400 : 0x2ec4b6, sid === 'el-volcan' ? 0xff4500 : 0x00b4d8, 0.85)
        );
        core.rotation.x = -Math.PI * 0.5;
        core.position.set(zx, 0.16, zz);
        group.add(ring, core);
      } else if (sid === 'invasion-extraterrestre') {
        // Plataformas holográficas alienígenas con cristales flotantes
        const pad = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(2.4, 2.7, 0.35, 12)), toon(0x3a2b7a));
        pad.position.set(zx, 0.18, zz);
        const halo = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(2.2, 0.12, 8, 18)), toon(0x55efc4, 0x00e5e8, 0.9));
        halo.rotation.x = Math.PI * 0.5;
        halo.position.set(zx, 0.4, zz);
        const orb = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.95, 0)), toon(0x9b5de5, 0x7b2cbf, 0.7));
        orb.position.set(zx, 2.2, zz);
        group.add(pad, halo, orb);
        animatedNodes.push({ node: orb, kind: 'bob', speed: 2.6 + i * 0.4, baseY: 2.2 });
      } else if (sid === 'reino-dulces') {
        // Cupcakes gigantes y gomitas de colores dentro de la arena
        const base = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(1.7, 1.3, 1.4, 12)), toon(0xf4a261));
        base.position.set(zx, 0.7, zz);
        const icingColors = [0xff5ca8, 0x4cc9f0, 0xffe047, 0x9b5de5];
        const icing = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(1.75, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.55)), toon(icingColors[i % icingColors.length]!));
        icing.position.set(zx, 1.35, zz);
        const cherry = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.42, 8, 8)), toon(0xe63946));
        cherry.position.set(zx, 3.1, zz);
        group.add(base, icing, cherry);
      } else if (sid === 'desierto-egipcio') {
        // Pilares de arenisca egipcios y vasijas doradas
        const col = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.8, 0.95, 3.8, 10)), toon(0xe2b866));
        col.position.set(zx, 1.9, zz);
        const cap = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.2, 0.5, 2.2)), toon(0xc99a44));
        cap.position.set(zx, 3.9, zz);
        group.add(col, cap);
      } else if (sid === 'viejo-oeste') {
        // Ruedas de carreta y rocas del cañón rojizo
        const rock = new THREE.Mesh(trackGeo(new THREE.DodecahedronGeometry(1.7, 0)), toon(0xb5653b));
        rock.scale.set(1.3, 0.85, 1.1);
        rock.position.set(zx, 0.95, zz);
        group.add(rock);
      } else if (sid === 'barco-pirata') {
        // Cofres del tesoro pirata con monedas doradas
        const chest = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.2, 1.3, 1.5)), toon(0x7c451f));
        chest.position.set(zx, 0.65, zz);
        const gold = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.9, 0.4, 1.2)), toon(0xffd43b, 0xffaa00, 0.45));
        gold.position.set(zx, 1.4, zz);
        group.add(chest, gold);
      } else if (sid === 'isla-tropical') {
        // Sombrillas playeras coloridas
        const pole = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.12, 0.12, 3.2, 6)), toon(0xffffff));
        pole.position.set(zx, 1.6, zz);
        const umbColors = [0xff595e, 0x1982c4, 0xffca3a, 0x8ac926];
        const top = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(2.4, 1.1, 8)), toon(umbColors[i % umbColors.length]!));
        top.position.set(zx, 3.2, zz);
        group.add(pole, top);
      } else if (sid === 'castillo-encantado') {
        // Braseros medievales de piedra con llama naranja brillante
        const ped = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.75, 1.0, 2.0, 8)), toon(0x5b6475));
        ped.position.set(zx, 1.0, zz);
        const flame = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.7, 1.5, 7)), toon(0xff7b00, 0xff5400, 0.9));
        flame.position.set(zx, 2.7, zz);
        group.add(ped, flame);
        animatedNodes.push({ node: flame, kind: 'bob', speed: 5.5, baseY: 2.7 });
      } else if (sid === 'parque-diversiones') {
        // Racimos de globos festivos flotantes
        const bColors = [0xe63946, 0x4cc9f0, 0xffe047, 0xff5ca8];
        const cluster = new THREE.Group();
        cluster.position.set(zx, 3.6, zz);
        for (let k = 0; k < 3; k++) {
          const bal = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.85, 10, 10)), toon(bColors[(i + k) % bColors.length]!));
          bal.position.set((k - 1) * 0.95, k === 1 ? 0.6 : 0, 0);
          cluster.add(bal);
        }
        group.add(cluster);
        animatedNodes.push({ node: cluster, kind: 'bob', speed: 2.2 + i * 0.3, baseY: 3.6 });
      } else if (sid === 'tren-carga' || sid === 'los-tejados') {
        // Contenedores metálicos de carga o unidades de ventilación urbanas
        const crateColors = sid === 'tren-carga' ? [0xc0392b, 0x2980b9, 0xd4ac0d, 0x27ae60] : [0x7f8c8d, 0x95a5a6];
        const crate = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.8, 1.6, 2.0)), toon(crateColors[i % crateColors.length]!));
        crate.position.set(zx, 0.8, zz);
        group.add(crate);
      }
    }
  }

  return {
    group,
    animatedNodes,
    hideDefaultBarnAndWindmill: sid !== 'granja-congelada' && sid !== 'navidad-granja',
    dispose: () => {
      for (const g of geos) g.dispose();
      for (const m of mats) m.dispose();
    },
  };
}
