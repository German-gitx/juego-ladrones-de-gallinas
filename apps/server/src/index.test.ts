import http from 'node:http';
import type { AddressInfo } from 'node:net';
import { once } from 'node:events';
import { io as connect } from 'socket.io-client';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startMultiplayerServer } from './index.js';

describe('Servidor: entradas mal formadas', () => {
  let server: ReturnType<typeof startMultiplayerServer>;
  let port: number;

  beforeAll(async () => {
    server = startMultiplayerServer(0);
    if (!server.httpServer.listening) await once(server.httpServer, 'listening');
    port = (server.httpServer.address() as AddressInfo).port;
  });

  afterAll(async () => {
    await server.close();
  });

  function request(path: string, options: http.RequestOptions = {}, body?: string): Promise<number> {
    return new Promise((resolve, reject) => {
      const req = http.request({ host: '127.0.0.1', port, path, ...options }, (res) => {
        res.resume();
        resolve(res.statusCode ?? 0);
      });
      req.on('error', reject);
      req.end(body);
    });
  }

  it('sobrevive a URLs, cookies y cuerpos inválidos', async () => {
    expect(await request('/%')).toBe(400);
    expect(await request('/api/auth/status', { headers: { cookie: 'ch_host_auth=%' } })).toBe(200);
    await request('/api/auth/login', { method: 'POST' }, 'null');
    expect(await request('/health')).toBe(200);
  });

  it('sobrevive a eventos Socket.IO mal formados y sigue atendiendo', async () => {
    const socket = connect(`http://127.0.0.1:${port}`, { transports: ['websocket'] });
    await waitFor(socket, 'connect');
    const raw = socket as unknown as {
      emit(event: string, ...args: unknown[]): void;
      emitWithAck(event: string, ...args: unknown[]): Promise<{ ok: boolean; code?: string }>;
    };

    for (const event of [
      'room:create',
      'room:join',
      'room:updateMember',
      'room:updateConfig',
      'room:kick',
      'room:start',
      'room:rematch',
      'game:input',
    ]) {
      raw.emit(event);
      raw.emit(event, null);
      raw.emit(event, 'x', 'y');
      raw.emit(event, { name: 5, code: {}, sequence: 'a' });
    }

    expect((await raw.emitWithAck('room:join', {})).ok).toBe(false);

    const created = await raw.emitWithAck('room:create', {
      name: 'Host',
      characterId: 'toString',
      config: { scenarioId: 'no-existe', mode: 42, maxPlayers: 'muchos' },
    });
    expect(created.ok).toBe(true);

    const started = await raw.emitWithAck('room:start');
    expect(started.ok).toBe(true);
    expect(started).not.toHaveProperty('managedRoom');
    socket.disconnect();
  });

  it('al terminar la partida envía el resultado y devuelve la sala al vestíbulo', async () => {
    const socket = connect(`http://127.0.0.1:${port}`, { transports: ['websocket'] });
    await waitFor(socket, 'connect');
    const created = await socket.emitWithAck('room:create', {
      name: 'Host',
      characterId: 'pancho',
      config: { durationSec: 30 },
    });
    expect((await socket.timeout(2000).emitWithAck('room:start')).ok).toBe(true);

    let finishedSnapshot = false;
    const backToLobby = new Promise<void>((resolve) => {
      socket.on('game:snapshot', (snap: { match: { phase: string } }) => {
        if (snap.match.phase === 'finished') finishedSnapshot = true;
      });
      socket.on('room:state', (state: { status: string }) => {
        if (state.status === 'lobby') resolve();
      });
    });

    // Adelantar la simulación hasta casi el final para no esperar en tiempo real
    const world = server.roomManager.getRoomByCode(created.code!)!.world!;
    while (world.getSnapshot().match.timeRemainingSec > 0.2) world.stepFixed(1 / 60);

    await backToLobby;
    expect(finishedSnapshot).toBe(true);
    socket.disconnect();
  });
});

function waitFor(socket: { once(event: string, cb: () => void): unknown }, event: string): Promise<void> {
  return new Promise((resolve) => socket.once(event, () => resolve()));
}
