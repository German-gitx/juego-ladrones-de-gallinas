/**
 * Geometría y peligros de El Volcán. Todo son funciones puras de (mapa, posición,
 * tiempo de partida): así servidor, cliente y render coinciden sin sincronizar nada.
 */
import { createSeededRng } from '@chicken-heist/shared';
import type { FarmMapConfig } from '@chicken-heist/game-config';

export interface Point2D {
  x: number;
  z: number;
}

export type HazardPhase = 'idle' | 'warn' | 'active';

export const GEYSER_PERIOD_SEC = 7;
export const GEYSER_WARN_SEC = 1.2;
export const GEYSER_ACTIVE_SEC = 0.8;

export const HOT_ZONE_PERIOD_SEC = 12;
export const HOT_ZONE_WARN_SEC = 2.5;
export const HOT_ZONE_ACTIVE_SEC = 4;
export const HOT_ZONE_RADIUS = 4;

/** Ángulo del puente más cercano a la dirección (x, z). */
function nearestBridgeAngle(map: FarmMapConfig, x: number, z: number): number {
  const angle = Math.atan2(z, x);
  let best = 0;
  let bestDiff = Infinity;
  for (const b of map.volcano!.bridgeAngles) {
    const diff = Math.abs(Math.atan2(Math.sin(angle - b), Math.cos(angle - b)));
    if (diff < bestDiff) {
      bestDiff = diff;
      best = b;
    }
  }
  return best;
}

/** Distancia lateral al eje de un puente; Infinity si el punto está del lado opuesto. */
function bridgeOffset(angle: number, x: number, z: number): number {
  const along = x * Math.cos(angle) + z * Math.sin(angle);
  if (along <= 0) return Infinity;
  return Math.abs(-x * Math.sin(angle) + z * Math.cos(angle));
}

export function isOnVolcanoBridge(map: FarmMapConfig, x: number, z: number): boolean {
  const v = map.volcano;
  if (!v) return false;
  const r = Math.hypot(x, z);
  if (r <= v.innerRadius || r >= v.outerRadius) return false;
  return v.bridgeAngles.some((a) => bridgeOffset(a, x, z) <= v.bridgeHalfWidth);
}

export function isLavaAt(map: FarmMapConfig, x: number, z: number): boolean {
  const v = map.volcano;
  if (!v) return false;
  const r = Math.hypot(x, z);
  return r > v.innerRadius && r < v.outerRadius && !isOnVolcanoBridge(map, x, z);
}

/** Altura del suelo: isla elevada, puentes en rampa, lago de lava hundido y anillo exterior. */
export function sampleVolcanoY(map: FarmMapConfig, x: number, z: number): number {
  const v = map.volcano!;
  const r = Math.hypot(x, z);
  if (r <= v.innerRadius) return v.islandHeight;
  if (r >= v.outerRadius) return 0;
  if (!isOnVolcanoBridge(map, x, z)) return v.lavaY;
  return v.islandHeight * ((v.outerRadius - r) / (v.outerRadius - v.innerRadius));
}

export function geyserPhase(index: number, elapsedSec: number): HazardPhase {
  const t = (elapsedSec + index * 1.45) % GEYSER_PERIOD_SEC;
  const warnStart = GEYSER_PERIOD_SEC - GEYSER_WARN_SEC - GEYSER_ACTIVE_SEC;
  if (t < warnStart) return 'idle';
  return t < GEYSER_PERIOD_SEC - GEYSER_ACTIVE_SEC ? 'warn' : 'active';
}

export interface HotZone extends Point2D {
  readonly radius: number;
  readonly phase: HazardPhase;
}

/** Zona caliente anunciada: aparece en el anillo exterior, lejos de los corrales. */
export function hotZoneAt(map: FarmMapConfig, elapsedSec: number): HotZone | null {
  const v = map.volcano;
  if (!v) return null;
  const cycle = Math.floor(elapsedSec / HOT_ZONE_PERIOD_SEC);
  const t = elapsedSec - cycle * HOT_ZONE_PERIOD_SEC;
  // Empieza a mitad de cada ciclo para que la partida arranque tranquila
  const start = HOT_ZONE_PERIOD_SEC - HOT_ZONE_WARN_SEC - HOT_ZONE_ACTIVE_SEC;
  if (t < start) return null;

  const rng = createSeededRng(v.hazardSeed + cycle * 977 + 13);
  const minR = v.outerRadius + HOT_ZONE_RADIUS;
  const maxR = map.halfSize - HOT_ZONE_RADIUS;
  for (let attempt = 0; attempt < 16; attempt++) {
    const angle = rng() * Math.PI * 2;
    const r = minR + rng() * Math.max(0, maxR - minR);
    const x = Math.cos(angle) * r;
    const z = Math.sin(angle) * r;
    const nearBase = map.corrals.some(
      (c) =>
        Math.hypot(x - c.centerX, z - c.centerZ) < HOT_ZONE_RADIUS + 6 ||
        Math.hypot(x - c.spawnX, z - c.spawnZ) < HOT_ZONE_RADIUS + 1
    );
    if (!nearBase) {
      return { x, z, radius: HOT_ZONE_RADIUS, phase: t < start + HOT_ZONE_WARN_SEC ? 'warn' : 'active' };
    }
  }
  return null;
}

export function isInActiveHotZone(map: FarmMapConfig, x: number, z: number, elapsedSec: number): boolean {
  const zone = hotZoneAt(map, elapsedSec);
  return zone?.phase === 'active' && Math.hypot(x - zone.x, z - zone.z) <= zone.radius;
}

/** Punto seguro más cercano al que rebotar desde la lava (isla o anillo exterior). */
export function lavaEscapePoint(map: FarmMapConfig, x: number, z: number): Point2D {
  const v = map.volcano!;
  const r = Math.hypot(x, z);
  const angle = Math.atan2(z, x);
  const target = r < (v.innerRadius + v.outerRadius) / 2 ? v.innerRadius - 1.4 : v.outerRadius + 1.6;
  return { x: Math.cos(angle) * target, z: Math.sin(angle) * target };
}

function segmentDistanceToCenter(a: Point2D, b: Point2D): number {
  const dx = b.x - a.x;
  const dz = b.z - a.z;
  const len2 = dx * dx + dz * dz;
  const t = len2 > 0 ? Math.max(0, Math.min(1, -(a.x * dx + a.z * dz) / len2)) : 0;
  return Math.hypot(a.x + dx * t, a.z + dz * t);
}

/** Siguiente punto de ruta para un bot: rodea el lago de lava o lo cruza por un puente. */
export function volcanoWaypoint(map: FarmMapConfig, from: Point2D, goal: Point2D): Point2D {
  const v = map.volcano!;
  const fromR = Math.hypot(from.x, from.z);
  const goalR = Math.hypot(goal.x, goal.z);
  const at = (angle: number, r: number): Point2D => ({ x: Math.cos(angle) * r, z: Math.sin(angle) * r });
  const along = (angle: number): number => from.x * Math.cos(angle) + from.z * Math.sin(angle);
  const exitR = v.outerRadius + 2.5;

  /** Ruta por el anillo exterior sin cortar por la lava. */
  const around = (target: Point2D): Point2D => {
    if (segmentDistanceToCenter(from, target) > v.outerRadius + 1) return target;
    const a = Math.atan2(from.z, from.x);
    const b = Math.atan2(target.z, target.x);
    const diff = Math.atan2(Math.sin(b - a), Math.cos(b - a));
    return at(a + Math.sign(diff || 1) * Math.min(0.45, Math.abs(diff)), v.outerRadius + 4);
  };

  if (fromR >= v.outerRadius) {
    if (goalR >= v.outerRadius) return around(goal);
    const bridge = nearestBridgeAngle(map, from.x, from.z);
    const aligned = bridgeOffset(bridge, from.x, from.z) < v.bridgeHalfWidth * 0.55;
    if (aligned && fromR < exitR + 1.5) return at(bridge, Math.max(0, along(bridge) - 3));
    return around(at(bridge, exitR));
  }

  if (fromR <= v.innerRadius) {
    if (goalR <= v.innerRadius) return goal;
    const bridge = nearestBridgeAngle(map, goal.x, goal.z);
    const aligned = bridgeOffset(bridge, from.x, from.z) < v.bridgeHalfWidth * 0.55;
    return aligned ? at(bridge, exitR) : at(bridge, v.innerRadius - 1.5);
  }

  // Sobre un puente: seguir el eje hacia el lado del objetivo
  const bridge = nearestBridgeAngle(map, from.x, from.z);
  const outward = goalR >= v.outerRadius;
  return at(bridge, Math.max(0, along(bridge) + (outward ? 3.5 : -3.5)));
}
