import { clamp, smoothstep } from '@chicken-heist/shared';
import type { FarmMapConfig } from '@chicken-heist/game-config';

export interface SurfaceSample {
  readonly groundY: number;
  readonly onBridge: boolean;
  readonly inWater: boolean;
  readonly inCrops: boolean;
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

  // Cauce del río con transición suave en orillas y anchura orgánica variable
  const riverZ = getRiverCenterZ(map, x);
  const localHalfW = getRiverHalfWidth(map, x);
  const distToRiver = Math.abs(z - riverZ);
  const bankOuter = localHalfW + 2.6;
  if (distToRiver < bankOuter) {
    const t = 1 - smoothstep(localHalfW - 0.85, bankOuter, distToRiver);
    y = y * (1 - t) + map.river.bedDepth * t;
  }

  return y;
}

/**
 * Altura de la superficie del puente si (x, z) cae sobre su tablero o rampas de acceso.
 * Devuelve null si el punto no está sobre el puente.
 */
export function sampleBridgeDeckY(map: FarmMapConfig, x: number, z: number): number | null {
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

  // Si estamos sobre el puente (o cerca de su altura de rampa), usamos la cubierta del puente
  if (bridgeY !== null && currentFeetY >= bridgeY - 0.85) {
    return {
      groundY: bridgeY,
      onBridge: true,
      inWater: false,
      inCrops,
    };
  }

  const riverZ = getRiverCenterZ(map, x);
  const localHalfW = getRiverHalfWidth(map, x);
  const inWater =
    Math.abs(z - riverZ) <= localHalfW &&
    baseY < map.river.waterSurfaceY - 0.05;

  return {
    groundY: baseY,
    onBridge: false,
    inWater,
    inCrops,
  };
}
