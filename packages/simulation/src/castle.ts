/**
 * Geometría y peligros del Castillo Encantado. Todo son funciones puras de (mapa, posición,
 * tiempo de partida): así servidor, cliente y render coinciden sin sincronizar nada.
 * Contiene el terreno del patio y el foso, los puentes levadizos y la niebla fantasmal.
 */
import type { FarmMapConfig } from '@chicken-heist/game-config';
import type { HazardPhase, Point2D } from './volcano.js';

/** Distancia de Chebyshev al centro: el foso y el salón del trono son cuadrados. */
function squareRadius(x: number, z: number): number {
  return Math.max(Math.abs(x), Math.abs(z));
}

/** ¿Cae el punto sobre el anillo cuadrado del foso (incluidos sus puentes)? */
export function isInMoatRing(map: FarmMapConfig, x: number, z: number): boolean {
  const c = map.castle;
  if (!c) return false;
  const r = squareRadius(x, z);
  return r > c.moatInnerHalf && r < c.moatOuterHalf;
}

/**
 * ¿Está el punto sobre un puente (bajado)? Los puentes siguen los cuatro ejes, así que basta
 * con que la coordenada menor quede dentro del ancho del puente.
 */
export function isOnCastleBridge(map: FarmMapConfig, x: number, z: number): boolean {
  const c = map.castle;
  if (!c || !isInMoatRing(map, x, z)) return false;
  return Math.min(Math.abs(x), Math.abs(z)) <= c.bridgeHalfWidth;
}

/** Altura del suelo: patio y salón del trono a nivel 0, foso hundido y puentes a nivel 0. */
export function sampleCastleY(map: FarmMapConfig, x: number, z: number): number {
  const c = map.castle!;
  if (!isInMoatRing(map, x, z)) return 0;
  return isOnCastleBridge(map, x, z) ? 0 : c.moatY;
}

// --- Puentes levadizos --------------------------------------------------------

export const DRAWBRIDGE_PERIOD_SEC = 14;
export const DRAWBRIDGE_WARN_SEC = 2;
export const DRAWBRIDGE_UP_SEC = 4;
/** Desfase entre puentes consecutivos: se alzan por turnos, nunca los cuatro a la vez. */
export const DRAWBRIDGE_OFFSET_SEC = 3.5;

/**
 * Fase del puente `index` (orden de `castle.bridgeAxes`): reposo, aviso con cadenas y luz roja,
 * y alzado. Un puente en aviso todavía se puede cruzar; alzado deja el foso al descubierto.
 */
export function drawbridgePhase(index: number, elapsedSec: number): HazardPhase {
  const t = (elapsedSec + index * DRAWBRIDGE_OFFSET_SEC) % DRAWBRIDGE_PERIOD_SEC;
  const warnStart = DRAWBRIDGE_PERIOD_SEC - DRAWBRIDGE_WARN_SEC - DRAWBRIDGE_UP_SEC;
  if (t < warnStart) return 'idle';
  return t < DRAWBRIDGE_PERIOD_SEC - DRAWBRIDGE_UP_SEC ? 'warn' : 'active';
}

/** Índice del puente (en `castle.bridgeAxes`) sobre el que está el punto, o null si no está sobre ninguno. */
export function drawbridgeIndexAt(map: FarmMapConfig, x: number, z: number): number | null {
  const c = map.castle;
  if (!c || !isOnCastleBridge(map, x, z)) return null;
  const axis = Math.abs(x) >= Math.abs(z) ? (x >= 0 ? 'x+' : 'x-') : z >= 0 ? 'z+' : 'z-';
  const index = c.bridgeAxes.indexOf(axis);
  return index >= 0 ? index : null;
}

/** ¿Es el punto parte de un puente que está alzado en este instante? */
export function isOnRaisedDrawbridge(map: FarmMapConfig, x: number, z: number, elapsedSec: number): boolean {
  const index = drawbridgeIndexAt(map, x, z);
  return index !== null && drawbridgePhase(index, elapsedSec) === 'active';
}

/** Foso encantado: el anillo de agua, incluidos los puentes mientras están alzados. */
export function isMoatAt(map: FarmMapConfig, x: number, z: number, elapsedSec: number): boolean {
  if (!isInMoatRing(map, x, z)) return false;
  return !isOnCastleBridge(map, x, z) || isOnRaisedDrawbridge(map, x, z, elapsedSec);
}

/** Punto seguro más cercano al que devolver a quien cae al foso: el salón del trono o la plaza. */
export function moatEscapePoint(map: FarmMapConfig, x: number, z: number): Point2D {
  const c = map.castle!;
  const r = squareRadius(x, z);
  if (r < 1e-6) return { x: 0, z: 0 };
  const target = r < (c.moatInnerHalf + c.moatOuterHalf) / 2 ? c.moatInnerHalf - 1.4 : c.moatOuterHalf + 1.6;
  const scale = target / r;
  return { x: x * scale, z: z * scale };
}

// --- Niebla fantasmal ---------------------------------------------------------

export const FOG_PERIOD_SEC = 60;
export const FOG_WARN_SEC = 3;
export const FOG_ACTIVE_SEC = 15;

/** Evento del escenario: aviso con campanadas y después niebla espesa. La primera llega a los 30 s. */
export function fogPhase(elapsedSec: number): HazardPhase {
  const t = elapsedSec % FOG_PERIOD_SEC;
  const warnStart = FOG_PERIOD_SEC / 2 - FOG_WARN_SEC;
  if (t < warnStart) return 'idle';
  if (t < FOG_PERIOD_SEC / 2) return 'warn';
  return t < FOG_PERIOD_SEC / 2 + FOG_ACTIVE_SEC ? 'active' : 'idle';
}

// --- Navegación ---------------------------------------------------------------

type BridgeAxis = 'x+' | 'x-' | 'z+' | 'z-';

function axisPoint(axis: BridgeAxis, r: number): Point2D {
  switch (axis) {
    case 'x+':
      return { x: r, z: 0 };
    case 'x-':
      return { x: -r, z: 0 };
    case 'z+':
      return { x: 0, z: r };
    default:
      return { x: 0, z: -r };
  }
}

/** Distancia recorrida sobre el eje del puente (positiva hacia fuera) y desvío lateral respecto a él. */
function alongAndPerp(axis: BridgeAxis, p: Point2D): { along: number; perp: number } {
  switch (axis) {
    case 'x+':
      return { along: p.x, perp: Math.abs(p.z) };
    case 'x-':
      return { along: -p.x, perp: Math.abs(p.z) };
    case 'z+':
      return { along: p.z, perp: Math.abs(p.x) };
    default:
      return { along: -p.z, perp: Math.abs(p.x) };
  }
}

/** Centro de la puerta del primer muro que corta el segmento, o null si el paso está libre. */
function firstBlockingDoor(map: FarmMapConfig, from: Point2D, to: Point2D): Point2D | null {
  const c = map.castle!;
  const mid = (c.wallStart + c.wallEnd) / 2;
  const reach = c.doorHalfWidth - 0.9;
  const blocks = (along: number): boolean => {
    const a = Math.abs(along);
    return a >= c.wallStart - 0.6 && a <= c.wallEnd + 0.6 && Math.abs(a - mid) > reach;
  };
  let best: { s: number; door: Point2D } | null = null;
  if (from.z * to.z < 0) {
    const s = from.z / (from.z - to.z);
    const x = from.x + s * (to.x - from.x);
    if (blocks(x)) best = { s, door: { x: Math.sign(x) * mid, z: 0 } };
  }
  if (from.x * to.x < 0) {
    const s = from.x / (from.x - to.x);
    const z = from.z + s * (to.z - from.z);
    if (blocks(z) && (!best || s < best.s)) best = { s, door: { x: 0, z: Math.sign(z) * mid } };
  }
  return best ? best.door : null;
}

/** ¿Cruza el segmento el agua? El punto de partida no cuenta: un bot pegado a la orilla puede alejarse. */
function segmentHitsMoat(map: FarmMapConfig, a: Point2D, b: Point2D): boolean {
  const limit = map.castle!.moatOuterHalf + 0.2;
  for (let k = 1; k <= 12; k++) {
    const t = k / 12;
    if (squareRadius(a.x + (b.x - a.x) * t, a.z + (b.z - a.z) * t) < limit) return true;
  }
  return false;
}

/** Ruta por el patio exterior: pasa por la puerta de un muro y rodea el foso por una esquina de la plaza. */
function routeOutside(map: FarmMapConfig, from: Point2D, target: Point2D): Point2D {
  const c = map.castle!;
  let waypoint = firstBlockingDoor(map, from, target) ?? target;
  if (segmentHitsMoat(map, from, waypoint)) {
    const cr = c.moatOuterHalf + 3.5;
    let best: Point2D = { x: cr, z: cr };
    let bestCost = Infinity;
    for (const sx of [1, -1]) {
      for (const sz of [1, -1]) {
        const corner = { x: sx * cr, z: sz * cr };
        // Un camino que cruza el agua cuesta de más, pero no se descarta del todo
        const penalty = segmentHitsMoat(map, from, corner) ? 1000 : 0;
        const cost =
          Math.hypot(corner.x - from.x, corner.z - from.z) +
          Math.hypot(waypoint.x - corner.x, waypoint.z - corner.z) +
          penalty;
        if (cost < bestCost) {
          bestCost = cost;
          best = corner;
        }
      }
    }
    const corner = best;
    waypoint = firstBlockingDoor(map, from, corner) ?? corner;
  }
  return waypoint;
}

/**
 * Siguiente punto de ruta de un bot: cruza los muros por sus puertas, rodea el foso y lo salva por un
 * puente que no esté en aviso ni alzado (siempre hay al menos dos libres).
 */
export function castleWaypoint(map: FarmMapConfig, from: Point2D, goal: Point2D, elapsedSec: number): Point2D {
  const c = map.castle!;
  const rFrom = squareRadius(from.x, from.z);
  const goalOutside = squareRadius(goal.x, goal.z) >= c.moatOuterHalf;
  const entranceOut = c.moatOuterHalf + 2.5;
  const entranceIn = c.moatInnerHalf - 1.4;

  const free = c.bridgeAxes.map((_, i) => i).filter((i) => drawbridgePhase(i, elapsedSec) === 'idle');
  const candidates = free.length > 0 ? free : c.bridgeAxes.map((_, i) => i);
  const nearestBridge = (ref: Point2D, r: number): BridgeAxis => {
    let best = c.bridgeAxes[candidates[0]!]!;
    let bestDist = Infinity;
    for (const i of candidates) {
      const axis = c.bridgeAxes[i]!;
      const p = axisPoint(axis, r);
      const d = Math.hypot(p.x - ref.x, p.z - ref.z);
      if (d < bestDist) {
        bestDist = d;
        best = axis;
      }
    }
    return best;
  };
  const aligned = (axis: BridgeAxis, p: Point2D): boolean => {
    const { along, perp } = alongAndPerp(axis, p);
    return perp < c.bridgeHalfWidth * 0.55 && along > 0;
  };

  // Fuera del foso
  if (rFrom >= c.moatOuterHalf) {
    if (goalOutside) return routeOutside(map, from, goal);
    const axis = nearestBridge(from, entranceOut);
    if (aligned(axis, from) && rFrom < entranceOut + 1.5) return axisPoint(axis, entranceIn);
    return routeOutside(map, from, axisPoint(axis, entranceOut));
  }

  // Dentro del salón del trono
  if (rFrom <= c.moatInnerHalf) {
    if (!goalOutside) return goal;
    const axis = nearestBridge(from, entranceIn);
    const { along } = alongAndPerp(axis, from);
    if (aligned(axis, from) && along >= entranceIn - 1) return axisPoint(axis, entranceOut);
    return axisPoint(axis, entranceIn);
  }

  // Sobre un puente: seguir su eje hacia el lado del objetivo
  const index = drawbridgeIndexAt(map, from.x, from.z);
  if (index === null) return moatEscapePoint(map, from.x, from.z);
  const axis = c.bridgeAxes[index]!;
  return axisPoint(axis, goalOutside ? entranceOut : entranceIn);
}

/**
 * Destino de paseo de una gallina ambiental: nunca cruza el foso. Una gallina del salón del trono
 * se queda dentro; las del patio no entran en el anillo de agua.
 */
export function castleSafeWanderPoint(map: FarmMapConfig, from: Point2D, target: Point2D): Point2D {
  const c = map.castle!;
  if (squareRadius(from.x, from.z) <= c.moatInnerHalf) {
    const limit = c.moatInnerHalf - 1.4;
    return { x: Math.max(-limit, Math.min(limit, target.x)), z: Math.max(-limit, Math.min(limit, target.z)) };
  }
  if (squareRadius(target.x, target.z) < c.moatOuterHalf) {
    const r = squareRadius(target.x, target.z);
    if (r < 1e-6) return { x: c.moatOuterHalf + 1.6, z: 0 };
    const scale = (c.moatOuterHalf + 1.6) / r;
    return { x: target.x * scale, z: target.z * scale };
  }
  return target;
}
