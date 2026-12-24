import { createSeededRng } from '@chicken-heist/shared';
import type {
  BoxCollider,
  ChickenType,
  CorralConfig,
  CylinderCollider,
  GameModeId,
  PlatformHillConfig,
  ScenarioId,
} from '@chicken-heist/shared';
import { getScenarioDefinition } from './modes.js';
import type {
  AmbientChickenSpawn,
  ConveyorConfig,
  CorralStyle,
  FarmMapConfig,
  JumpPadConfig,
  PortalConfig,
  RampConfig,
  SurfaceZoneConfig,
} from './farmMap.js';

const PALETTE_12: readonly { name: string; hex: number; css: string; symbol: string }[] = [
  { name: 'Rojo', hex: 0xe64545, css: '#e64545', symbol: '★' },
  { name: 'Azul', hex: 0x2f80ed, css: '#2f80ed', symbol: '◆' },
  { name: 'Morado', hex: 0x8e44ad, css: '#8e44ad', symbol: '▲' },
  { name: 'Amarillo', hex: 0xf2b705, css: '#f2b705', symbol: '●' },
  { name: 'Verde', hex: 0x27ae60, css: '#27ae60', symbol: '♣' },
  { name: 'Naranja', hex: 0xf97316, css: '#f97316', symbol: '✦' },
  { name: 'Turquesa', hex: 0x06b6d4, css: '#06b6d4', symbol: '❖' },
  { name: 'Rosa', hex: 0xec4899, css: '#ec4899', symbol: '♥' },
  { name: 'Lima', hex: 0x84cc16, css: '#84cc16', symbol: '✚' },
  { name: 'Índigo', hex: 0x6366f1, css: '#6366f1', symbol: '⬢' },
  { name: 'Coral', hex: 0xf43f5e, css: '#f43f5e', symbol: '☀' },
  { name: 'Ámbar', hex: 0xd97706, css: '#d97706', symbol: '⬟' },
];

function resolveCorralCount(count: number, mode: GameModeId, teamCount: number): number {
  if (mode === 'defend-farm') return 1;
  if (mode === 'team-war') return Math.max(2, Math.min(4, teamCount));
  return count;
}

function buildCorralWalls(corrals: readonly CorralConfig[]): BoxCollider[] {
  const cols: BoxCollider[] = [];
  const t = 0.28;
  const h = 0.78;
  for (const c of corrals) {
    if (c.gateSide !== 'north') {
      cols.push({ id: `col-${c.id}-n`, label: c.name, x: c.centerX, y: h, z: c.centerZ - c.halfZ, halfX: c.halfX, halfY: h, halfZ: t, walkableTop: false });
    }
    if (c.gateSide !== 'south') {
      cols.push({ id: `col-${c.id}-s`, label: c.name, x: c.centerX, y: h, z: c.centerZ + c.halfZ, halfX: c.halfX, halfY: h, halfZ: t, walkableTop: false });
    }
    if (c.gateSide !== 'west') {
      cols.push({ id: `col-${c.id}-w`, label: c.name, x: c.centerX - c.halfX, y: h, z: c.centerZ, halfX: t, halfY: h, halfZ: c.halfZ, walkableTop: false });
    }
    if (c.gateSide !== 'east') {
      cols.push({ id: `col-${c.id}-e`, label: c.name, x: c.centerX + c.halfX, y: h, z: c.centerZ, halfX: t, halfY: h, halfZ: c.halfZ, walkableTop: false });
    }
  }
  return cols;
}

function makeRadialCorrals(corralCount: number, ringRadius: number, prefix: string, angleOffset = Math.PI * 0.25): CorralConfig[] {
  const corrals: CorralConfig[] = [];
  for (let i = 0; i < corralCount; i++) {
    const pal = PALETTE_12[i % PALETTE_12.length]!;
    const angle = (i / corralCount) * Math.PI * 2 + angleOffset;
    const cx = Math.cos(angle) * ringRadius;
    const cz = Math.sin(angle) * ringRadius;
    const gateSide: CorralConfig['gateSide'] =
      Math.abs(cx) >= Math.abs(cz) ? (cx > 0 ? 'west' : 'east') : cz > 0 ? 'north' : 'south';
    const len = Math.hypot(cx, cz) || 1;
    corrals.push({
      id: `corral-${i + 1}`,
      name: `${prefix} ${pal.name}`,
      colorHex: pal.hex,
      colorCss: pal.css,
      symbol: pal.symbol,
      centerX: cx,
      centerZ: cz,
      halfX: 5.0,
      halfZ: 4.8,
      gateSide,
      spawnX: cx - (cx / len) * 7.2,
      spawnZ: cz - (cz / len) * 7.2,
      spawnYaw: Math.atan2(-cx, -cz),
    });
  }
  return corrals;
}

function makeTwoRowCorrals(corralCount: number, halfX: number, halfZ: number, prefix: string): CorralConfig[] {
  const corrals: CorralConfig[] = [];
  const northCount = Math.ceil(corralCount / 2);
  const southCount = corralCount - northCount;
  const spanX = (halfX - 11) * 2;
  const zBand = halfZ - 6.8;
  const pushRow = (rowTotal: number, isNorth: boolean, startIdx: number): void => {
    for (let i = 0; i < rowTotal; i++) {
      const idx = startIdx + i;
      const pal = PALETTE_12[idx % PALETTE_12.length]!;
      const t = rowTotal === 1 ? 0.5 : i / (rowTotal - 1);
      const cx = -spanX * 0.5 + t * spanX;
      const cz = isNorth ? -zBand : zBand;
      corrals.push({
        id: `corral-${idx + 1}`,
        name: `${prefix} ${pal.name}`,
        colorHex: pal.hex,
        colorCss: pal.css,
        symbol: pal.symbol,
        centerX: cx,
        centerZ: cz,
        halfX: 4.9,
        halfZ: 4.3,
        gateSide: isNorth ? 'south' : 'north',
        spawnX: cx,
        spawnZ: isNorth ? cz + 6.2 : cz - 6.2,
        spawnYaw: isNorth ? 0 : Math.PI,
      });
    }
  };
  pushRow(southCount, false, 0);
  pushRow(northCount, true, southCount);
  return corrals;
}

function makeChickens(count: number, maxR: number, rng: () => number, centerOffset = 0): AmbientChickenSpawn[] {
  const list: AmbientChickenSpawn[] = [];
  for (let i = 0; i < count; i++) {
    const type: ChickenType =
      i === 0 ? 'golden' : i % 9 === 0 ? 'rooster' : i % 5 === 0 ? 'chubby' : i % 4 === 0 ? 'sprinter' : 'common';
    const a = (i / Math.max(1, count - 1)) * Math.PI * 2 + rng() * 0.3;
    const d = i === 0 ? centerOffset : 6.2 + rng() * (maxR * 0.42);
    list.push({
      id: `chicken-${i + 1}`,
      type,
      x: i === 0 ? centerOffset : Math.cos(a) * d,
      z: i === 0 ? 0 : Math.sin(a) * d,
      yaw: rng() * Math.PI * 2,
    });
  }
  return list;
}

const DUMMY_RIVER = {
  centerZ: 0,
  halfWidth: 4.3,
  curveAmplitude: 3.1,
  curveFrequency: 0.068,
  bedDepth: -0.92,
  waterSurfaceY: -0.22,
  speedMultiplier: 1.0,
} as const;

const DUMMY_BRIDGE = {
  centerX: 0,
  centerZ: 0,
  widthX: 6.8,
  lengthZ: 12.6,
  deckHeight: 1.55,
  rampLength: 4.8,
  railThickness: 0.35,
} as const;

/**
 * Construye los mapas espaciales propios para los 12 escenarios nuevos (17 al 28).
 * Devuelve null si el scenarioId pertenece a los primeros 16.
 */
export function buildExpandedScenarioMap(
  scenarioId: ScenarioId,
  count: number,
  mode: GameModeId,
  teamCount: number,
  seed: number
): FarmMapConfig | null {
  const scenarioDef = getScenarioDefinition(scenarioId);
  const halfSize = count <= 4 ? 40 : count <= 6 ? 48 : count <= 8 ? 55 : count <= 10 ? 62 : 68;
  const corralCount = resolveCorralCount(count, mode, teamCount);
  const chickenCount = Math.min(36, Math.max(6, Math.ceil(count / 2) * 6));
  const rng = createSeededRng(seed + count * 131 + scenarioId.length * 37);

  const base = (
    corralStyle: CorralStyle,
    corrals: CorralConfig[],
    extras: Partial<FarmMapConfig> = {}
  ): FarmMapConfig => ({
    id: `${scenarioId}-${count}p`,
    scenarioId,
    name: scenarioDef.name,
    halfSize,
    hasRiver: false,
    hasBridge: false,
    corralStyle,
    surfaceZones: [],
    ramps: [],
    portals: [],
    jumpPads: [],
    conveyors: [],
    isFrozen: false,
    river: DUMMY_RIVER,
    bridge: DUMMY_BRIDGE,
    barn: { x: 0, z: -(halfSize + 28), widthX: 1, depthZ: 1, wallHeight: 1 },
    windmill: { x: halfSize + 28, z: 0, baseRadius: 1, towerHeight: 1, bladeAngularSpeed: 0 },
    corrals,
    hills: [],
    crops: [],
    props: [],
    ambientChickens: makeChickens(chickenCount, halfSize, rng),
    boxColliders: buildCorralWalls(corrals),
    cylinderColliders: [],
    ...extras,
  });

  switch (scenarioId) {
    // 17. LA MANSIÓN EMBRUJADA (Interior con vestíbulo, escalera doble, biblioteca, espejos-portal, armarios y ¡Se fueron las luces!)
    case 'mansion-embrujada': {
      const boundsHalfX = halfSize;
      const boundsHalfZ = Math.round(halfSize * 0.84);
      const corrals = makeTwoRowCorrals(corralCount, boundsHalfX, boundsHalfZ, 'Armario');
      const ramps: RampConfig[] = [
        { id: 'mansion-stair-w', x: -7.5, z: -4, halfX: 2.4, halfZ: 2.4, lowY: 0, highY: 1.7, axis: 'x+' },
        { id: 'mansion-stair-e', x: 7.5, z: -4, halfX: 2.4, halfZ: 2.4, lowY: 0, highY: 1.7, axis: 'x-' },
      ];
      const portals: PortalConfig[] = [
        { id: 'mirror-west', x: -(boundsHalfX - 6.5), z: 0, targetX: boundsHalfX - 9.5, targetZ: 0, radius: 2.2, colorHex: 0xa855f7 },
        { id: 'mirror-east', x: boundsHalfX - 6.5, z: 0, targetX: -(boundsHalfX - 9.5), targetZ: 0, radius: 2.2, colorHex: 0xa855f7 },
      ];
      const extraBoxes: BoxCollider[] = [
        // Descansillo superior de la gran escalera doble
        { id: 'col-mansion-balcony', label: 'Escalera Doble', x: 0, y: 0.85, z: -4, halfX: 5.2, halfY: 0.85, halfZ: 3.4, walkableTop: true },
        // Mesa larga del comedor embrujado (saltable)
        { id: 'col-dining-table', label: 'Mesa del Comedor', x: -16, y: 0.6, z: 4, halfX: 4.0, halfY: 0.6, halfZ: 1.8, walkableTop: true },
        // Piano encantado en el salón
        { id: 'col-haunted-piano', label: 'Piano Encantado', x: 16, y: 0.9, z: 4, halfX: 2.4, halfY: 0.9, halfZ: 2.0, walkableTop: true },
      ];
      return base('haunted-wardrobe', corrals, {
        boundsHalfX,
        boundsHalfZ,
        ramps,
        portals,
        blackoutCycleSec: 26,
        boxColliders: [...extraBoxes, ...buildCorralWalls(corrals)],
      });
    }

    // 18. LA ISLA DEL TESORO (Montaña de calavera, cueva secreta, barco naufragado y cofres gigantes)
    case 'isla-tesoro': {
      const corrals = makeRadialCorrals(corralCount, halfSize * 0.65, 'Cofre', Math.PI * 0.2);
      const portals: PortalConfig[] = [
        { id: 'skull-cave-w', x: -12, z: -10, targetX: 11, targetZ: 10, radius: 2.3, colorHex: 0xffc83d },
        { id: 'skull-cave-e', x: 12, z: 10, targetX: -11, targetZ: -10, radius: 2.3, colorHex: 0xffc83d },
      ];
      const hills: PlatformHillConfig[] = [
        { id: 'treasure-dune-n', x: 0, z: -16, radius: 9.5, height: 1.5 },
      ];
      const cylinderColliders: CylinderCollider[] = [
        { id: 'col-skull-rock', label: 'Roca Calavera', x: 0, y: 3.2, z: 0, radius: 3.2, halfY: 3.2, walkableTop: false },
      ];
      return base('treasure-chest', corrals, {
        boundsRadius: halfSize - 1,
        portals,
        hills,
        cylinderColliders,
        ambientChickens: makeChickens(chickenCount, halfSize, rng, 5.2),
      });
    }

    // 19. REINO SUBMARINO (Palacio de coral, flotabilidad, corrientes y conchas marinas gigantes)
    case 'reino-submarino': {
      const corrals = makeRadialCorrals(corralCount, halfSize * 0.66, 'Concha', Math.PI * 0.25);
      const jumpPads: JumpPadConfig[] = [
        { id: 'bubble-jet-w', x: -13, z: 0, radius: 2.6, launchVelocityY: 15.5, kind: 'roof-fan' },
        { id: 'bubble-jet-e', x: 13, z: 0, radius: 2.6, launchVelocityY: 15.5, kind: 'roof-fan' },
        { id: 'bubble-jet-s', x: 0, z: 13, radius: 2.6, launchVelocityY: 15.5, kind: 'roof-fan' },
      ];
      const cylinderColliders: CylinderCollider[] = [
        { id: 'col-coral-palace', label: 'Palacio de Coral', x: 0, y: 3.5, z: -2, radius: 3.1, halfY: 3.5, walkableTop: false },
      ];
      return base('giant-shell', corrals, {
        boundsRadius: halfSize - 1,
        jumpPads,
        cylinderColliders,
        ambientChickens: makeChickens(chickenCount, halfSize, rng, 5.4),
      });
    }

    // 20. ESTACIÓN ESPACIAL (Interior orbital con reactor central, pasillos, portales y módulos)
    case 'estacion-espacial': {
      const corrals = makeRadialCorrals(corralCount, halfSize * 0.66, 'Módulo', Math.PI * 0.25);
      const portals: PortalConfig[] = [
        { id: 'airlock-n', x: 0, z: -15, targetX: 0, targetZ: 12.5, radius: 2.2, colorHex: 0x38bdf8 },
        { id: 'airlock-s', x: 0, z: 15, targetX: 0, targetZ: -12.5, radius: 2.2, colorHex: 0x38bdf8 },
      ];
      const surfaceZones: SurfaceZoneConfig[] = [
        { id: 'mag-lane-w', kind: 'boost', shape: 'rect', x: -11, z: 0, rx: 4.5, rz: 2.2, speedMult: 1.35, frictionMult: 0.9 },
        { id: 'mag-lane-e', kind: 'boost', shape: 'rect', x: 11, z: 0, rx: 4.5, rz: 2.2, speedMult: 1.35, frictionMult: 0.9 },
      ];
      const cylinderColliders: CylinderCollider[] = [
        { id: 'col-orbital-reactor', label: 'Reactor Central', x: 0, y: 4.0, z: 0, radius: 3.0, halfY: 4.0, walkableTop: false },
      ];
      return base('containment-pod', corrals, {
        boundsRadius: halfSize - 1,
        portals,
        surfaceZones,
        cylinderColliders,
        ambientChickens: makeChickens(chickenCount, halfSize, rng, 5.2),
      });
    }

    // 21. ALDEA NINJA (Pagoda central, puertas torii, cerezos, estanque koi, trampillas y templos)
    case 'aldea-ninja': {
      const corrals = makeRadialCorrals(corralCount, halfSize * 0.66, 'Dojo', Math.PI * 0.25);
      const portals: PortalConfig[] = [
        { id: 'ninja-trap-nw', x: -14, z: -12, targetX: 12, targetZ: 10, radius: 2.2, colorHex: 0xf43f5e },
        { id: 'ninja-trap-se', x: 14, z: 12, targetX: -12, targetZ: -10, radius: 2.2, colorHex: 0xf43f5e },
      ];
      const surfaceZones: SurfaceZoneConfig[] = [
        { id: 'koi-pond', kind: 'wetDeck', shape: 'ellipse', x: 11.5, z: -10.5, rx: 6.5, rz: 5.0, speedMult: 0.8, frictionMult: 0.9 },
      ];
      const boxColliders: BoxCollider[] = [
        { id: 'col-ninja-pagoda', label: 'Pagoda Central', x: 0, y: 2.8, z: 0, halfX: 3.4, halfY: 2.8, halfZ: 3.4, walkableTop: false },
        ...buildCorralWalls(corrals),
      ];
      return base('ninja-shrine', corrals, {
        boundsHalfX: halfSize,
        boundsHalfZ: halfSize,
        portals,
        surfaceZones,
        boxColliders,
        ambientChickens: makeChickens(chickenCount, halfSize, rng, 5.6),
      });
    }

    // 22. FÁBRICA DE ROBOTS (Cintas transportadoras activas que invierten sentido, engranajes y clasificadoras)
    case 'fabrica-robots': {
      const boundsHalfX = halfSize;
      const boundsHalfZ = Math.round(halfSize * 0.8);
      const corrals = makeTwoRowCorrals(corralCount, boundsHalfX, boundsHalfZ, 'Clasificadora');
      const conveyors: ConveyorConfig[] = [
        { id: 'belt-north', x: 0, z: -6.5, halfX: boundsHalfX - 10, halfZ: 2.8, vx: 6.5, vz: 0, reversePeriodSec: 16 },
        { id: 'belt-south', x: 0, z: 6.5, halfX: boundsHalfX - 10, halfZ: 2.8, vx: -6.5, vz: 0, reversePeriodSec: 16 },
      ];
      const cylinderColliders: CylinderCollider[] = [
        { id: 'col-robot-arm-w', label: 'Brazo Robótico', x: -12, y: 2.2, z: 0, radius: 1.5, halfY: 2.2, walkableTop: false },
        { id: 'col-robot-arm-e', label: 'Brazo Robótico', x: 12, y: 2.2, z: 0, radius: 1.5, halfY: 2.2, walkableTop: false },
      ];
      return base('sorter-machine', corrals, {
        boundsHalfX,
        boundsHalfZ,
        conveyors,
        cylinderColliders,
      });
    }

    // 23. BOSQUE ENCANTADO (Árbol gigante mágico, hongos trampolín, portales vegetales y casitas de hongo)
    case 'bosque-encantado': {
      const corrals = makeRadialCorrals(corralCount, halfSize * 0.66, 'Hongo', Math.PI * 0.25);
      const jumpPads: JumpPadConfig[] = [
        { id: 'shroom-pad-n', x: 0, z: -13.5, radius: 2.6, launchVelocityY: 16.8, kind: 'trampoline' },
        { id: 'shroom-pad-s', x: 0, z: 13.5, radius: 2.6, launchVelocityY: 16.8, kind: 'trampoline' },
        { id: 'shroom-pad-w', x: -13.5, z: 0, radius: 2.6, launchVelocityY: 16.8, kind: 'trampoline' },
        { id: 'shroom-pad-e', x: 13.5, z: 0, radius: 2.6, launchVelocityY: 16.8, kind: 'trampoline' },
      ];
      const cylinderColliders: CylinderCollider[] = [
        { id: 'col-magic-tree', label: 'Árbol Mágico', x: 0, y: 4.0, z: 0, radius: 3.0, halfY: 4.0, walkableTop: false },
      ];
      return base('mushroom-house', corrals, {
        boundsRadius: halfSize - 1,
        jumpPads,
        cylinderColliders,
        ambientChickens: makeChickens(chickenCount, halfSize, rng, 5.2),
      });
    }

    // 24. REINO DE LOS DRAGONES (Fortaleza sobre nubes, corrientes ascendentes y nidos de dragón)
    case 'reino-dragones': {
      const corrals = makeRadialCorrals(corralCount, halfSize * 0.66, 'Nido', Math.PI * 0.25);
      const jumpPads: JumpPadConfig[] = [
        { id: 'updraft-nw', x: -12, z: -10, radius: 2.7, launchVelocityY: 17.5, kind: 'roof-fan' },
        { id: 'updraft-se', x: 12, z: 10, radius: 2.7, launchVelocityY: 17.5, kind: 'roof-fan' },
      ];
      const ramps: RampConfig[] = [
        { id: 'dragon-ramp-w', x: -8.2, z: 0, halfX: 2.2, halfZ: 2.4, lowY: 0, highY: 1.5, axis: 'x+' },
        { id: 'dragon-ramp-e', x: 8.2, z: 0, halfX: 2.2, halfZ: 2.4, lowY: 0, highY: 1.5, axis: 'x-' },
      ];
      const boxColliders: BoxCollider[] = [
        { id: 'col-dragon-altar', label: 'Altar Dragón', x: 0, y: 0.75, z: 0, halfX: 6.0, halfY: 0.75, halfZ: 4.5, walkableTop: true },
        ...buildCorralWalls(corrals),
      ];
      return base('dragon-nest', corrals, {
        boundsRadius: halfSize - 1,
        jumpPads,
        ramps,
        boxColliders,
      });
    }

    // 25. HABITACIÓN DE JUGUETES (Jugadores diminutos, bloques saltables, pelotas trampolín y cajas de juguetes)
    case 'habitacion-juguetes': {
      const boundsHalfX = halfSize;
      const boundsHalfZ = Math.round(halfSize * 0.85);
      const corrals = makeTwoRowCorrals(corralCount, boundsHalfX, boundsHalfZ, 'Caja');
      const jumpPads: JumpPadConfig[] = [
        { id: 'bouncy-ball-w', x: -12, z: 0, radius: 2.8, launchVelocityY: 17.0, kind: 'trampoline' },
        { id: 'bouncy-ball-e', x: 12, z: 0, radius: 2.8, launchVelocityY: 17.0, kind: 'trampoline' },
      ];
      const boxColliders: BoxCollider[] = [
        { id: 'col-toy-castle', label: 'Castillo de Bloques', x: 0, y: 0.75, z: 0, halfX: 4.5, halfY: 0.75, halfZ: 3.8, walkableTop: true },
        { id: 'col-toy-book', label: 'Libro Gigante', x: -20, y: 0.55, z: -2, halfX: 3.2, halfY: 0.55, halfZ: 2.4, walkableTop: true },
        ...buildCorralWalls(corrals),
      ];
      return base('toy-box', corrals, {
        boundsHalfX,
        boundsHalfZ,
        jumpPads,
        boxColliders,
      });
    }

    // 26. COCINA GIGANTE (Jugadores diminutos: tostadora impulsora, cucharas catapulta, mantequilla, leche y canastas)
    case 'cocina-gigante': {
      const boundsHalfX = halfSize;
      const boundsHalfZ = Math.round(halfSize * 0.82);
      const corrals = makeTwoRowCorrals(corralCount, boundsHalfX, boundsHalfZ, 'Canasta');
      const jumpPads: JumpPadConfig[] = [
        { id: 'giant-toaster', x: 0, z: -4, radius: 3.0, launchVelocityY: 18.0, kind: 'trampoline' },
        { id: 'spoon-catapult-w', x: -15, z: 3, radius: 2.4, launchVelocityY: 16.5, kind: 'trampoline' },
        { id: 'spoon-catapult-e', x: 15, z: 3, radius: 2.4, launchVelocityY: 16.5, kind: 'trampoline' },
      ];
      const surfaceZones: SurfaceZoneConfig[] = [
        { id: 'butter-slick', kind: 'ice', shape: 'ellipse', x: -9, z: -5, rx: 5.5, rz: 4.0, speedMult: 1.15, frictionMult: 0.22 },
        { id: 'milk-spill', kind: 'deepSnow', shape: 'ellipse', x: 9, z: 5, rx: 6.2, rz: 4.5, speedMult: 0.72, frictionMult: 1.1 },
      ];
      const boxColliders: BoxCollider[] = [
        { id: 'col-cutting-board', label: 'Tabla de Cortar', x: 0, y: 0.5, z: 6, halfX: 5.0, halfY: 0.5, halfZ: 3.0, walkableTop: true },
        ...buildCorralWalls(corrals),
      ];
      return base('egg-basket', corrals, {
        boundsHalfX,
        boundsHalfZ,
        jumpPads,
        surfaceZones,
        boxColliders,
      });
    }

    // 27. MINA DE ORO (Caverna subterránea con rieles, vagonetas, vetas doradas y bóvedas mineras)
    case 'mina-oro': {
      const boundsHalfX = halfSize;
      const boundsHalfZ = Math.round(halfSize * 0.82);
      const corrals = makeTwoRowCorrals(corralCount, boundsHalfX, boundsHalfZ, 'Bóveda');
      const conveyors: ConveyorConfig[] = [
        { id: 'mine-rail-center', x: 0, z: 0, halfX: boundsHalfX - 8, halfZ: 2.6, vx: 7.0, vz: 0, reversePeriodSec: 18 },
      ];
      const cylinderColliders: CylinderCollider[] = [
        { id: 'col-gold-pillar-w', label: 'Columna de Oro', x: -13, y: 3.0, z: -6, radius: 1.5, halfY: 3.0, walkableTop: false },
        { id: 'col-gold-pillar-e', label: 'Columna de Oro', x: 13, y: 3.0, z: 6, radius: 1.5, halfY: 3.0, walkableTop: false },
      ];
      return base('mine-vault', corrals, {
        boundsHalfX,
        boundsHalfZ,
        conveyors,
        cylinderColliders,
      });
    }

    // 28. HACIENDA CAFETERA COLOMBIANA (Insignia Yermain Games: hacienda blanca, palmas de cera, cafetales, Yipaos y casitas)
    case 'hacienda-cafetera': {
      const corrals = makeRadialCorrals(corralCount, halfSize * 0.66, 'Casita', Math.PI * 0.25);
      const hills: PlatformHillConfig[] = [
        { id: 'coffee-hill-nw', x: -16, z: -14, radius: 10.5, height: 1.45 },
        { id: 'coffee-hill-se', x: 16, z: 14, radius: 10.5, height: 1.35 },
      ];
      // Zonas de granos de café recién tostados que otorgan impulso energético
      const surfaceZones: SurfaceZoneConfig[] = [
        { id: 'coffee-boost-w', kind: 'boost', shape: 'ellipse', x: -11, z: 4, rx: 4.8, rz: 3.5, speedMult: 1.28, frictionMult: 1.0 },
        { id: 'coffee-boost-e', kind: 'boost', shape: 'ellipse', x: 11, z: -4, rx: 4.8, rz: 3.5, speedMult: 1.28, frictionMult: 1.0 },
      ];
      const boxColliders: BoxCollider[] = [
        // Secadero de café central (plataforma de madera transitable)
        { id: 'col-coffee-dryer', label: 'Secadero de Café', x: 0, y: 0.45, z: 0, halfX: 4.4, halfY: 0.45, halfZ: 3.2, walkableTop: true },
        ...buildCorralWalls(corrals),
      ];
      const cylinderColliders: CylinderCollider[] = [
        { id: 'col-wax-palm-1', label: 'Palma de Cera', x: -14, y: 4.0, z: -8, radius: 0.85, halfY: 4.0, walkableTop: false },
        { id: 'col-wax-palm-2', label: 'Palma de Cera', x: 14, y: 4.0, z: 8, radius: 0.85, halfY: 4.0, walkableTop: false },
      ];
      return base('coffee-cottage', corrals, {
        boundsHalfX: halfSize,
        boundsHalfZ: halfSize,
        hills,
        surfaceZones,
        boxColliders,
        cylinderColliders,
      });
    }

    default:
      return null;
  }
}
