import { describe, expect, it } from 'vitest';
import { createScaledFarmMap } from '@chicken-heist/game-config';
import { createEmptyInput, createSimulationWorld } from './SimulationWorld.js';
import { geyserPhase, hotZoneAt, isLavaAt, sampleVolcanoY } from './volcano.js';

const makeWorld = (count: number, humanOnly = false) => {
  const map = createScaledFarmMap(count, 'free-for-all', 'el-volcan');
  const world = createSimulationWorld(map, {
    participantCount: count,
    enableBots: !humanOnly,
    countdownSec: 0,
    matchDurationSec: 90,
    scenarioId: 'el-volcan',
    eventProfile: 'off',
  });
  return { map, world };
};

describe('El Volcán', () => {
  it('genera una arena radial sin río, con refugios fuera de la lava (2, 7, 12 y equipos)', () => {
    for (const [count, mode] of [
      [2, 'free-for-all'],
      [7, 'free-for-all'],
      [12, 'free-for-all'],
      [8, 'team-war'],
    ] as const) {
      const map = createScaledFarmMap(count, mode, 'el-volcan');
      expect(map.hasRiver).toBe(false);
      expect(map.corralStyle).toBe('lava-hut');
      expect(map.geysers!.length).toBeGreaterThanOrEqual(4);
      for (const c of map.corrals) {
        expect(isLavaAt(map, c.spawnX, c.spawnZ)).toBe(false);
        for (const [sx, sz] of [[-1, -1], [-1, 1], [1, -1], [1, 1]] as const) {
          const x = c.centerX + sx * c.halfX;
          const z = c.centerZ + sz * c.halfZ;
          expect(isLavaAt(map, x, z)).toBe(false);
          expect(Math.hypot(x, z)).toBeLessThan(map.halfSize);
        }
      }
      for (const ch of map.ambientChickens) expect(isLavaAt(map, ch.x, ch.z)).toBe(false);
    }
  });

  it('tiene puentes transitables desde el anillo hasta la isla', () => {
    const map = createScaledFarmMap(4, 'free-for-all', 'el-volcan');
    const v = map.volcano!;
    for (const a of v.bridgeAngles) {
      for (let r = v.innerRadius + 0.1; r < v.outerRadius; r += 0.5) {
        const x = Math.cos(a) * r;
        const z = Math.sin(a) * r;
        expect(isLavaAt(map, x, z)).toBe(false);
        expect(sampleVolcanoY(map, x, z)).toBeGreaterThanOrEqual(0);
      }
    }
  });

  it('la lava quema, hace soltar las gallinas y devuelve al jugador a tierra firme', () => {
    const { map, world } = makeWorld(2, true);
    world.stepFixed();
    const snap = world.getSnapshot();
    const player = snap.players[0]!;
    const chicken = snap.chickens[1]!;
    chicken.carrierId = player.id;
    chicken.aiState = 'carried';
    player.carriedChickens = 1;

    const v = map.volcano!;
    const r = (v.innerRadius + v.outerRadius) / 2 + 1;
    // Ángulo 0 queda entre dos puentes
    player.position.x = r;
    player.position.y = v.lavaY;
    player.position.z = 0;
    world.stepFixed();

    expect(player.carriedChickens).toBe(0);
    expect(chicken.carrierId).toBeNull();
    expect(player.stunTimer).toBeGreaterThan(0.5);
    for (let i = 0; i < 90; i++) world.stepFixed();
    expect(isLavaAt(map, player.position.x, player.position.z)).toBe(false);
    expect(isLavaAt(map, chicken.position.x, chicken.position.z)).toBe(false);
  });

  it('el géiser lanza al jugador que está encima', () => {
    const { map, world } = makeWorld(2, true);
    const geyser = map.geysers![0]!;
    const player = world.getSnapshot().players[0]!;
    let elapsed = 0;
    while (geyserPhase(0, elapsed + 1 / 60) !== 'active') {
      world.stepFixed();
      elapsed += 1 / 60;
    }
    player.position.x = geyser.x;
    player.position.y = 0;
    player.position.z = geyser.z;
    world.stepFixed();
    world.stepFixed();
    expect(player.position.y).toBeGreaterThan(0.3);
  });

  it('las zonas calientes se anuncian antes de quemar y son iguales para todos', () => {
    const map = createScaledFarmMap(6, 'free-for-all', 'el-volcan', 2, 99);
    const seen = new Set<string>();
    for (let t = 0; t < 120; t += 0.25) {
      const zone = hotZoneAt(map, t);
      if (!zone) continue;
      seen.add(zone.phase);
      expect(hotZoneAt(map, t)).toEqual(zone);
      expect(Math.hypot(zone.x, zone.z) - zone.radius).toBeGreaterThanOrEqual(map.volcano!.outerRadius - 0.01);
    }
    expect([...seen].sort()).toEqual(['active', 'warn']);
  });

  it('12 bots juegan una partida completa: puntúan y casi no se queman', () => {
    const { map, world } = makeWorld(12);
    let crossed = false;
    for (let i = 0; i < 60 * 91; i++) {
      world.setPlayerInput(world.getPrimaryPlayer().id, createEmptyInput(0));
      world.stepFixed();
      if (!crossed) {
        crossed = world
          .getSnapshot()
          .players.some((p) => Math.hypot(p.position.x, p.position.z) < map.volcano!.innerRadius);
      }
    }
    const snap = world.getSnapshot();
    expect(snap.match.phase).toBe('finished');
    const bots = snap.players.filter((p) => p.isBot);
    const deliveries = bots.reduce((n, p) => n + p.stats.deliveries, 0);
    const falls = bots.reduce((n, p) => n + p.stats.falls, 0);
    const stuckInLava = snap.chickens.filter(
      (c) => c.carrierId === null && c.position.y < -0.15 && isLavaAt(map, c.position.x, c.position.z)
    );
    console.log({ deliveries, falls, crossed });
    expect(deliveries).toBeGreaterThan(10);
    expect(falls / bots.length).toBeLessThan(6);
    expect(crossed).toBe(true);
    expect(stuckInLava).toHaveLength(0);
    for (const p of snap.players) expect(Number.isFinite(p.position.x + p.position.y + p.position.z)).toBe(true);
  });
});
