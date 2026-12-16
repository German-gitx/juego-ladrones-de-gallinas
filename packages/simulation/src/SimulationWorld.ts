import {
  clamp,
  copyVec3,
  createSeededRng,
  dampAngle,
  dist2D,
  vec3,
} from '@chicken-heist/shared';
import type {
  BotDifficulty,
  BotPersonality,
  CharacterId,
  ChickenState,
  ChickenType,
  GameModeId,
  ItemKind,
  MatchAward,
  MatchState,
  PlayerInput,
  PlayerMatchStats,
  PlayerState,
  ScenarioId,
  SimulationSnapshot,
  WorldItem,
} from '@chicken-heist/shared';
import {
  CHARACTER_CONFIGS,
  CHICKEN_TYPE_CONFIGS,
  SIMULATION_CONFIG,
  getGameModeDefinition,
  type FarmMapConfig,
} from '@chicken-heist/game-config';
import { resolveBodyCollisions } from './physics.js';
import { getRiverCenterZ, getRiverHalfWidth, sampleSurface } from './terrain.js';
import { createChickenPersonality, stepAmbientChickens } from './ambientChickens.js';
import { BotAIController } from './botAI.js';

export interface HumanParticipantSlot {
  readonly id: string;
  readonly name: string;
  readonly characterId: CharacterId;
}

export interface SimulationOptions {
  readonly seed?: number;
  readonly enableBots?: boolean;
  readonly participantCount?: number;
  readonly botDifficulty?: BotDifficulty;
  readonly matchDurationSec?: number;
  readonly countdownSec?: number;
  readonly allBots?: boolean;
  readonly mode?: GameModeId;
  readonly scenarioId?: ScenarioId;
  readonly teamCount?: number;
  readonly targetScore?: number;
  readonly playerCharacterId?: CharacterId;
  readonly playerName?: string;
  readonly humanSlots?: readonly HumanParticipantSlot[];
}

export interface SimulationWorld {
  readonly map: FarmMapConfig;
  setPlayerInput(playerId: string, input: PlayerInput): void;
  setBotDifficulty(difficulty: BotDifficulty): void;
  stepFixed(dt?: number): void;
  advance(frameDt: number): number;
  reset(overrideOptions?: Partial<SimulationOptions>): void;
  getSnapshot(): SimulationSnapshot;
  getPrimaryPlayer(): PlayerState;
}

export function createEmptyInput(cameraYaw = 0): PlayerInput {
  return {
    moveX: 0,
    moveZ: 0,
    jump: false,
    sprint: false,
    action: false,
    ability: false,
    push: false,
    drop: false,
    cameraYaw,
  };
}

function createEmptyStats(): PlayerMatchStats {
  return {
    captures: 0,
    deliveries: 0,
    lostChickens: 0,
    stolenChickens: 0,
    pushes: 0,
    falls: 0,
    abilitiesUsed: 0,
    distanceTraveled: 0,
  };
}

const ITEM_SPAWN_POINTS: readonly { x: number; z: number; kind: ItemKind }[] = [
  { x: 0, z: 14.5, kind: 'speedBoots' },
  { x: 0, z: -15.5, kind: 'magnet' },
  { x: -13.5, z: 1.5, kind: 'shield' },
  { x: 13.5, z: -1.5, kind: 'banana' },
  { x: 0, z: 25.0, kind: 'egg' },
];

const BOT_CHARACTER_ROTATION: readonly CharacterId[] = ['lola', 'kuro', 'billy', 'pancho'];
const BOT_PERSONALITY_ROTATION: readonly BotPersonality[] = [
  'collector',
  'aggressive',
  'opportunist',
  'strategist',
  'defender',
  'chaotic',
];
const BOT_EXTRA_NAMES: readonly string[] = [
  'Lola',
  'Kuro',
  'Billy',
  'Don Pancho',
  'Chispas',
  'Tornillo',
  'Merlín',
  'Barbanegra',
  'Zork',
  'Bruno',
  'Clodomiro',
];

export function createSimulationWorld(
  map: FarmMapConfig,
  seedOrOptions: number | SimulationOptions = 202604
): SimulationWorld {
  const modeDefInit =
    typeof seedOrOptions === 'object' && seedOrOptions.mode
      ? getGameModeDefinition(seedOrOptions.mode)
      : getGameModeDefinition('free-for-all');

  let options: Required<SimulationOptions> =
    typeof seedOrOptions === 'number'
      ? {
          seed: seedOrOptions,
          enableBots: false,
          participantCount: 1,
          botDifficulty: 'normal',
          matchDurationSec: 180,
          countdownSec: 0,
          allBots: false,
          mode: 'free-for-all',
          scenarioId: map.scenarioId,
          teamCount: 2,
          targetScore: 0,
          playerCharacterId: 'pancho',
          playerName: 'Pancho',
          humanSlots: [],
        }
      : {
          seed: seedOrOptions.seed ?? 202604,
          enableBots: seedOrOptions.enableBots ?? true,
          participantCount: clamp(
            seedOrOptions.participantCount ?? (seedOrOptions.enableBots === false ? 1 : 4),
            1,
            12
          ),
          botDifficulty: seedOrOptions.botDifficulty ?? 'normal',
          matchDurationSec: seedOrOptions.matchDurationSec ?? 180,
          countdownSec: seedOrOptions.countdownSec ?? 5,
          allBots: seedOrOptions.allBots ?? false,
          mode: seedOrOptions.mode ?? 'free-for-all',
          scenarioId: seedOrOptions.scenarioId ?? map.scenarioId,
          teamCount: clamp(seedOrOptions.teamCount ?? 2, 2, 4),
          targetScore: seedOrOptions.targetScore ?? modeDefInit.defaultTargetScore,
          playerCharacterId: seedOrOptions.playerCharacterId ?? 'pancho',
          playerName:
            seedOrOptions.playerName ??
            CHARACTER_CONFIGS[seedOrOptions.playerCharacterId ?? 'pancho'].displayName,
          humanSlots: seedOrOptions.humanSlots ?? [],
        };

  let tick = 0;
  let elapsedTime = 0;
  let accumulator = 0;
  let windmillAngle = 0;
  let rng = createSeededRng(options.seed);
  let nextChickenCounter = 100;
  let respawnChickenTimer = 0;

  let lastStepTimeMs = 0;
  let lastPhysicsTimeMs = 0;
  let lastAiTimeMs = 0;

  const players: PlayerState[] = [];
  const chickens: ChickenState[] = [];
  const items: WorldItem[] = [];
  const inputs = new Map<string, PlayerInput>();
  const prevJumpPressed = new Map<string, boolean>();
  const botAI = new BotAIController();

  const match: MatchState = {
    mode: options.mode,
    scenarioId: options.scenarioId,
    phase: 'active',
    countdownTimer: 0,
    timeRemainingSec: options.matchDurationSec,
    durationSec: options.matchDurationSec,
    targetScore: options.targetScore,
    teamScores: {},
    winnerIds: [],
    awards: [],
  };

  function createPlayerEntity(
    id: string,
    name: string,
    characterId: CharacterId,
    corralIndex: number,
    teamId: number,
    isBot: boolean,
    botPersonality: BotPersonality,
    spawnSlotOffset: number
  ): PlayerState {
    const cfg = CHARACTER_CONFIGS[characterId];
    const corral = map.corrals[corralIndex % map.corrals.length] ?? map.corrals[0]!;
    const sx = corral.spawnX + spawnSlotOffset * 1.8;
    const sz = corral.spawnZ;
    const s = sampleSurface(map, sx, sz, 2);

    return {
      id,
      characterId,
      name,
      corralId: corral.id,
      teamId,
      colorHex: corral.colorHex,
      colorCss: corral.colorCss,
      isBot,
      botDifficulty: options.botDifficulty,
      botPersonality,
      position: vec3(sx, s.groundY, sz),
      prevPosition: vec3(sx, s.groundY, sz),
      velocity: vec3(0, 0, 0),
      yaw: corral.spawnYaw,
      prevYaw: corral.spawnYaw,
      grounded: true,
      inWater: false,
      inCrops: false,
      onBridge: false,
      coyoteTimer: SIMULATION_CONFIG.coyoteTimeSec,
      jumpBufferTimer: 0,
      landingTimer: 0,
      pushTimer: 0,
      airJumpsRemaining: 1,
      dashTimer: 0,
      dashCooldown: 0,
      stunTimer: 0,
      invulnerableTimer: 0,
      invisibleTimer: 0,
      speedBoostTimer: 0,
      shieldTimer: 0,
      magnetTimer: 0,
      lureTimer: 0,
      lureX: 0,
      lureZ: 0,
      lassoTimer: 0,
      lassoTargetX: 0,
      lassoTargetZ: 0,
      lastImpactTick: -1,
      lastCaptureTick: -1,
      lastDeliverTick: -1,
      lastAbilityTick: -1,
      animState: 'idle',
      speedRatio: 0,
      instability: 0,
      score: 0,
      carriedChickens: 0,
      maxCarry: cfg.maxCarry,
      abilityCooldown: 0,
      abilityMaxCooldown: cfg.abilityCooldown,
      stats: createEmptyStats(),
    };
  }

  function spawnChickenEntity(
    id: string,
    type: ChickenType,
    x: number,
    z: number,
    yaw: number,
    motherId: string | null = null,
    isExplosive = false
  ): ChickenState {
    const s = sampleSurface(map, x, z, 2);
    return {
      id,
      type,
      personality: createChickenPersonality(type, rng),
      position: vec3(x, s.groundY, z),
      prevPosition: vec3(x, s.groundY, z),
      velocity: vec3(0, 0, 0),
      yaw,
      prevYaw: yaw,
      aiState: 'idle',
      stateTimer: 0.5 + rng() * 1.3,
      targetX: x,
      targetZ: z,
      homeX: x,
      homeZ: z,
      wingFlapPhase: rng() * Math.PI * 2,
      stepPhase: rng() * Math.PI * 2,
      carrierId: null,
      corralId: null,
      pickupCooldown: 0,
      fearLevel: 0,
      stuckTimer: 0,
      lastProgressX: x,
      lastProgressZ: z,
      threatMemoryTimer: 0,
      lastThreatX: 0,
      lastThreatZ: 0,
      motherId,
      chargeCooldown: 0,
      explosiveTimer: isExplosive ? 12 : 0,
      goldenHoldAccum: 0,
    };
  }

  function initEntities(): void {
    tick = 0;
    elapsedTime = 0;
    accumulator = 0;
    windmillAngle = 0;
    rng = createSeededRng(options.seed);
    nextChickenCounter = 100;
    respawnChickenTimer = 0;

    players.length = 0;
    chickens.length = 0;
    items.length = 0;
    inputs.clear();
    prevJumpPressed.clear();
    botAI.reset();

    const modeDef = getGameModeDefinition(options.mode);
    match.mode = options.mode;
    match.scenarioId = options.scenarioId;
    match.durationSec = options.matchDurationSec;
    match.timeRemainingSec = options.matchDurationSec;
    match.countdownTimer = options.countdownSec;
    match.phase = options.countdownSec > 0 ? 'countdown' : 'active';
    match.targetScore = options.targetScore || modeDef.defaultTargetScore;
    match.teamScores = {};
    match.winnerIds = [];
    match.awards = [];

    const totalParticipants = options.enableBots ? clamp(options.participantCount, 2, 12) : 1;
    const usesTeams = modeDef.usesTeams;
    const teams = clamp(options.teamCount, 2, Math.min(4, map.corrals.length));

    if (usesTeams) {
      for (let t = 0; t < teams; t++) {
        match.teamScores[t] = 0;
      }
    }

    // Si se pasan slots humanos (multijugador online), crear todos los humanos primero y llenar el resto con bots
    if (options.humanSlots.length > 0) {
      const total = clamp(Math.max(options.humanSlots.length, options.participantCount), 2, 12);
      for (let i = 0; i < total; i++) {
        const teamId = usesTeams ? i % teams : i;
        const corralIdx = usesTeams ? teamId : i;
        const offsetInCorral = usesTeams ? Math.floor(i / teams) : 0;
        const human = options.humanSlots[i];
        if (human) {
          players.push(
            createPlayerEntity(
              human.id,
              human.name,
              human.characterId,
              corralIdx,
              teamId,
              false,
              'collector',
              offsetInCorral
            )
          );
        } else if (options.enableBots) {
          const botChar = BOT_CHARACTER_ROTATION[i % BOT_CHARACTER_ROTATION.length]!;
          const botPers = BOT_PERSONALITY_ROTATION[i % BOT_PERSONALITY_ROTATION.length]!;
          const botName = BOT_EXTRA_NAMES[i % BOT_EXTRA_NAMES.length] ?? `Bot ${i + 1}`;
          players.push(
            createPlayerEntity(
              `bot-${i + 1}`,
              botName,
              botChar,
              corralIdx,
              teamId,
              true,
              botPers,
              offsetInCorral
            )
          );
        }
      }
    } else {
      // Jugador 1 (humano o bot en modo test)
      players.push(
        createPlayerEntity(
          'player-1',
          options.playerName,
          options.playerCharacterId,
          0,
          0,
          options.allBots,
          'collector',
          0
        )
      );

      // Bots del 2 al N (hasta 12 participantes totales!)
      for (let i = 1; i < totalParticipants; i++) {
        const botChar = BOT_CHARACTER_ROTATION[(i - 1) % BOT_CHARACTER_ROTATION.length]!;
        const botPers = BOT_PERSONALITY_ROTATION[(i - 1) % BOT_PERSONALITY_ROTATION.length]!;
        const botName =
          i <= 3
            ? CHARACTER_CONFIGS[botChar].displayName
            : BOT_EXTRA_NAMES[(i - 1) % BOT_EXTRA_NAMES.length] ?? `Bot ${i}`;
        const botId =
          i === 1 && botChar === 'lola'
            ? 'bot-lola'
            : i === 2 && botChar === 'kuro'
              ? 'bot-kuro'
              : i === 3 && botChar === 'billy'
                ? 'bot-billy'
                : `bot-${i + 1}`;
        const teamId = usesTeams ? i % teams : i;
        const corralIdx = usesTeams ? teamId : i;
        const offsetInCorral = usesTeams ? Math.floor(i / teams) : 0;

        players.push(
          createPlayerEntity(botId, botName, botChar, corralIdx, teamId, true, botPers, offsetInCorral)
        );
      }
    }

    for (const p of players) {
      inputs.set(p.id, createEmptyInput(0));
      prevJumpPressed.set(p.id, false);
    }

    // Gallinas iniciales según mapa escalado
    for (let i = 0; i < map.ambientChickens.length; i++) {
      const spawn = map.ambientChickens[i]!;
      const motherId = spawn.type === 'chick' ? map.ambientChickens[0]!.id : null;
      const isExplosive = options.mode === 'explosive-chicken' && i === 0;
      chickens.push(
        spawnChickenEntity(spawn.id, spawn.type, spawn.x, spawn.z, spawn.yaw, motherId, isExplosive)
      );
    }

    ITEM_SPAWN_POINTS.forEach((pt, idx) => {
      const s = sampleSurface(map, pt.x, pt.z, 2);
      items.push({
        id: `item-${idx + 1}`,
        kind: pt.kind,
        x: pt.x,
        y: s.groundY + 0.5,
        z: pt.z,
        active: true,
        respawnTimer: 0,
      });
    });
  }

  initEntities();

  function addPoints(player: PlayerState, pts: number): void {
    player.score = Math.max(0, player.score + pts);
    if (getGameModeDefinition(match.mode).usesTeams) {
      match.teamScores[player.teamId] = Math.max(
        0,
        (match.teamScores[player.teamId] ?? 0) + pts
      );
    }
    // Verificar victoria inmediata en Carrera de Gallinas
    if (match.mode === 'chicken-race' && match.targetScore > 0) {
      const currentTotal = getGameModeDefinition(match.mode).usesTeams
        ? match.teamScores[player.teamId] ?? 0
        : player.score;
      if (currentTotal >= match.targetScore) {
        finalizeMatch();
      }
    }
  }

  function dropPlayerChickens(
    player: PlayerState,
    count: number,
    scatterSpeed: number,
    attacker?: PlayerState
  ): void {
    let dropped = 0;
    for (let i = chickens.length - 1; i >= 0 && dropped < count; i--) {
      const c = chickens[i]!;
      if (c.carrierId === player.id) {
        c.carrierId = null;
        c.aiState = 'panic';
        c.pickupCooldown = 0.55;
        c.stateTimer = 1.2;
        const angle = rng() * Math.PI * 2;
        c.velocity.x = Math.cos(angle) * scatterSpeed;
        c.velocity.z = Math.sin(angle) * scatterSpeed;
        c.velocity.y = 5.4;
        player.carriedChickens = Math.max(0, player.carriedChickens - 1);
        player.stats.lostChickens += 1;
        if (attacker) {
          attacker.stats.stolenChickens += 1;
        }
        dropped += 1;
      }
    }
  }

  function applyImpactToPlayer(
    target: PlayerState,
    dirX: number,
    dirZ: number,
    baseInstability: number,
    baseKnockback: number,
    attacker?: PlayerState
  ): void {
    if (target.invulnerableTimer > 0 || target.shieldTimer > 0) return;

    // En modo Gallina Explosiva, golpear al rival le transfiere la gallina explosiva!
    if (attacker && match.mode === 'explosive-chicken') {
      const bombChicken = chickens.find(
        (c) => c.carrierId === attacker.id && c.explosiveTimer > 0
      );
      if (bombChicken && target.carriedChickens < target.maxCarry) {
        bombChicken.carrierId = target.id;
        attacker.carriedChickens = Math.max(0, attacker.carriedChickens - 1);
        target.carriedChickens += 1;
      }
    }

    target.instability = clamp(target.instability + baseInstability, 0, 150);
    const scale = 1 + target.instability / 58;
    target.velocity.x = dirX * baseKnockback * scale;
    target.velocity.z = dirZ * baseKnockback * scale;
    target.velocity.y = clamp(4.8 * scale, 4.8, 12.5);
    target.grounded = false;
    target.lastImpactTick = tick;

    if (target.instability > 100) {
      dropPlayerChickens(target, target.carriedChickens, 9.0, attacker);
      target.stunTimer = 0.65;
      target.invulnerableTimer = 1.8;
      target.instability = Math.max(20, target.instability - 55);
      target.stats.falls += 1;
    } else if (target.instability >= 76) {
      dropPlayerChickens(target, target.carriedChickens, 7.5, attacker);
      target.stunTimer = 0.4;
      target.invulnerableTimer = 1.1;
    } else if (target.instability >= 51) {
      dropPlayerChickens(target, 1, 6.8, attacker);
    }
  }

  function triggerAbility(player: PlayerState): void {
    if (player.abilityCooldown > 0) return;
    player.abilityCooldown = player.abilityMaxCooldown;
    player.lastAbilityTick = tick;
    player.stats.abilitiesUsed += 1;

    if (player.characterId === 'pancho') {
      player.speedBoostTimer = Math.max(player.speedBoostTimer, 3.2);
      player.magnetTimer = Math.max(player.magnetTimer, 3.2);
    } else if (player.characterId === 'lola') {
      player.lureTimer = 5.5;
      player.lureX = player.position.x;
      player.lureZ = player.position.z;
    } else if (player.characterId === 'billy') {
      if (player.carriedChickens < player.maxCarry) {
        let best: ChickenState | null = null;
        let bestD = 9.5;
        for (const c of chickens) {
          if (c.carrierId !== null || c.corralId !== null || c.pickupCooldown > 0) continue;
          const d = dist2D(player.position.x, player.position.z, c.position.x, c.position.z);
          if (d < bestD) {
            bestD = d;
            best = c;
          }
        }
        if (best) {
          player.lassoTimer = 0.32;
          player.lassoTargetX = best.position.x;
          player.lassoTargetZ = best.position.z;
          best.carrierId = player.id;
          best.aiState = 'carried';
          best.velocity.x = 0;
          best.velocity.y = 0;
          best.velocity.z = 0;
          player.carriedChickens += 1;
          player.stats.captures += 1;
          player.lastCaptureTick = tick;
        }
      }
    } else if (player.characterId === 'kuro') {
      player.invisibleTimer = 4.5;
      player.speedBoostTimer = Math.max(player.speedBoostTimer, 3.5);
    }
  }

  function isScoringAllowed(): boolean {
    return (
      match.phase === 'active' ||
      match.phase === 'final30' ||
      match.phase === 'final10' ||
      match.phase === 'overtime'
    );
  }

  function finalizeMatch(): void {
    if (match.phase === 'finished') return;
    match.phase = 'finished';

    if (getGameModeDefinition(match.mode).usesTeams) {
      let maxTeam = -1;
      for (const score of Object.values(match.teamScores)) {
        if (score > maxTeam) maxTeam = score;
      }
      match.winnerIds = players
        .filter((p) => (match.teamScores[p.teamId] ?? 0) === maxTeam)
        .map((p) => p.id);
    } else {
      let maxScore = -1;
      for (const p of players) {
        if (p.score > maxScore) maxScore = p.score;
      }
      match.winnerIds = players.filter((p) => p.score === maxScore).map((p) => p.id);
    }

    const awards: MatchAward[] = [];
    const sortedByScore = [...players].sort((a, b) => b.score - a.score);
    const king = sortedByScore[0];
    if (king) {
      awards.push({
        title: 'El rey del gallinero',
        playerId: king.id,
        playerName: king.name,
        detail: `${king.score} pts (${king.stats.deliveries} entregas)`,
      });
    }
    const topThief = [...players].sort((a, b) => b.stats.stolenChickens - a.stats.stolenChickens)[0];
    if (topThief && topThief.stats.stolenChickens > 0) {
      awards.push({
        title: 'El ladrón del año',
        playerId: topThief.id,
        playerName: topThief.name,
        detail: `${topThief.stats.stolenChickens} robos`,
      });
    }
    const topPusher = [...players].sort((a, b) => b.stats.pushes - a.stats.pushes)[0];
    if (topPusher && topPusher.stats.pushes > 0) {
      awards.push({
        title: 'El terror de las gallinas',
        playerId: topPusher.id,
        playerName: topPusher.name,
        detail: `${topPusher.stats.pushes} empujones`,
      });
    }
    const topRunner = [...players].sort((a, b) => b.stats.distanceTraveled - a.stats.distanceTraveled)[0];
    if (topRunner) {
      awards.push({
        title: 'Corredor incansable',
        playerId: topRunner.id,
        playerName: topRunner.name,
        detail: `${Math.round(topRunner.stats.distanceTraveled)} m recorridos`,
      });
    }
    match.awards = awards;
  }

  function stepModeSpecialRules(dt: number): void {
    if (!isScoringAllowed()) return;

    // Modalidad: La gallina de oro (otorga +1 punto cada 1.2s al portador)
    if (match.mode === 'golden-chicken') {
      for (const c of chickens) {
        if (c.type === 'golden' && c.carrierId) {
          c.goldenHoldAccum += dt;
          if (c.goldenHoldAccum >= 1.2) {
            c.goldenHoldAccum -= 1.2;
            const holder = players.find((p) => p.id === c.carrierId);
            if (holder) addPoints(holder, 1);
          }
        }
      }
    }

    // Modalidad: La gallina explosiva (cuenta regresiva y explosión cómica de plumas)
    if (match.mode === 'explosive-chicken') {
      const bomb = chickens.find((c) => c.explosiveTimer > 0);
      if (bomb) {
        bomb.explosiveTimer = Math.max(0, bomb.explosiveTimer - dt);
        if (bomb.explosiveTimer <= 0) {
          if (bomb.carrierId) {
            const victim = players.find((p) => p.id === bomb.carrierId);
            if (victim) {
              dropPlayerChickens(victim, victim.carriedChickens, 10.5);
              applyImpactToPlayer(victim, Math.sin(victim.yaw), Math.cos(victim.yaw), 65, 13.0);
              addPoints(victim, -2);
            }
          }
          // Reactivar mecha en una gallina libre aleatoria
          bomb.explosiveTimer = 0;
          const free = chickens.filter((c) => c.corralId === null);
          const nextBomb = free[Math.floor(rng() * free.length)] ?? bomb;
          nextBomb.explosiveTimer = 12;
        }
      }
    }
  }

  function stepChickenEconomy(dt: number): void {
    if (!isScoringAllowed()) return;
    const minFree = Math.max(5, Math.floor(players.length * 1.8));
    const maxTotal = Math.max(20, players.length * 4);
    const freeCount = chickens.filter((c) => c.corralId === null).length;
    if (freeCount >= minFree) {
      respawnChickenTimer = 0;
      return;
    }
    respawnChickenTimer += dt;
    if (respawnChickenTimer < 3.0) return;
    respawnChickenTimer = 0;

    const hasFreeGolden = chickens.some((c) => c.corralId === null && c.type === 'golden');
    const roll = rng();
    const type: ChickenType =
      !hasFreeGolden && roll < 0.14
        ? 'golden'
        : roll < 0.34
          ? 'sprinter'
          : roll < 0.52
            ? 'chubby'
            : 'common';

    let sx = 0;
    let sz = 0;
    for (let attempt = 0; attempt < 12; attempt++) {
      const cx = (rng() * 2 - 1) * (map.halfSize - 10);
      const cz = (rng() * 2 - 1) * (map.halfSize * 0.45);
      const rZ = getRiverCenterZ(map, cx);
      if (Math.abs(cz - rZ) < getRiverHalfWidth(map, cx) + 2.5) continue;
      const tooClose = players.some((p) => dist2D(cx, cz, p.position.x, p.position.z) < 7.5);
      if (!tooClose) {
        sx = cx;
        sz = cz;
        break;
      }
    }

    if (chickens.length >= maxTotal) {
      const oldestPennedIdx = chickens.findIndex((c) => c.corralId !== null);
      if (oldestPennedIdx >= 0) {
        chickens.splice(oldestPennedIdx, 1);
      }
    }

    nextChickenCounter += 1;
    chickens.push(spawnChickenEntity(`chicken-${nextChickenCounter}`, type, sx, sz, rng() * Math.PI * 2));
  }

  function stepItems(dt: number): void {
    for (const item of items) {
      if (!item.active) {
        item.respawnTimer -= dt;
        if (item.respawnTimer <= 0) {
          item.active = true;
        }
        continue;
      }

      if (!isScoringAllowed()) continue;
      for (const p of players) {
        if (dist2D(p.position.x, p.position.z, item.x, item.z) < 1.35) {
          item.active = false;
          item.respawnTimer = 15;
          if (item.kind === 'speedBoots') {
            p.speedBoostTimer = 6.0;
          } else if (item.kind === 'shield') {
            p.shieldTimer = 7.0;
          } else if (item.kind === 'magnet') {
            p.magnetTimer = 6.0;
          } else if (item.kind === 'egg') {
            p.instability = Math.max(0, p.instability - 25);
            p.speedBoostTimer = Math.max(p.speedBoostTimer, 2.5);
          } else if (item.kind === 'banana') {
            const bx = -Math.sin(p.yaw);
            const bz = -Math.cos(p.yaw);
            applyImpactToPlayer(p, bx, bz, 26, 8.5);
          }
          break;
        }
      }
    }
  }

  function stepPlayer(player: PlayerState, input: PlayerInput, dt: number): void {
    const cfg = CHARACTER_CONFIGS[player.characterId];
    copyVec3(player.prevPosition, player.position);
    player.prevYaw = player.yaw;

    if (player.landingTimer > 0) player.landingTimer = Math.max(0, player.landingTimer - dt);
    if (player.pushTimer > 0) player.pushTimer = Math.max(0, player.pushTimer - dt);
    if (player.dashTimer > 0) player.dashTimer = Math.max(0, player.dashTimer - dt);
    if (player.dashCooldown > 0) player.dashCooldown = Math.max(0, player.dashCooldown - dt);
    if (player.stunTimer > 0) player.stunTimer = Math.max(0, player.stunTimer - dt);
    if (player.invulnerableTimer > 0) player.invulnerableTimer = Math.max(0, player.invulnerableTimer - dt);
    if (player.invisibleTimer > 0) player.invisibleTimer = Math.max(0, player.invisibleTimer - dt);
    if (player.speedBoostTimer > 0) player.speedBoostTimer = Math.max(0, player.speedBoostTimer - dt);
    if (player.shieldTimer > 0) player.shieldTimer = Math.max(0, player.shieldTimer - dt);
    if (player.magnetTimer > 0) player.magnetTimer = Math.max(0, player.magnetTimer - dt);
    if (player.lureTimer > 0) player.lureTimer = Math.max(0, player.lureTimer - dt);
    if (player.lassoTimer > 0) player.lassoTimer = Math.max(0, player.lassoTimer - dt);

    const canControl = isScoringAllowed() && player.stunTimer <= 0;

    const wasJumpPressed = prevJumpPressed.get(player.id) ?? false;
    if (canControl && input.jump && !wasJumpPressed) {
      player.jumpBufferTimer = SIMULATION_CONFIG.jumpBufferSec;
    } else if (player.jumpBufferTimer > 0) {
      player.jumpBufferTimer = Math.max(0, player.jumpBufferTimer - dt);
    }
    prevJumpPressed.set(player.id, canControl && input.jump);

    if (player.grounded) {
      player.coyoteTimer = SIMULATION_CONFIG.coyoteTimeSec;
    } else if (player.coyoteTimer > 0) {
      player.coyoteTimer = Math.max(0, player.coyoteTimer - dt);
    }

    let ix = canControl ? input.moveX : 0;
    let iz = canControl ? input.moveZ : 0;
    const inputLen = Math.hypot(ix, iz);
    if (inputLen > 1) {
      ix /= inputLen;
      iz /= inputLen;
    }

    const cosY = Math.cos(input.cameraYaw);
    const sinY = Math.sin(input.cameraYaw);
    const worldDirX = ix * cosY + iz * sinY;
    const worldDirZ = -ix * sinY + iz * cosY;

    if (canControl && input.ability && player.abilityCooldown <= 0) {
      triggerAbility(player);
    }

    const usesTeams = getGameModeDefinition(match.mode).usesTeams;

    if (canControl && input.push && player.dashCooldown <= 0) {
      player.dashTimer = 0.18;
      player.dashCooldown = 0.62;
      player.pushTimer = 0.22;
      const dashDirX = inputLen > 0.1 ? worldDirX : Math.sin(player.yaw);
      const dashDirZ = inputLen > 0.1 ? worldDirZ : Math.cos(player.yaw);
      const dLen = Math.hypot(dashDirX, dashDirZ) || 1;
      const ndx = dashDirX / dLen;
      const ndz = dashDirZ / dLen;
      const dashSpeed = 19.5 * (player.inWater && !map.isFrozen ? 0.72 : 1.0);
      player.velocity.x = ndx * dashSpeed;
      player.velocity.z = ndz * dashSpeed;
      player.yaw = Math.atan2(ndx, ndz);
      player.lastImpactTick = tick;

      for (const other of players) {
        if (other.id === player.id) continue;
        if (usesTeams && other.teamId === player.teamId) continue;
        const dx = other.position.x - player.position.x;
        const dz = other.position.z - player.position.z;
        const d = Math.hypot(dx, dz);
        if (d < 3.2) {
          const rx = d > 0.01 ? dx / d : ndx;
          const rz = d > 0.01 ? dz / d : ndz;
          applyImpactToPlayer(other, rx, rz, 28, 11.5, player);
          player.stats.pushes += 1;
        }
      }

      for (const chicken of chickens) {
        if (chicken.carrierId !== null || chicken.corralId !== null) continue;
        const dx = chicken.position.x - player.position.x;
        const dz = chicken.position.z - player.position.z;
        const dist = Math.hypot(dx, dz);
        if (dist < 3.6) {
          const nx = dist > 0.01 ? dx / dist : ndx;
          const nz = dist > 0.01 ? dz / dist : ndz;
          chicken.velocity.x = nx * 13.5;
          chicken.velocity.z = nz * 13.5;
          chicken.velocity.y = 7.8;
          chicken.aiState = 'flee';
          chicken.stateTimer = 1.4;
          chicken.pickupCooldown = 0.45;
        }
      }
    }

    let carrySpeedMult = 1.0;
    for (const c of chickens) {
      if (c.carrierId === player.id) {
        carrySpeedMult = Math.min(carrySpeedMult, CHICKEN_TYPE_CONFIGS[c.type].carrySpeedMultiplier);
      }
    }

    const boostMult = player.speedBoostTimer > 0 ? 1.32 : 1.0;
    const waterFactor = player.inWater ? map.river.speedMultiplier : 1.0;
    const maxSpeed =
      (input.sprint ? cfg.runSpeed : cfg.walkSpeed) * waterFactor * carrySpeedMult * boostMult;
    const desiredVx = worldDirX * maxSpeed;
    const desiredVz = worldDirZ * maxSpeed;

    if (player.dashTimer <= 0 && player.stunTimer <= 0) {
      // En Granja Congelada el río helado es resbaladizo (baja fricción)
      const iceFrictionMult = map.isFrozen && player.inWater ? 0.22 : 1.0;
      const controlFactor = (player.grounded ? 1.0 : cfg.airControl) * iceFrictionMult;
      const rate = (inputLen > 0.05 ? cfg.acceleration : cfg.deceleration) * controlFactor;
      const blend = clamp(rate * dt, 0, 1);
      player.velocity.x += (desiredVx - player.velocity.x) * blend;
      player.velocity.z += (desiredVz - player.velocity.z) * blend;
    } else if (player.stunTimer > 0) {
      player.velocity.x *= Math.max(0, 1 - 3.5 * dt);
      player.velocity.z *= Math.max(0, 1 - 3.5 * dt);
    }

    let didDoubleJump = false;
    if (canControl && player.jumpBufferTimer > 0) {
      if (player.coyoteTimer > 0) {
        player.velocity.y = cfg.jumpSpeed * (player.inWater && !map.isFrozen ? 0.88 : 1.0);
        player.grounded = false;
        player.coyoteTimer = 0;
        player.jumpBufferTimer = 0;
      } else if (player.airJumpsRemaining > 0) {
        player.velocity.y = cfg.jumpSpeed * 0.94;
        player.airJumpsRemaining -= 1;
        player.jumpBufferTimer = 0;
        didDoubleJump = true;
      }
    }

    const fallGravityMult = player.velocity.y < 0 ? 1.58 : 1.0;
    player.velocity.y -= SIMULATION_CONFIG.gravity * fallGravityMult * dt;

    player.position.x += player.velocity.x * dt;
    player.position.y += player.velocity.y * dt;
    player.position.z += player.velocity.z * dt;

    const wasGrounded = player.grounded;
    const col = resolveBodyCollisions(map, player.position, player.velocity, cfg.radius, cfg.height);
    player.grounded = col.grounded;
    player.onBridge = col.onBridge;
    player.inWater = col.inWater;
    player.inCrops = col.inCrops;

    if (!wasGrounded && player.grounded) {
      player.landingTimer = 0.14;
      player.airJumpsRemaining = 1;
    } else if (player.grounded) {
      player.airJumpsRemaining = 1;
    }

    if (player.position.y < SIMULATION_CONFIG.fallRecoveryY) {
      const corral = map.corrals.find((c) => c.id === player.corralId) ?? map.corrals[0]!;
      const s = sampleSurface(map, corral.spawnX, corral.spawnZ, 2);
      player.position.x = corral.spawnX;
      player.position.y = s.groundY + 0.5;
      player.position.z = corral.spawnZ;
      player.velocity.x = 0;
      player.velocity.y = 0;
      player.velocity.z = 0;
      player.stats.falls += 1;
    }

    player.stats.distanceTraveled += Math.hypot(
      player.position.x - player.prevPosition.x,
      player.position.z - player.prevPosition.z
    );

    const horizSpeed = Math.hypot(player.velocity.x, player.velocity.z);
    if (horizSpeed > 0.3 && player.stunTimer <= 0) {
      const targetYaw = Math.atan2(player.velocity.x, player.velocity.z);
      player.yaw = dampAngle(player.yaw, targetYaw, 14, dt);
    }

    if (player.instability > 0) {
      player.instability = Math.max(
        0,
        player.instability - SIMULATION_CONFIG.instabilityDecayPerSec * dt
      );
    }
    if (player.abilityCooldown > 0) {
      player.abilityCooldown = Math.max(0, player.abilityCooldown - dt);
    }

    player.speedRatio = clamp(horizSpeed / cfg.runSpeed, 0, 1);
    if (player.stunTimer > 0) {
      player.animState = 'tumble';
    } else if (player.dashTimer > 0) {
      player.animState = 'dash';
    } else if (player.pushTimer > 0) {
      player.animState = 'push';
    } else if (didDoubleJump || (!player.grounded && player.airJumpsRemaining === 0 && player.velocity.y > 0.5)) {
      player.animState = 'doubleJump';
    } else if (!player.grounded) {
      player.animState = player.velocity.y > 0.35 ? 'jump' : 'fall';
    } else if (player.landingTimer > 0 && horizSpeed < 1.2) {
      player.animState = 'land';
    } else if (horizSpeed > cfg.walkSpeed * 1.05) {
      player.animState = 'run';
    } else if (horizSpeed > 0.35) {
      player.animState = 'walk';
    } else {
      player.animState = 'idle';
    }

    if (canControl && input.drop && player.carriedChickens > 0) {
      dropPlayerChickens(player, 1, 6.2);
    }

    // Captura de gallinas libres (y robo de corrales enemigos en modalidad El Gran Robo!)
    const allowCorralSteal = getGameModeDefinition(match.mode).allowCorralSteal;
    if (canControl && player.carriedChickens < player.maxCarry && player.dashTimer <= 0) {
      const grabRadius = input.action ? 2.9 : 1.9;
      let bestChicken: ChickenState | null = null;
      let bestDist = grabRadius;
      for (const c of chickens) {
        if (c.carrierId !== null || c.pickupCooldown > 0) continue;
        if (c.corralId !== null) {
          if (!allowCorralSteal || c.corralId === player.corralId) continue;
        }
        const d = dist2D(c.position.x, c.position.z, player.position.x, player.position.z);
        const dy = Math.abs(c.position.y - player.position.y);
        if (d <= bestDist && dy < 1.8) {
          bestDist = d;
          bestChicken = c;
        }
      }
      if (bestChicken) {
        // Si fue robada de un corral enemigo, descontar puntos al dueño anterior (evita duplicación)
        if (bestChicken.corralId !== null && bestChicken.corralId !== player.corralId) {
          const prevOwner = players.find((p) => p.corralId === bestChicken!.corralId);
          if (prevOwner) {
            addPoints(prevOwner, -CHICKEN_TYPE_CONFIGS[bestChicken.type].points);
          }
          bestChicken.corralId = null;
          player.stats.stolenChickens += 1;
        }
        bestChicken.carrierId = player.id;
        bestChicken.aiState = 'carried';
        bestChicken.velocity.x = 0;
        bestChicken.velocity.y = 0;
        bestChicken.velocity.z = 0;
        player.carriedChickens += 1;
        player.stats.captures += 1;
        player.lastCaptureTick = tick;
      }
    }

    // Posicionar gallinas cargadas
    let carrySlot = 0;
    for (const c of chickens) {
      if (c.carrierId === player.id) {
        copyVec3(c.prevPosition, c.position);
        c.prevYaw = c.yaw;
        const fwdX = Math.sin(player.yaw);
        const fwdZ = Math.cos(player.yaw);
        const sideX = Math.cos(player.yaw);
        const sideZ = -Math.sin(player.yaw);
        const lateral = player.carriedChickens === 2 ? (carrySlot === 0 ? -0.55 : 0.55) : 0;
        const heightOffset = 1.15 + carrySlot * 0.42;

        c.position.x = player.position.x + fwdX * 0.85 + sideX * lateral;
        c.position.y = player.position.y + heightOffset;
        c.position.z = player.position.z + fwdZ * 0.85 + sideZ * lateral;
        c.yaw = player.yaw;
        carrySlot += 1;
      }
    }

    // Entrega automática al entrar en el corral propio (excepto gallina dorada en modo La gallina de oro)
    if (isScoringAllowed() && player.carriedChickens > 0) {
      const ownCorral = map.corrals.find((cr) => cr.id === player.corralId);
      if (
        ownCorral &&
        Math.abs(player.position.x - ownCorral.centerX) <= ownCorral.halfX - 0.3 &&
        Math.abs(player.position.z - ownCorral.centerZ) <= ownCorral.halfZ - 0.3
      ) {
        let deliveredAny = false;
        for (const c of chickens) {
          if (c.carrierId !== player.id) continue;
          if (match.mode === 'golden-chicken' && c.type === 'golden') continue;
          c.carrierId = null;
          c.corralId = ownCorral.id;
          c.aiState = 'penned';
          c.homeX = ownCorral.centerX;
          c.homeZ = ownCorral.centerZ;
          c.targetX = ownCorral.centerX;
          c.targetZ = ownCorral.centerZ;
          c.position.x = ownCorral.centerX + (rng() * 2 - 1) * 1.8;
          c.position.z = ownCorral.centerZ + (rng() * 2 - 1) * 1.8;
          c.velocity.x = 0;
          c.velocity.y = 3.2;
          c.velocity.z = 0;
          player.carriedChickens = Math.max(0, player.carriedChickens - 1);
          player.stats.deliveries += 1;
          addPoints(player, CHICKEN_TYPE_CONFIGS[c.type].points);
          deliveredAny = true;
        }
        if (deliveredAny) {
          player.lastDeliverTick = tick;
        }
      }
    }
  }

  function stepMatchTimer(dt: number): void {
    if (match.phase === 'countdown') {
      match.countdownTimer = Math.max(0, match.countdownTimer - dt);
      if (match.countdownTimer <= 0) {
        match.phase = 'active';
      }
      return;
    }

    if (match.phase === 'finished') return;

    match.timeRemainingSec = Math.max(0, match.timeRemainingSec - dt);
    if (match.timeRemainingSec <= 0) {
      finalizeMatch();
    } else if (match.timeRemainingSec <= 10) {
      match.phase = 'final10';
    } else if (match.timeRemainingSec <= 30) {
      match.phase = 'final30';
    } else {
      match.phase = 'active';
    }
  }

  function stepFixed(dt = SIMULATION_CONFIG.fixedDt): void {
    const t0 = performance.now();

    tick += 1;
    elapsedTime += dt;
    windmillAngle += map.windmill.bladeAngularSpeed * dt;

    stepMatchTimer(dt);

    const p0 = performance.now();
    for (const player of players) {
      const input = player.isBot
        ? botAI.computeInput(map, player, players, chickens, items, dt, rng)
        : inputs.get(player.id) ?? createEmptyInput(0);
      stepPlayer(player, input, dt);
    }
    stepItems(dt);
    stepModeSpecialRules(dt);
    const p1 = performance.now();
    lastPhysicsTimeMs = p1 - p0;

    const ai0 = performance.now();
    stepAmbientChickens(map, chickens, players, dt, rng, (rooster, victim) => {
      const dx = victim.position.x - rooster.position.x;
      const dz = victim.position.z - rooster.position.z;
      const len = Math.hypot(dx, dz) || 1;
      applyImpactToPlayer(victim, dx / len, dz / len, 20, 9.5);
    });
    stepChickenEconomy(dt);
    const ai1 = performance.now();
    lastAiTimeMs = ai1 - ai0;

    lastStepTimeMs = performance.now() - t0;
  }

  function advance(frameDt: number): number {
    const safeDt = clamp(
      frameDt,
      0,
      SIMULATION_CONFIG.fixedDt * SIMULATION_CONFIG.maxSubStepsPerFrame
    );
    accumulator += safeDt;

    let steps = 0;
    while (
      accumulator >= SIMULATION_CONFIG.fixedDt &&
      steps < SIMULATION_CONFIG.maxSubStepsPerFrame
    ) {
      stepFixed(SIMULATION_CONFIG.fixedDt);
      accumulator -= SIMULATION_CONFIG.fixedDt;
      steps += 1;
    }

    return clamp(accumulator / SIMULATION_CONFIG.fixedDt, 0, 1);
  }

  return {
    map,
    setPlayerInput(playerId: string, input: PlayerInput): void {
      inputs.set(playerId, { ...input });
    },
    setBotDifficulty(difficulty: BotDifficulty): void {
      options = { ...options, botDifficulty: difficulty };
      for (const p of players) {
        if (p.isBot) {
          (p as { botDifficulty: BotDifficulty }).botDifficulty = difficulty;
        }
      }
    },
    stepFixed,
    advance,
    reset(overrideOptions?: Partial<SimulationOptions>): void {
      if (overrideOptions) {
        options = { ...options, ...overrideOptions };
      }
      initEntities();
    },
    getSnapshot(): SimulationSnapshot {
      return {
        tick,
        elapsedTime,
        windmillAngle,
        match,
        players,
        chickens,
        items,
        metrics: {
          tick,
          stepTimeMs: lastStepTimeMs,
          physicsTimeMs: lastPhysicsTimeMs,
          aiTimeMs: lastAiTimeMs,
          entityCount: players.length + chickens.length + items.length,
          chickenCount: chickens.length,
          botCount: players.filter((p) => p.isBot).length,
        },
      };
    },
    getPrimaryPlayer(): PlayerState {
      return players[0]!;
    },
  };
}
