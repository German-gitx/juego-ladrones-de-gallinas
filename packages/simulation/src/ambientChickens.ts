import { isLavaAt, lavaEscapePoint } from './volcano.js';
import { castleSafeWanderPoint, isInMoatRing, moatEscapePoint } from './castle.js';
import { sampleSurface } from './terrain.js';
import { clamp, copyVec3, dampAngle, dist2D } from '@chicken-heist/shared';
import type {
  ChickenPersonality,
  ChickenPersonalityProfile,
  ChickenState,
  ChickenType,
  PlayerState,
} from '@chicken-heist/shared';
import { CHICKEN_TYPE_CONFIGS, type FarmMapConfig } from '@chicken-heist/game-config';
import { resolveBodyCollisions } from './physics.js';
import { getRiverCenterZ, getRiverHalfWidth } from './terrain.js';

const CHICKEN_RADIUS = 0.34;
const CHICKEN_HEIGHT = 0.65;

const PROFILES: readonly ChickenPersonalityProfile[] = [
  'nervous',
  'curious',
  'clueless',
  'smart',
  'aggressive',
  'social',
  'mischievous',
  'lazy',
];

export function createChickenPersonality(
  type: ChickenType,
  rng: () => number
): ChickenPersonality {
  let profile: ChickenPersonalityProfile =
    PROFILES[Math.floor(rng() * PROFILES.length)] ?? 'curious';
  if (type === 'rooster' || type === 'aggressive') profile = 'aggressive';
  else if (type === 'golden') profile = 'smart';
  else if (type === 'sprinter') profile = 'nervous';
  else if (type === 'chick') profile = 'social';

  const jitter = () => (rng() - 0.5) * 0.16;
  return {
    profile,
    bravery: clamp((profile === 'aggressive' ? 0.9 : profile === 'nervous' ? 0.15 : 0.45) + jitter(), 0.05, 1),
    nervousness: clamp((profile === 'nervous' ? 0.9 : profile === 'lazy' ? 0.25 : 0.55) + jitter(), 0.1, 1),
    speedMult: clamp((profile === 'lazy' ? 0.88 : profile === 'smart' ? 1.08 : 1.0) + jitter() * 0.5, 0.8, 1.18),
    curiosity: clamp((profile === 'curious' ? 0.9 : 0.45) + jitter(), 0.1, 1),
    sociability: clamp((profile === 'social' ? 0.92 : 0.45) + jitter(), 0.1, 1),
    aggressiveness: clamp((profile === 'aggressive' ? 0.95 : 0.1) + jitter(), 0, 1),
    reactionTime: clamp((profile === 'clueless' ? 0.45 : profile === 'smart' ? 0.12 : 0.24) + jitter() * 0.3, 0.08, 0.6),
  };
}

function isLineBlockedByBarn(map: FarmMapConfig, ax: number, az: number, bx: number, bz: number): boolean {
  const barn = map.barn;
  const minX = barn.x - barn.widthX * 0.5;
  const maxX = barn.x + barn.widthX * 0.5;
  const minZ = barn.z - barn.depthZ * 0.5;
  const maxZ = barn.z + barn.depthZ * 0.5;
  const mx = (ax + bx) * 0.5;
  const mz = (az + bz) * 0.5;
  return mx >= minX && mx <= maxX && mz >= minZ && mz <= maxZ;
}

/**
 * Fase 3: Inteligencia artificial completa de las gallinas:
 * - Percepción visual/auditiva (detecta jugadores corriendo a mayor distancia, respeta invisibilidad).
 * - Steering behaviors (Flee/Evade multi-amenaza, Separation, Cohesion, Wander, Obstacle Avoidance).
 * - Personalidades individuales, recuperación de atascos, Gallo Bravo territorial y Pollito seguidor.
 * - Reacción a habilidades (maíz de Lola, imán de gallinas).
 */
export function stepAmbientChickens(
  map: FarmMapConfig,
  chickens: ChickenState[],
  players: readonly PlayerState[],
  dt: number,
  rng: () => number,
  onRoosterBump?: (rooster: ChickenState, player: PlayerState) => void
): void {
  for (const chicken of chickens) {
    if (chicken.pickupCooldown > 0) {
      chicken.pickupCooldown = Math.max(0, chicken.pickupCooldown - dt);
    }
    if (chicken.chargeCooldown > 0) {
      chicken.chargeCooldown = Math.max(0, chicken.chargeCooldown - dt);
    }

    // Gallinas cargadas en brazos las posiciona SimulationWorld
    if (chicken.carrierId !== null || chicken.aiState === 'carried') {
      chicken.wingFlapPhase += dt * 18;
      continue;
    }

    copyVec3(chicken.prevPosition, chicken.position);
    chicken.prevYaw = chicken.yaw;

    const cfg = CHICKEN_TYPE_CONFIGS[chicken.type];
    const pers = chicken.personality;

    // Gallinas entregadas en un corral pasean tranquilamente dentro de él
    if (chicken.corralId !== null || chicken.aiState === 'penned') {
      const corral = map.corrals.find((c) => c.id === chicken.corralId);
      chicken.stateTimer -= dt;
      if (chicken.stateTimer <= 0 && corral) {
        chicken.stateTimer = 1.4 + rng() * 2.0;
        chicken.targetX = corral.centerX + (rng() * 2 - 1) * (corral.halfX - 1.6);
        chicken.targetZ = corral.centerZ + (rng() * 2 - 1) * (corral.halfZ - 1.6);
      }
      const dx = chicken.targetX - chicken.position.x;
      const dz = chicken.targetZ - chicken.position.z;
      const d = Math.hypot(dx, dz);
      const vx = d > 0.45 ? (dx / d) * (cfg.baseSpeed * 0.65) : 0;
      const vz = d > 0.45 ? (dz / d) * (cfg.baseSpeed * 0.65) : 0;
      chicken.velocity.x += (vx - chicken.velocity.x) * Math.min(1, 6 * dt);
      chicken.velocity.z += (vz - chicken.velocity.z) * Math.min(1, 6 * dt);
      chicken.velocity.y -= 24 * dt;
      chicken.position.x += chicken.velocity.x * dt;
      chicken.position.y += chicken.velocity.y * dt;
      chicken.position.z += chicken.velocity.z * dt;
      resolveBodyCollisions(
        map,
        chicken.position,
        chicken.velocity,
        CHICKEN_RADIUS * cfg.scale,
        CHICKEN_HEIGHT * cfg.scale
      );
      chicken.wingFlapPhase += dt * 4;
      const sp = Math.hypot(chicken.velocity.x, chicken.velocity.z);
      if (sp > 0.2) chicken.stepPhase += dt * sp * 3.0;
      continue;
    }

    // -----------------------------------------------------------------------
    // 1. PERCEPCIÓN DE AMENAZAS, SEÑUELOS (MAÍZ DE LOLA) E IMÁN
    // -----------------------------------------------------------------------
    let nearestThreat: PlayerState | null = null;
    let nearestThreatDist = Infinity;
    let fleeVecX = 0;
    let fleeVecZ = 0;
    let activeLureX: number | null = null;
    let activeLureZ: number | null = null;

    for (const p of players) {
      // Señuelo de maíz de Lola atrae gallinas dentro de 13m
      if (p.lureTimer > 0) {
        const ld = dist2D(chicken.position.x, chicken.position.z, p.lureX, p.lureZ);
        if (ld < 13.5) {
          activeLureX = p.lureX;
          activeLureZ = p.lureZ;
        }
      }
      // Objeto Imán de gallinas atrae suavemente hacia el jugador
      if (p.magnetTimer > 0) {
        const md = dist2D(chicken.position.x, chicken.position.z, p.position.x, p.position.z);
        if (md < 12.0) {
          activeLureX = p.position.x;
          activeLureZ = p.position.z;
        }
      }

      const d = dist2D(chicken.position.x, chicken.position.z, p.position.x, p.position.z);
      // Kuro invisible solo es detectado por proximidad extrema; Don Clodomiro disfrazado no asusta gallinas
      if (p.invisibleTimer > 0 && d > 2.2) continue;
      if (p.disguiseTimer > 0) continue;

      const pSpeed = Math.hypot(p.velocity.x, p.velocity.z);
      const auditoryBonus = pSpeed > 8.5 ? 2.8 : 0;
      const detectRadius = (6.2 + pers.nervousness * 2.8 + auditoryBonus) * (chicken.type === 'golden' ? 1.25 : 1.0);

      if (d < detectRadius) {
        const blocked = isLineBlockedByBarn(
          map,
          chicken.position.x,
          chicken.position.z,
          p.position.x,
          p.position.z
        );
        if (blocked && pSpeed < 8.5) continue;

        if (d < nearestThreatDist) {
          nearestThreatDist = d;
          nearestThreat = p;
        }
        const weight = 1 / Math.max(1.2, d);
        fleeVecX += ((chicken.position.x - p.position.x) / Math.max(0.1, d)) * weight;
        fleeVecZ += ((chicken.position.z - p.position.z) / Math.max(0.1, d)) * weight;
      }
    }

    if (nearestThreat) {
      chicken.fearLevel = clamp(chicken.fearLevel + dt * (1.8 + pers.nervousness), 0, 1);
      chicken.threatMemoryTimer = 1.6;
      chicken.lastThreatX = nearestThreat.position.x;
      chicken.lastThreatZ = nearestThreat.position.z;
    } else {
      chicken.fearLevel = Math.max(0, chicken.fearLevel - dt * 0.45);
      if (chicken.threatMemoryTimer > 0) {
        chicken.threatMemoryTimer = Math.max(0, chicken.threatMemoryTimer - dt);
      }
    }

    // -----------------------------------------------------------------------
    // 2. MÁQUINA DE ESTADOS DE LA GALLINA
    // -----------------------------------------------------------------------
    chicken.stateTimer -= dt;
    let desiredVx = 0;
    let desiredVz = 0;

    // Gallo bravo territorial embiste a jugadores cercanos!
    if (
      chicken.type === 'rooster' &&
      nearestThreat &&
      nearestThreatDist < 7.8 &&
      chicken.chargeCooldown <= 0
    ) {
      chicken.aiState = 'aggressive';
      const dx = nearestThreat.position.x - chicken.position.x;
      const dz = nearestThreat.position.z - chicken.position.z;
      const len = Math.hypot(dx, dz) || 1;
      desiredVx = (dx / len) * (cfg.fleeSpeed * 1.05);
      desiredVz = (dz / len) * (cfg.fleeSpeed * 1.05);
      chicken.wingFlapPhase += dt * 20;

      if (nearestThreatDist < 1.35) {
        chicken.chargeCooldown = 2.6;
        onRoosterBump?.(chicken, nearestThreat);
      }
    } else if (activeLureX !== null && activeLureZ !== null && nearestThreatDist > 2.4) {
      // Atraída por el maíz de Lola o el imán
      chicken.aiState = 'curious';
      const dx = activeLureX - chicken.position.x;
      const dz = activeLureZ - chicken.position.z;
      const d = Math.hypot(dx, dz) || 1;
      desiredVx = (dx / d) * (cfg.baseSpeed * 1.45);
      desiredVz = (dz / d) * (cfg.baseSpeed * 1.45);
      chicken.wingFlapPhase += dt * 10;
    } else if (nearestThreat && nearestThreatDist < 6.4 + pers.nervousness * 2.2) {
      // Huida / Pánico multi-amenaza con evitación de esquinas
      chicken.aiState = nearestThreatDist < 3.6 ? 'panic' : 'flee';
      chicken.stateTimer = 0.65;
      const flen = Math.hypot(fleeVecX, fleeVecZ) || 1;
      let dirX = fleeVecX / flen;
      let dirZ = fleeVecZ / flen;

      // Evitar acorralarse contra los bordes del mapa: girar suavemente hacia el centro
      const margin = map.halfSize - 5.5;
      if (Math.abs(chicken.position.x) > margin || Math.abs(chicken.position.z) > margin) {
        const toCenterX = -chicken.position.x;
        const toCenterZ = -chicken.position.z;
        const cl = Math.hypot(toCenterX, toCenterZ) || 1;
        dirX = dirX * 0.55 + (toCenterX / cl) * 0.65;
        dirZ = dirZ * 0.55 + (toCenterZ / cl) * 0.65;
        const nl = Math.hypot(dirX, dirZ) || 1;
        dirX /= nl;
        dirZ /= nl;
      }

      const fleeSpeed =
        cfg.fleeSpeed * pers.speedMult * (chicken.aiState === 'panic' ? 1.12 : 1.0);
      desiredVx = dirX * fleeSpeed;
      desiredVz = dirZ * fleeSpeed;
      chicken.wingFlapPhase += dt * 24;
    } else if (chicken.type === 'chick' && chicken.motherId) {
      // Pollito sigue a su madre (y entra en pánico si la capturaron)
      const mother = chickens.find((c) => c.id === chicken.motherId);
      if (mother && mother.carrierId === null && mother.corralId === null) {
        const dx = mother.position.x - chicken.position.x;
        const dz = mother.position.z - chicken.position.z;
        const d = Math.hypot(dx, dz);
        if (d > 2.0) {
          chicken.aiState = 'wander';
          desiredVx = (dx / d) * (cfg.baseSpeed * 1.25);
          desiredVz = (dz / d) * (cfg.baseSpeed * 1.25);
        } else {
          chicken.aiState = 'peck';
        }
      } else {
        chicken.aiState = 'panic';
        const a = chicken.wingFlapPhase * 0.35;
        desiredVx = Math.cos(a) * cfg.baseSpeed * 1.3;
        desiredVz = Math.sin(a) * cfg.baseSpeed * 1.3;
      }
      chicken.wingFlapPhase += dt * 12;
    } else if (nearestThreat && nearestThreatDist < 9.5) {
      chicken.aiState = 'alert';
      const lookYaw = Math.atan2(
        nearestThreat.position.x - chicken.position.x,
        nearestThreat.position.z - chicken.position.z
      );
      chicken.yaw = dampAngle(chicken.yaw, lookYaw, 9, dt);
      chicken.wingFlapPhase += dt * 9;
    } else {
      // Comportamientos autónomos tranquilos (picotear, reposo, explorar, esconderse en cultivos)
      if (chicken.stateTimer <= 0) {
        const roll = rng();
        if (roll < 0.32) {
          chicken.aiState = 'peck';
          chicken.stateTimer = 1.4 + rng() * 1.8;
        } else if (roll < 0.46) {
          chicken.aiState = 'idle';
          chicken.stateTimer = 1.0 + rng() * 1.4;
        } else if (roll < 0.6 && map.crops.length > 0 && pers.nervousness > 0.5) {
          chicken.aiState = 'hide';
          chicken.stateTimer = 3.0 + rng() * 2.0;
          const crop = map.crops[Math.floor(rng() * map.crops.length)]!;
          chicken.targetX = crop.x + (rng() * 2 - 1) * (crop.halfX * 0.7);
          chicken.targetZ = crop.z + (rng() * 2 - 1) * (crop.halfZ * 0.7);
        } else {
          chicken.aiState = 'wander';
          chicken.stateTimer = 2.4 + rng() * 2.8;
          const angle = rng() * Math.PI * 2;
          const radius = 4.0 + rng() * 10.5;
          const boundX = (map.boundsHalfX ?? map.halfSize) - 4;
          const boundZ = (map.boundsHalfZ ?? map.halfSize) - 4;
          let tx = clamp(chicken.position.x + Math.cos(angle) * radius, -boundX, boundX);
          let tz = clamp(chicken.position.z + Math.sin(angle) * radius, -boundZ, boundZ);
          if (map.hasRiver !== false && map.hasBridge !== false) {
            const riverZ = getRiverCenterZ(map, tx);
            const hw = getRiverHalfWidth(map, tx);
            if (Math.abs(tz - riverZ) < hw + 1.8) {
              // Cruzar por el puente central si quiere ir al otro lado
              tx = (rng() - 0.5) * 3.5;
              tz = chicken.position.z >= 0 ? -9 : 9;
            }
          }
          if (isLavaAt(map, tx, tz)) {
            ({ x: tx, z: tz } = lavaEscapePoint(map, tx, tz));
          }
          if (map.castle) {
            ({ x: tx, z: tz } = castleSafeWanderPoint(map, chicken.position, { x: tx, z: tz }));
          }
          chicken.targetX = tx;
          chicken.targetZ = tz;
        }
      }

      if (chicken.aiState === 'wander' || chicken.aiState === 'hide' || chicken.aiState === 'explore') {
        const dx = chicken.targetX - chicken.position.x;
        const dz = chicken.targetZ - chicken.position.z;
        const d = Math.hypot(dx, dz);
        if (d > 0.55) {
          desiredVx = (dx / d) * cfg.baseSpeed * pers.speedMult;
          desiredVz = (dz / d) * cfg.baseSpeed * pers.speedMult;
        } else {
          chicken.aiState = 'peck';
          chicken.stateTimer = 1.5;
        }
        chicken.wingFlapPhase += dt * 6;
      } else {
        chicken.wingFlapPhase += dt * 3;
      }
    }

    // -----------------------------------------------------------------------
    // 3. STEERING: SEPARACIÓN Y COHESIÓN ENTRE GALLINAS
    // -----------------------------------------------------------------------
    let sepX = 0;
    let sepZ = 0;
    let cohX = 0;
    let cohZ = 0;
    let neighbors = 0;
    for (const other of chickens) {
      if (other.id === chicken.id || other.carrierId !== null || other.corralId !== null) continue;
      const dx = chicken.position.x - other.position.x;
      const dz = chicken.position.z - other.position.z;
      const d = Math.hypot(dx, dz);
      if (d > 0.01 && d < 2.2) {
        sepX += (dx / d) * ((2.2 - d) / 2.2);
        sepZ += (dz / d) * ((2.2 - d) / 2.2);
      } else if (d < 6.5 && pers.sociability > 0.65 && chicken.aiState === 'wander') {
        cohX += other.position.x;
        cohZ += other.position.z;
        neighbors += 1;
      }
    }
    desiredVx += sepX * 2.8;
    desiredVz += sepZ * 2.8;
    if (neighbors > 0) {
      const cx = cohX / neighbors - chicken.position.x;
      const cz = cohZ / neighbors - chicken.position.z;
      const cl = Math.hypot(cx, cz) || 1;
      desiredVx += (cx / cl) * 0.7;
      desiredVz += (cz / cl) * 0.7;
    }

    // El Volcán: ante la lava, la gallina se escabulle por la orilla
    if (map.volcano && isLavaAt(map, chicken.position.x + desiredVx * 0.45, chicken.position.z + desiredVz * 0.45)) {
      const tx = -desiredVz;
      const tz = desiredVx;
      const side = isLavaAt(map, chicken.position.x + tx * 0.45, chicken.position.z + tz * 0.45) ? -1 : 1;
      desiredVx = tx * side;
      desiredVz = tz * side;
    }

    // El Castillo: ante el foso, la gallina se escabulle por la orilla
    if (
      map.castle &&
      isInMoatRing(map, chicken.position.x + desiredVx * 0.45, chicken.position.z + desiredVz * 0.45) &&
      !isInMoatRing(map, chicken.position.x, chicken.position.z)
    ) {
      const tx = -desiredVz;
      const tz = desiredVx;
      const side = isInMoatRing(map, chicken.position.x + tx * 0.45, chicken.position.z + tz * 0.45) ? -1 : 1;
      desiredVx = tx * side;
      desiredVz = tz * side;
    }

    // Integrar física de la gallina
    const accel = chicken.aiState === 'flee' || chicken.aiState === 'panic' ? 15 : 8.5;
    chicken.velocity.x += (desiredVx - chicken.velocity.x) * Math.min(1, accel * dt);
    chicken.velocity.z += (desiredVz - chicken.velocity.z) * Math.min(1, accel * dt);
    chicken.velocity.y -= 24 * dt;

    chicken.position.x += chicken.velocity.x * dt;
    chicken.position.y += chicken.velocity.y * dt;
    chicken.position.z += chicken.velocity.z * dt;

    const col = resolveBodyCollisions(
      map,
      chicken.position,
      chicken.velocity,
      CHICKEN_RADIUS * cfg.scale,
      CHICKEN_HEIGHT * cfg.scale
    );

    // Si aun así cae (empujón o lanzamiento), aletea de vuelta a tierra firme
    if (chicken.position.y < -0.15 && isLavaAt(map, chicken.position.x, chicken.position.z)) {
      const safe = lavaEscapePoint(map, chicken.position.x, chicken.position.z);
      chicken.position.x = safe.x;
      chicken.position.z = safe.z;
      chicken.position.y = sampleSurface(map, safe.x, safe.z, 2).groundY + 0.6;
      chicken.velocity.x = 0;
      chicken.velocity.z = 0;
      chicken.velocity.y = 3;
    }
    if (map.castle && chicken.position.y < -0.15 && isInMoatRing(map, chicken.position.x, chicken.position.z)) {
      const safe = moatEscapePoint(map, chicken.position.x, chicken.position.z);
      chicken.position.x = safe.x;
      chicken.position.z = safe.z;
      chicken.position.y = sampleSurface(map, safe.x, safe.z, 2).groundY + 0.6;
      chicken.velocity.x = 0;
      chicken.velocity.z = 0;
      chicken.velocity.y = 3;
    }

    // Detección de atascos y replanificación automática
    const moved = dist2D(chicken.position.x, chicken.position.z, chicken.lastProgressX, chicken.lastProgressZ);
    if (
      (chicken.aiState === 'wander' || chicken.aiState === 'flee' || chicken.aiState === 'panic') &&
      moved < 0.25
    ) {
      chicken.stuckTimer += dt;
      if (chicken.stuckTimer > 0.65 || col.hitWall) {
        chicken.stuckTimer = 0;
        chicken.stateTimer = 0;
        // Pequeño salto de recuperación sobre obstáculos bajos
        if (chicken.velocity.y === 0 && rng() < 0.45) {
          chicken.velocity.y = 5.5;
        }
      }
    } else {
      chicken.stuckTimer = 0;
      chicken.lastProgressX = chicken.position.x;
      chicken.lastProgressZ = chicken.position.z;
    }

    const horizSpeed = Math.hypot(chicken.velocity.x, chicken.velocity.z);
    if (horizSpeed > 0.25) {
      const targetYaw = Math.atan2(chicken.velocity.x, chicken.velocity.z);
      chicken.yaw = dampAngle(chicken.yaw, targetYaw, 12, dt);
      chicken.stepPhase += dt * horizSpeed * 3.2;
    }
  }
}
