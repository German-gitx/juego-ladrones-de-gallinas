import type { GameModeId, ScenarioId } from '@chicken-heist/shared';

export interface GameModeDefinition {
  readonly id: GameModeId;
  readonly name: string;
  readonly shortDesc: string;
  readonly minPlayers: number;
  readonly maxPlayers: number;
  readonly usesTeams: boolean;
  readonly defaultTargetScore: number;
  readonly allowCorralSteal: boolean;
}

export interface ScenarioDefinition {
  readonly id: ScenarioId;
  readonly name: string;
  readonly description: string;
  readonly difficulty: string;
  readonly specialMechanic: string;
  readonly defaultWeather: 'clear' | 'rain' | 'snow';
  readonly supportsSnow: boolean;
}

export const GAME_MODES: readonly GameModeDefinition[] = [
  {
    id: 'free-for-all',
    name: 'Todos contra todos',
    shortDesc: 'Cada jugador tiene su corral. Atrapa, roba y suma más puntos antes del tiempo límite.',
    minPlayers: 2,
    maxPlayers: 12,
    usesTeams: false,
    defaultTargetScore: 0,
    allowCorralSteal: false,
  },
  {
    id: 'team-war',
    name: 'Guerra de granjas',
    shortDesc: 'Equipos comparten corral y puntuación. ¡Coordínate con tus compañeros!',
    minPlayers: 2,
    maxPlayers: 12,
    usesTeams: true,
    defaultTargetScore: 0,
    allowCorralSteal: false,
  },
  {
    id: 'big-heist',
    name: 'El gran robo',
    shortDesc: '¡Infiltrate en corrales enemigos para robar gallinas ya guardadas!',
    minPlayers: 2,
    maxPlayers: 12,
    usesTeams: false,
    defaultTargetScore: 0,
    allowCorralSteal: true,
  },
  {
    id: 'golden-chicken',
    name: 'La gallina de oro',
    shortDesc: 'La gallina dorada otorga puntos cada segundo mientras la cargas en brazos.',
    minPlayers: 2,
    maxPlayers: 12,
    usesTeams: false,
    defaultTargetScore: 0,
    allowCorralSteal: false,
  },
  {
    id: 'chicken-race',
    name: 'Carrera de gallinas',
    shortDesc: 'Gana inmediatamente el primero en alcanzar la puntuación objetivo.',
    minPlayers: 2,
    maxPlayers: 12,
    usesTeams: false,
    defaultTargetScore: 15,
    allowCorralSteal: false,
  },
  {
    id: 'explosive-chicken',
    name: 'La gallina explosiva',
    shortDesc: 'Una gallina tiene mecha encendida: pásala empujando a otro antes de que explote en plumas.',
    minPlayers: 2,
    maxPlayers: 12,
    usesTeams: false,
    defaultTargetScore: 0,
    allowCorralSteal: false,
  },
  {
    id: 'defend-farm',
    name: 'Defiende tu granja',
    shortDesc: 'Cooperativo: protejan juntos un corral compartido ante oleadas de zorros embistiéndolos (F).',
    minPlayers: 1,
    maxPlayers: 12,
    usesTeams: true,
    defaultTargetScore: 0,
    allowCorralSteal: false,
  },
];

export const SCENARIOS: readonly ScenarioDefinition[] = [
  {
    id: 'la-granja',
    name: 'La Granja',
    description: 'Pradera soleada con río serpenteante, puente arqueado, granero rojo, molino y cultivos.',
    difficulty: 'Clásico',
    specialMechanic: 'El río ralentiza el paso; el puente permite cruzar a toda velocidad.',
    defaultWeather: 'clear',
    supportsSnow: false,
  },
  {
    id: 'granja-congelada',
    name: 'Granja Congelada',
    description: 'Paisaje invernal nevado con río congelado resbaladizo, ventisca suave y corrales helados.',
    difficulty: 'Desafiante',
    specialMechanic: 'El río helado reduce la fricción y permite deslizarse a gran velocidad.',
    defaultWeather: 'snow',
    supportsSnow: true,
  },
];

export function getGameModeDefinition(id: GameModeId): GameModeDefinition {
  return GAME_MODES.find((m) => m.id === id) ?? GAME_MODES[0]!;
}

export function getScenarioDefinition(id: ScenarioId): ScenarioDefinition {
  return SCENARIOS.find((s) => s.id === id) ?? SCENARIOS[0]!;
}
