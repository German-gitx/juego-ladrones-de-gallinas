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

export interface FarmMapConfig {
  readonly id: string;
  readonly scenarioId: ScenarioId;
  readonly name: string;
  readonly halfSize: number;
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

/**
 * Genera un mapa escalado dinámicamente para 2 hasta 12 participantes y para
 * los escenarios La Granja o Granja Congelada, conservando las proporciones
 * naturales de personajes, gallinas y corrales.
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
