import type { ChickenType } from '@chicken-heist/shared';

export interface ChickenTypeConfig {
  readonly type: ChickenType;
  readonly label: string;
  readonly points: number;
  readonly baseSpeed: number;
  readonly fleeSpeed: number;
  readonly carrySpeedMultiplier: number;
  readonly bodyColorHex: number;
  readonly combColorHex: number;
  readonly scale: number;
}

export const CHICKEN_TYPE_CONFIGS: Record<ChickenType, ChickenTypeConfig> = {
  common: {
    type: 'common',
    label: 'Gallina Común',
    points: 1,
    baseSpeed: 2.4,
    fleeSpeed: 5.4,
    carrySpeedMultiplier: 0.92,
    bodyColorHex: 0xfff8eb,
    combColorHex: 0xe63946,
    scale: 1.0,
  },
  sprinter: {
    type: 'sprinter',
    label: 'Gallina Velocista',
    points: 2,
    baseSpeed: 3.6,
    fleeSpeed: 7.4,
    carrySpeedMultiplier: 0.95,
    bodyColorHex: 0xf4a261,
    combColorHex: 0xd62828,
    scale: 0.95,
  },
  chubby: {
    type: 'chubby',
    label: 'Gallina Gorda',
    points: 3,
    baseSpeed: 1.8,
    fleeSpeed: 3.8,
    carrySpeedMultiplier: 0.76,
    bodyColorHex: 0xe9d8c4,
    combColorHex: 0xe63946,
    scale: 1.28,
  },
  golden: {
    type: 'golden',
    label: 'Gallina Dorada',
    points: 5,
    baseSpeed: 3.2,
    fleeSpeed: 6.8,
    carrySpeedMultiplier: 0.9,
    bodyColorHex: 0xffd166,
    combColorHex: 0xff6b35,
    scale: 1.06,
  },
  slippery: {
    type: 'slippery',
    label: 'Gallina Escurridiza',
    points: 3,
    baseSpeed: 3.1,
    fleeSpeed: 6.9,
    carrySpeedMultiplier: 0.94,
    bodyColorHex: 0xa8dadc,
    combColorHex: 0xe63946,
    scale: 0.96,
  },
  aggressive: {
    type: 'aggressive',
    label: 'Gallina Agresiva',
    points: 2,
    baseSpeed: 3.0,
    fleeSpeed: 5.8,
    carrySpeedMultiplier: 0.88,
    bodyColorHex: 0x8d5b4c,
    combColorHex: 0xb51717,
    scale: 1.05,
  },
  rooster: {
    type: 'rooster',
    label: 'Gallo Bravo',
    points: 3,
    baseSpeed: 3.4,
    fleeSpeed: 6.5,
    carrySpeedMultiplier: 0.85,
    bodyColorHex: 0xc85a32,
    combColorHex: 0xd00000,
    scale: 1.18,
  },
  chick: {
    type: 'chick',
    label: 'Pollito',
    points: 1,
    baseSpeed: 2.5,
    fleeSpeed: 4.8,
    carrySpeedMultiplier: 0.98,
    bodyColorHex: 0xffe66d,
    combColorHex: 0xff9f1c,
    scale: 0.65,
  },
  mystery: {
    type: 'mystery',
    label: 'Gallina Misteriosa',
    points: 4,
    baseSpeed: 2.9,
    fleeSpeed: 6.0,
    carrySpeedMultiplier: 0.9,
    bodyColorHex: 0x9b5de5,
    combColorHex: 0xf15bb5,
    scale: 1.04,
  },
};
