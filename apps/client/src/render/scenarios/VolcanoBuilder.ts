import * as THREE from 'three';
import { createSeededRng } from '@chicken-heist/shared';
import type { CorralConfig } from '@chicken-heist/shared';
import type { FarmMapConfig } from '@chicken-heist/game-config';
import { geyserPhase, hotZoneAt } from '@chicken-heist/simulation';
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

/** Lava animada: costras oscuras que derivan sobre vetas incandescentes. */
function createLavaMaterial(
  tracker: ScenarioResourceTracker,
  uTime: { value: number },
  scale: number,
  brightness: number
): THREE.ShaderMaterial {
  return tracker.trackMat(
    new THREE.ShaderMaterial({
      uniforms: { uTime, uScale: { value: scale }, uBright: { value: brightness } },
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
        uniform float uScale;
        uniform float uBright;
        varying vec3 vPos;
        ${NOISE_GLSL}
        void main() {
          vec2 p = vPos.xz * uScale;
          vec2 warp = vec2(noise(p + uTime * 0.12), noise(p - uTime * 0.09)) * 1.8;
          float n = noise(p * 1.6 + warp) * 0.65 + noise(p * 4.0 - warp + uTime * 0.25) * 0.35;
          float veins = 1.0 - smoothstep(0.0, 0.2, abs(n - 0.5));
          vec3 crust = vec3(0.24, 0.05, 0.02);
          vec3 molten = vec3(1.0, 0.33, 0.02);
          vec3 core = vec3(1.0, 0.86, 0.24);
          vec3 col = mix(crust, molten, smoothstep(0.36, 0.62, n));
          col = mix(col, core, veins * (0.65 + 0.35 * sin(uTime * 2.0 + n * 12.0)));
          gl_FragColor = vec4(col * uBright, 1.0);
        }
      `,
    })
  );
}

/** Roca volcánica pintada con grietas incandescentes. */
function createRockTexture(tracker: ScenarioResourceTracker, repeat: number, cracks: number): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const rng = createSeededRng(911 + cracks);
  ctx.fillStyle = '#4a3b3d';
  ctx.fillRect(0, 0, size, size);

  // Losas irregulares en varios tonos
  for (let i = 0; i < 260; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const r = 10 + rng() * 34;
    ctx.fillStyle = ['#574648', '#3f3234', '#655153', '#46383c'][i % 4]!;
    ctx.beginPath();
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * Math.PI * 2 + rng() * 0.5;
      ctx.lineTo(x + Math.cos(a) * r * (0.7 + rng() * 0.5), y + Math.sin(a) * r * (0.7 + rng() * 0.5));
    }
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(20,10,10,0.5)';
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  for (let i = 0; i < cracks; i++) {
    let x = rng() * size;
    let y = rng() * size;
    const pts: [number, number][] = [[x, y]];
    for (let k = 0; k < 6; k++) {
      x += (rng() - 0.5) * 46;
      y += (rng() - 0.5) * 46;
      pts.push([x, y]);
    }
    for (const [color, width] of [['rgba(255,90,20,0.35)', 7], ['#ff8a2a', 2]] as const) {
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.beginPath();
      for (const [px, py] of pts) ctx.lineTo(px, py);
      ctx.stroke();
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

/**
 * Escenario 05 — EL VOLCÁN
 * Cráter radial: isla central, lago de lava en anillo con tres puentes, refugios de
 * basalto como corrales, templo ancestral, géiseres, zonas calientes y un gran volcán
 * en erupción al fondo, todo rodeado por un mar de lava.
 */
export function buildVolcanoScene(map: FarmMapConfig): BuiltFarmScene {
  const v = map.volcano!;
  const R = map.halfSize;
  const group = new THREE.Group();
  group.name = 'VolcanoWorld';
  const tracker = createResourceTracker();
  const rng = createSeededRng(505505);
  const occludableMeshes: THREE.Mesh[] = [];
  const uTime = { value: 0 };

  const std = (color: number, extra: Partial<THREE.MeshStandardMaterialParameters> = {}) =>
    tracker.trackMat(new THREE.MeshStandardMaterial({ color, roughness: 0.9, flatShading: true, ...extra }));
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

  const basalt = std(0x3a2e33);
  const basaltLight = std(0x6a5558);
  const obsidian = std(0x1d1620, { roughness: 0.35, metalness: 0.3 });
  const templeStone = std(0x8a6656);
  const templeTrim = std(0xb98a62);
  const bridgeLight = std(0xb0a29c);
  const bridgeDark = std(0x8d807c);
  const emberMat = glow(0xff7a1a);
  const coreMat = glow(0xffd24a);
  const crystalMats = [
    std(0xff7b39, { emissive: 0xff4a00, emissiveIntensity: 0.9, roughness: 0.3 }),
    std(0xffc23a, { emissive: 0xff8c00, emissiveIntensity: 0.8, roughness: 0.3 }),
    std(0xff4d6d, { emissive: 0xd90429, emissiveIntensity: 0.8, roughness: 0.3 }),
  ];

  // --- Mar de lava exterior (bajo la meseta) ---------------------------------
  const outerLava = geo(new THREE.PlaneGeometry(R * 9, R * 9));
  outerLava.rotateX(-Math.PI / 2);
  add(group, outerLava, createLavaMaterial(tracker, uTime, 0.075, 0.55), 0, -9, 0, false);

  // --- Lago de lava del cráter ------------------------------------------------
  const moatGeo = geo(new THREE.RingGeometry(v.innerRadius - 0.4, v.outerRadius + 0.4, 72, 3));
  moatGeo.rotateX(-Math.PI / 2);
  add(group, moatGeo, createLavaMaterial(tracker, uTime, 0.2, 1.08), 0, v.lavaY, 0, false);

  // --- Meseta exterior y pared del cráter ------------------------------------
  const rockTex = createRockTexture(tracker, 1, 20);
  const groundGeo = geo(new THREE.RingGeometry(v.outerRadius, R + 2.5, 96, 6));
  groundGeo.rotateX(-Math.PI / 2);
  const pos = groundGeo.attributes.position as THREE.BufferAttribute;
  const uv = groundGeo.attributes.uv as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) uv.setXY(i, pos.getX(i) / 18, pos.getZ(i) / 18);
  const groundMat = std(0xffffff, { map: rockTex, flatShading: false });
  add(group, groundGeo, groundMat, 0, 0, 0, false).receiveShadow = true;

  const innerWall = geo(new THREE.CylinderGeometry(v.outerRadius, v.outerRadius - 0.3, 1.4, 72, 1, true));
  add(group, innerWall, std(0x57342e, { side: THREE.DoubleSide, emissive: 0x3a0d00 }), 0, -0.7, 0, false);
  const cliff = geo(new THREE.CylinderGeometry(R + 2.5, R - 1, 11, 56, 3, true));
  const cliffPos = cliff.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < cliffPos.count; i++) {
    if (cliffPos.getY(i) < 5) {
      const k = 1 + (rng() - 0.5) * 0.07;
      cliffPos.setX(i, cliffPos.getX(i) * k);
      cliffPos.setZ(i, cliffPos.getZ(i) * k);
    }
  }
  cliff.computeVertexNormals();
  add(group, cliff, std(0x2e2126, { side: THREE.DoubleSide }), 0, -5.5, 0, false);

  // Bordillo de piedras alrededor del cráter y del filo exterior
  const rimStone = geo(new THREE.DodecahedronGeometry(0.62, 0));
  const scatterRing = (radius: number, count: number, scale: number, y: number, skipBridges: boolean): void => {
    const inst = new THREE.InstancedMesh(rimStone, basaltLight, count);
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    let n = 0;
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2;
      const onBridge = v.bridgeAngles.some(
        (b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b))) * radius < v.bridgeHalfWidth + 0.5
      );
      if (skipBridges && onBridge) continue;
      const s = scale * (0.7 + rng() * 0.7);
      q.setFromEuler(new THREE.Euler(rng() * 3, rng() * 3, rng() * 3));
      m.compose(
        new THREE.Vector3(Math.cos(a) * radius, y, Math.sin(a) * radius),
        q,
        new THREE.Vector3(s, s * 0.7, s)
      );
      inst.setMatrixAt(n++, m);
    }
    inst.count = n;
    inst.receiveShadow = true;
    group.add(inst);
  };
  scatterRing(v.outerRadius + 0.3, Math.round(v.outerRadius * 7), 0.72, 0.05, true);
  scatterRing(R + 1.6, Math.round(R * 3.4), 1.9, 0.2, false);

  // --- Isla central con altar de la gallina dorada ---------------------------
  const island = geo(new THREE.CylinderGeometry(v.innerRadius, v.innerRadius - 0.9, v.islandHeight - v.lavaY + 0.4, 24));
  add(group, island, templeStone, 0, v.islandHeight - (v.islandHeight - v.lavaY + 0.4) / 2, 0);
  const altarRing = geo(new THREE.RingGeometry(v.innerRadius * 0.45, v.innerRadius * 0.62, 32));
  altarRing.rotateX(-Math.PI / 2);
  add(group, altarRing, coreMat, 0, v.islandHeight + 0.03, 0, false);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const r = v.innerRadius * 0.82;
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;
    add(group, geo(new THREE.ConeGeometry(0.28, 1.5, 5)), crystalMats[1]!, x, v.islandHeight + 0.75, z, false);
  }

  // --- Puentes de piedra en rampa ---------------------------------------------
  const slabs = 9;
  const span = v.outerRadius - v.innerRadius;
  for (const angle of v.bridgeAngles) {
    const bridge = new THREE.Group();
    bridge.rotation.y = -angle;
    for (let i = 0; i < slabs; i++) {
      const r = v.innerRadius + ((i + 0.5) / slabs) * span;
      const top = v.islandHeight * ((v.outerRadius - r) / span);
      add(
        bridge,
        geo(new THREE.BoxGeometry((span / slabs) * 0.93, 0.55, v.bridgeHalfWidth * 2)),
        i % 2 === 0 ? bridgeLight : bridgeDark,
        r,
        top - 0.28,
        0
      );
      if (i % 3 === 1) {
        for (const side of [-1, 1]) {
          const z = side * (v.bridgeHalfWidth + 0.15);
          add(bridge, geo(new THREE.CylinderGeometry(0.2, 0.28, 1.1, 6)), basalt, r, top + 0.3, z);
          add(bridge, geo(new THREE.OctahedronGeometry(0.22, 0)), coreMat, r, top + 1.05, z, false);
        }
      }
    }
    group.add(bridge);
  }

  // --- Columnas de basalto y losas (colisiones reales) ------------------------
  const crystalGeo = geo(new THREE.OctahedronGeometry(0.5, 0));
  const crystals: { mesh: THREE.Mesh; baseY: number; phase: number }[] = [];
  for (const c of map.cylinderColliders) {
    const mat = tracker.trackMat(basalt.clone());
    const column = add(group, geo(new THREE.CylinderGeometry(c.radius * 0.82, c.radius, c.halfY * 2, 6)), mat, c.x, c.y, c.z);
    occludableMeshes.push(column);
    for (let k = 0; k < 4; k++) {
      const a = (k / 4) * Math.PI * 2 + rng();
      const h = 1.2 + rng() * 1.6;
      add(
        group,
        geo(new THREE.CylinderGeometry(0.34, 0.42, h, 6)),
        basaltLight,
        c.x + Math.cos(a) * c.radius * 0.95,
        h / 2,
        c.z + Math.sin(a) * c.radius * 0.95
      );
    }
    const top = c.y + c.halfY + 0.8;
    const crystal = add(group, crystalGeo, crystalMats[crystals.length % 3]!, c.x, top, c.z, false);
    crystal.scale.set(0.9, 1.6, 0.9);
    crystals.push({ mesh: crystal, baseY: top, phase: rng() * 6 });
  }
  for (const b of map.boxColliders) {
    if (!b.id.startsWith('col-slab')) continue;
    add(group, geo(new THREE.BoxGeometry(b.halfX * 2, b.halfY * 2, b.halfZ * 2)), obsidian, b.x, b.y, b.z);
    const rune = geo(new THREE.RingGeometry(0.7, 0.95, 6));
    rune.rotateX(-Math.PI / 2);
    add(group, rune, emberMat, b.x, b.y + b.halfY + 0.02, b.z, false);
  }

  // --- Refugios-corral de piedra volcánica ------------------------------------
  const flames: { mesh: THREE.Mesh; phase: number }[] = [];
  const flags: { sprite: THREE.Sprite; baseY: number; phase: number }[] = [];
  const flameGeo = geo(new THREE.ConeGeometry(0.3, 0.9, 7));
  const buildShelter = (corral: CorralConfig, index: number): void => {
    const playerMat = std(corral.colorHex, { emissive: corral.colorHex, emissiveIntensity: 0.3 });
    // Muros bajos que coinciden con las colisiones del corral
    for (const b of map.boxColliders) {
      if (!b.id.startsWith(`col-${corral.id}-`)) continue;
      const alongX = b.halfX > b.halfZ;
      const length = (alongX ? b.halfX : b.halfZ) * 2;
      const blocks = Math.ceil(length / 1.25);
      for (let i = 0; i < blocks; i++) {
        const offset = -length / 2 + (i + 0.5) * (length / blocks);
        const h = 1.2 + rng() * 0.45;
        const size = length / blocks - 0.08;
        add(
          group,
          geo(new THREE.BoxGeometry(alongX ? size : 0.6, h, alongX ? 0.6 : size)),
          i % 2 === 0 ? basalt : basaltLight,
          b.x + (alongX ? offset : 0),
          h / 2,
          b.z + (alongX ? 0 : offset)
        );
      }
    }
    // Pilares de esquina con brasero
    for (const [sx, sz] of [[-1, -1], [-1, 1], [1, -1], [1, 1]] as const) {
      const x = corral.centerX + sx * corral.halfX;
      const z = corral.centerZ + sz * corral.halfZ;
      add(group, geo(new THREE.CylinderGeometry(0.42, 0.55, 2.4, 6)), obsidian, x, 1.2, z);
      add(group, geo(new THREE.CylinderGeometry(0.5, 0.3, 0.35, 8)), playerMat, x, 2.55, z);
      const flame = add(group, flameGeo, emberMat, x, 3.15, z, false);
      flames.push({ mesh: flame, phase: rng() * 6 });
    }
    // Techo de pizarra al fondo (lado opuesto a la entrada), sin tapar la zona de entrega
    const back = { north: [0, 1], south: [0, -1], west: [1, 0], east: [-1, 0] }[corral.gateSide] as [number, number];
    const roof = new THREE.Group(); // cobertizo completo
    roof.position.set(
      corral.centerX + back[0] * (corral.halfX - 1.1),
      0,
      corral.centerZ + back[1] * (corral.halfZ - 1.1)
    );
    roof.rotation.y = back[0] !== 0 ? Math.PI / 2 : 0;
    // Fachada de piedra al fondo con puerta incandescente y tejado a dos aguas
    const outward = back[0] + back[1];
    const wallMat = tracker.trackMat(basaltLight.clone());
    const facade = add(roof, geo(new THREE.BoxGeometry(corral.halfX * 1.6, 2.9, 0.5)), wallMat, 0, 1.45, outward * 0.85);
    occludableMeshes.push(facade);
    add(roof, geo(new THREE.BoxGeometry(1.5, 1.9, 0.12)), obsidian, 0, 0.95, outward * 0.56);
    add(roof, geo(new THREE.BoxGeometry(1.1, 1.6, 0.12)), emberMat, 0, 0.8, outward * 0.52, false);
    const roofMat = std(0x7a4650);
    for (const side of [-1, 1]) {
      const panel = add(roof, geo(new THREE.BoxGeometry(corral.halfX * 1.8, 0.3, 2.1)), roofMat, 0, 3.45, side * 0.86);
      panel.rotation.x = side * 0.55;
      occludableMeshes.push(panel);
      for (const end of [-1, 1]) {
        const rib = add(roof, geo(new THREE.BoxGeometry(0.34, 0.42, 2.2)), playerMat, end * corral.halfX * 0.9, 3.47, side * 0.86);
        rib.rotation.x = side * 0.55;
      }
      add(roof, geo(new THREE.CylinderGeometry(0.2, 0.26, 3, 6)), basalt, side * (corral.halfX * 0.78), 1.5, -outward * 0.9);
    }
    add(roof, geo(new THREE.BoxGeometry(corral.halfX * 1.9, 0.34, 0.45)), playerMat, 0, 4.1, 0);
    group.add(roof);

    group.add(createCorralDeliveryMarker(corral, tracker));
    const flag = createCorralFlagSprite(corral, tracker);
    flag.position.set(corral.centerX + back[0] * (corral.halfX - 1.1), 5.6, corral.centerZ + back[1] * (corral.halfZ - 1.1));
    group.add(flag);
    flags.push({ sprite: flag, baseY: 5.6, phase: index });
  };
  map.corrals.forEach(buildShelter);

  // --- Géiseres ----------------------------------------------------------------
  const geysers = (map.geysers ?? []).map((g) => {
    const ring = geo(new THREE.TorusGeometry(g.radius, 0.34, 6, 18));
    ring.rotateX(Math.PI / 2);
    add(group, ring, basaltLight, g.x, 0.12, g.z);
    const warnGeo = geo(new THREE.CircleGeometry(g.radius * 0.95, 24));
    warnGeo.rotateX(-Math.PI / 2);
    const warnMat = glow(0xff9a2e, { transparent: true, opacity: 0.35, depthWrite: false });
    add(group, warnGeo, warnMat, g.x, 0.09, g.z, false);
    const jetMat = glow(0xffb13b, { transparent: true, opacity: 0.82, depthWrite: false });
    const jet = add(group, geo(new THREE.CylinderGeometry(g.radius * 0.45, g.radius * 0.75, 7, 10, 1, true)), jetMat, g.x, 0, g.z, false);
    jet.visible = false;
    return { jet, warnMat };
  });

  // --- Zona caliente anunciada --------------------------------------------------
  const hotGeo = geo(new THREE.CircleGeometry(1, 40));
  hotGeo.rotateX(-Math.PI / 2);
  const hotMat = glow(0xff2a00, { transparent: true, opacity: 0.4, depthWrite: false });
  const hotDisc = add(group, hotGeo, hotMat, 0, 0.14, 0, false);
  const hotRingGeo = geo(new THREE.RingGeometry(0.9, 1.04, 40));
  hotRingGeo.rotateX(-Math.PI / 2);
  const hotRing = add(group, hotRingGeo, coreMat, 0, 0.17, 0, false);
  hotDisc.visible = false;
  hotRing.visible = false;

  // --- Árboles carbonizados y brasas en el filo ---------------------------------
  const deadWood = std(0x17100e);
  const trunkGeo = geo(new THREE.CylinderGeometry(0.14, 0.34, 3.2, 5));
  const branchGeo = geo(new THREE.CylinderGeometry(0.05, 0.13, 1.6, 4));
  for (let i = 0; i < 22; i++) {
    const a = (i / 22) * Math.PI * 2 + rng() * 0.2;
    const r = R + 0.3 + rng() * 1.2;
    const tree = new THREE.Group();
    tree.position.set(Math.cos(a) * r, 0, Math.sin(a) * r);
    tree.rotation.set((rng() - 0.5) * 0.25, rng() * 6, (rng() - 0.5) * 0.25);
    add(tree, trunkGeo, deadWood, 0, 1.6, 0);
    add(tree, branchGeo, deadWood, 0.5, 2.5, 0).rotation.z = -0.9;
    add(tree, branchGeo, deadWood, -0.45, 2.0, 0.1).rotation.z = 1.0;
    add(tree, geo(new THREE.SphereGeometry(0.09, 6, 4)), emberMat, 0.95, 2.95, 0, false);
    group.add(tree);
  }

  // --- Templo ancestral al norte -------------------------------------------------
  const temple = new THREE.Group();
  temple.position.set(0, -9, -(R + 16));
  const tiers = 5;
  for (let i = 0; i < tiers; i++) {
    const w = 26 - i * 4.4;
    const y = i * 3 + 1.5;
    add(temple, geo(new THREE.BoxGeometry(w, 3, w * 0.62)), i % 2 === 0 ? templeStone : basaltLight, 0, y, 0);
    add(temple, geo(new THREE.BoxGeometry(w + 0.7, 0.45, w * 0.62 + 0.7)), templeTrim, 0, y + 1.55, 0);
  }
  for (let i = 0; i < 14; i++) {
    add(temple, geo(new THREE.BoxGeometry(5.2, 0.55, 1.1)), templeTrim, 0, 0.6 + i * 1.05, 11.4 - i * 0.66);
  }
  add(temple, geo(new THREE.BoxGeometry(7, 5.4, 4.4)), templeStone, 0, tiers * 3 + 2.7, 0);
  add(temple, geo(new THREE.BoxGeometry(2.6, 3.6, 0.3)), coreMat, 0, tiers * 3 + 1.9, 2.3, false);
  add(temple, geo(new THREE.ConeGeometry(5.6, 3.4, 4)), obsidian, 0, tiers * 3 + 7.1, 0).rotation.y = Math.PI / 4;
  add(temple, geo(new THREE.OctahedronGeometry(1.1, 0)), crystalMats[2]!, 0, tiers * 3 + 10, 0, false);
  for (const x of [-12, -7.5, 7.5, 12]) {
    add(temple, geo(new THREE.CylinderGeometry(0.75, 0.95, 9, 8)), basalt, x, 4.5, 10);
    add(temple, geo(new THREE.BoxGeometry(2, 0.7, 2)), templeTrim, x, 9.3, 10);
    flames.push({ mesh: add(temple, flameGeo, emberMat, x, 10.5, 10, false), phase: x });
    temple.children[temple.children.length - 1]!.userData.baseScale = 2;
  }
  group.add(temple);

  // Arcos de roca sobre el mar de lava
  for (const a of [0.35, 2.8, 4.1]) {
    const arch = new THREE.Group();
    arch.position.set(Math.cos(a) * (R + 14), -9, Math.sin(a) * (R + 14));
    arch.rotation.y = -a + Math.PI / 2;
    add(arch, geo(new THREE.TorusGeometry(7.5, 1.7, 7, 20, Math.PI)), basalt, 0, 6, 0);
    for (const x of [-7.5, 7.5]) {
      add(arch, geo(new THREE.CylinderGeometry(1.8, 2.8, 8, 7)), basalt, x, 3, 0);
    }
    add(arch, crystalGeo, crystalMats[0]!, 0, 16.5, 0, false).scale.set(2, 3.4, 2);
    group.add(arch);
  }

  // --- Cordillera y gran volcán en erupción --------------------------------------
  const mountainMat = std(0x2c1d24);
  for (let i = 0; i < 20; i++) {
    const a = (i / 20) * Math.PI * 2 + 0.15;
    const dist = R + 46 + (i % 3) * 9;
    const h = 20 + (i % 4) * 7;
    const radius = 13 + (i % 3) * 4;
    add(group, geo(new THREE.ConeGeometry(radius, h, 7)), mountainMat, Math.cos(a) * dist, h / 2 - 9, Math.sin(a) * dist, false);
  }
  const peak = new THREE.Group();
  peak.position.set(R * 0.9, -9, -(R + 42));
  add(peak, geo(new THREE.CylinderGeometry(7, 30, 44, 12, 1, true)), mountainMat, 0, 22, 0, false);
  const crater = geo(new THREE.CircleGeometry(7, 20));
  crater.rotateX(-Math.PI / 2);
  add(peak, crater, coreMat, 0, 43.8, 0, false);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + 0.3;
    const stream = add(peak, geo(new THREE.BoxGeometry(1.1 + (i % 3) * 0.5, 30, 0.5)), emberMat, 0, 30, 0, false);
    const tilt = Math.atan(23 / 44);
    stream.position.set(Math.cos(a) * 14.6, 29.6, Math.sin(a) * 14.6);
    stream.rotation.order = 'YXZ';
    stream.rotation.y = Math.PI / 2 - a;
    stream.rotation.x = -tilt;
  }
  group.add(peak);

  // Bombas de lava y columna de humo del volcán
  const bombGeo = geo(new THREE.DodecahedronGeometry(1.3, 0));
  const bombs = Array.from({ length: 10 }, (_, i) => ({
    mesh: add(peak, bombGeo, i % 2 === 0 ? emberMat : coreMat, 0, 44, 0, false),
    angle: rng() * Math.PI * 2,
    speed: 7 + rng() * 9,
    phase: i / 10,
  }));
  const smokeMat = glow(0x54434a, { transparent: true, opacity: 0.55, depthWrite: false });
  const puffGeo = geo(new THREE.IcosahedronGeometry(3.4, 1));
  const smoke = Array.from({ length: 12 }, (_, i) => ({
    mesh: add(peak, puffGeo, smokeMat, 0, 46, 0, false),
    phase: i / 12,
  }));

  // Burbujas en el lago del cráter
  const bubbleGeo = geo(new THREE.SphereGeometry(0.42, 8, 6));
  const bubbles = Array.from({ length: 16 }, () => {
    const a = rng() * Math.PI * 2;
    const r = v.innerRadius + 0.8 + rng() * (v.outerRadius - v.innerRadius - 1.6);
    return { mesh: add(group, bubbleGeo, coreMat, Math.cos(a) * r, v.lavaY, Math.sin(a) * r, false), phase: rng() };
  });

  // Resplandor cálido que sube del cráter
  const craterLight = new THREE.PointLight(0xff5a14, 90, v.outerRadius * 3.2, 1.6);
  craterLight.position.set(0, 3.5, 0);
  group.add(craterLight);

  const debugGroup = buildDebugCollidersGroup(map, tracker);
  group.add(debugGroup);

  return {
    group,
    windmillHub: new THREE.Group(),
    occludableMeshes,
    debugGroup,
    updateVisuals(elapsed: number): void {
      uTime.value = elapsed;
      craterLight.intensity = 85 + Math.sin(elapsed * 3.1) * 16 + Math.sin(elapsed * 7.7) * 7;

      for (const c of crystals) {
        c.mesh.position.y = c.baseY + Math.sin(elapsed * 1.8 + c.phase) * 0.22;
        c.mesh.rotation.y = elapsed * 0.7 + c.phase;
      }
      for (const f of flames) {
        const base = (f.mesh.userData.baseScale as number | undefined) ?? 1;
        const s = 1 + Math.sin(elapsed * 11 + f.phase * 3) * 0.18;
        f.mesh.scale.set(base * (2 - s), base * s, base * (2 - s));
      }
      for (const f of flags) f.sprite.position.y = f.baseY + Math.sin(elapsed * 2.4 + f.phase) * 0.18;

      geysers.forEach((g, i) => {
        const phase = geyserPhase(i, elapsed);
        g.jet.visible = phase === 'active';
        if (g.jet.visible) {
          const h = 0.75 + Math.sin(elapsed * 30) * 0.12;
          g.jet.scale.set(1, h, 1);
          g.jet.position.y = 3.5 * h;
        }
        g.warnMat.opacity =
          phase === 'warn' ? 0.55 + Math.sin(elapsed * 18) * 0.35 : phase === 'active' ? 0.95 : 0.3;
      });

      const zone = hotZoneAt(map, elapsed);
      hotDisc.visible = hotRing.visible = zone !== null;
      if (zone) {
        hotDisc.position.x = hotRing.position.x = zone.x;
        hotDisc.position.z = hotRing.position.z = zone.z;
        hotDisc.scale.setScalar(zone.radius);
        hotRing.scale.setScalar(zone.radius);
        hotMat.opacity =
          zone.phase === 'warn' ? 0.18 + Math.abs(Math.sin(elapsed * 7)) * 0.3 : 0.82 + Math.sin(elapsed * 20) * 0.1;
      }

      for (const b of bubbles) {
        const t = (elapsed * 0.55 + b.phase) % 1;
        b.mesh.scale.setScalar(Math.sin(t * Math.PI) * 1.1 + 0.01);
        b.mesh.position.y = v.lavaY + t * 0.35;
      }
      for (const b of bombs) {
        const t = (elapsed * 0.28 + b.phase) % 1;
        const reach = t * b.speed * 2.4;
        b.mesh.position.set(Math.cos(b.angle) * reach, 44 + t * 34 - t * t * 46, Math.sin(b.angle) * reach);
        b.mesh.rotation.set(elapsed * 3, elapsed * 2, 0);
      }
      for (const p of smoke) {
        const t = (elapsed * 0.07 + p.phase) % 1;
        p.mesh.position.set(Math.sin(t * 5 + p.phase * 9) * 3 - t * 12, 46 + t * 30, -t * 6);
        p.mesh.scale.setScalar(0.6 + t * 2.1);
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
