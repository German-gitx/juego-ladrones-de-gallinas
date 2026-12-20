import { describe, expect, it } from 'vitest';
import { RoomManager } from './RoomManager.js';
import {
  parseCookieValue,
  signHostToken,
  verifyHostPassword,
  verifyHostToken,
} from './hostAuth.js';

describe('RoomManager — Servidor Autoritativo de Salas (Etapa 5)', () => {
  it('crea sala privada con código de 6 caracteres, PIN opcional y anfitrión', () => {
    const mgr = new RoomManager();
    const res = mgr.createRoom('sock-1', {
      name: 'PanchoHost',
      characterId: 'pancho',
      pin: '1234',
      config: { maxPlayers: 6, mode: 'big-heist' },
    });

    expect(res.ok).toBe(true);
    expect(res.code).toHaveLength(6);
    expect(res.sessionToken).toBeTruthy();
    expect(res.room?.hasPin).toBe(true);
    expect(res.room?.hostSocketId).toBe('sock-1');
    expect(res.room?.config.maxPlayers).toBe(6);
    expect(res.room?.members).toHaveLength(1);
    expect(res.room?.members[0]?.isHost).toBe(true);
  });

  it('valida PIN al unirse y permite espectadores sin consumir cupo de jugador', () => {
    const mgr = new RoomManager();
    const created = mgr.createRoom('host', {
      name: 'Host',
      characterId: 'pancho',
      pin: '9999',
      config: { maxPlayers: 2 },
    });
    const code = created.code!;

    const badPin = mgr.joinRoom('p2', {
      code,
      name: 'Lola',
      characterId: 'lola',
      pin: '0000',
    });
    expect(badPin.ok).toBe(false);

    const joined = mgr.joinRoom('p2', {
      code,
      name: 'Lola',
      characterId: 'lola',
      pin: '9999',
    });
    expect(joined.ok).toBe(true);
    expect(joined.room?.members).toHaveLength(2);

    // Sala llena para jugadores (2/2), pero espectador entra sin problema
    const thirdPlayer = mgr.joinRoom('p3', {
      code,
      name: 'Billy',
      characterId: 'billy',
      pin: '9999',
    });
    expect(thirdPlayer.ok).toBe(false);

    const spec = mgr.joinRoom('spec-1', {
      code,
      name: 'Espectador',
      characterId: 'kuro',
      pin: '9999',
      spectator: true,
    });
    expect(spec.ok).toBe(true);
    expect(spec.room?.spectatorCount).toBe(1);
    expect(spec.room?.members).toHaveLength(2);
  });

  it('valida permisos de anfitrión para configurar, expulsar e iniciar partida', () => {
    const mgr = new RoomManager();
    const created = mgr.createRoom('host', { name: 'Host', characterId: 'pancho' });
    const code = created.code!;
    mgr.joinRoom('guest', { code, name: 'Guest', characterId: 'billy' });

    expect(mgr.updateConfig('guest', { maxPlayers: 8 })).toBeNull();
    expect(mgr.kickMember('guest', 'host')).toBeNull();
    expect(mgr.startMatch('guest').ok).toBe(false);

    const kicked = mgr.kickMember('host', 'guest');
    expect(kicked?.kicked).toBe(true);
    expect(mgr.getRoomByCode(code)?.members).toHaveLength(1);
  });

  it('soporta hasta 12 participantes, reconexión por token y transferencia de anfitrión', () => {
    const mgr = new RoomManager();
    const created = mgr.createRoom('s1', {
      name: 'P1',
      characterId: 'pancho',
      config: { maxPlayers: 12, fillWithBots: true },
    });
    const code = created.code!;
    const p2 = mgr.joinRoom('s2', { code, name: 'P2', characterId: 'lola' });
    expect(p2.ok).toBe(true);

    const started = mgr.startMatch('s1');
    expect(started.ok).toBe(true);
    expect(started.managedRoom?.world?.getSnapshot().players).toHaveLength(12);

    // Host se desconecta durante partida: transfiere host a s2 y conserva identidad para reconexión
    const afterLeave = mgr.leaveRoom('s1', true);
    expect(afterLeave?.hostSocketId).toBe('s2');

    // Reconexión con sessionToken recupera el mismo playerId
    const reconn = mgr.joinRoom('s1-new', {
      code,
      name: 'P1',
      characterId: 'pancho',
      sessionToken: created.sessionToken,
    });
    expect(reconn.ok).toBe(true);
    expect(reconn.localPlayerId).toBe(created.localPlayerId);
  });

  it('aplica deduplicación de secuencia, rate-limit y simulación autoritativa 60 Hz', () => {
    const mgr = new RoomManager();
    const created = mgr.createRoom('s1', { name: 'Pancho', characterId: 'pancho' });
    const started = mgr.startMatch('s1');
    const room = started.managedRoom!;

    const baseInput = {
      moveX: 1,
      moveZ: 0,
      jump: false,
      sprint: true,
      action: false,
      ability: false,
      push: false,
      drop: false,
      cameraYaw: 0,
      clientTimeMs: 1000,
    };

    expect(mgr.handleInput('s1', { ...baseInput, sequence: 1 })).toBe(true);
    // Paquete duplicado o fuera de orden rechazado
    expect(mgr.handleInput('s1', { ...baseInput, sequence: 1 })).toBe(false);
    expect(mgr.handleInput('s1', { ...baseInput, sequence: 0 })).toBe(false);

    // Rate-limit: más de 75 paquetes por segundo rechazado
    let rejected = false;
    for (let seq = 2; seq <= 90; seq++) {
      if (!mgr.handleInput('s1', { ...baseInput, sequence: seq })) {
        rejected = true;
        break;
      }
    }
    expect(rejected).toBe(true);

    const snap = mgr.stepRoom(room, 1 / 60);
    expect(snap).not.toBeNull();
    expect(snap?.players[0]?.id).toBe(created.localPlayerId);
  });

  it('vuelve al vestíbulo al terminar la partida y la revancha acepta entradas', () => {
    const mgr = new RoomManager();
    const created = mgr.createRoom('s1', {
      name: 'Pancho',
      characterId: 'pancho',
      config: { durationSec: 30 },
    });
    const room = mgr.startMatch('s1').managedRoom!;
    const input = {
      moveX: 1,
      moveZ: 0,
      jump: false,
      sprint: false,
      action: false,
      ability: false,
      push: false,
      drop: false,
      cameraYaw: 0,
      clientTimeMs: 0,
    };
    expect(mgr.handleInput('s1', { ...input, sequence: 50 })).toBe(true);

    let snap = mgr.stepRoom(room);
    for (let i = 0; i < 60 * 120 && snap && snap.match.phase !== 'finished'; i++) {
      snap = mgr.stepRoom(room);
    }
    expect(snap?.match.phase).toBe('finished');
    expect(room.status).toBe('lobby');
    expect(mgr.stepRoom(room)).toBeNull();

    // Tras la partida pueden entrar jugadores nuevos
    const late = mgr.joinRoom('s2', { code: created.code!, name: 'Lola', characterId: 'lola' });
    expect(late.ok).toBe(true);

    // La revancha numera las entradas desde cero otra vez
    expect(mgr.startMatch('s1').ok).toBe(true);
    expect(mgr.handleInput('s1', { ...input, sequence: 1 })).toBe(true);
  });

  it('valida contraseña de anfitrión (HOST_PASSWORD) y tokens firmados HMAC', () => {
    const secret = 'mi-clave-secreta-2026';
    expect(verifyHostPassword('mi-clave-secreta-2026', secret)).toBe(true);
    expect(verifyHostPassword('incorrecta', secret)).toBe(false);

    const now = 1_700_000_000_000;
    const token = signHostToken(secret, now);
    expect(verifyHostToken(token, secret, now + 5000)).toBe(true);
    expect(verifyHostToken(`${token}tampered`, secret, now + 5000)).toBe(false);
    // Token expirado (>12h)
    expect(verifyHostToken(token, secret, now + 13 * 60 * 60 * 1000)).toBe(false);

    expect(parseCookieValue(`foo=1; ch_host_auth=${encodeURIComponent(token)}; bar=2`, 'ch_host_auth')).toBe(
      token
    );
  });

  it('permite selección de personaje al anfitrión/invitados, valida exclusividad y conserva personaje en partida', () => {
    const mgr = new RoomManager();
    const created = mgr.createRoom('host', {
      name: 'Yermain',
      characterId: 'merlin',
      config: { maxPlayers: 4, duplicateRule: 'unique-per-match' },
    });
    const code = created.code!;
    expect(created.room?.members[0]?.characterId).toBe('merlin');

    // El anfitrión cambia a Tornillo desde la sala sin recrearla
    const hostChange = mgr.updateMember('host', { characterId: 'tornillo' });
    expect(hostChange.room).not.toBeNull();
    expect(hostChange.room?.members[0]?.characterId).toBe('tornillo');

    // Invitado intenta elegir Tornillo -> reasignado automáticamente o rechazado al cambiar
    const guestJoin = mgr.joinRoom('guest', { code, name: 'Ana', characterId: 'lola' });
    expect(guestJoin.ok).toBe(true);
    const conflict = mgr.updateMember('guest', { characterId: 'tornillo' });
    expect(conflict.room).toBeNull();
    expect(conflict.error).toContain('Tornillo');

    // Al iniciar partida, el anfitrión conserva exactamente Tornillo (nunca vuelve a Pancho)
    const started = mgr.startMatch('host');
    expect(started.ok).toBe(true);
    const hostPlayer = started.managedRoom?.world?.getSnapshot().players.find(
      (p) => p.id === created.localPlayerId
    );
    expect(hostPlayer?.characterId).toBe('tornillo');
  });

  it('mantiene viva la sala ante desconexión temporal del anfitrión para que los invitados puedan unirse con el enlace', () => {
    const mgr = new RoomManager();
    const created = mgr.createRoom('host-1', { name: 'Anfitrion', characterId: 'pancho' });
    const code = created.code!;

    // El anfitrión se desconecta brevemente (ej. cambia a WhatsApp para pegar el enlace)
    const afterDisc = mgr.leaveRoom('host-1', true);
    expect(afterDisc).not.toBeNull();
    expect(mgr.getRoomByCode(code)).toBeDefined();

    // Un invitado abre el enlace ?room=CODE y puede unirse sin error de "código no válido"
    const guest = mgr.joinRoom('guest-1', { code, name: 'Amigo', characterId: 'billy' });
    expect(guest.ok).toBe(true);
    expect(guest.room?.members).toHaveLength(2);

    // El anfitrión vuelve a la pestaña y reconecta con su sessionToken
    const hostBack = mgr.joinRoom('host-2', {
      code,
      name: 'Anfitrion',
      characterId: 'pancho',
      sessionToken: created.sessionToken,
    });
    expect(hostBack.ok).toBe(true);
    expect(hostBack.localPlayerId).toBe(created.localPlayerId);
  });
});
