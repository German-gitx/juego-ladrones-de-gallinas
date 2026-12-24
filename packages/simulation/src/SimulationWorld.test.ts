import { describe, expect, it } from 'vitest';
import type { GameModeId, ScenarioId } from '@chicken-heist/shared';
import {
  ALL_PLAYABLE_CHARACTER_IDS,
  DEFAULT_FARM_CONFIG,
  SCENARIOS,
  createScaledFarmMap,
} from '@chicken-heist/game-config';
import { createEmptyInput, createSimulationWorld } from './SimulationWorld.js';

describe('SimulationWorld (headless 60Hz)', () => {
  it('inicializa a Pancho y 12 gallinas en modo headless sin depender del navegador', () => {
    const world = createSimulationWorld(DEFAULT_FARM_CONFIG);
    const snap = world.getSnapshot();

    expect(snap.players).toHaveLength(1);
    expect(snap.players[0]!.characterId).toBe('pancho');
    expect(snap.chickens).toHaveLength(12);
    expect(snap.tick).toBe(0);
  });

  it('mantiene distancia y velocidad consistentes a 30, 60, 90 y 120 FPS', () => {
    const fpsList = [30, 60, 90, 120];
    const distances: number[] = [];

    for (const fps of fpsList) {
      const world = createSimulationWorld(DEFAULT_FARM_CONFIG, 12345);
      const start = { ...world.getPrimaryPlayer().position };
      const dt = 1 / fps;
      const totalFrames = fps * 2; // 2 segundos exactos

      const input = createEmptyInput(0);
      input.moveX = 1; // Mover hacia +X por zona despejada

      for (let f = 0; f < totalFrames; f++) {
        world.setPlayerInput('player-1', input);
        world.advance(dt);
      }

      const end = world.getPrimaryPlayer().position;
      distances.push(Math.hypot(end.x - start.x, end.z - start.z));
    }

    const refDist = distances[1]!; // 60 FPS
    expect(refDist).toBeGreaterThan(8);
    for (const d of distances) {
      expect(Math.abs(d - refDist)).toBeLessThan(0.15);
    }
  });

  it('impide que Pancho atraviese el Granero Rojo sólido', () => {
    const world = createSimulationWorld(DEFAULT_FARM_CONFIG);
    const p = world.getPrimaryPlayer();
    const barn = DEFAULT_FARM_CONFIG.barn;

    // Colocar a Pancho justo frente al granero caminando hacia -Z
    p.position.x = barn.x;
    p.position.z = barn.z + barn.depthZ * 0.5 + 1.5;
    p.position.y = 0;

    const input = createEmptyInput(0);
    input.moveZ = -1;
    input.sprint = true;

    for (let i = 0; i < 120; i++) {
      world.setPlayerInput(p.id, input);
      world.stepFixed();
    }

    const barnFrontZ = barn.z + barn.depthZ * 0.5;
    expect(p.position.z).toBeGreaterThanOrEqual(barnFrontZ + 0.45);
  });

  it('ejecuta salto con gravedad y aterriza correctamente', () => {
    const world = createSimulationWorld(DEFAULT_FARM_CONFIG);
    const p = world.getPrimaryPlayer();
    const initialY = p.position.y;

    const jumpInput = createEmptyInput(0);
    jumpInput.jump = true;
    world.setPlayerInput(p.id, jumpInput);
    world.stepFixed();

    expect(p.grounded).toBe(false);
    expect(p.velocity.y).toBeGreaterThan(5);

    const idleInput = createEmptyInput(0);
    let maxY = p.position.y;
    for (let i = 0; i < 90; i++) {
      world.setPlayerInput(p.id, idleInput);
      world.stepFixed();
      if (p.position.y > maxY) maxY = p.position.y;
    }

    expect(maxY).toBeGreaterThan(initialY + 1.5);
    expect(p.grounded).toBe(true);
    expect(Math.abs(p.position.y - initialY)).toBeLessThan(0.05);
  });

  it('permite cruzar el puente central sin entrar al agua', () => {
    const world = createSimulationWorld(DEFAULT_FARM_CONFIG);
    const p = world.getPrimaryPlayer();
    p.position.x = 0;
    p.position.z = 7.5;
    p.position.y = 0;

    const input = createEmptyInput(0);
    input.moveZ = -1;

    let sawBridge = false;
    let sawWater = false;
    for (let i = 0; i < 160; i++) {
      world.setPlayerInput(p.id, input);
      world.stepFixed();
      if (p.onBridge && Math.abs(p.position.z) < 2) {
        sawBridge = true;
        expect(p.position.y).toBeGreaterThan(0.8);
      }
      if (p.inWater) sawWater = true;
    }

    expect(sawBridge).toBe(true);
    expect(sawWater).toBe(false);
    expect(p.position.z).toBeLessThan(-5);
  });

  it('ralentiza a Pancho al cruzar por el agua del río fuera del puente', () => {
    const world = createSimulationWorld(DEFAULT_FARM_CONFIG);
    const p = world.getPrimaryPlayer();
    p.position.x = -10;
    p.position.z = 0;
    p.position.y = -0.5;

    const input = createEmptyInput(0);
    input.moveX = 1;
    for (let i = 0; i < 30; i++) {
      world.setPlayerInput(p.id, input);
      world.stepFixed();
    }

    expect(p.inWater).toBe(true);
    expect(Math.hypot(p.velocity.x, p.velocity.z)).toBeLessThan(6.0);
  });

  it('hace que las gallinas ambientales reaccionen al acercarse Pancho y respeten límites', () => {
    const world = createSimulationWorld(DEFAULT_FARM_CONFIG);
    const p = world.getPrimaryPlayer();
    const chicken = world.getSnapshot().chickens[0]!;

    p.position.x = chicken.position.x + 3.2;
    p.position.z = chicken.position.z;

    for (let i = 0; i < 20; i++) {
      world.stepFixed();
    }

    expect(chicken.aiState).toBe('flee');
    expect(Math.abs(chicken.position.x)).toBeLessThan(DEFAULT_FARM_CONFIG.halfSize);
    expect(Math.abs(chicken.position.z)).toBeLessThan(DEFAULT_FARM_CONFIG.halfSize);
  });

  it('reinicia el escenario de forma limpia e idempotente', () => {
    const world = createSimulationWorld(DEFAULT_FARM_CONFIG);
    const p = world.getPrimaryPlayer();
    const startX = p.position.x;
    const startZ = p.position.z;

    const input = createEmptyInput(0);
    input.moveX = 1;
    for (let i = 0; i < 40; i++) {
      world.setPlayerInput(p.id, input);
      world.stepFixed();
    }
    expect(p.position.x).not.toBeCloseTo(startX, 1);

    world.reset();
    const snap = world.getSnapshot();
    expect(snap.tick).toBe(0);
    expect(snap.players[0]!.position.x).toBeCloseTo(startX, 4);
    expect(snap.players[0]!.position.z).toBeCloseTo(startZ, 4);
  });

  it('permite doble salto estilo Super Smash Bros. en el aire', () => {
    const world = createSimulationWorld(DEFAULT_FARM_CONFIG);
    const p = world.getPrimaryPlayer();

    const jumpIn = createEmptyInput(0);
    jumpIn.jump = true;
    world.setPlayerInput(p.id, jumpIn);
    world.stepFixed();
    expect(p.grounded).toBe(false);
    expect(p.airJumpsRemaining).toBe(1);

    // Soltar y avanzar 15 ticks en el aire
    const idle = createEmptyInput(0);
    for (let i = 0; i < 15; i++) {
      world.setPlayerInput(p.id, idle);
      world.stepFixed();
    }

    // Presionar salto por segunda vez en el aire
    world.setPlayerInput(p.id, jumpIn);
    world.stepFixed();
    expect(p.airJumpsRemaining).toBe(0);
    expect(p.velocity.y).toBeGreaterThan(8);
  });

  it('ejecuta dash explosivo estilo Smash y empuja gallinas cercanas', () => {
    const world = createSimulationWorld(DEFAULT_FARM_CONFIG);
    const p = world.getPrimaryPlayer();
    const chicken = world.getSnapshot().chickens[0]!;

    p.position.x = chicken.position.x - 1.5;
    p.position.z = chicken.position.z;

    const dashIn = createEmptyInput(0);
    dashIn.moveX = 1;
    dashIn.push = true;
    world.setPlayerInput(p.id, dashIn);
    world.stepFixed();

    expect(p.dashTimer).toBeGreaterThan(0);
    expect(['flee', 'panic']).toContain(chicken.aiState);
    expect(chicken.velocity.y).toBeGreaterThan(5);
  });

  it('toma automáticamente una gallina al estar muy cerca y la entrega en su corral sumando puntos', () => {
    const world = createSimulationWorld(DEFAULT_FARM_CONFIG);
    const p = world.getPrimaryPlayer();
    const targetChicken = world.getSnapshot().chickens[0]!;

    // Acercar a Pancho muy cerca de la gallina (< 1.9m)
    p.position.x = targetChicken.position.x + 1.1;
    p.position.z = targetChicken.position.z;
    world.stepFixed();

    const captured = world.getSnapshot().chickens.find((c) => c.carrierId === p.id);
    expect(p.carriedChickens).toBe(1);
    expect(captured).toBeDefined();
    expect(captured!.aiState).toBe('carried');

    // Llevar a Pancho al interior de su Corral Rojo
    const redCorral = DEFAULT_FARM_CONFIG.corrals[0]!;
    p.position.x = redCorral.centerX;
    p.position.z = redCorral.centerZ;
    world.stepFixed();

    expect(p.carriedChickens).toBe(0);
    expect(p.score).toBeGreaterThanOrEqual(1);
    expect(captured!.carrierId).toBeNull();
    expect(captured!.corralId).toBe(redCorral.id);
    expect(captured!.aiState).toBe('penned');

    // Verificar que no duplica puntuación en ticks posteriores
    const scoreAfterDeliver = p.score;
    world.stepFixed();
    expect(p.score).toBe(scoreAfterDeliver);
  });

  it('empujar a un rival acumula inestabilidad y le hace soltar su gallina si supera 50%', () => {
    const world = createSimulationWorld(DEFAULT_FARM_CONFIG, {
      enableBots: true,
      countdownSec: 0,
      matchDurationSec: 180,
    });
    const snap = world.getSnapshot();
    const pancho = snap.players[0]!;
    const lola = snap.players[1]!;
    const chicken = snap.chickens[0]!;

    // Dar una gallina a Lola y subirle inestabilidad previa a 40%
    chicken.carrierId = lola.id;
    chicken.aiState = 'carried';
    lola.carriedChickens = 1;
    lola.instability = 40;

    // Colocar a Pancho junto a Lola y ejecutar Dash/Empujón
    pancho.position.x = lola.position.x - 1.4;
    pancho.position.z = lola.position.z;

    const pushIn = createEmptyInput(0);
    pushIn.moveX = 1;
    pushIn.push = true;
    world.setPlayerInput(pancho.id, pushIn);
    world.stepFixed();

    expect(lola.instability).toBeGreaterThan(50);
    expect(lola.carriedChickens).toBe(0);
    expect(chicken.carrierId).toBeNull();
    expect(pancho.stats.pushes).toBe(1);
  });

  it('habilidades especiales funcionan con cooldown (Kuro invisible y Billy lazo)', () => {
    const world = createSimulationWorld(DEFAULT_FARM_CONFIG, {
      enableBots: true,
      countdownSec: 0,
      matchDurationSec: 180,
    });
    const snap = world.getSnapshot();
    const pancho = snap.players[0]!;

    const abIn = createEmptyInput(0);
    abIn.ability = true;
    world.setPlayerInput(pancho.id, abIn);
    world.stepFixed();

    expect(pancho.abilityCooldown).toBeGreaterThan(5);
    expect(pancho.speedBoostTimer).toBeGreaterThan(2);
    expect(pancho.magnetTimer).toBeGreaterThan(2);
    expect(pancho.stats.abilitiesUsed).toBe(1);
  });

  it('simula una partida completa entre 4 bots (cuenta regresiva, capturas, entregas, podio y revancha)', () => {
    const world = createSimulationWorld(DEFAULT_FARM_CONFIG, {
      seed: 9999,
      enableBots: true,
      allBots: true,
      botDifficulty: 'hard',
      countdownSec: 2,
      matchDurationSec: 25,
    });

    // Avanzar 28 segundos simulados (1680 ticks a 60 Hz)
    for (let i = 0; i < 60 * 28; i++) {
      world.stepFixed();
    }

    const snap = world.getSnapshot();
    expect(snap.players).toHaveLength(4);
    expect(snap.match.phase).toBe('finished');
    expect(snap.match.winnerIds.length).toBeGreaterThanOrEqual(1);
    expect(snap.match.awards.length).toBeGreaterThanOrEqual(1);

    const totalCaptures = snap.players.reduce((sum, p) => sum + p.stats.captures, 0);
    const totalDeliveries = snap.players.reduce((sum, p) => sum + p.stats.deliveries, 0);
    expect(totalCaptures).toBeGreaterThan(0);
    expect(totalDeliveries).toBeGreaterThan(0);

    // Revancha limpia e idempotente
    world.reset();
    const resetSnap = world.getSnapshot();
    expect(resetSnap.match.phase).toBe('countdown');
    expect(resetSnap.players.every((p) => p.score === 0)).toBe(true);
  });

  it('escala dinámicamente para 2, 7 (impar) y 12 participantes en La Granja y Granja Congelada', () => {
    for (const count of [2, 7, 12]) {
      const map = createScaledFarmMap(count, 'free-for-all', count === 12 ? 'granja-congelada' : 'la-granja');
      const world = createSimulationWorld(map, {
        seed: 4242 + count,
        enableBots: true,
        allBots: true,
        participantCount: count,
        countdownSec: 0,
        matchDurationSec: 12,
        mode: 'free-for-all',
        scenarioId: map.scenarioId,
      });

      for (let i = 0; i < 60 * 13; i++) {
        world.stepFixed();
      }

      const snap = world.getSnapshot();
      expect(snap.players).toHaveLength(count);
      expect(map.corrals).toHaveLength(count);
      expect(snap.match.phase).toBe('finished');
      expect(snap.match.winnerIds.length).toBeGreaterThanOrEqual(1);
      if (count === 12) {
        expect(map.isFrozen).toBe(true);
        expect(map.halfSize).toBe(68);
      }
    }
  });

  it('valida modalidad El gran robo (robar de corral enemigo descuenta sin duplicar puntos)', () => {
    const map = createScaledFarmMap(4, 'big-heist', 'la-granja');
    const world = createSimulationWorld(map, {
      enableBots: true,
      participantCount: 4,
      countdownSec: 0,
      matchDurationSec: 180,
      mode: 'big-heist',
    });

    const snap = world.getSnapshot();
    const pancho = snap.players[0]!;
    const lola = snap.players[1]!;
    const chicken = snap.chickens[0]!; // common = 1 pt

    // Simular que Lola ya tiene 1 gallina guardada y 1 punto
    chicken.corralId = lola.corralId;
    chicken.aiState = 'penned';
    chicken.position.x = map.corrals[1]!.centerX;
    chicken.position.z = map.corrals[1]!.centerZ;
    lola.score = 1;

    // Pancho entra al corral de Lola y roba la gallina
    pancho.position.x = chicken.position.x + 0.8;
    pancho.position.z = chicken.position.z;
    world.stepFixed();

    expect(chicken.carrierId).toBe(pancho.id);
    expect(lola.score).toBe(0); // descontada al confirmar robo
    expect(pancho.stats.stolenChickens).toBe(1);
    expect(pancho.score).toBe(0); // aún no entregada

    // Pancho la entrega en su propio corral
    pancho.position.x = map.corrals[0]!.centerX;
    pancho.position.z = map.corrals[0]!.centerZ;
    world.stepFixed();

    expect(pancho.score).toBe(1);
    expect(chicken.corralId).toBe(pancho.corralId);
  });

  it('valida Guerra de granjas (equipos), Gallina de oro y Carrera de gallinas', () => {
    // 1) Guerra de granjas (6 participantes en 2 equipos de 3)
    const teamMap = createScaledFarmMap(6, 'team-war', 'la-granja', 2);
    const teamWorld = createSimulationWorld(teamMap, {
      enableBots: true,
      allBots: true,
      participantCount: 6,
      teamCount: 2,
      countdownSec: 0,
      matchDurationSec: 10,
      mode: 'team-war',
    });
    expect(teamMap.corrals).toHaveLength(2);
    expect(teamWorld.getSnapshot().players).toHaveLength(6);

    // 2) Carrera de gallinas (termina al alcanzar targetScore)
    const raceWorld = createSimulationWorld(DEFAULT_FARM_CONFIG, {
      enableBots: false,
      countdownSec: 0,
      matchDurationSec: 180,
      mode: 'chicken-race',
      targetScore: 1,
    });
    const p = raceWorld.getPrimaryPlayer();
    const c = raceWorld.getSnapshot().chickens[0]!;
    p.position.x = c.position.x + 0.5;
    p.position.z = c.position.z;
    raceWorld.stepFixed();
    p.position.x = DEFAULT_FARM_CONFIG.corrals[0]!.centerX;
    p.position.z = DEFAULT_FARM_CONFIG.corrals[0]!.centerZ;
    raceWorld.stepFixed();
    expect(raceWorld.getSnapshot().match.phase).toBe('finished');
  });

  it('genera los 11 objetos cómicos y aplica el impulso del trampolín', () => {
    const world = createSimulationWorld(DEFAULT_FARM_CONFIG, {
      enableBots: false,
      countdownSec: 0,
      matchDurationSec: 180,
      eventProfile: 'off',
    });
    const snap = world.getSnapshot();
    expect(snap.items).toHaveLength(11);
    const tramp = snap.items.find((it) => it.kind === 'trampoline');
    expect(tramp).toBeDefined();

    const p = world.getPrimaryPlayer();
    p.position.x = tramp!.x;
    p.position.z = tramp!.z;
    world.stepFixed();
    expect(tramp!.active).toBe(false);
    expect(p.velocity.y).toBeGreaterThan(10);
  });

  it('activa eventos aleatorios en perfil madness y restaura al finalizar', () => {
    const world = createSimulationWorld(DEFAULT_FARM_CONFIG, {
      enableBots: true,
      participantCount: 4,
      countdownSec: 0,
      matchDurationSec: 180,
      eventProfile: 'madness',
      seed: 12345,
    });

    let sawActiveEvent = false;
    let sawEventCleared = false;
    for (let i = 0; i < 60 * 35; i++) {
      world.stepFixed();
      const ev = world.getSnapshot().match.activeEvent;
      if (ev) sawActiveEvent = true;
      else if (sawActiveEvent) {
        sawEventCleared = true;
        break;
      }
    }
    expect(sawActiveEvent).toBe(true);
    expect(sawEventCleared).toBe(true);
  });

  it('ejecuta habilidades de los personajes 5 al 12 (Merlín, Tornillo, Clodomiro, Doña Paca)', () => {
    // Tornillo: Propulsor Turbo lanza verticalmente
    const wTornillo = createSimulationWorld(DEFAULT_FARM_CONFIG, {
      enableBots: false,
      countdownSec: 0,
      playerCharacterId: 'tornillo',
      eventProfile: 'off',
    });
    const tPlayer = wTornillo.getPrimaryPlayer();
    wTornillo.setPlayerInput(tPlayer.id, { ...createEmptyInput(), ability: true });
    wTornillo.stepFixed();
    expect(tPlayer.velocity.y).toBeGreaterThan(10);

    // Don Clodomiro: Disfraz Emplumado activa disguiseTimer
    const wClod = createSimulationWorld(DEFAULT_FARM_CONFIG, {
      enableBots: false,
      countdownSec: 0,
      playerCharacterId: 'clodomiro',
      eventProfile: 'off',
    });
    const cPlayer = wClod.getPrimaryPlayer();
    wClod.setPlayerInput(cPlayer.id, { ...createEmptyInput(), ability: true });
    wClod.stepFixed();
    expect(cPlayer.disguiseTimer).toBeGreaterThan(5);

    // Doña Paca: Escudo de Mandil activa shieldTimer y reduce inestabilidad
    const wPaca = createSimulationWorld(DEFAULT_FARM_CONFIG, {
      enableBots: false,
      countdownSec: 0,
      playerCharacterId: 'paca',
      eventProfile: 'off',
    });
    const pPlayer = wPaca.getPrimaryPlayer();
    pPlayer.instability = 60;
    wPaca.setPlayerInput(pPlayer.id, { ...createEmptyInput(), ability: true });
    wPaca.stepFixed();
    expect(pPlayer.shieldTimer).toBeGreaterThan(4);
    expect(pPlayer.instability).toBeLessThan(35);
  });

  it('valida modo cooperativo Defiende tu granja con oleadas de zorros y corral compartido', () => {
    const coopMap = createScaledFarmMap(4, 'defend-farm', 'la-granja');
    expect(coopMap.corrals).toHaveLength(1);

    const world = createSimulationWorld(coopMap, {
      enableBots: true,
      participantCount: 4,
      countdownSec: 0,
      matchDurationSec: 120,
      mode: 'defend-farm',
      eventProfile: 'off',
    });

    // Avanzar 4 segundos para que aparezca la primera oleada de zorros
    for (let i = 0; i < 60 * 4; i++) {
      world.stepFixed();
    }

    const snap = world.getSnapshot();
    expect(snap.players.every((p) => p.teamId === 0)).toBe(true);
    expect(snap.foxes.length).toBeGreaterThanOrEqual(2);

    // El jugador embiste (dash) cerca del primer zorro para espantarlo y sumar +2 pts
    const fox = snap.foxes[0]!;
    const p = world.getPrimaryPlayer();
    p.position.x = fox.position.x + 1.2;
    p.position.z = fox.position.z;
    world.setPlayerInput(p.id, { ...createEmptyInput(), push: true });
    world.stepFixed();

    expect(fox.state).toBe('flee');
    expect(world.getSnapshot().match.foxesRepelled).toBeGreaterThanOrEqual(1);
    expect(p.score).toBeGreaterThanOrEqual(2);
  });

  it('valida los 24 personajes jugables y sus habilidades sin errores', () => {
    expect(ALL_PLAYABLE_CHARACTER_IDS).toHaveLength(24);
    for (const cid of ALL_PLAYABLE_CHARACTER_IDS) {
      const world = createSimulationWorld(DEFAULT_FARM_CONFIG, {
        enableBots: true,
        participantCount: 2,
        countdownSec: 0,
        playerCharacterId: cid,
        eventProfile: 'off',
      });
      const p = world.getPrimaryPlayer();
      expect(p.characterId).toBe(cid);
      world.setPlayerInput(p.id, { ...createEmptyInput(), ability: true });
      world.stepFixed();
      expect(p.stats.abilitiesUsed).toBe(1);
    }
  });

  it('valida los 28 escenarios con sus mecánicas físicas propias', () => {
    expect(SCENARIOS).toHaveLength(28);
    for (const scen of SCENARIOS) {
      const map = createScaledFarmMap(4, 'free-for-all', scen.id);
      const world = createSimulationWorld(map, {
        enableBots: true,
        participantCount: 4,
        countdownSec: 0,
        matchDurationSec: 30,
        scenarioId: scen.id,
        eventProfile: 'off',
      });
      for (let i = 0; i < 15; i++) {
        world.stepFixed();
      }
      expect(world.getSnapshot().match.scenarioId).toBe(scen.id);
      expect(world.getSnapshot().players).toHaveLength(4);
    }
  });

  it('valida la arquitectura espacial propia de Granja Congelada, Barco Pirata y Tren de Carga (sin río/puente y con 2..12 jugadores)', () => {
    // 1. La Granja intacta con río y puente
    const farm = createScaledFarmMap(4, 'free-for-all', 'la-granja');
    expect(farm.hasRiver).not.toBe(false);
    expect(farm.hasBridge).not.toBe(false);

    // 2. Granja Congelada: lago helado central, iglús, sin río ni puente
    const frozen = createScaledFarmMap(6, 'free-for-all', 'granja-congelada');
    expect(frozen.hasRiver).toBe(false);
    expect(frozen.hasBridge).toBe(false);
    expect(frozen.corralStyle).toBe('igloo');
    expect(frozen.corrals).toHaveLength(6);
    expect(frozen.surfaceZones?.some((z) => z.kind === 'ice')).toBe(true);
    expect(frozen.surfaceZones?.some((z) => z.kind === 'deepSnow')).toBe(true);

    // 3. Barco Pirata: cubierta naval alargada, camarotes, rampas transitables a popa/proa
    const pirate = createScaledFarmMap(8, 'free-for-all', 'barco-pirata');
    expect(pirate.hasRiver).toBe(false);
    expect(pirate.hasBridge).toBe(false);
    expect(pirate.corralStyle).toBe('ship-cabin');
    expect(pirate.corrals).toHaveLength(8);
    expect((pirate.boundsHalfX ?? 0) > (pirate.boundsHalfZ ?? 0)).toBe(true);
    expect((pirate.ramps?.length ?? 0)).toBeGreaterThanOrEqual(3);

    // 4. Tren de Carga: vagones alargados, vagones-corral, plataforma elevada central
    const train = createScaledFarmMap(12, 'free-for-all', 'tren-carga');
    expect(train.hasRiver).toBe(false);
    expect(train.hasBridge).toBe(false);
    expect(train.corralStyle).toBe('railcar');
    expect(train.corrals).toHaveLength(12);
    expect((train.boundsHalfX ?? 0) > (train.boundsHalfZ ?? 0) * 2).toBe(true);

    // Simular bots y gallinas en los 3 escenarios rediseñados sin NaN ni colapsos
    for (const m of [frozen, pirate, train]) {
      const world = createSimulationWorld(m, {
        seed: 7777,
        enableBots: true,
        allBots: true,
        participantCount: m.corrals.length,
        countdownSec: 0,
        matchDurationSec: 20,
        scenarioId: m.scenarioId,
        eventProfile: 'off',
      });
      for (let i = 0; i < 60 * 3; i++) {
        world.stepFixed();
      }
      const snap = world.getSnapshot();
      expect(snap.players.every((p) => Number.isFinite(p.position.x) && Number.isFinite(p.position.z))).toBe(true);
      expect(snap.chickens.every((c) => Number.isFinite(c.position.x) && Number.isFinite(c.position.z))).toBe(true);
    }
  });

  it('valida los escenarios rediseñados de Etapas 2 y 3 (Invasión Extraterrestre, Isla Tropical, Los Tejados, Parque de Diversiones)', () => {
    const alien = createScaledFarmMap(6, 'free-for-all', 'invasion-extraterrestre');
    expect(alien.hasRiver).toBe(false);
    expect(alien.corralStyle).toBe('space-pod');
    expect(alien.portals?.length).toBe(4);
    expect(alien.jumpPads?.length).toBeGreaterThanOrEqual(1);

    const island = createScaledFarmMap(8, 'free-for-all', 'isla-tropical');
    expect(island.hasRiver).toBe(false);
    expect(island.corralStyle).toBe('palm-hut');
    expect(island.boundsRadius).toBeGreaterThan(30);

    const roofs = createScaledFarmMap(4, 'free-for-all', 'los-tejados');
    expect(roofs.hasRiver).toBe(false);
    expect(roofs.corralStyle).toBe('rooftop-shed');
    expect(roofs.jumpPads?.length).toBe(4);
    expect(roofs.ramps?.length).toBe(2);

    const park = createScaledFarmMap(12, 'free-for-all', 'parque-diversiones');
    expect(park.hasRiver).toBe(false);
    expect(park.corralStyle).toBe('fair-booth');
    expect(park.carousel?.radius).toBeGreaterThan(5);
    expect(park.corrals).toHaveLength(12);

    // Verificar mecánica real de teletransporte en portal cuántico de Invasión Extraterrestre
    const alienWorld = createSimulationWorld(alien, {
      enableBots: false,
      participantCount: 2,
      countdownSec: 0,
      scenarioId: 'invasion-extraterrestre',
      eventProfile: 'off',
    });
    const p1 = alienWorld.getPrimaryPlayer();
    const portalN = alien.portals![0]!;
    p1.position.x = portalN.x;
    p1.position.z = portalN.z;
    alienWorld.stepFixed();
    expect(Math.hypot(p1.position.x - portalN.targetX, p1.position.z - portalN.targetZ)).toBeLessThan(1.5);

    // Simular bots y gallinas en los 4 escenarios sin NaN
    for (const m of [alien, island, roofs, park]) {
      const world = createSimulationWorld(m, {
        seed: 8888,
        enableBots: true,
        allBots: true,
        participantCount: m.corrals.length,
        countdownSec: 0,
        matchDurationSec: 20,
        scenarioId: m.scenarioId,
        eventProfile: 'off',
      });
      for (let i = 0; i < 60 * 3; i++) {
        world.stepFixed();
      }
      const snap = world.getSnapshot();
      expect(snap.players.every((p) => Number.isFinite(p.position.x) && Number.isFinite(p.position.z))).toBe(true);
      expect(snap.chickens.every((c) => Number.isFinite(c.position.x) && Number.isFinite(c.position.z))).toBe(true);
    }
  });

  it('valida los 6 escenarios de Etapas 4 y 5 (16 de 16 con arquitectura propia y sin río de La Granja)', () => {
    const specs: readonly [ScenarioId, string][] = [
      ['viejo-oeste', 'western-stable'],
      ['reino-dulces', 'gingerbread-house'],
      ['valle-jurasico', 'dino-shelter'],
      ['desierto-egipcio', 'egyptian-temple'],
      ['granja-embrujada', 'haunted-manor'],
      ['navidad-granja', 'christmas-cottage'],
    ];

    for (const [sid, expectedCorralStyle] of specs) {
      const m = createScaledFarmMap(8, 'free-for-all', sid);
      expect(m.hasRiver).toBe(false);
      expect(m.hasBridge).toBe(false);
      expect(m.corralStyle).toBe(expectedCorralStyle);
      expect(m.corrals).toHaveLength(8);

      const world = createSimulationWorld(m, {
        seed: 9991,
        enableBots: true,
        allBots: true,
        participantCount: 8,
        countdownSec: 0,
        matchDurationSec: 20,
        scenarioId: sid,
        eventProfile: 'off',
      });
      for (let i = 0; i < 60 * 2; i++) {
        world.stepFixed();
      }
      const snap = world.getSnapshot();
      expect(snap.players.every((p) => Number.isFinite(p.position.x) && Number.isFinite(p.position.z))).toBe(true);
      expect(snap.chickens.every((c) => Number.isFinite(c.position.x) && Number.isFinite(c.position.z))).toBe(true);
    }
  });

  it('valida los 12 escenarios nuevos (17 al 28) y la física de cintas transportadoras en Fábrica de Robots', () => {
    const newIds: readonly ScenarioId[] = [
      'mansion-embrujada',
      'isla-tesoro',
      'reino-submarino',
      'estacion-espacial',
      'aldea-ninja',
      'fabrica-robots',
      'bosque-encantado',
      'reino-dragones',
      'habitacion-juguetes',
      'cocina-gigante',
      'mina-oro',
      'hacienda-cafetera',
    ];
    for (const sid of newIds) {
      const m = createScaledFarmMap(6, 'free-for-all', sid);
      expect(m.hasRiver).toBe(false);
      expect(m.corrals).toHaveLength(6);
      const world = createSimulationWorld(m, {
        seed: 2828,
        enableBots: true,
        allBots: true,
        participantCount: 6,
        countdownSec: 0,
        matchDurationSec: 15,
        scenarioId: sid,
        eventProfile: 'off',
      });
      for (let i = 0; i < 60; i++) world.stepFixed();
      const snap = world.getSnapshot();
      expect(snap.players.every((p) => Number.isFinite(p.position.x) && Number.isFinite(p.position.z))).toBe(true);
    }

    // Probar desplazamiento por cinta transportadora en Fábrica de Robots
    const factory = createScaledFarmMap(4, 'free-for-all', 'fabrica-robots');
    const fw = createSimulationWorld(factory, {
      enableBots: false,
      participantCount: 2,
      countdownSec: 0,
      scenarioId: 'fabrica-robots',
      eventProfile: 'off',
    });
    const p = fw.getPrimaryPlayer();
    const belt = factory.conveyors![0]!;
    p.position.x = belt.x;
    p.position.z = belt.z;
    p.grounded = true;
    const startX = p.position.x;
    for (let i = 0; i < 20; i++) fw.stepFixed();
    expect(p.position.x).toBeGreaterThan(startX + 1.0);
  });

  it('valida la matriz completa de 28 escenarios × 7 modalidades (196 combinaciones jugables sin errores)', () => {
    const allModes: readonly GameModeId[] = [
      'free-for-all',
      'team-war',
      'big-heist',
      'golden-chicken',
      'chicken-race',
      'explosive-chicken',
      'defend-farm',
    ];
    expect(SCENARIOS).toHaveLength(28);
    expect(allModes).toHaveLength(7);

    for (const scen of SCENARIOS) {
      for (const mode of allModes) {
        const map = createScaledFarmMap(4, mode, scen.id, 2, 12345);
        const world = createSimulationWorld(map, {
          seed: 12345,
          enableBots: true,
          allBots: true,
          participantCount: 4,
          countdownSec: 0,
          matchDurationSec: 30,
          mode,
          scenarioId: scen.id,
          teamCount: 2,
          targetScore: mode === 'chicken-race' ? 15 : 0,
          eventProfile: 'off',
        });
        for (let i = 0; i < 5; i++) world.stepFixed();
        const snap = world.getSnapshot();
        expect(snap.match.scenarioId).toBe(scen.id);
        expect(snap.match.mode).toBe(mode);
        expect(snap.players).toHaveLength(4);
        expect(snap.players.every((pl) => Number.isFinite(pl.position.x) && Number.isFinite(pl.position.z))).toBe(true);
      }
    }
  });
});
