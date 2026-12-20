import { clamp } from '@chicken-heist/shared';
import type { BoxCollider, CylinderCollider, Vec3 } from '@chicken-heist/shared';
import type { FarmMapConfig } from '@chicken-heist/game-config';
import { SIMULATION_CONFIG } from '@chicken-heist/game-config';
import { sampleSurface } from './terrain.js';

export interface BodyPhysicsResult {
  grounded: boolean;
  onBridge: boolean;
  inWater: boolean;
  inCrops: boolean;
  hitWall: boolean;
}

/**
 * Resuelve colisiones de un cuerpo cilíndrico/cápsula contra:
 * 1) Terreno y puente
 * 2) Colliders de caja (incluyendo superficies superiores caminables)
 * 3) Colliders cilíndricos (incluyendo superficies superiores caminables)
 * 4) Límites de la granja
 */
export function resolveBodyCollisions(
  map: FarmMapConfig,
  pos: Vec3,
  vel: Vec3,
  radius: number,
  height: number
): BodyPhysicsResult {
  let hitWall = false;

  // Paso 1: Superficie base del terreno o puente
  const surface = sampleSurface(map, pos.x, pos.z, pos.y);
  let supportY = surface.groundY;

  // Paso 2: Resolver colisiones horizontales y plataformas caminables (2 iteraciones para evitar atascos en esquinas)
  for (let iter = 0; iter < 2; iter++) {
    for (const box of map.boxColliders) {
      const boxTop = box.y + box.halfY;
      const boxBottom = box.y - box.halfY;

      // ¿Está por encima de la caja y la parte superior es caminable?
      if (
        box.walkableTop &&
        pos.y >= boxTop - SIMULATION_CONFIG.stepHeight &&
        vel.y <= 0.1
      ) {
        const withinX = Math.abs(pos.x - box.x) <= box.halfX + radius * 0.72;
        const withinZ = Math.abs(pos.z - box.z) <= box.halfZ + radius * 0.72;
        if (withinX && withinZ) {
          if (boxTop > supportY) {
            supportY = boxTop;
          }
          continue;
        }
      }

      // Comprobar solapamiento vertical con el cuerpo
      if (pos.y + height <= boxBottom + 0.05 || pos.y >= boxTop - 0.05) {
        continue;
      }

      const pushed = resolveCircleVsAABB(pos, radius, box);
      if (pushed) hitWall = true;
    }

    for (const cyl of map.cylinderColliders) {
      const cylTop = cyl.y + cyl.halfY;
      const cylBottom = cyl.y - cyl.halfY;

      if (
        cyl.walkableTop &&
        pos.y >= cylTop - SIMULATION_CONFIG.stepHeight &&
        vel.y <= 0.1
      ) {
        const dist = Math.hypot(pos.x - cyl.x, pos.z - cyl.z);
        if (dist <= cyl.radius + radius * 0.7) {
          if (cylTop > supportY) {
            supportY = cylTop;
          }
          continue;
        }
      }

      if (pos.y + height <= cylBottom + 0.05 || pos.y >= cylTop - 0.05) {
        continue;
      }

      const pushed = resolveCircleVsCylinder(pos, radius, cyl);
      if (pushed) hitWall = true;
    }

    // Arena circular (El Volcán)
    if (map.boundsRadius !== undefined) {
      const limit = map.boundsRadius - radius;
      const r = Math.hypot(pos.x, pos.z);
      if (r > limit) {
        const nx = pos.x / r;
        const nz = pos.z / r;
        pos.x = nx * limit;
        pos.z = nz * limit;
        const outward = vel.x * nx + vel.z * nz;
        if (outward > 0) {
          vel.x -= outward * nx;
          vel.z -= outward * nz;
        }
        hitWall = true;
      }
    }

    // Límites perimetrales del escenario (soporta arenas cuadradas o alargadas como Tren / Barco)
    const limitX = (map.boundsHalfX ?? map.halfSize) - radius;
    const limitZ = (map.boundsHalfZ ?? map.halfSize) - radius;
    if (pos.x < -limitX) {
      pos.x = -limitX;
      if (vel.x < 0) vel.x = 0;
      hitWall = true;
    } else if (pos.x > limitX) {
      pos.x = limitX;
      if (vel.x > 0) vel.x = 0;
      hitWall = true;
    }
    if (pos.z < -limitZ) {
      pos.z = -limitZ;
      if (vel.z < 0) vel.z = 0;
      hitWall = true;
    } else if (pos.z > limitZ) {
      pos.z = limitZ;
      if (vel.z > 0) vel.z = 0;
      hitWall = true;
    }
  }

  // Paso 3: Contacto con el suelo / plataforma
  let grounded = false;
  if (pos.y <= supportY + 0.02 && vel.y <= 0) {
    pos.y = supportY;
    vel.y = 0;
    grounded = true;
  }

  return {
    grounded,
    onBridge: surface.onBridge && grounded,
    inWater: surface.inWater && pos.y <= map.river.waterSurfaceY + 0.15,
    inCrops: surface.inCrops,
    hitWall,
  };
}

function resolveCircleVsAABB(pos: Vec3, radius: number, box: BoxCollider): boolean {
  const minX = box.x - box.halfX;
  const maxX = box.x + box.halfX;
  const minZ = box.z - box.halfZ;
  const maxZ = box.z + box.halfZ;

  const closestX = clamp(pos.x, minX, maxX);
  const closestZ = clamp(pos.z, minZ, maxZ);

  const dx = pos.x - closestX;
  const dz = pos.z - closestZ;
  const distSq = dx * dx + dz * dz;

  if (distSq >= radius * radius) {
    return false;
  }

  if (distSq > 1e-8) {
    const dist = Math.sqrt(distSq);
    const pen = radius - dist;
    pos.x += (dx / dist) * pen;
    pos.z += (dz / dist) * pen;
    return true;
  }

  // Centro del círculo dentro de la caja: empujar por el eje de menor penetración
  const penLeft = Math.abs(pos.x - minX);
  const penRight = Math.abs(maxX - pos.x);
  const penNorth = Math.abs(pos.z - minZ);
  const penSouth = Math.abs(maxZ - pos.z);
  const minPen = Math.min(penLeft, penRight, penNorth, penSouth);

  if (minPen === penLeft) pos.x = minX - radius;
  else if (minPen === penRight) pos.x = maxX + radius;
  else if (minPen === penNorth) pos.z = minZ - radius;
  else pos.z = maxZ + radius;

  return true;
}

function resolveCircleVsCylinder(pos: Vec3, radius: number, cyl: CylinderCollider): boolean {
  const dx = pos.x - cyl.x;
  const dz = pos.z - cyl.z;
  const minDist = radius + cyl.radius;
  const distSq = dx * dx + dz * dz;

  if (distSq >= minDist * minDist) {
    return false;
  }

  if (distSq > 1e-8) {
    const dist = Math.sqrt(distSq);
    const pen = minDist - dist;
    pos.x += (dx / dist) * pen;
    pos.z += (dz / dist) * pen;
    return true;
  }

  pos.x += minDist;
  return true;
}
