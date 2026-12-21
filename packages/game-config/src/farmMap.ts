import { createSeededRng } from '@chicken-heist/shared';
import { getScenarioDefinition } from './modes.js';
import type {
  BoxCollider,
  BridgeConfig,
  ChickenType,
  CorralConfig,
  CropPatchConfig,
  CylinderCollider,
  GameModeId,
  PlatformHillConfig,
  PropPlacement,
  RiverConfig,
  ScenarioId,
} from '@chicken-heist/shared';

export interface AmbientChickenSpawn {
  readonly id: string;
  readonly type: ChickenType;
  readonly x: number;
  readonly z: number;
  readonly yaw: number;
}

export interface BarnConfig {
  readonly x: number;
  readonly z: number;
  readonly widthX: number;
  readonly depthZ: number;
  readonly wallHeight: number;
}

export interface WindmillConfig {
  readonly x: number;
  readonly z: number;
  readonly baseRadius: number;
  readonly towerHeight: number;
  readonly bladeAngularSpeed: number;
}

export type CorralStyle = 'farm-coop' | 'igloo' | 'ship-cabin' | 'railcar' | 'lava-hut' | 'castle-tower';

export interface VolcanoConfig {
  /** Radio de la isla central. */
  readonly innerRadius: number;
  /** Borde exterior del lago de lava. */
  readonly outerRadius: number;
  readonly islandHeight: number;
  readonly lavaY: number;
  /** Dirección (radianes, plano XZ) de cada puente de piedra. */
  readonly bridgeAngles: readonly number[];
  readonly bridgeHalfWidth: number;
  readonly hazardSeed: number;
}

export interface CastleConfig {
  /** Semilado del salón del trono (cuadrado central). */
  readonly moatInnerHalf: number;
  /** Semilado exterior del foso cuadrado. */
  readonly moatOuterHalf: number;
  /** Altura del agua del foso, por debajo del patio. */
  readonly moatY: number;
  /** Eje de cada puente levadizo; el índice marca su turno en el ciclo. */
  readonly bridgeAxes: readonly ('x+' | 'x-' | 'z+' | 'z-')[];
  readonly bridgeHalfWidth: number;
  /** Altura de la base de cada torreón, a la que suben las escaleras. */
  readonly towerBaseHeight: number;
  /** Los muros interiores sobre los ejes arrancan en `wallStart` (fin de la plaza) y llegan a `wallEnd`. */
  readonly wallStart: number;
  readonly wallEnd: number;
  /** Semiancho de la puerta abierta a mitad de cada muro. */
  readonly doorHalfWidth: number;
}

export interface GeyserConfig {
  readonly id: string;
  readonly x: number;
  readonly z: number;
  readonly radius: number;
}

export interface SurfaceZoneConfig {
  readonly id: string;
  readonly kind: 'ice' | 'deepSnow' | 'wetDeck' | 'lava' | 'boost' | 'polishedStone';
  readonly shape: 'ellipse' | 'rect';
  readonly x: number;
  readonly z: number;
  readonly rx: number;
  readonly rz: number;
  readonly speedMult: number;
  readonly frictionMult: number;
}

export interface RampConfig {
  readonly id: string;
  readonly x: number;
  readonly z: number;
  readonly halfX: number;
  readonly halfZ: number;
  readonly lowY: number;
  readonly highY: number;
  readonly axis: 'x+' | 'x-' | 'z+' | 'z-';
}

export interface FarmMapConfig {
  readonly id: string;
  readonly scenarioId: ScenarioId;
  readonly name: string;
  readonly halfSize: number;
  readonly boundsHalfX?: number;
  readonly boundsHalfZ?: number;
  /** Límite circular de la arena (tiene prioridad visual sobre el cuadrado). */
  readonly boundsRadius?: number;
  readonly volcano?: VolcanoConfig;
  readonly castle?: CastleConfig;
  readonly geysers?: readonly GeyserConfig[];
  readonly hasRiver?: boolean;
  readonly hasBridge?: boolean;
  readonly corralStyle?: CorralStyle;
  readonly surfaceZones?: readonly SurfaceZoneConfig[];
  readonly ramps?: readonly RampConfig[];
  readonly isFrozen: boolean;
  readonly river: RiverConfig;
  readonly bridge: BridgeConfig;
  readonly barn: BarnConfig;
  readonly windmill: WindmillConfig;
  readonly corrals: readonly CorralConfig[];
  readonly hills: readonly PlatformHillConfig[];
  readonly crops: readonly CropPatchConfig[];
  readonly props: readonly PropPlacement[];
  readonly ambientChickens: readonly AmbientChickenSpawn[];
  readonly boxColliders: readonly BoxCollider[];
  readonly cylinderColliders: readonly CylinderCollider[];
}

export const SIMULATION_CONFIG = {
  fixedHz: 60,
  fixedDt: 1 / 60,
  maxSubStepsPerFrame: 5,
  gravity: 25.5,
  coyoteTimeSec: 0.13,
  jumpBufferSec: 0.14,
  stepHeight: 0.45,
  riverDrag: 0.56,
  instabilityDecayPerSec: 12,
  fallRecoveryY: -6,
} as const;

const CORRALS: readonly CorralConfig[] = [
  {
    id: 'corral-red',
    name: 'Corral Rojo',
    colorHex: 0xe64545,
    colorCss: '#e64545',
    symbol: '★',
    centerX: -22,
    centerZ: 20,
    halfX: 6.0,
    halfZ: 5.5,
    gateSide: 'east',
    spawnX: -12.5,
    spawnZ: 16.5,
    spawnYaw: Math.PI * 0.78,
  },
  {
    id: 'corral-blue',
    name: 'Corral Azul',
    colorHex: 0x2f80ed,
    colorCss: '#2f80ed',
    symbol: '◆',
    centerX: 22,
    centerZ: 20,
    halfX: 6.0,
    halfZ: 5.5,
    gateSide: 'west',
    spawnX: 12.5,
    spawnZ: 16.5,
    spawnYaw: -Math.PI * 0.78,
  },
  {
    id: 'corral-purple',
    name: 'Corral Morado',
    colorHex: 0x8e44ad,
    colorCss: '#8e44ad',
    symbol: '▲',
    centerX: -22,
    centerZ: -20,
    halfX: 6.0,
    halfZ: 5.5,
    gateSide: 'east',
    spawnX: -12.5,
    spawnZ: -16.5,
    spawnYaw: Math.PI * 0.22,
  },
  {
    id: 'corral-yellow',
    name: 'Corral Amarillo',
    colorHex: 0xf2b705,
    colorCss: '#f2b705',
    symbol: '●',
    centerX: 22,
    centerZ: -20,
    halfX: 6.0,
    halfZ: 5.5,
    gateSide: 'west',
    spawnX: 12.5,
    spawnZ: -16.5,
    spawnYaw: -Math.PI * 0.22,
  },
];

const BARN: BarnConfig = {
  x: 0,
  z: -31,
  widthX: 13.5,
  depthZ: 9.5,
  wallHeight: 6.2,
};

const WINDMILL: WindmillConfig = {
  x: 31,
  z: -7.5,
  baseRadius: 3.1,
  towerHeight: 11.5,
  bladeAngularSpeed: 0.95,
};

const BRIDGE: BridgeConfig = {
  centerX: 0,
  centerZ: 0,
  widthX: 6.8,
  lengthZ: 12.6,
  deckHeight: 1.55,
  rampLength: 4.8,
  railThickness: 0.35,
};

const RIVER: RiverConfig = {
  centerZ: 0,
  halfWidth: 4.3,
  curveAmplitude: 3.1,
  curveFrequency: 0.068,
  bedDepth: -0.92,
  waterSurfaceY: -0.22,
  speedMultiplier: 0.56,
};

const HILLS: readonly PlatformHillConfig[] = [
  { id: 'hill-windmill', x: 31, z: -7.5, radius: 9.5, height: 1.3 },
  { id: 'hill-west-meadow', x: -31, z: 7.5, radius: 8.5, height: 1.05 },
  { id: 'hill-south-center', x: 0, z: 31.5, radius: 10.5, height: 1.2 },
];

const CROPS: readonly CropPatchConfig[] = [
  { id: 'crop-corn-sw', kind: 'corn', x: -11.5, z: 10.5, halfX: 3.5, halfZ: 2.8 },
  { id: 'crop-corn-ne', kind: 'corn', x: 11.5, z: -10.5, halfX: 3.5, halfZ: 2.8 },
  { id: 'crop-pumpkin-se', kind: 'pumpkin', x: 11.5, z: 11.5, halfX: 3.2, halfZ: 2.6 },
  { id: 'crop-carrot-nw', kind: 'carrot', x: -11.5, z: -11.5, halfX: 3.2, halfZ: 2.6 },
];

const PROPS: readonly PropPlacement[] = [
  // Fardos de heno saltables (plataformas accesibles)
  { id: 'hay-1', kind: 'hayBale', x: -6.2, z: 14.2, rotationY: 0.2, scale: 1.0 },
  { id: 'hay-2', kind: 'hayBale', x: -4.2, z: 14.5, rotationY: -0.15, scale: 1.0 },
  { id: 'hay-3', kind: 'hayBale', x: 6.4, z: 14.0, rotationY: 0.35, scale: 1.0 },
  { id: 'hay-4', kind: 'hayBale', x: -6.5, z: -18.5, rotationY: 0.1, scale: 1.0 },
  { id: 'hay-5', kind: 'hayBale', x: 7.8, z: -22.5, rotationY: -0.25, scale: 1.0 },
  { id: 'hay-6', kind: 'hayBale', x: 0, z: 22.5, rotationY: 0, scale: 1.15 },

  // Barriles
  { id: 'barrel-1', kind: 'barrel', x: -7.8, z: -26.2, rotationY: 0, scale: 1.0 },
  { id: 'barrel-2', kind: 'barrel', x: -8.9, z: -25.4, rotationY: 0.5, scale: 0.95 },
  { id: 'barrel-3', kind: 'barrel', x: 8.2, z: -26.0, rotationY: 0.2, scale: 1.0 },
  { id: 'barrel-4', kind: 'barrel', x: 26.2, z: -10.5, rotationY: 0.8, scale: 1.0 },
  { id: 'barrel-5', kind: 'barrel', x: -5.4, z: 7.4, rotationY: 0.4, scale: 0.95 },

  // Carretas de madera
  { id: 'cart-1', kind: 'cart', x: 11.2, z: -27.5, rotationY: -0.55, scale: 1.0 },
  { id: 'cart-2', kind: 'cart', x: -12.5, z: 29.5, rotationY: 0.45, scale: 1.0 },

  // Rocas (algunas cerca del río y colinas)
  { id: 'rock-1', kind: 'rock', x: -16.5, z: 2.2, rotationY: 0.3, scale: 1.15 },
  { id: 'rock-2', kind: 'rock', x: 16.5, z: -1.6, rotationY: 1.1, scale: 1.2 },
  { id: 'rock-3', kind: 'rock', x: -29.5, z: 2.5, rotationY: 2.0, scale: 1.3 },
  { id: 'rock-4', kind: 'rock', x: 28.5, z: 5.5, rotationY: 0.7, scale: 1.1 },
  { id: 'rock-5', kind: 'rock', x: 2.5, z: 33.0, rotationY: 1.4, scale: 1.25 },

  // Árboles estilizados distribuidos en perímetro y claros sin bloquear rutas
  { id: 'tree-1', kind: 'tree', x: -35, z: 32, rotationY: 0.4, scale: 1.15 },
  { id: 'tree-2', kind: 'tree', x: -36, z: 14, rotationY: 1.2, scale: 1.0 },
  { id: 'tree-3', kind: 'tree', x: -35, z: -12, rotationY: 2.1, scale: 1.1 },
  { id: 'tree-4', kind: 'tree', x: -34, z: -32, rotationY: 0.8, scale: 1.2 },
  { id: 'tree-5', kind: 'tree', x: -15, z: -35, rotationY: 1.7, scale: 1.05 },
  { id: 'tree-6', kind: 'tree', x: 16, z: -35, rotationY: 2.5, scale: 1.12 },
  { id: 'tree-7', kind: 'tree', x: 35, z: -31, rotationY: 0.3, scale: 1.18 },
  { id: 'tree-8', kind: 'tree', x: 36, z: 12, rotationY: 1.9, scale: 1.05 },
  { id: 'tree-9', kind: 'tree', x: 34, z: 32, rotationY: 2.8, scale: 1.15 },
  { id: 'tree-10', kind: 'tree', x: 13, z: 35, rotationY: 0.6, scale: 1.0 },
  { id: 'tree-11', kind: 'tree', x: -14, z: 35, rotationY: 1.5, scale: 1.08 },

  // Arbustos y flores decorativos (no bloquean)
  { id: 'bush-1', kind: 'bush', x: -9.5, z: -27.5, rotationY: 0.2, scale: 1.0 },
  { id: 'bush-2', kind: 'bush', x: 9.5, z: -27.5, rotationY: 1.1, scale: 1.05 },
  { id: 'bush-3', kind: 'bush', x: -29.5, z: 15.0, rotationY: 0.7, scale: 1.1 },
  { id: 'bush-4', kind: 'bush', x: 29.5, z: 15.0, rotationY: 2.2, scale: 1.0 },
  { id: 'bush-5', kind: 'bush', x: -29.5, z: -14.5, rotationY: 1.6, scale: 1.05 },
  { id: 'bush-6', kind: 'bush', x: 29.5, z: -14.5, rotationY: 0.4, scale: 0.95 },
  { id: 'bush-7', kind: 'bush', x: -4.8, z: 29.5, rotationY: 0.9, scale: 1.1 },
  { id: 'bush-8', kind: 'bush', x: 5.5, z: 29.5, rotationY: 2.0, scale: 1.0 },

  { id: 'flower-1', kind: 'flowerPatch', x: -6.5, z: 9.2, rotationY: 0, scale: 1.0 },
  { id: 'flower-2', kind: 'flowerPatch', x: 6.5, z: 9.2, rotationY: 1.0, scale: 1.0 },
  { id: 'flower-3', kind: 'flowerPatch', x: -6.5, z: -8.8, rotationY: 2.0, scale: 1.0 },
  { id: 'flower-4', kind: 'flowerPatch', x: 6.5, z: -8.8, rotationY: 0.5, scale: 1.0 },
  { id: 'flower-5', kind: 'flowerPatch', x: -19.5, z: 7.8, rotationY: 1.3, scale: 1.1 },
  { id: 'flower-6', kind: 'flowerPatch', x: 19.5, z: 7.8, rotationY: 2.4, scale: 1.1 },
];

function buildStaticColliders(): {
  boxColliders: BoxCollider[];
  cylinderColliders: CylinderCollider[];
} {
  const boxColliders: BoxCollider[] = [];
  const cylinderColliders: CylinderCollider[] = [];

  // Granero rojo
  boxColliders.push({
    id: 'col-barn',
    label: 'Granero Rojo',
    x: BARN.x,
    y: BARN.wallHeight * 0.5,
    z: BARN.z,
    halfX: BARN.widthX * 0.5,
    halfY: BARN.wallHeight * 0.5,
    halfZ: BARN.depthZ * 0.5,
    walkableTop: false,
  });

  // Molino de viento
  cylinderColliders.push({
    id: 'col-windmill',
    label: 'Molino',
    x: WINDMILL.x,
    y: WINDMILL.towerHeight * 0.5,
    z: WINDMILL.z,
    radius: WINDMILL.baseRadius,
    halfY: WINDMILL.towerHeight * 0.5,
    walkableTop: false,
  });

  // Barandillas del puente (este y oeste)
  const railHalfZ = BRIDGE.lengthZ * 0.5;
  boxColliders.push(
    {
      id: 'col-bridge-rail-west',
      label: 'Barandilla Oeste',
      x: BRIDGE.centerX - BRIDGE.widthX * 0.5 + BRIDGE.railThickness * 0.5,
      y: BRIDGE.deckHeight + 0.55,
      z: BRIDGE.centerZ,
      halfX: BRIDGE.railThickness * 0.5,
      halfY: 0.6,
      halfZ: railHalfZ,
      walkableTop: false,
    },
    {
      id: 'col-bridge-rail-east',
      label: 'Barandilla Este',
      x: BRIDGE.centerX + BRIDGE.widthX * 0.5 - BRIDGE.railThickness * 0.5,
      y: BRIDGE.deckHeight + 0.55,
      z: BRIDGE.centerZ,
      halfX: BRIDGE.railThickness * 0.5,
      halfY: 0.6,
      halfZ: railHalfZ,
      walkableTop: false,
    }
  );

  // Cercas y gallineros de los 4 corrales (3 lados cerrados + entrada amplia libre)
  const fenceThick = 0.28;
  const fenceHalfY = 0.72;
  for (const corral of CORRALS) {
    // Lado Norte
    if (corral.gateSide !== 'north') {
      boxColliders.push({
        id: `col-${corral.id}-north`,
        label: `${corral.name} Cerca N`,
        x: corral.centerX,
        y: fenceHalfY,
        z: corral.centerZ - corral.halfZ,
        halfX: corral.halfX,
        halfY: fenceHalfY,
        halfZ: fenceThick,
        walkableTop: false,
      });
    }
    // Lado Sur
    if (corral.gateSide !== 'south') {
      boxColliders.push({
        id: `col-${corral.id}-south`,
        label: `${corral.name} Cerca S`,
        x: corral.centerX,
        y: fenceHalfY,
        z: corral.centerZ + corral.halfZ,
        halfX: corral.halfX,
        halfY: fenceHalfY,
        halfZ: fenceThick,
        walkableTop: false,
      });
    }
    // Lado Oeste
    if (corral.gateSide !== 'west') {
      boxColliders.push({
        id: `col-${corral.id}-west`,
        label: `${corral.name} Cerca O`,
        x: corral.centerX - corral.halfX,
        y: fenceHalfY,
        z: corral.centerZ,
        halfX: fenceThick,
        halfY: fenceHalfY,
        halfZ: corral.halfZ,
        walkableTop: false,
      });
    }
    // Lado Este
    if (corral.gateSide !== 'east') {
      boxColliders.push({
        id: `col-${corral.id}-east`,
        label: `${corral.name} Cerca E`,
        x: corral.centerX + corral.halfX,
        y: fenceHalfY,
        z: corral.centerZ,
        halfX: fenceThick,
        halfY: fenceHalfY,
        halfZ: corral.halfZ,
        walkableTop: false,
      });
    }

    // Gallinero dentro de la esquina trasera de cada corral
    const coopOffsetX = corral.gateSide === 'east' ? -corral.halfX + 2.1 : corral.halfX - 2.1;
    const coopOffsetZ = corral.centerZ > 0 ? corral.halfZ - 2.0 : -corral.halfZ + 2.0;
    boxColliders.push({
      id: `col-${corral.id}-coop`,
      label: `Gallinero ${corral.name}`,
      x: corral.centerX + coopOffsetX,
      y: 1.35,
      z: corral.centerZ + coopOffsetZ,
      halfX: 1.45,
      halfY: 1.35,
      halfZ: 1.25,
      walkableTop: true,
    });
  }

  // Props sólidos
  for (const prop of PROPS) {
    if (prop.kind === 'hayBale') {
      boxColliders.push({
        id: `col-${prop.id}`,
        label: 'Fardo de Heno',
        x: prop.x,
        y: 0.58 * prop.scale,
        z: prop.z,
        halfX: 1.05 * prop.scale,
        halfY: 0.58 * prop.scale,
        halfZ: 0.72 * prop.scale,
        walkableTop: true,
      });
    } else if (prop.kind === 'barrel') {
      cylinderColliders.push({
        id: `col-${prop.id}`,
        label: 'Barril',
        x: prop.x,
        y: 0.58 * prop.scale,
        z: prop.z,
        radius: 0.48 * prop.scale,
        halfY: 0.58 * prop.scale,
        walkableTop: true,
      });
    } else if (prop.kind === 'cart') {
      boxColliders.push({
        id: `col-${prop.id}`,
        label: 'Carreta',
        x: prop.x,
        y: 0.72 * prop.scale,
        z: prop.z,
        halfX: 1.45 * prop.scale,
        halfY: 0.72 * prop.scale,
        halfZ: 0.95 * prop.scale,
        walkableTop: true,
      });
    } else if (prop.kind === 'rock') {
      cylinderColliders.push({
        id: `col-${prop.id}`,
        label: 'Roca',
        x: prop.x,
        y: 0.52 * prop.scale,
        z: prop.z,
        radius: 0.95 * prop.scale,
        halfY: 0.52 * prop.scale,
        walkableTop: true,
      });
    } else if (prop.kind === 'tree') {
      cylinderColliders.push({
        id: `col-${prop.id}`,
        label: 'Árbol',
        x: prop.x,
        y: 2.0 * prop.scale,
        z: prop.z,
        radius: 0.58 * prop.scale,
        halfY: 2.0 * prop.scale,
        walkableTop: false,
      });
    }
  }

  return { boxColliders, cylinderColliders };
}

const staticColliders = buildStaticColliders();

export const DEFAULT_FARM_CONFIG: FarmMapConfig = {
  id: 'la-granja',
  scenarioId: 'la-granja',
  name: 'La Granja',
  halfSize: 40,
  isFrozen: false,
  river: RIVER,
  bridge: BRIDGE,
  barn: BARN,
  windmill: WINDMILL,
  corrals: CORRALS,
  hills: HILLS,
  crops: CROPS,
  props: PROPS,
  ambientChickens: [
    { id: 'chicken-1', type: 'common', x: -5.2, z: 9.8, yaw: 0.6 },
    { id: 'chicken-2', type: 'sprinter', x: 6.0, z: 9.2, yaw: -1.1 },
    { id: 'chicken-3', type: 'chubby', x: -6.2, z: -11.5, yaw: 1.8 },
    { id: 'chicken-4', type: 'golden', x: 0.0, z: 0.0, yaw: 0.0 },
    { id: 'chicken-5', type: 'common', x: 5.5, z: -12.8, yaw: -2.2 },
    { id: 'chicken-6', type: 'common', x: -16.0, z: 9.0, yaw: 0.4 },
    { id: 'chicken-7', type: 'sprinter', x: 16.5, z: 8.5, yaw: -0.9 },
    { id: 'chicken-8', type: 'common', x: -16.5, z: -9.0, yaw: 1.4 },
    { id: 'chicken-9', type: 'chubby', x: 16.0, z: -9.5, yaw: -1.8 },
    { id: 'chicken-10', type: 'rooster', x: 0.5, z: -19.5, yaw: 0.2 },
    { id: 'chicken-11', type: 'common', x: -1.2, z: 18.5, yaw: 2.6 },
    { id: 'chicken-12', type: 'chick', x: -4.2, z: 10.6, yaw: 0.7 },
  ],
  boxColliders: staticColliders.boxColliders,
  cylinderColliders: staticColliders.cylinderColliders,
};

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

function buildCorralWallColliders(corrals: readonly CorralConfig[]): BoxCollider[] {
  const cols: BoxCollider[] = [];
  const fenceThick = 0.28;
  const fenceHalfY = 0.78;
  for (const corral of corrals) {
    if (corral.gateSide !== 'north') {
      cols.push({
        id: `col-${corral.id}-n`,
        label: corral.name,
        x: corral.centerX,
        y: fenceHalfY,
        z: corral.centerZ - corral.halfZ,
        halfX: corral.halfX,
        halfY: fenceHalfY,
        halfZ: fenceThick,
        walkableTop: false,
      });
    }
    if (corral.gateSide !== 'south') {
      cols.push({
        id: `col-${corral.id}-s`,
        label: corral.name,
        x: corral.centerX,
        y: fenceHalfY,
        z: corral.centerZ + corral.halfZ,
        halfX: corral.halfX,
        halfY: fenceHalfY,
        halfZ: fenceThick,
        walkableTop: false,
      });
    }
    if (corral.gateSide !== 'west') {
      cols.push({
        id: `col-${corral.id}-w`,
        label: corral.name,
        x: corral.centerX - corral.halfX,
        y: fenceHalfY,
        z: corral.centerZ,
        halfX: fenceThick,
        halfY: fenceHalfY,
        halfZ: corral.halfZ,
        walkableTop: false,
      });
    }
    if (corral.gateSide !== 'east') {
      cols.push({
        id: `col-${corral.id}-e`,
        label: corral.name,
        x: corral.centerX + corral.halfX,
        y: fenceHalfY,
        z: corral.centerZ,
        halfX: fenceThick,
        halfY: fenceHalfY,
        halfZ: corral.halfZ,
        walkableTop: false,
      });
    }
  }
  return cols;
}

function resolveCorralCount(count: number, mode: GameModeId, teamCount: number): number {
  if (mode === 'defend-farm') return 1;
  if (mode === 'team-war') return Math.max(2, Math.min(4, teamCount));
  return count;
}

/**
 * Escenario 02 — Granja Congelada:
 * Aldea invernal radial alrededor de un lago congelado irregular central (SIN río ni puente).
 * Corrales = iglús temáticos, gran cabaña de madera al norte, zonas de hielo resbaladizo y nieve profunda.
 */
function buildFrozenVillageMap(
  count: number,
  mode: GameModeId,
  teamCount: number,
  seed: number
): FarmMapConfig {
  const scenarioDef = getScenarioDefinition('granja-congelada');
  const halfSize = count <= 4 ? 40 : count <= 6 ? 48 : count <= 8 ? 55 : count <= 10 ? 62 : 68;
  const corralCount = resolveCorralCount(count, mode, teamCount);
  const chickenCount = Math.min(36, Math.max(6, Math.ceil(count / 2) * 6));
  const rng = createSeededRng(seed + count * 41 + 102);

  // Corrales-iglú dispuestos radialmente alrededor del lago congelado
  const corrals: CorralConfig[] = [];
  const ringRadius = halfSize * 0.62;
  for (let i = 0; i < corralCount; i++) {
    const pal = PALETTE_12[i % PALETTE_12.length]!;
    const angle = (i / corralCount) * Math.PI * 2 + Math.PI * 0.25;
    const cx = Math.cos(angle) * ringRadius;
    const cz = Math.sin(angle) * ringRadius;
    const gateSide: CorralConfig['gateSide'] =
      Math.abs(cx) >= Math.abs(cz) ? (cx > 0 ? 'west' : 'east') : cz > 0 ? 'north' : 'south';
    const toCenterLen = Math.hypot(cx, cz) || 1;
    const spawnDist = 7.4;
    corrals.push({
      id: `corral-${i + 1}`,
      name: `Iglú ${pal.name}`,
      colorHex: pal.hex,
      colorCss: pal.css,
      symbol: pal.symbol,
      centerX: cx,
      centerZ: cz,
      halfX: 5.2,
      halfZ: 5.0,
      gateSide,
      spawnX: cx - (cx / toCenterLen) * spawnDist,
      spawnZ: cz - (cz / toCenterLen) * spawnDist,
      spawnYaw: Math.atan2(-cx, -cz),
    });
  }

  // Lago congelado irregular (3 lóbulos elípticos superpuestos) + bancos de nieve profunda
  const lakeScale = halfSize / 40;
  const surfaceZones: SurfaceZoneConfig[] = [
    {
      id: 'frozen-lake-main',
      kind: 'ice',
      shape: 'ellipse',
      x: 0,
      z: 0,
      rx: 13.5 * lakeScale,
      rz: 10.2 * lakeScale,
      speedMult: 1.08,
      frictionMult: 0.22,
    },
    {
      id: 'frozen-lake-east',
      kind: 'ice',
      shape: 'ellipse',
      x: 8.5 * lakeScale,
      z: -3.2 * lakeScale,
      rx: 6.5 * lakeScale,
      rz: 5.5 * lakeScale,
      speedMult: 1.08,
      frictionMult: 0.22,
    },
    {
      id: 'frozen-lake-west',
      kind: 'ice',
      shape: 'ellipse',
      x: -8.0 * lakeScale,
      z: 3.8 * lakeScale,
      rx: 6.0 * lakeScale,
      rz: 5.2 * lakeScale,
      speedMult: 1.08,
      frictionMult: 0.22,
    },
    {
      id: 'deep-snow-nw',
      kind: 'deepSnow',
      shape: 'ellipse',
      x: -halfSize * 0.48,
      z: -halfSize * 0.14,
      rx: 7.2,
      rz: 5.5,
      speedMult: 0.72,
      frictionMult: 1.15,
    },
    {
      id: 'deep-snow-se',
      kind: 'deepSnow',
      shape: 'ellipse',
      x: halfSize * 0.48,
      z: halfSize * 0.16,
      rx: 7.2,
      rz: 5.5,
      speedMult: 0.72,
      frictionMult: 1.15,
    },
  ];

  // Cabaña alpina al norte y refugio de montaña al este
  const cabin: BarnConfig = {
    x: 0,
    z: -(halfSize - 7.5),
    widthX: 14.0,
    depthZ: 8.8,
    wallHeight: 5.8,
  };
  const mountainRefuge: WindmillConfig = {
    x: halfSize - 8.5,
    z: -(halfSize * 0.45),
    baseRadius: 3.0,
    towerHeight: 8.5,
    bladeAngularSpeed: 0,
  };

  const hills: PlatformHillConfig[] = [
    { id: 'snow-ridge-n', x: -halfSize * 0.35, z: -(halfSize - 5), radius: 10, height: 1.35 },
    { id: 'snow-ridge-s', x: halfSize * 0.32, z: halfSize - 5, radius: 10, height: 1.25 },
    { id: 'snow-ridge-w', x: -(halfSize - 5), z: halfSize * 0.25, radius: 9.5, height: 1.15 },
    { id: 'snow-ridge-e', x: halfSize - 5, z: -halfSize * 0.2, radius: 9.5, height: 1.2 },
  ];

  const boxColliders: BoxCollider[] = [
    {
      id: 'col-alpine-cabin',
      label: 'Cabaña Alpina',
      x: cabin.x,
      y: cabin.wallHeight * 0.5,
      z: cabin.z,
      halfX: cabin.widthX * 0.5,
      halfY: cabin.wallHeight * 0.5,
      halfZ: cabin.depthZ * 0.5,
      walkableTop: false,
    },
    ...buildCorralWallColliders(corrals),
  ];

  const cylinderColliders: CylinderCollider[] = [
    {
      id: 'col-ice-crystal-1',
      label: 'Cristal de Hielo',
      x: -5.5,
      y: 1.2,
      z: -4.2,
      radius: 1.15,
      halfY: 1.2,
      walkableTop: false,
    },
    {
      id: 'col-ice-crystal-2',
      label: 'Cristal de Hielo',
      x: 6.2,
      y: 1.2,
      z: 4.5,
      radius: 1.15,
      halfY: 1.2,
      walkableTop: false,
    },
  ];

  // Gallinas distribuidas alrededor y sobre el lago helado
  const ambientChickens: AmbientChickenSpawn[] = [];
  for (let i = 0; i < chickenCount; i++) {
    const type: ChickenType =
      i === 0
        ? 'golden'
        : i % 9 === 0
          ? 'rooster'
          : i % 5 === 0
            ? 'chubby'
            : i % 4 === 0
              ? 'sprinter'
              : 'common';
    const angle = (i / Math.max(1, chickenCount - 1)) * Math.PI * 2 + rng() * 0.35;
    const dist = i === 0 ? 0 : 4.5 + rng() * (halfSize * 0.42);
    ambientChickens.push({
      id: `chicken-${i + 1}`,
      type,
      x: i === 0 ? 0 : Math.cos(angle) * dist,
      z: i === 0 ? 0 : Math.sin(angle) * dist,
      yaw: rng() * Math.PI * 2,
    });
  }

  return {
    id: `granja-congelada-${count}p`,
    scenarioId: 'granja-congelada',
    name: scenarioDef.name,
    halfSize,
    boundsHalfX: halfSize,
    boundsHalfZ: halfSize,
    hasRiver: false,
    hasBridge: false,
    corralStyle: 'igloo',
    surfaceZones,
    ramps: [],
    isFrozen: true,
    river: { ...RIVER, speedMultiplier: 1.0 },
    bridge: BRIDGE,
    barn: cabin,
    windmill: mountainRefuge,
    corrals,
    hills,
    crops: [],
    props: [],
    ambientChickens,
    boxColliders,
    cylinderColliders,
  };
}

/**
 * Escenario 04 — Barco Pirata:
 * Gran galeón pirata navegando en alta mar.
 * Cubierta alargada (X = proa/popa, Z = babor/estribor), alcázar elevado en popa (-X),
 * castillo de proa elevado (+X) con escaleras transitables, mástil central, camarotes como corrales.
 */
function buildPirateShipMap(
  count: number,
  mode: GameModeId,
  teamCount: number,
  seed: number
): FarmMapConfig {
  const scenarioDef = getScenarioDefinition('barco-pirata');
  const boundsHalfX = count <= 4 ? 36 : count <= 6 ? 42 : count <= 8 ? 48 : 54;
  const boundsHalfZ = count <= 4 ? 19 : count <= 6 ? 22 : count <= 8 ? 25 : 28;
  const halfSize = Math.max(boundsHalfX, boundsHalfZ);
  const corralCount = resolveCorralCount(count, mode, teamCount);
  const chickenCount = Math.min(36, Math.max(6, Math.ceil(count / 2) * 6));
  const rng = createSeededRng(seed + count * 53 + 404);

  // Camarotes-corral alineados a babor (Norte) y estribor (Sur) de la cubierta principal
  const corrals: CorralConfig[] = [];
  const northCount = Math.ceil(corralCount / 2);
  const southCount = corralCount - northCount;
  const deckSpanX = (boundsHalfX - 14) * 2;
  const pushDeckSide = (rowTotal: number, isNorth: boolean, startIdx: number): void => {
    for (let i = 0; i < rowTotal; i++) {
      const idx = startIdx + i;
      const pal = PALETTE_12[idx % PALETTE_12.length]!;
      const t = rowTotal === 1 ? 0.5 : i / (rowTotal - 1);
      const cx = -deckSpanX * 0.5 + t * deckSpanX;
      const cz = isNorth ? -(boundsHalfZ - 5.2) : boundsHalfZ - 5.2;
      corrals.push({
        id: `corral-${idx + 1}`,
        name: `Camarote ${pal.name}`,
        colorHex: pal.hex,
        colorCss: pal.css,
        symbol: pal.symbol,
        centerX: cx,
        centerZ: cz,
        halfX: 4.8,
        halfZ: 4.2,
        gateSide: isNorth ? 'south' : 'north',
        spawnX: cx,
        spawnZ: isNorth ? cz + 6.0 : cz - 6.0,
        spawnYaw: isNorth ? 0 : Math.PI,
      });
    }
  };
  pushDeckSide(southCount, false, 0);
  pushDeckSide(northCount, true, southCount);

  // Alcázar de popa (-X) y Castillo de proa (+X) con rampas/escaleras transitables
  const deckY = 1.65;
  const sternStart = -(boundsHalfX - 9.5);
  const prowStart = boundsHalfX - 9.5;
  const ramps: RampConfig[] = [
    {
      id: 'ramp-stern-north',
      x: sternStart + 2.6,
      z: -4.8,
      halfX: 2.6,
      halfZ: 2.4,
      lowY: 0,
      highY: deckY,
      axis: 'x-',
    },
    {
      id: 'ramp-stern-south',
      x: sternStart + 2.6,
      z: 4.8,
      halfX: 2.6,
      halfZ: 2.4,
      lowY: 0,
      highY: deckY,
      axis: 'x-',
    },
    {
      id: 'ramp-prow-center',
      x: prowStart - 2.6,
      z: 0,
      halfX: 2.6,
      halfZ: 3.4,
      lowY: 0,
      highY: deckY,
      axis: 'x+',
    },
  ];

  const surfaceZones: SurfaceZoneConfig[] = [
    {
      id: 'wet-deck-west',
      kind: 'wetDeck',
      shape: 'ellipse',
      x: -9.5,
      z: 1.5,
      rx: 6.5,
      rz: 5.0,
      speedMult: 0.96,
      frictionMult: 0.55,
    },
    {
      id: 'wet-deck-east',
      kind: 'wetDeck',
      shape: 'ellipse',
      x: 9.5,
      z: -1.5,
      rx: 6.5,
      rz: 5.0,
      speedMult: 0.96,
      frictionMult: 0.55,
    },
  ];

  const boxColliders: BoxCollider[] = [
    // Cubierta elevada de popa (caminable)
    {
      id: 'col-poop-deck',
      label: 'Alcázar de Popa',
      x: -(boundsHalfX - 4.75),
      y: deckY * 0.5,
      z: 0,
      halfX: 4.75,
      halfY: deckY * 0.5,
      halfZ: boundsHalfZ - 1.2,
      walkableTop: true,
    },
    // Cubierta elevada de proa (caminable)
    {
      id: 'col-forecastle-deck',
      label: 'Castillo de Proa',
      x: boundsHalfX - 4.75,
      y: deckY * 0.5,
      z: 0,
      halfX: 4.75,
      halfY: deckY * 0.5,
      halfZ: boundsHalfZ - 1.2,
      walkableTop: true,
    },
    // Escotilla central caminable (plataforma de madera saltable)
    {
      id: 'col-cargo-hatch',
      label: 'Escotilla de Bodega',
      x: -7.5,
      y: 0.38,
      z: 0,
      halfX: 3.1,
      halfY: 0.38,
      halfZ: 2.4,
      walkableTop: true,
    },
    // Cofres / cajas piratas caminables
    {
      id: 'col-pirate-crates-1',
      label: 'Cajas de Suministros',
      x: 8.2,
      y: 0.55,
      z: 4.2,
      halfX: 1.5,
      halfY: 0.55,
      halfZ: 1.3,
      walkableTop: true,
    },
    ...buildCorralWallColliders(corrals),
  ];

  const cylinderColliders: CylinderCollider[] = [
    // Mástil mayor central
    {
      id: 'col-main-mast',
      label: 'Mástil Mayor',
      x: 0,
      y: 9.0,
      z: 0,
      radius: 1.25,
      halfY: 9.0,
      walkableTop: false,
    },
    // Cabrestante en cubierta
    {
      id: 'col-capstan',
      label: 'Cabrestante',
      x: 11.5,
      y: 0.75,
      z: 0,
      radius: 1.1,
      halfY: 0.75,
      walkableTop: true,
    },
  ];

  const ambientChickens: AmbientChickenSpawn[] = [];
  for (let i = 0; i < chickenCount; i++) {
    const type: ChickenType =
      i === 0
        ? 'golden'
        : i % 9 === 0
          ? 'rooster'
          : i % 5 === 0
            ? 'chubby'
            : i % 4 === 0
              ? 'sprinter'
              : 'common';
    const cx = i === 0 ? 4.2 : (rng() * 2 - 1) * (boundsHalfX - 12);
    const cz = i === 0 ? 0 : (rng() * 2 - 1) * (boundsHalfZ - 10);
    ambientChickens.push({
      id: `chicken-${i + 1}`,
      type,
      x: cx,
      z: cz,
      yaw: rng() * Math.PI * 2,
    });
  }

  return {
    id: `barco-pirata-${count}p`,
    scenarioId: 'barco-pirata',
    name: scenarioDef.name,
    halfSize,
    boundsHalfX,
    boundsHalfZ,
    hasRiver: false,
    hasBridge: false,
    corralStyle: 'ship-cabin',
    surfaceZones,
    ramps,
    isFrozen: false,
    river: { ...RIVER, speedMultiplier: 1.0 },
    bridge: BRIDGE,
    barn: { x: -(boundsHalfX + 4), z: 0, widthX: 6, depthZ: 12, wallHeight: 5 },
    windmill: { x: 0, z: 0, baseRadius: 1.2, towerHeight: 18, bladeAngularSpeed: 0 },
    corrals,
    hills: [],
    crops: [],
    props: [],
    ambientChickens,
    boxColliders,
    cylinderColliders,
  };
}

/**
 * Escenario 03 — Tren de Carga:
 * Escenario alargado sobre un tren de vapor en movimiento con vagones interconectados,
 * pasarelas, plataformas elevadas de carga y vagones de transporte animal como corrales.
 */
function buildCargoTrainMap(
  count: number,
  mode: GameModeId,
  teamCount: number,
  seed: number
): FarmMapConfig {
  const scenarioDef = getScenarioDefinition('tren-carga');
  const boundsHalfX = count <= 4 ? 42 : count <= 6 ? 48 : count <= 8 ? 54 : 60;
  const boundsHalfZ = count <= 4 ? 14.5 : count <= 6 ? 17.0 : 19.5;
  const halfSize = Math.max(boundsHalfX, boundsHalfZ);
  const corralCount = resolveCorralCount(count, mode, teamCount);
  const chickenCount = Math.min(36, Math.max(6, Math.ceil(count / 2) * 6));
  const rng = createSeededRng(seed + count * 67 + 303);

  // Vagones-corral de ganado a lo largo de los costados norte y sur de la formación ferroviaria
  const corrals: CorralConfig[] = [];
  const northCount = Math.ceil(corralCount / 2);
  const southCount = corralCount - northCount;
  const usableX = (boundsHalfX - 13) * 2;
  const pushRailSide = (rowTotal: number, isNorth: boolean, startIdx: number): void => {
    for (let i = 0; i < rowTotal; i++) {
      const idx = startIdx + i;
      const pal = PALETTE_12[idx % PALETTE_12.length]!;
      const t = rowTotal === 1 ? 0.5 : i / (rowTotal - 1);
      const cx = -usableX * 0.5 + t * usableX - 2.0; // dejar espacio a la locomotora en +X
      const cz = isNorth ? -(boundsHalfZ - 4.3) : boundsHalfZ - 4.3;
      corrals.push({
        id: `corral-${idx + 1}`,
        name: `Vagón ${pal.name}`,
        colorHex: pal.hex,
        colorCss: pal.css,
        symbol: pal.symbol,
        centerX: cx,
        centerZ: cz,
        halfX: 4.8,
        halfZ: 3.6,
        gateSide: isNorth ? 'south' : 'north',
        spawnX: cx,
        spawnZ: isNorth ? cz + 5.2 : cz - 5.2,
        spawnYaw: isNorth ? 0 : Math.PI,
      });
    }
  };
  pushRailSide(southCount, false, 0);
  pushRailSide(northCount, true, southCount);

  // Plataformas de carga elevadas en el vagón central + rampas de acceso
  const ramps: RampConfig[] = [
    {
      id: 'train-ramp-w',
      x: -7.5,
      z: 0,
      halfX: 2.2,
      halfZ: 2.6,
      lowY: 0,
      highY: 1.35,
      axis: 'x+',
    },
    {
      id: 'train-ramp-e',
      x: 7.5,
      z: 0,
      halfX: 2.2,
      halfZ: 2.6,
      lowY: 0,
      highY: 1.35,
      axis: 'x-',
    },
  ];

  const boxColliders: BoxCollider[] = [
    // Plataforma elevada de techo de vagón central (ruta superior)
    {
      id: 'col-center-boxcar-roof',
      label: 'Techo Vagón Central',
      x: 0,
      y: 0.675,
      z: 0,
      halfX: 5.3,
      halfY: 0.675,
      halfZ: 3.2,
      walkableTop: true,
    },
    // Cajas de madera saltables en vagón oeste y vagón este
    {
      id: 'col-cargo-stack-w',
      label: 'Cajas de Carga Oeste',
      x: -18.5,
      y: 0.55,
      z: 1.2,
      halfX: 2.0,
      halfY: 0.55,
      halfZ: 1.6,
      walkableTop: true,
    },
    {
      id: 'col-cargo-stack-e',
      label: 'Cajas de Carga Este',
      x: 16.5,
      y: 0.55,
      z: -1.0,
      halfX: 2.0,
      halfY: 0.55,
      halfZ: 1.6,
      walkableTop: true,
    },
    // Ténder de carbón frente a la locomotora (en extremo +X)
    {
      id: 'col-coal-tender',
      label: 'Ténder de Carbón',
      x: boundsHalfX - 4.0,
      y: 1.3,
      z: 0,
      halfX: 3.4,
      halfY: 1.3,
      halfZ: 4.5,
      walkableTop: false,
    },
    ...buildCorralWallColliders(corrals),
  ];

  const ambientChickens: AmbientChickenSpawn[] = [];
  for (let i = 0; i < chickenCount; i++) {
    const type: ChickenType =
      i === 0
        ? 'golden'
        : i % 9 === 0
          ? 'rooster'
          : i % 5 === 0
            ? 'chubby'
            : i % 4 === 0
              ? 'sprinter'
              : 'common';
    const cx = i === 0 ? 0 : (rng() * 2 - 1) * (boundsHalfX - 11);
    const cz = i === 0 ? 0 : (rng() * 2 - 1) * (boundsHalfZ - 8.5);
    ambientChickens.push({
      id: `chicken-${i + 1}`,
      type,
      x: cx,
      z: cz,
      yaw: rng() * Math.PI * 2,
    });
  }

  return {
    id: `tren-carga-${count}p`,
    scenarioId: 'tren-carga',
    name: scenarioDef.name,
    halfSize,
    boundsHalfX,
    boundsHalfZ,
    hasRiver: false,
    hasBridge: false,
    corralStyle: 'railcar',
    surfaceZones: [],
    ramps,
    isFrozen: false,
    river: { ...RIVER, speedMultiplier: 1.0 },
    bridge: BRIDGE,
    barn: { x: boundsHalfX + 8, z: 0, widthX: 12, depthZ: 7, wallHeight: 5.5 },
    windmill: { x: -(boundsHalfX + 6), z: 0, baseRadius: 2, towerHeight: 6, bladeAngularSpeed: 0 },
    corrals,
    hills: [],
    crops: [],
    props: [],
    ambientChickens,
    boxColliders,
    cylinderColliders: [],
  };
}

/**
 * Escenario 05 — El Volcán:
 * Arena circular alrededor de un cráter. Isla central elevada, lago de lava en anillo
 * cruzado por tres puentes de piedra y anillo exterior con los refugios-corral.
 */
function buildVolcanoMap(
  count: number,
  mode: GameModeId,
  teamCount: number,
  seed: number
): FarmMapConfig {
  const scenarioDef = getScenarioDefinition('el-volcan');
  const radius = count <= 4 ? 34 : count <= 6 ? 40 : count <= 8 ? 45 : count <= 10 ? 50 : 55;
  const corralCount = resolveCorralCount(count, mode, teamCount);
  const chickenCount = Math.min(36, Math.max(6, Math.ceil(count / 2) * 6));
  const rng = createSeededRng(seed + count * 53 + 505);

  const volcano: VolcanoConfig = {
    innerRadius: radius * 0.14,
    outerRadius: radius * 0.34,
    islandHeight: 1.1,
    lavaY: -0.7,
    bridgeAngles: [Math.PI / 2, (Math.PI * 7) / 6, (Math.PI * 11) / 6],
    bridgeHalfWidth: 2.6,
    hazardSeed: seed,
  };

  const corrals: CorralConfig[] = [];
  for (let i = 0; i < corralCount; i++) {
    const pal = PALETTE_12[i % PALETTE_12.length]!;
    const angle = (i / corralCount) * Math.PI * 2 + Math.PI * 0.25;
    const cx = Math.cos(angle) * radius * 0.74;
    const cz = Math.sin(angle) * radius * 0.74;
    const gateSide: CorralConfig['gateSide'] =
      Math.abs(cx) >= Math.abs(cz) ? (cx > 0 ? 'west' : 'east') : cz > 0 ? 'north' : 'south';
    const len = Math.hypot(cx, cz) || 1;
    corrals.push({
      id: `corral-${i + 1}`,
      name: `Refugio ${pal.name}`,
      colorHex: pal.hex,
      colorCss: pal.css,
      symbol: pal.symbol,
      centerX: cx,
      centerZ: cz,
      halfX: 5.0,
      halfZ: 4.8,
      gateSide,
      spawnX: cx - (cx / len) * 7.4,
      spawnZ: cz - (cz / len) * 7.4,
      spawnYaw: Math.atan2(-cx, -cz),
    });
  }

  // Reparte elementos por el anillo exterior sin tapar corrales, salidas ni puentes
  const taken: { x: number; z: number; r: number }[] = [
    ...corrals.flatMap((c) => [
      { x: c.centerX, z: c.centerZ, r: 7.2 },
      { x: c.spawnX, z: c.spawnZ, r: 3.2 },
    ]),
    ...volcano.bridgeAngles.map((a) => ({
      x: Math.cos(a) * (volcano.outerRadius + 2.5),
      z: Math.sin(a) * (volcano.outerRadius + 2.5),
      r: 3.0,
    })),
  ];
  const pickSpots = (wanted: number, size: number, radii: readonly number[]): { x: number; z: number }[] => {
    const spots: { x: number; z: number }[] = [];
    for (let i = 0; i < 240 && spots.length < wanted; i++) {
      const angle = i * 2.39996 + 0.4; // ángulo áureo: reparte sin agrupar
      const r = radius * radii[i % radii.length]!;
      const x = Math.cos(angle) * r;
      const z = Math.sin(angle) * r;
      if (taken.some((t) => Math.hypot(x - t.x, z - t.z) < t.r + size)) continue;
      taken.push({ x, z, r: size });
      spots.push({ x, z });
    }
    return spots;
  };

  const geysers: GeyserConfig[] = pickSpots(5, 2.0, [0.46, 0.54, 0.9]).map((p, i) => ({
    id: `geyser-${i + 1}`,
    x: p.x,
    z: p.z,
    radius: 1.8,
  }));

  const cylinderColliders: CylinderCollider[] = pickSpots(6, 1.8, [0.9, 0.55, 0.74]).map((p, i) => ({
    id: `col-basalt-${i + 1}`,
    label: 'Columna de Basalto',
    x: p.x,
    y: 2.2,
    z: p.z,
    radius: 1.35,
    halfY: 2.2,
    walkableTop: false,
  }));

  const platforms: BoxCollider[] = pickSpots(3, 2.8, [0.55, 0.88, 0.72]).map((p, i) => ({
    id: `col-slab-${i + 1}`,
    label: 'Losa Volcánica',
    x: p.x,
    y: 0.45,
    z: p.z,
    halfX: 2.2,
    halfY: 0.45,
    halfZ: 2.0,
    walkableTop: true,
  }));

  const ambientChickens: AmbientChickenSpawn[] = [];
  for (let i = 0; i < chickenCount; i++) {
    const type: ChickenType =
      i === 0
        ? 'golden'
        : i % 9 === 0
          ? 'rooster'
          : i % 5 === 0
            ? 'chubby'
            : i % 4 === 0
              ? 'sprinter'
              : 'common';
    const angle = rng() * Math.PI * 2;
    const r = volcano.outerRadius + 2.5 + rng() * (radius - volcano.outerRadius - 7);
    ambientChickens.push({
      id: `chicken-${i + 1}`,
      type,
      // La gallina dorada espera en la isla central: hay que cruzar un puente
      x: i === 0 ? 0 : Math.cos(angle) * r,
      z: i === 0 ? 0 : Math.sin(angle) * r,
      yaw: rng() * Math.PI * 2,
    });
  }

  return {
    id: `el-volcan-${count}p`,
    scenarioId: 'el-volcan',
    name: scenarioDef.name,
    halfSize: radius,
    boundsRadius: radius,
    hasRiver: false,
    hasBridge: false,
    corralStyle: 'lava-hut',
    surfaceZones: [],
    volcano,
    geysers,
    isFrozen: false,
    river: { ...RIVER, speedMultiplier: 1.0 },
    bridge: BRIDGE,
    // Fuera de la arena: no hay granero ni molino en el volcán
    barn: { x: 0, z: -(radius + 30), widthX: 1, depthZ: 1, wallHeight: 1 },
    windmill: { x: radius + 30, z: 0, baseRadius: 1, towerHeight: 1, bladeAngularSpeed: 0 },
    corrals,
    hills: [],
    crops: [],
    props: [],
    ambientChickens,
    boxColliders: [...platforms, ...buildCorralWallColliders(corrals)],
    cylinderColliders,
  };
}

/**
 * Escenario 06 — Castillo Encantado:
 * Patio cuadrado con torreones-corral en el perímetro (cuatro esquinas y después los lados),
 * un foso cuadrado central con el salón del trono y cuatro puentes levadizos sobre los ejes.
 * Muros interiores, terreno y peligros llegan en los pasos siguientes del SPEC 02.
 */
function buildCastleMap(
  count: number,
  mode: GameModeId,
  teamCount: number,
  seed: number
): FarmMapConfig {
  const scenarioDef = getScenarioDefinition('castillo-encantado');
  const halfSize = count <= 4 ? 36 : count <= 6 ? 42 : count <= 8 ? 48 : count <= 10 ? 54 : 60;
  const corralCount = resolveCorralCount(count, mode, teamCount);
  const chickenCount = Math.min(36, Math.max(6, Math.ceil(count / 2) * 6));
  const rng = createSeededRng(seed + count * 47 + 606);

  const castle: CastleConfig = {
    moatInnerHalf: 6,
    moatOuterHalf: 10,
    moatY: -0.7,
    bridgeAxes: ['x+', 'z+', 'x-', 'z-'],
    bridgeHalfWidth: 2.4,
    towerBaseHeight: 0.8,
    wallStart: 17,
    wallEnd: halfSize - 0.5,
    doorHalfWidth: 3.2,
  };

  // Las cuatro primeras torres van en las esquinas (opuestas primero) y las demás en los lados
  const cornerOff = halfSize - 8;
  const sideOff = halfSize * 0.45;
  const slots: { x: number; z: number; gate: CorralConfig['gateSide'] }[] = [
    { x: -cornerOff, z: -cornerOff, gate: 'east' },
    { x: cornerOff, z: cornerOff, gate: 'west' },
    { x: cornerOff, z: -cornerOff, gate: 'west' },
    { x: -cornerOff, z: cornerOff, gate: 'east' },
    { x: -sideOff, z: -cornerOff, gate: 'south' },
    { x: sideOff, z: cornerOff, gate: 'north' },
    { x: cornerOff, z: -sideOff, gate: 'west' },
    { x: -cornerOff, z: sideOff, gate: 'east' },
    { x: sideOff, z: -cornerOff, gate: 'south' },
    { x: -sideOff, z: cornerOff, gate: 'north' },
    { x: cornerOff, z: sideOff, gate: 'west' },
    { x: -cornerOff, z: -sideOff, gate: 'east' },
  ];
  const gateDir = { north: [0, -1], south: [0, 1], east: [1, 0], west: [-1, 0] } as const;
  const towerHalfX = 5.0;
  const towerHalfZ = 4.8;

  const corrals: CorralConfig[] = [];
  for (let i = 0; i < corralCount; i++) {
    const pal = PALETTE_12[i % PALETTE_12.length]!;
    const slot = slots[i % slots.length]!;
    const [dx, dz] = gateDir[slot.gate];
    const reachX = dx !== 0 ? towerHalfX : 0;
    const reachZ = dz !== 0 ? towerHalfZ : 0;
    corrals.push({
      id: `corral-${i + 1}`,
      name: `Torreón ${pal.name}`,
      colorHex: pal.hex,
      colorCss: pal.css,
      symbol: pal.symbol,
      centerX: slot.x,
      centerZ: slot.z,
      halfX: towerHalfX,
      halfZ: towerHalfZ,
      gateSide: slot.gate,
      // Al otro lado de la puerta, en el patio y lejos del foso
      spawnX: slot.x + dx * (reachX + 2.4),
      spawnZ: slot.z + dz * (reachZ + 2.4),
      spawnYaw: Math.atan2(dx, dz),
    });
  }

  // Cada torreón es una plataforma elevada a la que se sube por una escalera frente a su puerta
  const stairLen = 2.0;
  const stairAxis = { north: 'z+', south: 'z-', east: 'x-', west: 'x+' } as const;
  const ramps: RampConfig[] = corrals.flatMap((c): RampConfig[] => {
    const [dx, dz] = gateDir[c.gateSide];
    const reachX = dx !== 0 ? c.halfX : 0;
    const reachZ = dz !== 0 ? c.halfZ : 0;
    return [
      {
        id: `ramp-${c.id}-floor`,
        x: c.centerX,
        z: c.centerZ,
        halfX: c.halfX,
        halfZ: c.halfZ,
        lowY: castle.towerBaseHeight,
        highY: castle.towerBaseHeight,
        axis: 'x+',
      },
      {
        id: `ramp-${c.id}-stairs`,
        x: c.centerX + dx * (reachX + stairLen / 2),
        z: c.centerZ + dz * (reachZ + stairLen / 2),
        halfX: dx !== 0 ? stairLen / 2 : c.halfX,
        halfZ: dz !== 0 ? stairLen / 2 : c.halfZ,
        lowY: 0,
        highY: castle.towerBaseHeight,
        axis: stairAxis[c.gateSide],
      },
    ];
  });

  // Suelo de piedra pulida: anillo de plaza alrededor del foso, por donde salen los puentes
  const plazaOut = castle.wallStart;
  const plazaMid = (castle.moatOuterHalf + plazaOut) / 2;
  const plazaHalf = (plazaOut - castle.moatOuterHalf) / 2;
  const polished = (id: string, x: number, z: number, rx: number, rz: number): SurfaceZoneConfig => ({
    id,
    kind: 'polishedStone',
    shape: 'rect',
    x,
    z,
    rx,
    rz,
    speedMult: 1.0,
    frictionMult: 0.85,
  });
  const surfaceZones: SurfaceZoneConfig[] = [
    polished('plaza-n', 0, -plazaMid, plazaOut, plazaHalf),
    polished('plaza-s', 0, plazaMid, plazaOut, plazaHalf),
    polished('plaza-w', -plazaMid, 0, plazaHalf, castle.moatOuterHalf),
    polished('plaza-e', plazaMid, 0, plazaHalf, castle.moatOuterHalf),
  ];

  // Muros interiores sobre los ejes: parten de la plaza y llegan al perímetro, con una puerta de 6,4
  const wallStart = castle.wallStart;
  const wallEnd = castle.wallEnd;
  const wallMid = (wallStart + wallEnd) / 2;
  const doorHalf = castle.doorHalfWidth;
  const wallHalfThick = 0.4;
  const wallHalfY = 1.5;
  const wallSegments: [number, number][] = [
    [wallStart, wallMid - doorHalf],
    [wallMid + doorHalf, wallEnd],
  ];
  const wallColliders: BoxCollider[] = [];
  for (const sign of [1, -1]) {
    wallSegments.forEach(([a, b], idx) => {
      const mid = ((a + b) / 2) * sign;
      const half = (b - a) / 2;
      const tag = `${sign > 0 ? 'p' : 'n'}${idx}`;
      wallColliders.push({
        id: `col-castle-wall-x${tag}`,
        label: 'Muro del Castillo',
        x: mid,
        y: wallHalfY,
        z: 0,
        halfX: half,
        halfY: wallHalfY,
        halfZ: wallHalfThick,
        walkableTop: false,
      });
      wallColliders.push({
        id: `col-castle-wall-z${tag}`,
        label: 'Muro del Castillo',
        x: 0,
        y: wallHalfY,
        z: mid,
        halfX: wallHalfThick,
        halfY: wallHalfY,
        halfZ: half,
        walkableTop: false,
      });
    });
  }

  const ambientChickens: AmbientChickenSpawn[] = [];
  const lo = castle.moatOuterHalf + 3;
  const hi = halfSize - 6;
  for (let i = 0; i < chickenCount; i++) {
    const type: ChickenType =
      i === 0
        ? 'golden'
        : i % 9 === 0
          ? 'rooster'
          : i % 5 === 0
            ? 'chubby'
            : i % 4 === 0
              ? 'sprinter'
              : 'common';
    let x = 0;
    let z = 0;
    if (i > 0) {
      // En los cuadrantes del patio: fuera del foso, de los ejes (muros) y de las torres
      for (let attempt = 0; attempt < 40; attempt++) {
        const cx = (rng() * 2 - 1) * hi;
        const cz = (rng() * 2 - 1) * hi;
        const nearTower = corrals.some((c) => Math.hypot(cx - c.centerX, cz - c.centerZ) < 8.5);
        const nearSpawn = corrals.some((c) => Math.hypot(cx - c.spawnX, cz - c.spawnZ) < 2.5);
        if (Math.max(Math.abs(cx), Math.abs(cz)) < lo || Math.abs(cx) < 3 || Math.abs(cz) < 3) continue;
        if (nearTower || nearSpawn) continue;
        x = cx;
        z = cz;
        break;
      }
      if (x === 0 && z === 0) {
        x = lo + 2;
        z = lo + 2;
      }
    }
    ambientChickens.push({
      id: `chicken-${i + 1}`,
      type,
      // La gallina dorada espera en el salón del trono: hay que cruzar un puente
      x,
      z,
      yaw: rng() * Math.PI * 2,
    });
  }

  return {
    id: `castillo-encantado-${count}p`,
    scenarioId: 'castillo-encantado',
    name: scenarioDef.name,
    halfSize,
    hasRiver: false,
    hasBridge: false,
    corralStyle: 'castle-tower',
    surfaceZones,
    ramps,
    castle,
    isFrozen: false,
    river: { ...RIVER, speedMultiplier: 1.0 },
    bridge: BRIDGE,
    // Fuera de la arena: no hay granero ni molino en el castillo
    barn: { x: 0, z: -(halfSize + 30), widthX: 1, depthZ: 1, wallHeight: 1 },
    windmill: { x: halfSize + 30, z: 0, baseRadius: 1, towerHeight: 1, bladeAngularSpeed: 0 },
    corrals,
    hills: [],
    crops: [],
    props: [],
    ambientChickens,
    boxColliders: [...wallColliders, ...buildCorralWallColliders(corrals)],
    cylinderColliders: [],
  };
}

/**
 * Genera un mapa escalado dinámicamente para 2 hasta 12 participantes y para
 * todos los escenarios, respetando las distribuciones espaciales propias de cada tema.
 */
export function createScaledFarmMap(
  participantCount: number,
  mode: GameModeId,
  scenarioId: ScenarioId = 'la-granja',
  teamCount = 2,
  seed = 202604
): FarmMapConfig {
  const scenarioDef = getScenarioDefinition(scenarioId);
  const count = Math.max(2, Math.min(12, Math.round(participantCount)));

  // Escenarios con arquitectura espacial 100% propia (Etapa 1)
  if (scenarioId === 'granja-congelada') {
    return buildFrozenVillageMap(count, mode, teamCount, seed);
  }
  if (scenarioId === 'barco-pirata') {
    return buildPirateShipMap(count, mode, teamCount, seed);
  }
  if (scenarioId === 'tren-carga') {
    return buildCargoTrainMap(count, mode, teamCount, seed);
  }

  if (scenarioId === 'el-volcan') {
    return buildVolcanoMap(count, mode, teamCount, seed);
  }

  if (scenarioId === 'castillo-encantado') {
    return buildCastleMap(count, mode, teamCount, seed);
  }

  const isFrozen = scenarioDef.isIce;

  // Caso clásico de 4 o menos participantes
  if (count <= 4 && mode !== 'team-war' && mode !== 'defend-farm') {
    const corrals = CORRALS.slice(0, count);
    const chickenTarget = count <= 2 ? 6 : 12;
    const chickens = DEFAULT_FARM_CONFIG.ambientChickens.slice(0, chickenTarget);
    const river = { ...RIVER, speedMultiplier: scenarioDef.riverSpeedMult };
    return {
      ...DEFAULT_FARM_CONFIG,
      id: `${scenarioId}-${count}p`,
      scenarioId,
      name: scenarioDef.name,
      isFrozen,
      river,
      corrals,
      ambientChickens: chickens,
    };
  }

  // Escalado progresivo del área jugable para 5..12 participantes (o equipos)
  const halfSize =
    count <= 4 ? 40 : count <= 6 ? 48 : count <= 8 ? 55 : count <= 10 ? 62 : 68;
  const corralCount =
    mode === 'defend-farm'
      ? 1
      : mode === 'team-war'
        ? Math.max(2, Math.min(4, teamCount))
        : count;
  const chickenCount = Math.min(36, Math.max(6, Math.ceil(count / 2) * 6));
  const rng = createSeededRng(seed + count * 31 + corralCount * 17);

  // Distribuir corrales simétricamente en filas Norte y Sur evitando el río (z ≈ 0)
  const corrals: CorralConfig[] = [];
  const northCount = Math.ceil(corralCount / 2);
  const southCount = corralCount - northCount;
  const zBand = halfSize * 0.56;

  const pushRow = (rowTotal: number, isNorth: boolean, startIdx: number): void => {
    const spanX = (halfSize - 11) * 2;
    for (let i = 0; i < rowTotal; i++) {
      const idx = startIdx + i;
      const pal = PALETTE_12[idx % PALETTE_12.length]!;
      const t = rowTotal === 1 ? 0.5 : i / (rowTotal - 1);
      const cx = -spanX * 0.5 + t * spanX;
      const cz = isNorth ? -zBand : zBand;
      const gateSide = isNorth ? 'south' : 'north';
      corrals.push({
        id: `corral-${idx + 1}`,
        name: `Corral ${pal.name}`,
        colorHex: pal.hex,
        colorCss: pal.css,
        symbol: pal.symbol,
        centerX: cx,
        centerZ: cz,
        halfX: 5.5,
        halfZ: 5.0,
        gateSide,
        spawnX: cx,
        spawnZ: isNorth ? cz + 7.2 : cz - 7.2,
        spawnYaw: isNorth ? 0 : Math.PI,
      });
    }
  };

  pushRow(southCount, false, 0);
  pushRow(northCount, true, southCount);

  // Generar gallinas iniciales escaladas (6 a 36) evitando río y corrales
  const ambientChickens: AmbientChickenSpawn[] = [];
  for (let i = 0; i < chickenCount; i++) {
    const type: ChickenType =
      i === 0
        ? 'golden'
        : i % 9 === 0
          ? 'rooster'
          : i % 5 === 0
            ? 'chubby'
            : i % 4 === 0
              ? 'sprinter'
              : 'common';
    const cx = i === 0 ? 0 : (rng() * 2 - 1) * (halfSize - 10);
    let cz = i === 0 ? 0 : (rng() * 2 - 1) * (halfSize * 0.36);
    if (i > 0 && Math.abs(cz) < 6.2) {
      cz = cz >= 0 ? 8.5 + rng() * 5 : -8.5 - rng() * 5;
    }
    ambientChickens.push({
      id: `chicken-${i + 1}`,
      type,
      x: cx,
      z: cz,
      yaw: rng() * Math.PI * 2,
    });
  }

  // Reconstruir colliders de cercas para los corrales dinámicos + granero + molino + puente
  const barn: BarnConfig = { ...BARN, z: -(halfSize - 8) };
  const windmill: WindmillConfig = { ...WINDMILL, x: halfSize - 9, z: -8 };
  const boxColliders: BoxCollider[] = [
    {
      id: 'col-barn',
      label: 'Granero Rojo',
      x: barn.x,
      y: barn.wallHeight * 0.5,
      z: barn.z,
      halfX: barn.widthX * 0.5,
      halfY: barn.wallHeight * 0.5,
      halfZ: barn.depthZ * 0.5,
      walkableTop: false,
    },
    ...staticColliders.boxColliders.filter((b) => b.id.startsWith('col-bridge-rail')),
  ];

  const fenceThick = 0.28;
  const fenceHalfY = 0.72;
  for (const corral of corrals) {
    if (corral.gateSide !== 'north') {
      boxColliders.push({
        id: `col-${corral.id}-n`,
        label: corral.name,
        x: corral.centerX,
        y: fenceHalfY,
        z: corral.centerZ - corral.halfZ,
        halfX: corral.halfX,
        halfY: fenceHalfY,
        halfZ: fenceThick,
        walkableTop: false,
      });
    }
    if (corral.gateSide !== 'south') {
      boxColliders.push({
        id: `col-${corral.id}-s`,
        label: corral.name,
        x: corral.centerX,
        y: fenceHalfY,
        z: corral.centerZ + corral.halfZ,
        halfX: corral.halfX,
        halfY: fenceHalfY,
        halfZ: fenceThick,
        walkableTop: false,
      });
    }
    boxColliders.push(
      {
        id: `col-${corral.id}-w`,
        label: corral.name,
        x: corral.centerX - corral.halfX,
        y: fenceHalfY,
        z: corral.centerZ,
        halfX: fenceThick,
        halfY: fenceHalfY,
        halfZ: corral.halfZ,
        walkableTop: false,
      },
      {
        id: `col-${corral.id}-e`,
        label: corral.name,
        x: corral.centerX + corral.halfX,
        y: fenceHalfY,
        z: corral.centerZ,
        halfX: fenceThick,
        halfY: fenceHalfY,
        halfZ: corral.halfZ,
        walkableTop: false,
      }
    );
  }

  const cylinderColliders: CylinderCollider[] = [
    {
      id: 'col-windmill',
      label: 'Molino',
      x: windmill.x,
      y: windmill.towerHeight * 0.5,
      z: windmill.z,
      radius: windmill.baseRadius,
      halfY: windmill.towerHeight * 0.5,
      walkableTop: false,
    },
  ];

  const river = { ...RIVER, speedMultiplier: scenarioDef.riverSpeedMult };

  return {
    id: `${scenarioId}-${count}p`,
    scenarioId,
    name: scenarioDef.name,
    halfSize,
    isFrozen,
    river,
    bridge: BRIDGE,
    barn,
    windmill,
    corrals,
    hills: HILLS,
    crops: CROPS,
    props: PROPS.filter((p) => Math.abs(p.x) < halfSize - 4 && Math.abs(p.z) < halfSize - 4),
    ambientChickens,
    boxColliders,
    cylinderColliders,
  };
}
