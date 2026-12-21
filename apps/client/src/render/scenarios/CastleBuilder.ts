import * as THREE from 'three';
import { createSeededRng } from '@chicken-heist/shared';
import type { CorralConfig } from '@chicken-heist/shared';
import type { FarmMapConfig } from '@chicken-heist/game-config';
import {
  DRAWBRIDGE_PERIOD_SEC,
  DRAWBRIDGE_OFFSET_SEC,
  DRAWBRIDGE_UP_SEC,
  DRAWBRIDGE_WARN_SEC,
} from '@chicken-heist/simulation';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { BuiltFarmScene } from '../FarmSceneBuilder.js';
import {
  buildDebugCollidersGroup,
  createCorralDeliveryMarker,
  createCorralFlagSprite,
  createResourceTracker,
  type ScenarioResourceTracker,
} from './ScenarioSharedHelpers.js';

const NOISE_GLSL = `
  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
               mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
  }
`;

/** Agua encantada del foso: índigo profundo con destellos fantasmales que derivan. */
function createMoatWaterMaterial(
  tracker: ScenarioResourceTracker,
  uTime: { value: number },
  baseHex: number
): THREE.ShaderMaterial {
  return tracker.trackMat(
    new THREE.ShaderMaterial({
      uniforms: { uTime, uBase: { value: new THREE.Color(baseHex) } },
      vertexShader: `
        varying vec3 vPos;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vPos = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform vec3 uBase;
        varying vec3 vPos;
        ${NOISE_GLSL}
        void main() {
          vec2 p = vPos.xz * 0.35;
          vec2 warp = vec2(noise(p + uTime * 0.18), noise(p - uTime * 0.14)) * 1.6;
          float n = noise(p * 1.8 + warp) * 0.6 + noise(p * 5.0 - warp + uTime * 0.3) * 0.4;
          float glint = smoothstep(0.62, 0.8, n) * (0.55 + 0.45 * sin(uTime * 2.2 + n * 14.0));
          vec3 deep = uBase * 0.55;
          vec3 ghost = vec3(0.45, 0.95, 0.95);
          vec3 col = mix(deep, uBase * 1.5, smoothstep(0.3, 0.7, n));
          col += ghost * glint * 0.55;
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    })
  );
}

/** Adoquines de piedra gris azulada con juntas oscuras. */
function createCobbleTexture(
  tracker: ScenarioResourceTracker,
  repeat: number,
  base: string,
  tones: readonly string[]
): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const rng = createSeededRng(606 + repeat);
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, size, size);
  const cell = 64;
  for (let row = 0; row < size / cell; row++) {
    for (let col = -1; col < size / cell; col++) {
      const x = col * cell + (row % 2) * (cell / 2);
      const y = row * cell;
      ctx.fillStyle = tones[Math.floor(rng() * tones.length)]!;
      ctx.fillRect(x + 2, y + 2, cell - 4, cell - 4);
      ctx.strokeStyle = 'rgba(15,18,32,0.55)';
      ctx.lineWidth = 3;
      ctx.strokeRect(x + 1.5, y + 1.5, cell - 3, cell - 3);
    }
  }
  const tex = tracker.trackTex(new THREE.CanvasTexture(canvas));
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeat, repeat);
  tex.anisotropy = 4;
  return tex;
}

const smooth = (a: number, b: number, x: number): number => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/**
 * Escenario 06 — EL CASTILLO ENCANTADO
 * Patio cuadrado de cuatro cuadrantes: torreones-corral en el perímetro, muros interiores con
 * puertas, plaza de piedra pulida y un foso encantado que rodea el salón del trono. Cuatro puentes
 * levadizos se alzan por turnos (con aviso de luz roja) y la niebla fantasmal cae cada minuto.
 */
export function buildCastleScene(map: FarmMapConfig): BuiltFarmScene {
  const c = map.castle!;
  const R = map.halfSize;
  const group = new THREE.Group();
  group.name = 'CastleWorld';
  const tracker = createResourceTracker();
  const rng = createSeededRng(606606);
  const occludableMeshes: THREE.Mesh[] = [];
  const uTime = { value: 0 };

  const std = (color: number, extra: Partial<THREE.MeshStandardMaterialParameters> = {}) =>
    tracker.trackMat(new THREE.MeshStandardMaterial({ color, roughness: 0.88, flatShading: true, ...extra }));
  const glow = (color: number, extra: Partial<THREE.MeshBasicMaterialParameters> = {}) =>
    tracker.trackMat(new THREE.MeshBasicMaterial({ color, ...extra }));
  const geo = <T extends THREE.BufferGeometry>(g: T): T => tracker.trackGeo(g);
  const add = (
    parent: THREE.Object3D,
    geometry: THREE.BufferGeometry,
    material: THREE.Material,
    x: number,
    y: number,
    z: number,
    shadow = true
  ): THREE.Mesh => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    mesh.castShadow = shadow;
    mesh.receiveShadow = shadow;
    parent.add(mesh);
    return mesh;
  };
  /** Anillo cuadrado (o cuadrado completo si `innerHalf` es 0) tumbado sobre el plano XZ. */
  const squareRing = (outerHalf: number, innerHalf: number): THREE.ShapeGeometry => {
    const shape = new THREE.Shape();
    shape.moveTo(-outerHalf, -outerHalf);
    shape.lineTo(outerHalf, -outerHalf);
    shape.lineTo(outerHalf, outerHalf);
    shape.lineTo(-outerHalf, outerHalf);
    shape.lineTo(-outerHalf, -outerHalf);
    if (innerHalf > 0) {
      const hole = new THREE.Path();
      hole.moveTo(-innerHalf, -innerHalf);
      hole.lineTo(-innerHalf, innerHalf);
      hole.lineTo(innerHalf, innerHalf);
      hole.lineTo(innerHalf, -innerHalf);
      hole.lineTo(-innerHalf, -innerHalf);
      shape.holes.push(hole);
    }
    const g = geo(new THREE.ShapeGeometry(shape));
    g.rotateX(-Math.PI / 2);
    return g;
  };

  const stone = std(0x6f7787);
  const stoneLight = std(0x8d96a8);
  const stoneDark = std(0x4a5063);
  const wood = std(0x6b4a2f, { roughness: 0.95 });
  const woodDark = std(0x4b321f, { roughness: 0.95 });
  const gold = std(0xe8b730, { emissive: 0x6b4a00, emissiveIntensity: 0.6, roughness: 0.35, metalness: 0.5 });
  const slateRoof = std(0x35407a);
  const torchPole = std(0x2c2430);
  const flameMat = glow(0xffa32e);
  const flameCore = glow(0xffe08a);
  const crystalMat = std(0x7ee8ff, { emissive: 0x2fc0e0, emissiveIntensity: 1.1, roughness: 0.25 });

  // --- Suelo: patio de adoquines, plaza pulida y mar de fondo -------------------
  const courtTex = createCobbleTexture(tracker, 1, '#6b7282', ['#757d8f', '#686f80', '#7d8598', '#5f6677']);
  courtTex.repeat.set(1, 1);
  const courtGeo = squareRing(R + 1, c.moatOuterHalf);
  const cu = courtGeo.attributes.uv as THREE.BufferAttribute;
  const cp = courtGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < cu.count; i++) cu.setXY(i, cp.getX(i) / 16, cp.getZ(i) / 16);
  add(group, courtGeo, std(0xffffff, { map: courtTex, flatShading: false }), 0, 0, 0, false).receiveShadow = true;

  const polishedTex = createCobbleTexture(tracker, 1, '#9aa3b8', ['#a8b0c4', '#9199ad', '#b2bace']);
  const polishedMat = std(0xffffff, { map: polishedTex, flatShading: false, roughness: 0.35, metalness: 0.15 });
  for (const z of map.surfaceZones ?? []) {
    if (z.kind !== 'polishedStone') continue;
    const slab = geo(new THREE.PlaneGeometry(z.rx * 2, z.rz * 2));
    slab.rotateX(-Math.PI / 2);
    const uv = slab.attributes.uv as THREE.BufferAttribute;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * z.rx * 0.25, uv.getY(i) * z.rz * 0.25);
    add(group, slab, polishedMat, z.x, 0.02, z.z, false).receiveShadow = true;
  }

  const sea = geo(new THREE.PlaneGeometry(R * 9, R * 9));
  sea.rotateX(-Math.PI / 2);
  add(group, sea, std(0x1a2138, { flatShading: false }), 0, -0.9, 0, false);

  // --- Foso encantado -----------------------------------------------------------
  const bed = squareRing(c.moatOuterHalf, c.moatInnerHalf);
  add(group, bed, std(0x151a30, { flatShading: false }), 0, c.moatY - 0.04, 0, false);
  const simpleWater = std(0x24305a, { emissive: 0x0c1230, emissiveIntensity: 0.8, flatShading: false });
  const shaderWater = createMoatWaterMaterial(tracker, uTime, 0x2a3a78);
  const water = add(group, squareRing(c.moatOuterHalf, c.moatInnerHalf), shaderWater, 0, c.moatY + 0.4, 0, false);

  // Muros del foso, con un hueco de paso en cada puente
  const gap = c.bridgeHalfWidth + 0.3;
  const moatWallH = 0.95;
  const moatWallY = c.moatY + moatWallH / 2 - 0.05;
  const lineWalls = (half: number, thick: number): void => {
    for (const sign of [-1, 1]) {
      for (const [a, b] of [
        [-half, -gap],
        [gap, half],
      ] as const) {
        const len = b - a;
        const mid = (a + b) / 2;
        add(group, geo(new THREE.BoxGeometry(len, moatWallH, thick)), stoneDark, mid, moatWallY, sign * half, true);
        add(group, geo(new THREE.BoxGeometry(thick, moatWallH, len)), stoneDark, sign * half, moatWallY, mid, true);
      }
    }
  };
  lineWalls(c.moatOuterHalf, 0.5);
  lineWalls(c.moatInnerHalf, 0.5);

  // --- Salón del trono -----------------------------------------------------------
  const roomFloor = squareRing(c.moatInnerHalf, 0);
  add(group, roomFloor, polishedMat, 0, 0.015, 0, false).receiveShadow = true;
  add(group, geo(new THREE.CylinderGeometry(2.2, 2.6, 0.42, 20)), stoneLight, 0, 0.21, 0);
  add(group, geo(new THREE.TorusGeometry(2.0, 0.12, 6, 28)), gold, 0, 0.44, 0).rotation.x = Math.PI / 2;
  const crystals: { mesh: THREE.Mesh; baseY: number; phase: number }[] = [];
  const crystalGeo = geo(new THREE.OctahedronGeometry(0.42, 0));
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const mesh = add(group, crystalGeo, crystalMat, Math.cos(a) * 1.5, 1.2, Math.sin(a) * 1.5, false);
    mesh.scale.set(0.8, 1.5, 0.8);
    crystals.push({ mesh, baseY: 1.2, phase: i * 1.7 });
  }
  const altarLight = new THREE.PointLight(0x8fe8ff, 22, 16, 1.6);
  altarLight.position.set(0, 2.4, 0);
  group.add(altarLight);

  // --- Antorchas: postes con llama animada --------------------------------------
  const flames: { mesh: THREE.Mesh; phase: number }[] = [];
  const flameGeo = geo(new THREE.ConeGeometry(0.22, 0.7, 7));
  const poleGeo = geo(new THREE.CylinderGeometry(0.1, 0.14, 2.2, 6));
  const torchAt = (x: number, z: number, h = 0): void => {
    add(group, poleGeo, torchPole, x, h + 1.1, z);
    add(group, geo(new THREE.CylinderGeometry(0.3, 0.18, 0.28, 8)), stoneDark, x, h + 2.3, z);
    const f = add(group, flameGeo, flameMat, x, h + 2.75, z, false);
    flames.push({ mesh: f, phase: rng() * 6 });
    add(group, geo(new THREE.SphereGeometry(0.1, 6, 4)), flameCore, x, h + 2.6, z, false);
  };
  for (const [sx, sz] of [[-1, -1], [-1, 1], [1, -1], [1, 1]] as const) {
    torchAt(sx * (c.moatInnerHalf - 0.9), sz * (c.moatInnerHalf - 0.9));
  }
  for (let t = 12; t < R - 4; t += 14) {
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
      // Junto a los muros interiores, a un lado del eje
      torchAt(dx * t + (dz !== 0 ? 1.4 : 0), dz * t + (dx !== 0 ? 1.4 : 0));
    }
  }

  // --- Puentes levadizos -----------------------------------------------------------
  const deckLen = c.moatOuterHalf - c.moatInnerHalf;
  const deckWidth = c.bridgeHalfWidth * 2;
  const deckGeo = geo(new THREE.BoxGeometry(deckLen, 0.28, deckWidth));
  const railGeo = geo(new THREE.BoxGeometry(deckLen, 0.34, 0.16));
  const postGeo = geo(new THREE.BoxGeometry(0.7, 2.4, 0.7));
  const lampGeo = geo(new THREE.SphereGeometry(0.26, 10, 8));
  const bridges = c.bridgeAxes.map((axis, i) => {
    const dir = { 'x+': [1, 0], 'x-': [-1, 0], 'z+': [0, 1], 'z-': [0, -1] }[axis] as [number, number];
    const root = new THREE.Group();
    root.position.set(dir[0] * c.moatInnerHalf, -0.14, dir[1] * c.moatInnerHalf);
    root.rotation.y = Math.atan2(-dir[1], dir[0]);
    const hinge = new THREE.Group();
    root.add(hinge);
    add(hinge, deckGeo, wood, deckLen / 2, 0, 0);
    for (const side of [-1, 1]) {
      add(hinge, railGeo, woodDark, deckLen / 2, 0.3, side * (c.bridgeHalfWidth - 0.1));
    }
    for (let k = 1; k < 5; k++) {
      add(hinge, geo(new THREE.BoxGeometry(0.1, 0.05, deckWidth)), woodDark, (k * deckLen) / 5, 0.16, 0, false);
    }
    group.add(root);

    const lampMat = tracker.trackMat(new THREE.MeshBasicMaterial({ color: 0xffc266 }));
    // Pilonas con farol en la entrada del puente, en la plaza
    for (const side of [-1, 1]) {
      const px = dir[0] * (c.moatOuterHalf + 0.6) + (dir[1] !== 0 ? side * (c.bridgeHalfWidth + 0.5) : 0);
      const pz = dir[1] * (c.moatOuterHalf + 0.6) + (dir[0] !== 0 ? side * (c.bridgeHalfWidth + 0.5) : 0);
      add(group, postGeo, stone, px, 1.2, pz);
      add(group, lampGeo, lampMat, px, 2.7, pz, false);
    }
    return { hinge, lampMat, index: i };
  });

  // --- Torreones-corral ---------------------------------------------------------------
  const merlons: { x: number; y: number; z: number }[] = [];
  const base = c.towerBaseHeight;
  const flags: { sprite: THREE.Sprite; baseY: number; phase: number }[] = [];
  const buildTower = (corral: CorralConfig, index: number): void => {
    const playerMat = std(corral.colorHex, { emissive: corral.colorHex, emissiveIntensity: 0.3 });
    add(group, geo(new THREE.BoxGeometry(corral.halfX * 2, base, corral.halfZ * 2)), stone, corral.centerX, base / 2, corral.centerZ);

    // Muros que coinciden con las colisiones del corral
    for (const b of map.boxColliders) {
      if (!b.id.startsWith(`col-${corral.id}-`)) continue;
      const alongX = b.halfX > b.halfZ;
      const length = (alongX ? b.halfX : b.halfZ) * 2;
      const wallH = 1.3;
      const wall = add(
        group,
        geo(new THREE.BoxGeometry(alongX ? length : 0.7, wallH, alongX ? 0.7 : length)),
        stoneLight,
        b.x,
        base + wallH / 2,
        b.z
      );
      occludableMeshes.push(wall);
      const n = Math.max(2, Math.round(length / 1.3));
      for (let i = 0; i < n; i += 2) {
        const off = -length / 2 + ((i + 0.5) * length) / n;
        merlons.push({ x: b.x + (alongX ? off : 0), y: base + wallH + 0.3, z: b.z + (alongX ? 0 : off) });
      }
    }

    // Pilares: delanteros bajos con brasero y traseros altos que sostienen el techo
    const back = { north: [0, 1], south: [0, -1], west: [1, 0], east: [-1, 0] }[corral.gateSide] as [number, number];
    for (const [sx, sz] of [[-1, -1], [-1, 1], [1, -1], [1, 1]] as const) {
      const isBack = sx * back[0] + sz * back[1] > 0;
      const x = corral.centerX + sx * (corral.halfX - 0.2);
      const z = corral.centerZ + sz * (corral.halfZ - 0.2);
      const h = isBack ? 4.4 : 2.3;
      add(group, geo(new THREE.CylinderGeometry(0.36, 0.46, h, 8)), playerMat, x, base + h / 2, z);
      if (!isBack) {
        add(group, geo(new THREE.CylinderGeometry(0.46, 0.28, 0.3, 8)), stoneDark, x, base + h + 0.1, z);
        flames.push({ mesh: add(group, flameGeo, flameMat, x, base + h + 0.55, z, false), phase: rng() * 6 });
      }
    }

    // Tejado piramidal sobre la mitad trasera, sin tapar la zona de entrega
    const roof = add(
      group,
      geo(new THREE.ConeGeometry(Math.max(corral.halfX, corral.halfZ) * 0.95, 2.4, 4)),
      slateRoof,
      corral.centerX + back[0] * (corral.halfX * 0.45),
      base + 4.4 + 1.2,
      corral.centerZ + back[1] * (corral.halfZ * 0.45)
    );
    roof.rotation.y = Math.PI / 4;
    occludableMeshes.push(roof);
    add(group, geo(new THREE.CylinderGeometry(0.05, 0.05, 1.6, 4)), torchPole, roof.position.x, base + 4.4 + 2.9, roof.position.z, false);

    group.add(createCorralDeliveryMarker(corral, tracker, base + 0.08));
    const flag = createCorralFlagSprite(corral, tracker);
    flag.position.set(roof.position.x, base + 7.2, roof.position.z);
    group.add(flag);
    flags.push({ sprite: flag, baseY: base + 7.2, phase: index });
  };
  map.corrals.forEach(buildTower);

  // Escaleras (rampas de la simulación) delante de cada puerta
  for (const r of map.ramps ?? []) {
    if (!r.id.endsWith('-stairs')) continue;
    const alongX = r.axis === 'x+' || r.axis === 'x-';
    const len = (alongX ? r.halfX : r.halfZ) * 2;
    const rise = r.highY - r.lowY;
    const tilt = Math.atan2(rise, len);
    const slope = add(
      group,
      geo(new THREE.BoxGeometry(alongX ? Math.hypot(len, rise) : r.halfX * 2, 0.14, alongX ? r.halfZ * 2 : Math.hypot(len, rise))),
      stoneLight,
      r.x,
      r.lowY + rise / 2 - 0.05,
      r.z
    );
    if (r.axis === 'x+') slope.rotation.z = tilt;
    else if (r.axis === 'x-') slope.rotation.z = -tilt;
    else if (r.axis === 'z+') slope.rotation.x = -tilt;
    else slope.rotation.x = tilt;
  }

  // --- Muros interiores (colisiones reales) --------------------------------------------
  for (const b of map.boxColliders) {
    if (!b.id.startsWith('col-castle-wall-')) continue;
    const alongX = b.halfX > b.halfZ;
    const wall = add(group, geo(new THREE.BoxGeometry(b.halfX * 2, b.halfY * 2, b.halfZ * 2)), stone, b.x, b.y, b.z);
    occludableMeshes.push(wall);
    const length = (alongX ? b.halfX : b.halfZ) * 2;
    add(
      group,
      geo(new THREE.BoxGeometry(b.halfX * 2 + 0.2, 0.22, b.halfZ * 2 + 0.2)),
      stoneLight,
      b.x,
      b.y + b.halfY + 0.1,
      b.z,
      false
    );
    const n = Math.max(2, Math.round(length / 1.5));
    for (let i = 0; i < n; i += 2) {
      const off = -length / 2 + ((i + 0.5) * length) / n;
      merlons.push({ x: b.x + (alongX ? off : 0), y: b.y + b.halfY + 0.45, z: b.z + (alongX ? 0 : off) });
    }
  }

  // --- Muralla exterior con torres de esquina --------------------------------------------
  const wallOut = R + 1.1;
  const curtainH = 4.6;
  for (const sign of [-1, 1]) {
    for (const horizontal of [true, false]) {
      const wall = add(
        group,
        geo(new THREE.BoxGeometry(horizontal ? wallOut * 2 + 3 : 1.3, curtainH, horizontal ? 1.3 : wallOut * 2 + 3)),
        stone,
        horizontal ? 0 : sign * wallOut,
        curtainH / 2,
        horizontal ? sign * wallOut : 0
      );
      occludableMeshes.push(wall);
      for (let t = -wallOut; t <= wallOut; t += 2.6) {
        merlons.push({
          x: horizontal ? t : sign * wallOut,
          y: curtainH + 0.3,
          z: horizontal ? sign * wallOut : t,
        });
      }
    }
  }
  for (const [sx, sz] of [[-1, -1], [-1, 1], [1, -1], [1, 1]] as const) {
    const tower = add(group, geo(new THREE.CylinderGeometry(2.7, 3.1, 7.4, 10)), stoneLight, sx * wallOut, 3.7, sz * wallOut);
    occludableMeshes.push(tower);
    add(group, geo(new THREE.ConeGeometry(3.3, 3.2, 10)), slateRoof, sx * wallOut, 9, sz * wallOut);
  }

  // Almenas de todos los muros en una sola malla instanciada
  if (merlons.length > 0) {
    const inst = new THREE.InstancedMesh(geo(new THREE.BoxGeometry(0.7, 0.6, 0.7)), stoneLight, merlons.length);
    const m = new THREE.Matrix4();
    merlons.forEach((s, i) => {
      m.makeTranslation(s.x, s.y, s.z);
      inst.setMatrixAt(i, m);
    });
    inst.castShadow = true;
    inst.receiveShadow = true;
    group.add(inst);
  }

  // --- Fondo: montañas, luna y hadas fantasmales ------------------------------------------
  const mountainMat = std(0x252c52);
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2 + 0.2;
    const dist = R + 40 + (i % 3) * 8;
    const h = 16 + (i % 4) * 7;
    add(group, geo(new THREE.ConeGeometry(11 + (i % 3) * 3, h, 6)), mountainMat, Math.cos(a) * dist, h / 2 - 1, Math.sin(a) * dist, false);
  }
  const moon = add(group, geo(new THREE.SphereGeometry(13, 20, 14)), glow(0xdbe4ff, { fog: false }), -R * 0.9, 70, -(R + 120), false);
  moon.renderOrder = -1;

  const wispGeo = geo(new THREE.SphereGeometry(0.18, 8, 6));
  const wispMat = glow(0xbfeaff, { transparent: true, opacity: 0.6, depthWrite: false });
  const wisps = Array.from({ length: 24 }, (_, i) => {
    const a = rng() * Math.PI * 2;
    const r = c.moatInnerHalf + 0.5 + rng() * (c.moatOuterHalf - c.moatInnerHalf - 1);
    return { mesh: add(group, wispGeo, wispMat, Math.cos(a) * r, 0.5, Math.sin(a) * r, false), a, r, phase: rng(), even: i % 2 === 0 };
  });

  // Fusiona por material todo lo estático (torres, pilares, escaleras, muralla...): de cientos de
  // llamadas de dibujo pasa a una por material. Quedan sueltas las mallas animadas y las ocultables.
  const keep = new Set<THREE.Object3D>(occludableMeshes);
  keep.add(water);
  for (const f of flames) keep.add(f.mesh);
  for (const cr of crystals) keep.add(cr.mesh);
  for (const w of wisps) keep.add(w.mesh);
  const buckets = new Map<THREE.Material, { geos: THREE.BufferGeometry[]; shadow: boolean }>();
  for (const child of [...group.children]) {
    if (!(child instanceof THREE.Mesh) || child instanceof THREE.InstancedMesh || keep.has(child)) continue;
    child.updateMatrix();
    const g = child.geometry.index ? child.geometry.toNonIndexed() : child.geometry.clone();
    g.applyMatrix4(child.matrix);
    for (const name of Object.keys(g.attributes)) {
      if (name !== 'position' && name !== 'normal' && name !== 'uv') g.deleteAttribute(name);
    }
    const key = child.material as THREE.Material;
    const bucket = buckets.get(key) ?? { geos: [], shadow: child.castShadow };
    bucket.geos.push(g);
    buckets.set(key, bucket);
    group.remove(child);
  }
  for (const [material, { geos, shadow }] of buckets) {
    const merged = mergeGeometries(geos);
    for (const g of geos) g.dispose();
    if (!merged) continue;
    const mesh = new THREE.Mesh(tracker.trackGeo(merged), material);
    mesh.castShadow = shadow;
    mesh.receiveShadow = true;
    group.add(mesh);
  }

  const debugGroup = buildDebugCollidersGroup(map, tracker);
  group.add(debugGroup);

  let lowMode = false;
  const applyQuality = (low: boolean): void => {
    lowMode = low;
    // En calidad baja: foso sin shader, sin luz dinámica y la mitad de las hadas
    water.material = low ? simpleWater : shaderWater;
    altarLight.visible = !low;
    for (const w of wisps) w.mesh.visible = !low || w.even;
    if (low) for (const f of flames) f.mesh.scale.set(1, 1, 1);
  };

  const warnStart = DRAWBRIDGE_PERIOD_SEC - DRAWBRIDGE_WARN_SEC - DRAWBRIDGE_UP_SEC;
  const upStart = DRAWBRIDGE_PERIOD_SEC - DRAWBRIDGE_UP_SEC;
  const amber = new THREE.Color(0xffc266);
  const red = new THREE.Color(0xff2a1a);
  const dim = new THREE.Color(0x600a06);

  return {
    group,
    windmillHub: new THREE.Group(),
    occludableMeshes,
    debugGroup,
    updateVisuals(elapsed: number, _windmillAngle: number, enableSway: boolean): void {
      if (lowMode === enableSway) applyQuality(!enableSway);
      uTime.value = elapsed;

      for (const b of bridges) {
        const t = (elapsed + b.index * DRAWBRIDGE_OFFSET_SEC) % DRAWBRIDGE_PERIOD_SEC;
        let angle = 0;
        if (t < warnStart) {
          b.lampMat.color.copy(amber);
        } else if (t < upStart) {
          // Aviso: farolillos rojos intermitentes y el tablero se estremece con las cadenas
          const k = (t - warnStart) / DRAWBRIDGE_WARN_SEC;
          const pulse = 0.5 + 0.5 * Math.sin(elapsed * (10 + k * 14));
          b.lampMat.color.lerpColors(dim, red, pulse);
          angle = Math.abs(Math.sin(elapsed * 38)) * 0.045 * k;
        } else {
          // Alzado: sube enseguida (el foso ya está al descubierto) y baja justo al terminar
          const u = t - upStart;
          const lift = smooth(0, 0.25, u) * (1 - smooth(DRAWBRIDGE_UP_SEC - 0.3, DRAWBRIDGE_UP_SEC, u));
          angle = 1.25 * lift;
          b.lampMat.color.copy(red);
        }
        b.hinge.rotation.z = angle;
      }

      for (const cr of crystals) {
        cr.mesh.position.y = cr.baseY + Math.sin(elapsed * 1.6 + cr.phase) * 0.18;
        cr.mesh.rotation.y = elapsed * 0.8 + cr.phase;
      }
      altarLight.intensity = 20 + Math.sin(elapsed * 2.4) * 4;

      if (!lowMode) {
        for (const f of flames) {
          const s = 1 + Math.sin(elapsed * 11 + f.phase * 3) * 0.18;
          f.mesh.scale.set(2 - s, s, 2 - s);
        }
      }
      for (const f of flags) f.sprite.position.y = f.baseY + Math.sin(elapsed * 2.2 + f.phase) * 0.15;

      for (const w of wisps) {
        if (!w.mesh.visible) continue;
        const u = (elapsed * 0.22 + w.phase) % 1;
        const a = w.a + elapsed * 0.08;
        w.mesh.position.set(Math.cos(a) * w.r, 0.4 + u * 3.2, Math.sin(a) * w.r);
        w.mesh.scale.setScalar(Math.sin(u * Math.PI) + 0.05);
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
