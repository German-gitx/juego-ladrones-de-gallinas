import { describe, expect, it } from 'vitest';
import { createScaledFarmMap } from '@chicken-heist/game-config';
import { createEmptyInput, createSimulationWorld } from './SimulationWorld.js';
import { sampleBaseTerrainY, sampleSurface, sampleSurfaceZone } from './terrain.js';
import {
  drawbridgeIndexAt,
  castleSafeWanderPoint,
  castleWaypoint,
  drawbridgePhase,
  fogPhase,
  isInMoatRing,
  isMoatAt,
  isOnCastleBridge,
  moatEscapePoint,
} from './castle.js';

const makeWorld = (count: number, withBots = false) => {
  const map = createScaledFarmMap(count, 'free-for-all', 'castillo-encantado');
  const world = createSimulationWorld(map, {
    participantCount: count,
    enableBots: withBots,
    countdownSec: 0,
    matchDurationSec: 90,
    scenarioId: 'castillo-encantado',
    eventProfile: 'off',
  });
  return { map, world };
};

describe('Castillo Encantado — mapa', () => {
  it('genera el patio con torreones en 2, 7 y 12 participantes y en equipos', () => {
    for (const [count, mode, teams] of [
      [2, 'free-for-all', 2],
      [7, 'free-for-all', 2],
      [12, 'free-for-all', 2],
      [6, 'team-war', 3],
      [8, 'defend-farm', 2],
    ] as const) {
      const map = createScaledFarmMap(count, mode, 'castillo-encantado', teams);
      const expected = mode === 'defend-farm' ? 1 : mode === 'team-war' ? teams : count;
      expect(map.id).toBe(`castillo-encantado-${count}p`);
      expect(map.corralStyle).toBe('castle-tower');
      expect(map.hasRiver).toBe(false);
      expect(map.corrals).toHaveLength(expected);
      const outer = map.castle!.moatOuterHalf;
      for (const c of map.corrals) {
        expect(Math.max(Math.abs(c.centerX), Math.abs(c.centerZ)) + c.halfX).toBeLessThan(map.halfSize);
        const spawnR = Math.max(Math.abs(c.spawnX), Math.abs(c.spawnZ));
        expect(spawnR).toBeGreaterThan(outer + 5);
        expect(spawnR).toBeLessThan(map.halfSize);
        expect(isMoatAt(map, c.spawnX, c.spawnZ, 0)).toBe(false);
        expect(sampleSurface(map, c.spawnX, c.spawnZ, 0).zoneKind).toBeNull();
        for (const other of map.corrals) {
          if (other === c) continue;
          const apartX = Math.abs(c.centerX - other.centerX) >= c.halfX + other.halfX;
          const apartZ = Math.abs(c.centerZ - other.centerZ) >= c.halfZ + other.halfZ;
          expect(apartX || apartZ).toBe(true);
        }
      }
      expect(map.ambientChickens).toHaveLength(Math.min(36, Math.max(6, Math.ceil(count / 2) * 6)));
      expect(map.ambientChickens[0]).toMatchObject({ type: 'golden', x: 0, z: 0 });
      for (const ch of map.ambientChickens.slice(1)) {
        expect(isMoatAt(map, ch.x, ch.z, 0)).toBe(false);
        expect(Math.max(Math.abs(ch.x), Math.abs(ch.z))).toBeLessThan(map.halfSize);
      }
    }
  });

  it('el halfSize no baja al subir de tramo', () => {
    const sizes = [2, 4, 5, 6, 7, 8, 9, 10, 11, 12].map(
      (n) => createScaledFarmMap(n, 'free-for-all', 'castillo-encantado').halfSize
    );
    expect(sizes).toEqual([36, 36, 42, 42, 48, 48, 54, 54, 60, 60]);
  });

  it('tiene patio llano, foso hundido, puentes a nivel y torres elevadas con escaleras suaves', () => {
    const map = createScaledFarmMap(7, 'free-for-all', 'castillo-encantado');
    const moatY = map.castle!.moatY;
    expect(sampleBaseTerrainY(map, 18, 18)).toBe(0);
    expect(sampleBaseTerrainY(map, 0, 0)).toBe(0);
    expect(sampleBaseTerrainY(map, 8, 8)).toBeCloseTo(moatY);
    expect(sampleBaseTerrainY(map, 8, 0)).toBe(0);
    expect(isOnCastleBridge(map, 8, 1)).toBe(true);
    expect(isOnCastleBridge(map, 8, 4)).toBe(false);
    for (const c of map.corrals) {
      expect(sampleBaseTerrainY(map, c.centerX, c.centerZ)).toBeCloseTo(0.8);
      expect(sampleBaseTerrainY(map, c.spawnX, c.spawnZ)).toBeLessThan(0.05);
    }
    for (const r of map.ramps!.filter((ramp) => ramp.id.endsWith('stairs'))) {
      let prev = sampleBaseTerrainY(map, r.x - r.halfX * 0.96, r.z - r.halfZ * 0.96);
      for (let t = 0.02; t <= 0.98; t += 0.02) {
        const y = sampleBaseTerrainY(map, r.x - r.halfX + t * 2 * r.halfX, r.z - r.halfZ + t * 2 * r.halfZ);
        expect(Math.abs(y - prev)).toBeLessThan(0.45);
        prev = y;
      }
    }
  });

  it('la plaza tiene piedra pulida y los muros bloquean salvo por la puerta', () => {
    const { map, world } = makeWorld(2);
    expect(sampleSurfaceZone(map, 13, 0).kind).toBe('polishedStone');
    expect(sampleSurfaceZone(map, 13, 0).frictionMult).toBe(0.85);
    expect(sampleSurfaceZone(map, 18, 18).kind).toBeNull();

    const player = world.getPrimaryPlayer();
    const input = createEmptyInput(0);
    input.moveZ = -1;
    player.position.x = 20;
    player.position.z = 3;
    player.position.y = 0;
    for (let i = 0; i < 120; i++) {
      world.setPlayerInput(player.id, input);
      world.advance(1 / 60);
    }
    expect(player.position.z).toBeGreaterThan(0.3);

    const doorX = (map.castle!.moatOuterHalf + 7 + map.halfSize - 0.5) / 2;
    player.position.x = doorX;
    player.position.z = 3;
    player.position.y = 0;
    player.velocity.x = 0;
    player.velocity.z = 0;
    for (let i = 0; i < 120; i++) {
      world.setPlayerInput(player.id, input);
      world.advance(1 / 60);
    }
    expect(player.position.z).toBeLessThan(-1);
  });

  it('el borde de la arena frena al jugador', () => {
    const { map, world } = makeWorld(2);
    const player = world.getPrimaryPlayer();
    const input = createEmptyInput(0);
    input.moveX = 1;
    player.position.x = map.halfSize - 5;
    player.position.z = 20;
    player.position.y = 0;
    for (let i = 0; i < 180; i++) {
      world.setPlayerInput(player.id, input);
      world.advance(1 / 60);
    }
    expect(player.position.x).toBeLessThanOrEqual(map.halfSize);
  });
});

describe('Castillo Encantado — puentes levadizos', () => {
  it('el puente 0 pasa de reposo a aviso (2 s) y a alzado (4 s) cada 14 s', () => {
    expect(drawbridgePhase(0, 0)).toBe('idle');
    expect(drawbridgePhase(0, 7.9)).toBe('idle');
    expect(drawbridgePhase(0, 8.1)).toBe('warn');
    expect(drawbridgePhase(0, 9.9)).toBe('warn');
    expect(drawbridgePhase(0, 10.1)).toBe('active');
    expect(drawbridgePhase(0, 13.9)).toBe('active');
    expect(drawbridgePhase(0, 14.1)).toBe('idle');
    expect(drawbridgePhase(0, 14 * 5 + 11)).toBe('active');
  });

  it('nunca están alzados los cuatro a la vez (como máximo dos) y siempre hay uno libre', () => {
    let maxUp = 0;
    for (let t = 0; t <= 120; t += 0.1) {
      const up = [0, 1, 2, 3].filter((i) => drawbridgePhase(i, t) === 'active').length;
      maxUp = Math.max(maxUp, up);
      expect(up).toBeLessThanOrEqual(2);
    }
    expect(maxUp).toBe(2);
  });

  it('un puente alzado cuenta como foso y uno bajado o en aviso no', () => {
    const map = createScaledFarmMap(4, 'free-for-all', 'castillo-encantado');
    const axes = map.castle!.bridgeAxes;
    expect(axes).toHaveLength(4);
    const probe = { 'x+': [8, 0], 'x-': [-8, 0], 'z+': [0, 8], 'z-': [0, -8] } as const;
    for (const [i, axis] of axes.entries()) {
      const [x, z] = probe[axis];
      expect(drawbridgeIndexAt(map, x, z)).toBe(i);
      let seenIdle = false;
      let seenWarn = false;
      let seenActive = false;
      for (let t = 0; t < 28; t += 0.1) {
        const phase = drawbridgePhase(i, t);
        const moat = isMoatAt(map, x, z, t);
        if (phase === 'active') {
          seenActive = true;
          expect(moat).toBe(true);
        } else {
          expect(moat).toBe(false);
          if (phase === 'warn') seenWarn = true;
          else seenIdle = true;
        }
      }
      expect(seenIdle && seenWarn && seenActive).toBe(true);
    }
    // El agua entre puentes es foso en cualquier momento; el patio y el trono nunca
    expect(isMoatAt(map, 8, 8, 0)).toBe(true);
    expect(isMoatAt(map, 8, 8, 12)).toBe(true);
    expect(isMoatAt(map, 0, 0, 12)).toBe(false);
    expect(isMoatAt(map, 20, 20, 12)).toBe(false);
  });

  it('el punto de escape del foso queda en tierra firme', () => {
    const map = createScaledFarmMap(4, 'free-for-all', 'castillo-encantado');
    for (const [x, z] of [
      [8, 8],
      [-9, 7],
      [6.5, -6.5],
      [9.5, 9.5],
      [7, 0.1],
    ] as const) {
      const p = moatEscapePoint(map, x, z);
      for (const t of [0, 5, 12]) expect(isMoatAt(map, p.x, p.z, t)).toBe(false);
    }
  });
});

describe('Castillo Encantado — niebla fantasmal', () => {
  it('avisa 3 s, dura 15 s y se repite cada 60 s', () => {
    expect(fogPhase(0)).toBe('idle');
    expect(fogPhase(26.9)).toBe('idle');
    expect(fogPhase(28)).toBe('warn');
    expect(fogPhase(30.1)).toBe('active');
    expect(fogPhase(35)).toBe('active');
    expect(fogPhase(44.9)).toBe('active');
    expect(fogPhase(45.1)).toBe('idle');
    expect(fogPhase(50)).toBe('idle');
    expect(fogPhase(60 + 35)).toBe('active');
  });
});

describe('Castillo Encantado — daño del foso', () => {
  it('caer al foso suelta las gallinas, aturde y devuelve al jugador a tierra firme', () => {
    const { map, world } = makeWorld(2);
    world.stepFixed();
    const snap = world.getSnapshot();
    const player = snap.players[0]!;
    const chicken = snap.chickens[1]!;
    chicken.carrierId = player.id;
    chicken.aiState = 'carried';
    player.carriedChickens = 1;
    const falls = player.stats.falls;

    player.position.x = 8;
    player.position.y = map.castle!.moatY;
    player.position.z = 8;
    world.stepFixed();

    expect(player.carriedChickens).toBe(0);
    expect(chicken.carrierId).toBeNull();
    expect(player.stunTimer).toBeGreaterThan(0.5);
    expect(player.stats.falls).toBe(falls + 1);
    for (let i = 0; i < 90; i++) world.stepFixed();
    const t = world.getSnapshot().elapsedTime;
    expect(isMoatAt(map, player.position.x, player.position.z, t)).toBe(false);
    expect(isMoatAt(map, chicken.position.x, chicken.position.z, t)).toBe(false);
  });

  it('no vuelve a dañar durante el tiempo de gracia de 1,4 s', () => {
    const { map, world } = makeWorld(2);
    world.stepFixed();
    const player = world.getSnapshot().players[0]!;
    player.position.x = 8;
    player.position.y = map.castle!.moatY;
    player.position.z = 8;
    world.stepFixed();
    const falls = player.stats.falls;
    // Dentro de la gracia: aunque vuelva al agua no cuenta otra caída
    for (let i = 0; i < 60; i++) {
      player.position.x = 8;
      player.position.y = map.castle!.moatY;
      player.position.z = 8;
      world.stepFixed();
    }
    expect(player.stats.falls).toBe(falls);
  });

  it('un jugador sobre un puente que se alza cae al foso', () => {
    const { map, world } = makeWorld(2);
    // El puente 0 (eje x+) se alza a los 10 s
    while (world.getSnapshot().elapsedTime < 10.4) world.stepFixed();
    const t = world.getSnapshot().elapsedTime;
    expect(drawbridgePhase(0, t)).toBe('active');
    const player = world.getSnapshot().players[0]!;
    const falls = player.stats.falls;
    player.position.x = 8;
    player.position.y = 0;
    player.position.z = 0;
    world.stepFixed();
    expect(player.stats.falls).toBe(falls + 1);
    expect(map.castle!.bridgeAxes[0]).toBe('x+');
  });

  it('un puente bajado o en aviso no daña', () => {
    const { world } = makeWorld(2);
    world.stepFixed();
    const player = world.getSnapshot().players[0]!;
    const falls = player.stats.falls;
    for (let i = 0; i < 120; i++) {
      player.position.x = 8;
      player.position.y = 0;
      player.position.z = 0;
      world.stepFixed();
    }
    expect(player.stats.falls).toBe(falls);
  });

  it('los objetos no aparecen en el foso ni dentro de un muro', () => {
    for (const count of [2, 7, 12]) {
      const { map, world } = makeWorld(count);
      for (const item of world.getSnapshot().items) {
        expect(isMoatAt(map, item.x, item.z, 0)).toBe(false);
        expect(isInMoatRing(map, item.x, item.z)).toBe(false);
        for (const box of map.boxColliders) {
          if (box.walkableTop) continue;
          const inside = Math.abs(item.x - box.x) < box.halfX && Math.abs(item.z - box.z) < box.halfZ;
          expect(inside).toBe(false);
        }
      }
    }
  });
});

describe('Castillo Encantado — bots y gallinas', () => {
  const map = createScaledFarmMap(2, 'free-for-all', 'castillo-encantado');
  const c = map.castle!;
  const mid = (c.wallStart + c.wallEnd) / 2;

  it('un bot cruza un muro por su puerta y no a través de él', () => {
    // Entre los dos cuadrantes +x: el muro del eje x queda en medio, fuera de la puerta
    const wp = castleWaypoint(map, { x: 30, z: 5 }, { x: 30, z: -5 }, 0);
    expect(wp.x).toBeCloseTo(mid);
    expect(wp.z).toBe(0);
    // Ya en la puerta, sigue hacia su meta
    const through = castleWaypoint(map, { x: mid, z: 0.5 }, { x: mid, z: -8 }, 0);
    expect(through).toEqual({ x: mid, z: -8 });
  });

  it('para llegar al salón del trono va a un puente libre, nunca a uno en aviso o alzado', () => {
    for (let t = 0; t < 56; t += 0.5) {
      const wp = castleWaypoint(map, { x: 30, z: 4 }, { x: 0, z: 0 }, t);
      // Punto de ruta sobre un eje, a la entrada de un puente
      // Solo las entradas de los puentes (dentro de la plaza); las puertas de los muros quedan más lejos
      const index = c.bridgeAxes.findIndex((axis) => {
        const e = { 'x+': [wp.x, wp.z], 'x-': [-wp.x, wp.z], 'z+': [wp.z, wp.x], 'z-': [-wp.z, wp.x] }[axis];
        return e[0] > 0 && e[0] < c.wallStart && Math.abs(e[1]) < 1e-6;
      });
      if (index >= 0) expect(drawbridgePhase(index, t)).toBe('idle');
    }
  });

  it('desde dentro del salón sale por un puente y desde un puente sigue al lado del objetivo', () => {
    const inside = castleWaypoint(map, { x: 0, z: 0 }, { x: 25, z: 25 }, 0);
    expect(Math.max(Math.abs(inside.x), Math.abs(inside.z))).toBeLessThan(c.moatInnerHalf);
    const onBridge = castleWaypoint(map, { x: 8, z: 0 }, { x: 25, z: 25 }, 0);
    expect(onBridge.x).toBeGreaterThan(10);
    const toThrone = castleWaypoint(map, { x: 8, z: 0 }, { x: 0, z: 0 }, 0);
    expect(toThrone.x).toBeLessThan(c.moatInnerHalf);
  });

  it('el rodeo del foso nunca atraviesa el agua', () => {
    for (const [from, goal] of [
      [{ x: 30, z: 30 }, { x: -30, z: -30 }],
      [{ x: 14, z: 0 }, { x: -14, z: 0 }],
      [{ x: 14, z: 14 }, { x: -14, z: -14 }],
    ] as const) {
      let p: { x: number; z: number } = { ...from };
      for (let i = 0; i < 80; i++) {
        const wp = castleWaypoint(map, p, goal, 0);
        const d = Math.hypot(wp.x - p.x, wp.z - p.z);
        const step = Math.min(d, 1.5);
        p = { x: p.x + ((wp.x - p.x) / (d || 1)) * step, z: p.z + ((wp.z - p.z) / (d || 1)) * step };
        expect(isInMoatRing(map, p.x, p.z)).toBe(false);
      }
    }
  });

  it('las gallinas ambientales no eligen destinos en el foso y las del trono se quedan dentro', () => {
    const outside = castleSafeWanderPoint(map, { x: 20, z: 20 }, { x: 5, z: 5 });
    expect(isInMoatRing(map, outside.x, outside.z)).toBe(false);
    expect(Math.max(Math.abs(outside.x), Math.abs(outside.z))).toBeGreaterThan(c.moatOuterHalf);
    const inRoom = castleSafeWanderPoint(map, { x: 0, z: 0 }, { x: 20, z: -20 });
    expect(Math.max(Math.abs(inRoom.x), Math.abs(inRoom.z))).toBeLessThan(c.moatInnerHalf);
  });

  it('una gallina que cae al foso vuelve a la orilla', () => {
    const { map: m, world } = makeWorld(2);
    world.stepFixed();
    const chicken = world.getSnapshot().chickens[3]!;
    chicken.carrierId = null;
    chicken.position.x = 8;
    chicken.position.y = m.castle!.moatY;
    chicken.position.z = 8;
    chicken.velocity.x = 0;
    chicken.velocity.y = 0;
    chicken.velocity.z = 0;
    for (let i = 0; i < 12; i++) world.stepFixed();
    expect(isInMoatRing(m, chicken.position.x, chicken.position.z)).toBe(false);
  });

  it('12 bots juegan una partida completa: puntúan, cruzan al trono y casi no caen al foso', () => {
    const { map: m, world } = makeWorld(12, true);
    let crossed = false;
    let maxStuck = 0;
    const lastMoved = new Map<string, { x: number; z: number; t: number }>();
    for (let i = 0; i < 60 * 91; i++) {
      world.setPlayerInput(world.getPrimaryPlayer().id, createEmptyInput(0));
      world.stepFixed();
      const snap = world.getSnapshot();
      if (!crossed) {
        crossed = snap.players.some(
          (p) => p.isBot && Math.max(Math.abs(p.position.x), Math.abs(p.position.z)) < m.castle!.moatInnerHalf
        );
      }
      if (i % 30 === 0) {
        for (const p of snap.players.filter((pl) => pl.isBot)) {
          const prev = lastMoved.get(p.id);
          if (!prev || Math.hypot(p.position.x - prev.x, p.position.z - prev.z) > 0.6) {
            lastMoved.set(p.id, { x: p.position.x, z: p.position.z, t: snap.elapsedTime });
          } else {
            maxStuck = Math.max(maxStuck, snap.elapsedTime - prev.t);
          }
        }
      }
    }
    const snap = world.getSnapshot();
    expect(snap.match.phase).toBe('finished');
    const bots = snap.players.filter((p) => p.isBot);
    const deliveries = bots.reduce((n, p) => n + p.stats.deliveries, 0);
    const falls = bots.reduce((n, p) => n + p.stats.falls, 0);
    const stuckInMoat = snap.chickens.filter(
      (ch) => ch.carrierId === null && ch.position.y < -0.15 && isInMoatRing(m, ch.position.x, ch.position.z)
    );
    console.log({ deliveries, falls, crossed, maxStuck });
    expect(deliveries).toBeGreaterThan(10);
    expect(falls / bots.length).toBeLessThan(1);
    expect(crossed).toBe(true);
    expect(maxStuck).toBeLessThanOrEqual(8);
    expect(stuckInMoat).toHaveLength(0);
    for (const p of snap.players) expect(Number.isFinite(p.position.x + p.position.y + p.position.z)).toBe(true);
  });
});
