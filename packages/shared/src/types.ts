import type { Vec3 } from './math.js';

export type QualityPreset = 'auto' | 'low' | 'medium' | 'high' | 'ultra';
export type CameraMode = 'isometric' | 'follow' | 'panoramic';
export type GameModeId =
  | 'free-for-all'
  | 'team-war'
  | 'big-heist'
  | 'golden-chicken'
  | 'chicken-race'
  | 'explosive-chicken'
  | 'defend-farm';
export type ScenarioCategory =
  | 'naturaleza'
  | 'aventura'
  | 'fantasia'
  | 'terror'
  | 'scifi'
  | 'urbano'
  | 'festividades'
  | 'gigante';

export type ScenarioId =
  | 'la-granja'
  | 'granja-congelada'
  | 'tren-carga'
  | 'barco-pirata'
  | 'el-volcan'
  | 'castillo-encantado'
  | 'invasion-extraterrestre'
  | 'isla-tropical'
  | 'los-tejados'
  | 'parque-diversiones'
  | 'viejo-oeste'
  | 'reino-dulces'
  | 'valle-jurasico'
  | 'desierto-egipcio'
  | 'granja-embrujada'
  | 'navidad-granja'
  | 'mansion-embrujada'
  | 'isla-tesoro'
  | 'reino-submarino'
  | 'estacion-espacial'
  | 'aldea-ninja'
  | 'fabrica-robots'
  | 'bosque-encantado'
  | 'reino-dragones'
  | 'habitacion-juguetes'
  | 'cocina-gigante'
  | 'mina-oro'
  | 'hacienda-cafetera';
export type TimeOfDay = 'day' | 'sunset' | 'night';
export type WeatherKind = 'clear' | 'rain' | 'snow';
export type BotDifficulty = 'beginner' | 'easy' | 'normal' | 'hard' | 'expert';
export type BotPersonality =
  | 'collector'
  | 'aggressive'
  | 'defender'
  | 'opportunist'
  | 'strategist'
  | 'chaotic';

export type CharacterId =
  | 'pancho'
  | 'lola'
  | 'billy'
  | 'kuro'
  | 'merlin'
  | 'tornillo'
  | 'barbanegra'
  | 'zork'
  | 'bruno'
  | 'clodomiro'
  | 'cacareo'
  | 'paca'
  | 'ramon'
  | 'tocino'
  | 'coco'
  | 'rufino'
  | 'plumon'
  | 'jacinto'
  | 'capitan'
  | 'ramiro'
  | 'chispitas'
  | 'frijolito'
  | 'pepe'
  | 'margarita';

export type EventProfile = 'off' | 'calm' | 'classic' | 'chaotic' | 'madness';

export type RandomEventId =
  | 'mass-escape'
  | 'golden-festival'
  | 'low-gravity'
  | 'super-speed'
  | 'blackout'
  | 'giant-chickens'
  | 'feather-tornado'
  | 'corral-swap';

export interface ActiveRandomEvent {
  readonly id: RandomEventId;
  readonly name: string;
  readonly description: string;
  remainingSec: number;
  readonly durationSec: number;
}

export type ChickenType =
  | 'common'
  | 'sprinter'
  | 'chubby'
  | 'golden'
  | 'slippery'
  | 'aggressive'
  | 'rooster'
  | 'chick'
  | 'mystery';

export type ChickenPersonalityProfile =
  | 'nervous'
  | 'curious'
  | 'clueless'
  | 'smart'
  | 'aggressive'
  | 'social'
  | 'mischievous'
  | 'lazy';

export type PlayerAnimState =
  | 'idle'
  | 'walk'
  | 'run'
  | 'jump'
  | 'doubleJump'
  | 'fall'
  | 'land'
  | 'push'
  | 'dash'
  | 'tumble';

export type AmbientChickenAIState =
  | 'idle'
  | 'wander'
  | 'peck'
  | 'explore'
  | 'curious'
  | 'alert'
  | 'flee'
  | 'panic'
  | 'hide'
  | 'aggressive'
  | 'recover'
  | 'carried'
  | 'penned';

export type MatchPhase =
  | 'countdown'
  | 'active'
  | 'final30'
  | 'final10'
  | 'overtime'
  | 'finished';

export type ItemKind =
  | 'banana'
  | 'speedBoots'
  | 'shield'
  | 'magnet'
  | 'egg'
  | 'mud'
  | 'pie'
  | 'flour'
  | 'featherTornado'
  | 'trampoline'
  | 'boxingGlove';

export interface WorldItem {
  readonly id: string;
  readonly kind: ItemKind;
  x: number;
  y: number;
  z: number;
  active: boolean;
  respawnTimer: number;
}

export interface PlayerInput {
  /** Movimiento lateral deseado en espacio de cámara (-1 izquierda, +1 derecha). */
  moveX: number;
  /** Movimiento frontal deseado en espacio de cámara (-1 adelante, +1 atrás). */
  moveZ: number;
  jump: boolean;
  sprint: boolean;
  action: boolean;
  ability: boolean;
  push: boolean;
  drop: boolean;
  /** Ángulo yaw de la cámara en radianes para movimiento relativo a la cámara. */
  cameraYaw: number;
}

export interface PlayerMatchStats {
  captures: number;
  deliveries: number;
  lostChickens: number;
  stolenChickens: number;
  pushes: number;
  falls: number;
  abilitiesUsed: number;
  distanceTraveled: number;
}

export interface PlayerState {
  readonly id: string;
  readonly characterId: CharacterId;
  readonly name: string;
  corralId: string;
  readonly teamId: number;
  readonly colorHex: number;
  readonly colorCss: string;
  readonly isBot: boolean;
  readonly botDifficulty: BotDifficulty;
  readonly botPersonality: BotPersonality;
  position: Vec3;
  prevPosition: Vec3;
  velocity: Vec3;
  yaw: number;
  prevYaw: number;
  grounded: boolean;
  inWater: boolean;
  inCrops: boolean;
  onBridge: boolean;
  coyoteTimer: number;
  jumpBufferTimer: number;
  landingTimer: number;
  pushTimer: number;
  airJumpsRemaining: number;
  dashTimer: number;
  dashCooldown: number;
  stunTimer: number;
  invulnerableTimer: number;
  invisibleTimer: number;
  disguiseTimer: number;
  slowTimer: number;
  speedBoostTimer: number;
  shieldTimer: number;
  magnetTimer: number;
  lureTimer: number;
  lureX: number;
  lureZ: number;
  lassoTimer: number;
  lassoTargetX: number;
  lassoTargetZ: number;
  lastImpactTick: number;
  lastCaptureTick: number;
  lastDeliverTick: number;
  lastAbilityTick: number;
  animState: PlayerAnimState;
  speedRatio: number;
  instability: number;
  score: number;
  carriedChickens: number;
  maxCarry: number;
  abilityCooldown: number;
  abilityMaxCooldown: number;
  stats: PlayerMatchStats;
}

export interface ChickenPersonality {
  readonly profile: ChickenPersonalityProfile;
  readonly bravery: number;
  readonly nervousness: number;
  readonly speedMult: number;
  readonly curiosity: number;
  readonly sociability: number;
  readonly aggressiveness: number;
  readonly reactionTime: number;
}

export interface ChickenState {
  readonly id: string;
  readonly type: ChickenType;
  readonly personality: ChickenPersonality;
  position: Vec3;
  prevPosition: Vec3;
  velocity: Vec3;
  yaw: number;
  prevYaw: number;
  aiState: AmbientChickenAIState;
  stateTimer: number;
  targetX: number;
  targetZ: number;
  homeX: number;
  homeZ: number;
  wingFlapPhase: number;
  stepPhase: number;
  carrierId: string | null;
  corralId: string | null;
  pickupCooldown: number;
  fearLevel: number;
  stuckTimer: number;
  lastProgressX: number;
  lastProgressZ: number;
  threatMemoryTimer: number;
  lastThreatX: number;
  lastThreatZ: number;
  motherId: string | null;
  chargeCooldown: number;
  explosiveTimer: number;
  goldenHoldAccum: number;
}

export interface MatchAward {
  readonly title: string;
  readonly playerId: string;
  readonly playerName: string;
  readonly detail: string;
}

export interface FoxState {
  readonly id: string;
  position: Vec3;
  prevPosition: Vec3;
  velocity: Vec3;
  yaw: number;
  state: 'approach' | 'flee';
  scaredTimer: number;
}

export interface MatchState {
  mode: GameModeId;
  scenarioId: ScenarioId;
  phase: MatchPhase;
  countdownTimer: number;
  timeRemainingSec: number;
  durationSec: number;
  targetScore: number;
  teamScores: Record<number, number>;
  winnerIds: string[];
  awards: MatchAward[];
  activeEvent: ActiveRandomEvent | null;
  foxWave: number;
  foxesRepelled: number;
}

export interface BoxCollider {
  readonly id: string;
  readonly label: string;
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly halfX: number;
  readonly halfY: number;
  readonly halfZ: number;
  readonly walkableTop: boolean;
}

export interface CylinderCollider {
  readonly id: string;
  readonly label: string;
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly radius: number;
  readonly halfY: number;
  readonly walkableTop: boolean;
}

export interface BridgeConfig {
  readonly centerX: number;
  readonly centerZ: number;
  readonly widthX: number;
  readonly lengthZ: number;
  readonly deckHeight: number;
  readonly rampLength: number;
  readonly railThickness: number;
}

export interface RiverConfig {
  readonly centerZ: number;
  readonly halfWidth: number;
  readonly curveAmplitude: number;
  readonly curveFrequency: number;
  readonly bedDepth: number;
  readonly waterSurfaceY: number;
  readonly speedMultiplier: number;
}

export interface CorralConfig {
  readonly id: string;
  readonly name: string;
  readonly colorHex: number;
  readonly colorCss: string;
  readonly symbol: string;
  readonly centerX: number;
  readonly centerZ: number;
  readonly halfX: number;
  readonly halfZ: number;
  readonly gateSide: 'north' | 'south' | 'east' | 'west';
  readonly spawnX: number;
  readonly spawnZ: number;
  readonly spawnYaw: number;
}

export interface CropPatchConfig {
  readonly id: string;
  readonly kind: 'corn' | 'pumpkin' | 'carrot';
  readonly x: number;
  readonly z: number;
  readonly halfX: number;
  readonly halfZ: number;
}

export interface PlatformHillConfig {
  readonly id: string;
  readonly x: number;
  readonly z: number;
  readonly radius: number;
  readonly height: number;
}

export interface PropPlacement {
  readonly id: string;
  readonly kind: 'hayBale' | 'barrel' | 'cart' | 'rock' | 'tree' | 'bush' | 'flowerPatch';
  readonly x: number;
  readonly z: number;
  readonly rotationY: number;
  readonly scale: number;
}

export interface CharacterConfig {
  readonly id: CharacterId;
  readonly displayName: string;
  readonly roleTitle: string;
  readonly walkSpeed: number;
  readonly runSpeed: number;
  readonly jumpSpeed: number;
  readonly acceleration: number;
  readonly deceleration: number;
  readonly airControl: number;
  readonly radius: number;
  readonly height: number;
  readonly maxCarry: number;
  readonly abilityName: string;
  readonly abilityCooldown: number;
}

export interface SimulationMetrics {
  readonly tick: number;
  readonly stepTimeMs: number;
  readonly physicsTimeMs: number;
  readonly aiTimeMs: number;
  readonly entityCount: number;
  readonly chickenCount: number;
  readonly botCount: number;
}

export interface SimulationSnapshot {
  readonly tick: number;
  readonly elapsedTime: number;
  readonly windmillAngle: number;
  readonly match: MatchState;
  readonly players: readonly PlayerState[];
  readonly chickens: readonly ChickenState[];
  readonly items: readonly WorldItem[];
  readonly foxes: readonly FoxState[];
  readonly metrics: SimulationMetrics;
}
