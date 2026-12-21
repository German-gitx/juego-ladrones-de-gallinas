import { isInActiveHotZone, isLavaAt, volcanoWaypoint } from './volcano.js';
import { castleWaypoint, isMoatAt } from './castle.js';
import { clamp, dist2D } from '@chicken-heist/shared';
import type {
  BotDifficulty,
  ChickenState,
  PlayerInput,
  PlayerState,
  WorldItem,
} from '@chicken-heist/shared';
import { CHICKEN_TYPE_CONFIGS, type FarmMapConfig } from '@chicken-heist/game-config';
import { getRiverCenterZ } from './terrain.js';

interface BotMemory {
  targetChickenId: string | null;
  commitTimer: number;
  decisionCooldown: number;
  stuckTimer: number;
  lastX: number;
  lastZ: number;
  escapeAngle: number;
}

const DIFFICULTY_TUNING: Record<
  BotDifficulty,
  {
    decisionInterval: number;
    sprintChance: number;
    useAbilityChance: number;
    pushChance: number;
    aimJitter: number;
  }
> = {
  beginner: { decisionInterval: 0.75, sprintChance: 0.25, useAbilityChance: 0.15, pushChance: 0.1, aimJitter: 0.35 },
  easy: { decisionInterval: 0.55, sprintChance: 0.45, useAbilityChance: 0.35, pushChance: 0.25, aimJitter: 0.22 },
  normal: { decisionInterval: 0.35, sprintChance: 0.72, useAbilityChance: 0.65, pushChance: 0.48, aimJitter: 0.1 },
  hard: { decisionInterval: 0.22, sprintChance: 0.9, useAbilityChance: 0.85, pushChance: 0.72, aimJitter: 0.04 },
  expert: { decisionInterval: 0.14, sprintChance: 1.0, useAbilityChance: 0.96, pushChance: 0.9, aimJitter: 0.0 },
};

/**
 * Fase 7: Inteligencia Artificial de Bots competitivos (Utility AI + memoria + navegación por puente).
 * Los bots generan únicamente comandos `PlayerInput` equivalentes a un jugador humano,
 * sin teletransportes ni ventajas injustas.
 */
export class BotAIController {
  private readonly memories = new Map<string, BotMemory>();

  public reset(): void {
    this.memories.clear();
  }

  private getMemory(bot: PlayerState): BotMemory {
    let mem = this.memories.get(bot.id);
    if (!mem) {
      mem = {
        targetChickenId: null,
        commitTimer: 0,
        decisionCooldown: 0,
        stuckTimer: 0,
        lastX: bot.position.x,
        lastZ: bot.position.z,
        escapeAngle: 0,
      };
      this.memories.set(bot.id, mem);
    }
    return mem;
  }

  public computeInput(
    map: FarmMapConfig,
    bot: PlayerState,
    players: readonly PlayerState[],
    chickens: readonly ChickenState[],
    items: readonly WorldItem[],
    dt: number,
    rng: () => number,
    elapsedTime = 0
  ): PlayerInput {
    const mem = this.getMemory(bot);
    const tune = DIFFICULTY_TUNING[bot.botDifficulty];
    mem.commitTimer = Math.max(0, mem.commitTimer - dt);
    mem.decisionCooldown = Math.max(0, mem.decisionCooldown - dt);

    const ownCorral = map.corrals.find((c) => c.id === bot.corralId) ?? map.corrals[0]!;
    let goalX = ownCorral.centerX;
    let goalZ = ownCorral.centerZ;
    let wantSprint = false;
    let wantJump = false;
    let wantAction = false;
    let wantAbility = false;
    let wantPush = false;

    // 1. Si lleva gallinas, priorizar regresar a su corral (o usar habilidad defensiva)
    if (bot.carriedChickens > 0) {
      goalX = ownCorral.centerX;
      goalZ = ownCorral.centerZ;
      wantSprint = rng() < tune.sprintChance;

      // Si Kuro lleva gallinas y un rival se acerca, activar invisibilidad
      if (bot.characterId === 'kuro' && bot.abilityCooldown <= 0) {
        for (const p of players) {
          if (p.id === bot.id) continue;
          if (dist2D(bot.position.x, bot.position.z, p.position.x, p.position.z) < 8.5) {
            wantAbility = rng() < tune.useAbilityChance;
            break;
          }
        }
      }
    } else {
      // 2. Evaluar Utility AI: ¿Interceptar rival con gallinas, tomar objeto o cazar mejor gallina?
      let bestRival: PlayerState | null = null;
      let bestRivalScore = 0;
      if (bot.botPersonality === 'aggressive' || bot.botPersonality === 'opportunist') {
        for (const p of players) {
          if (p.id === bot.id || p.carriedChickens <= 0 || p.invisibleTimer > 0) continue;
          const d = dist2D(bot.position.x, bot.position.z, p.position.x, p.position.z);
          if (d < 13) {
            const score = (p.carriedChickens * 4.5) / Math.max(2, d);
            if (score > bestRivalScore) {
              bestRivalScore = score;
              bestRival = p;
            }
          }
        }
      }

      // Buscar objeto útil muy cercano
      let nearbyItem: WorldItem | null = null;
      for (const item of items) {
        if (!item.active || item.kind === 'banana') continue;
        if (dist2D(bot.position.x, bot.position.z, item.x, item.z) < 6.5) {
          nearbyItem = item;
          break;
        }
      }

      // Elegir gallina objetivo con histéresis
      let targetChicken = mem.targetChickenId
        ? chickens.find(
            (c) =>
              c.id === mem.targetChickenId &&
              c.carrierId === null &&
              c.corralId === null &&
              c.pickupCooldown <= 0
          ) ?? null
        : null;

      if ((!targetChicken || mem.commitTimer <= 0) && mem.decisionCooldown <= 0) {
        mem.decisionCooldown = tune.decisionInterval;
        let bestUtility = -1;
        for (const c of chickens) {
          if (c.carrierId !== null || c.corralId !== null || c.pickupCooldown > 0) continue;
          if (c.type === 'rooster' && bot.botDifficulty !== 'expert') continue;
          const d = dist2D(bot.position.x, bot.position.z, c.position.x, c.position.z);
          const pts = CHICKEN_TYPE_CONFIGS[c.type].points;
          const utility = (pts * 3.4 + (c.type === 'golden' ? 6 : 0)) / Math.max(2.5, d);
          if (utility > bestUtility) {
            bestUtility = utility;
            targetChicken = c;
          }
        }
        mem.targetChickenId = targetChicken?.id ?? null;
        mem.commitTimer = 1.1;
      }

      if (bestRival && bestRivalScore > 0.65) {
        goalX = bestRival.position.x;
        goalZ = bestRival.position.z;
        wantSprint = true;
        if (dist2D(bot.position.x, bot.position.z, goalX, goalZ) < 3.4) {
          wantPush = rng() < tune.pushChance;
        }
      } else if (nearbyItem) {
        goalX = nearbyItem.x;
        goalZ = nearbyItem.z;
        wantSprint = true;
      } else if (targetChicken) {
        // Anticipación limitada de movimiento según dificultad
        const leadTime = bot.botDifficulty === 'expert' ? 0.3 : bot.botDifficulty === 'hard' ? 0.2 : 0.08;
        goalX = targetChicken.position.x + targetChicken.velocity.x * leadTime;
        goalZ = targetChicken.position.z + targetChicken.velocity.z * leadTime;
        const distToTarget = dist2D(bot.position.x, bot.position.z, goalX, goalZ);
        wantSprint = distToTarget > 4.0 && rng() < tune.sprintChance;
        if (distToTarget < 2.85) {
          wantAction = true;
        }

        // Uso inteligente de habilidades por personaje
        if (bot.abilityCooldown <= 0 && rng() < tune.useAbilityChance * 0.25) {
          if (bot.characterId === 'billy' && distToTarget > 3.5 && distToTarget < 9.5) {
            wantAbility = true;
          } else if (bot.characterId === 'lola' && distToTarget < 11) {
            wantAbility = true;
          } else if (bot.characterId === 'kuro' && distToTarget < 9.5) {
            wantAbility = true;
          }
        }
      }
    }

    // 3. Navegación consciente del río: si el escenario tiene río + puente y el objetivo está al otro lado, enrutar por el puente
    if (map.hasRiver !== false && map.hasBridge !== false) {
      const botRiverZ = getRiverCenterZ(map, bot.position.x);
      const goalRiverZ = getRiverCenterZ(map, goalX);
      const botSide = bot.position.z - botRiverZ;
      const goalSide = goalZ - goalRiverZ;
      if (botSide * goalSide < -6 && Math.abs(bot.position.x) > 3.2) {
        goalX = map.bridge.centerX;
        goalZ = botSide > 0 ? map.bridge.centerZ + 4.8 : map.bridge.centerZ - 4.8;
      }
    }

    // El Volcán: rodear la lava o cruzarla por un puente
    if (map.volcano) {
      ({ x: goalX, z: goalZ } = volcanoWaypoint(map, bot.position, { x: goalX, z: goalZ }));
    }

    // El Castillo: puertas de los muros, rodeo del foso y puentes que no se vayan a alzar
    if (map.castle) {
      ({ x: goalX, z: goalZ } = castleWaypoint(map, bot.position, { x: goalX, z: goalZ }, elapsedTime));
    }

    // 4. Detección de atascos y recuperación con salto + rodeo tangencial
    const progress = dist2D(bot.position.x, bot.position.z, mem.lastX, mem.lastZ);
    if (progress < 0.18) {
      mem.stuckTimer += dt;
      if (mem.stuckTimer > 0.55) {
        wantJump = true;
        mem.escapeAngle = (rng() > 0.5 ? 1 : -1) * 1.1;
        mem.stuckTimer = 0;
      }
    } else {
      mem.stuckTimer = 0;
      mem.escapeAngle *= 0.9;
      mem.lastX = bot.position.x;
      mem.lastZ = bot.position.z;
    }

    let dx = goalX - bot.position.x;
    let dz = goalZ - bot.position.z;
    const len = Math.hypot(dx, dz) || 1;
    dx /= len;
    dz /= len;

    if (Math.abs(mem.escapeAngle) > 0.05) {
      const c = Math.cos(mem.escapeAngle);
      const s = Math.sin(mem.escapeAngle);
      const nx = dx * c - dz * s;
      const nz = dx * s + dz * c;
      dx = nx;
      dz = nz;
    }

    // Último filtro: no pisar lava, una zona caliente activa ni el foso
    if (map.volcano || map.castle) {
      const unsafe = (vx: number, vz: number): boolean =>
        [1.1, 2.2].some((step) => {
          const x = bot.position.x + vx * step;
          const z = bot.position.z + vz * step;
          if (map.castle) return isMoatAt(map, x, z, elapsedTime);
          return isLavaAt(map, x, z) || isInActiveHotZone(map, x, z, elapsedTime);
        });
      if (unsafe(dx, dz)) {
        for (const turn of [0.5, -0.5, 1.0, -1.0, 1.6, -1.6, 2.4, -2.4]) {
          const nx = dx * Math.cos(turn) - dz * Math.sin(turn);
          const nz = dx * Math.sin(turn) + dz * Math.cos(turn);
          if (!unsafe(nx, nz)) {
            dx = nx;
            dz = nz;
            wantJump = false;
            break;
          }
        }
      }
    }

    // Con cameraYaw = 0: moveX = worldDirX, moveZ = worldDirZ
    return {
      moveX: clamp(dx, -1, 1),
      moveZ: clamp(dz, -1, 1),
      jump: wantJump,
      sprint: wantSprint,
      action: wantAction,
      ability: wantAbility,
      push: wantPush,
      drop: false,
      cameraYaw: 0,
    };
  }
}
