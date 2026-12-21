import { clamp, smoothstep } from '@chicken-heist/shared';
import type { FarmMapConfig } from '@chicken-heist/game-config';
import { sampleVolcanoY } from './volcano.js';
import { sampleCastleY } from './castle.js';

export interface SurfaceZoneSample {
  readonly kind: 'ice' | 'deepSnow' | 'wetDeck' | 'lava' | 'boost' | 'polishedStone' | null;
  readonly speedMult: number;
  readonly frictionMult: number;
}

export interface SurfaceSample {
  readonly groundY: number;
  readonly onBridge: boolean;
  readonly inWater: boolean;
  readonly inCrops: boolean;
  readonly zoneKind: SurfaceZoneSample['kind'];
  readonly zoneSpeedMult: number;
  readonly zoneFrictionMult: number;
}

export function sampleSurfaceZone(map: FarmMapConfig, x: number, z: number): SurfaceZoneSample {
  const zones = map.surfaceZones;
  if (!zones || zones.length === 0) {
    return { kind: null, speedMult: 1, frictionMult: 1 };
  }
  for (const zone of zones) {
    let inside = false;
    if (zone.shape === 'ellipse') {
      const nx = (x - zone.x) / Math.max(0.01, zone.rx);
      const nz = (z - zone.z) / Math.max(0.01, zone.rz);
      inside = nx * nx + nz * nz <= 1;
    } else {
      inside = Math.abs(x - zone.x) <= zone.rx && Math.abs(z - zone.z) <= zone.rz;
    }
    if (inside) {
      return {
        kind: zone.kind,
        speedMult: zone.speedMult,
        frictionMult: zone.frictionMult,
      };
    }
  }
  return { kind: null, speedMult: 1, frictionMult: 1 };
}

export function getRiverCenterZ(map: FarmMapConfig, x: number): number {
  return (
    map.river.centerZ +
    Math.sin(x * map.river.curveFrequency) * map.river.curveAmplitude +
    Math.sin(x * map.river.curveFrequency * 2.15 + 0.7) * (map.river.curveAmplitude * 0.28)
  );
}

export function getRiverHalfWidth(map: FarmMapConfig, x: number): number {
  return map.river.halfWidth + Math.sin(x * 0.11 + 1.2) * 0.75;
}

/**
 * Altura base del terreno (colinas suaves + cauce del río), sin incluir el puente ni props.
 */
export function sampleBaseTerrainY(map: FarmMapConfig, x: number, z: number): number {
  let y = 0;

  // Elevaciones suaves (colinas accesibles)
  for (const hill of map.hills) {
    const dx = x - hill.x;
    const dz = z - hill.z;
    const dist = Math.hypot(dx, dz);
    if (dist < hill.radius) {
      const t = 1 - dist / hill.radius;
      y += hill.height * t * t * (3 - 2 * t);
    }
  }

  if (map.volcano) return sampleVolcanoY(map, x, z);

  // Castillo: patio, foso hundido y puentes; las escaleras de las torres se suman después
  if (map.castle) y = sampleCastleY(map, x, z);

  // Cauce del río con transición suave en orillas y anchura orgánica variable (solo si el escenario tiene río)
  if (map.hasRiver !== false) {
    const riverZ = getRiverCenterZ(map, x);
    const localHalfW = getRiverHalfWidth(map, x);
    const distToRiver = Math.abs(z - riverZ);
    const bankOuter = localHalfW + 2.6;
    if (distToRiver < bankOuter) {
      const t = 1 - smoothstep(localHalfW - 0.85, bankOuter, distToRiver);
      y = y * (1 - t) + map.river.bedDepth * t;
    }
  }

  // Rampas y escaleras transitables (Barco Pirata, Tren de Carga, etc.)
  if (map.ramps && map.ramps.length > 0) {
    for (const ramp of map.ramps) {
      if (
        Math.abs(x - ramp.x) <= ramp.halfX &&
        Math.abs(z - ramp.z) <= ramp.halfZ
      ) {
        let t = 0;
        if (ramp.axis === 'x+') {
          t = clamp((x - (ramp.x - ramp.halfX)) / (ramp.halfX * 2), 0, 1);
        } else if (ramp.axis === 'x-') {
          t = clamp(((ramp.x + ramp.halfX) - x) / (ramp.halfX * 2), 0, 1);
        } else if (ramp.axis === 'z+') {
          t = clamp((z - (ramp.z - ramp.halfZ)) / (ramp.halfZ * 2), 0, 1);
        } else {
          t = clamp(((ramp.z + ramp.halfZ) - z) / (ramp.halfZ * 2), 0, 1);
        }
        const rampY = ramp.lowY + (ramp.highY - ramp.lowY) * t;
        if (rampY > y) y = rampY;
      }
    }
  }

  return y;
}

/**
 * Altura de la superficie del puente si (x, z) cae sobre su tablero o rampas de acceso.
 * Devuelve null si el punto no está sobre el puente o el mapa no tiene puente central.
 */
export function sampleBridgeDeckY(map: FarmMapConfig, x: number, z: number): number | null {
  if (map.hasBridge === false) return null;
  const b = map.bridge;
  const halfW = b.widthX * 0.5 - b.railThickness;
  const dx = Math.abs(x - b.centerX);
  if (dx > halfW) return null;

  const dz = Math.abs(z - b.centerZ);
  const totalHalfZ = b.lengthZ * 0.5;
  if (dz > totalHalfZ) return null;

  // Arco suave continuo (coseno) que coincide exactamente con el puente arqueado visual
  const norm = clamp(dz / totalHalfZ, 0, 1);
  const arch = Math.cos(norm * Math.PI * 0.5);
  const baseY = Math.max(0, sampleBaseTerrainY(map, x, z));
  return baseY * (1 - arch) + b.deckHeight * Math.pow(arch, 0.85);
}

export function isInsideCrops(map: FarmMapConfig, x: number, z: number): boolean {
  for (const crop of map.crops) {
    if (
      Math.abs(x - crop.x) <= crop.halfX &&
      Math.abs(z - crop.z) <= crop.halfZ
    ) {
      return true;
    }
  }
  return false;
}

/**
 * Muestrea la superficie transitable en (x, z) considerando la altura actual del cuerpo
 * para decidir si camina por encima del puente o por debajo en el cauce.
 */
export function sampleSurface(
  map: FarmMapConfig,
  x: number,
  z: number,
  currentFeetY: number
): SurfaceSample {
  const baseY = sampleBaseTerrainY(map, x, z);
  const bridgeY = sampleBridgeDeckY(map, x, z);
  const inCrops = isInsideCrops(map, x, z);
  const zone = sampleSurfaceZone(map, x, z);

  // Si estamos sobre el puente (o cerca de su altura de rampa), usamos la cubierta del puente
  if (bridgeY !== null && currentFeetY >= bridgeY - 0.85) {
    return {
      groundY: bridgeY,
      onBridge: true,
      inWater: false,
      inCrops,
      zoneKind: null,
      zoneSpeedMult: 1,
      zoneFrictionMult: 1,
    };
  }

  let inWater = false;
  if (map.hasRiver !== false) {
    const riverZ = getRiverCenterZ(map, x);
    const localHalfW = getRiverHalfWidth(map, x);
    inWater =
      Math.abs(z - riverZ) <= localHalfW &&
      baseY < map.river.waterSurfaceY - 0.05;
  }

  return {
    groundY: baseY,
    onBridge: false,
    inWater,
    inCrops,
    zoneKind: zone.kind,
    zoneSpeedMult: zone.speedMult,
    zoneFrictionMult: zone.frictionMult,
  };
}
