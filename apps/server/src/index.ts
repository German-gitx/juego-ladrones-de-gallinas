import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Server } from 'socket.io';
import type {
  ClientToServerEvents,
  ServerToClientEvents,
} from '@chicken-heist/network';
import type { SimulationSnapshot } from '@chicken-heist/shared';
import { RoomManager } from './RoomManager.js';
import {
  getConfiguredHostPassword,
  parseCookieValue,
  signHostToken,
  verifyHostPassword,
  verifyHostToken,
} from './hostAuth.js';
import {
  isObject,
  parseCreatePayload,
  parseInputPacket,
  parseJoinPayload,
  parseMemberPatch,
  parseRoomConfig,
} from './validation.js';

const HOST_COOKIE_NAME = 'ch_host_auth';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const CLIENT_DIST_DIR = path.resolve(__dirname, '../../client/dist');

const MIME_TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.glb': 'model/gltf-binary',
  '.gltf': 'model/gltf+json',
  '.mp3': 'audio/mpeg',
  '.wav': 'audio/wav',
};

/** Devuelve null si la URL trae una secuencia `%` mal formada. */
function parsePathname(rawUrl: string | undefined): string | null {
  try {
    return decodeURIComponent((rawUrl ?? '/').split('?')[0] ?? '/');
  } catch {
    return null;
  }
}

function serveStaticClient(pathname: string, res: http.ServerResponse): void {

  if (pathname === '/health') {
    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
    res.end(JSON.stringify({ ok: true, service: 'chicken-heist-server', version: '1.2.1', scenarios: 28 }));
    return;
  }

  // Si el cliente compilado existe (ej. despliegue en Render), servir la app web + assets
  if (fs.existsSync(CLIENT_DIST_DIR)) {
    const requestedPath = pathname === '/' ? '/index.html' : pathname;
    const resolvedPath = path.resolve(CLIENT_DIST_DIR, `.${requestedPath}`);

    // Prevenir path traversal fuera de dist/
    if (resolvedPath.startsWith(CLIENT_DIST_DIR) && fs.existsSync(resolvedPath) && fs.statSync(resolvedPath).isFile()) {
      const ext = path.extname(resolvedPath).toLowerCase();
      const contentType = MIME_TYPES[ext] ?? 'application/octet-stream';
      const cacheControl = pathname.startsWith('/assets/')
        ? 'public, max-age=31536000, immutable'
        : ext === '.html'
          ? 'no-store, no-cache, must-revalidate'
          : 'no-cache';
      res.writeHead(200, { 'Content-Type': contentType, 'Cache-Control': cacheControl });
      fs.createReadStream(resolvedPath).pipe(res);
      return;
    }

    // Fallback SPA a index.html para enlaces de invitación (?room=CODE)
    const indexPath = path.join(CLIENT_DIST_DIR, 'index.html');
    if (fs.existsSync(indexPath)) {
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store, no-cache, must-revalidate' });
      fs.createReadStream(indexPath).pipe(res);
      return;
    }
  }

  res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8' });
  res.end('Chicken Heist! Authoritative Multiplayer Server (Socket.IO)');
}

const PORT = Number(process.env.PORT ?? 3001);
const SIM_HZ = 60;
const FIXED_DT = 1 / SIM_HZ;
const SNAPSHOT_EVERY_N_TICKS = 3; // 20 Hz snapshots autoritativos

const r2 = (n: number): number => Math.round(n * 100) / 100;

/**
 * Compacta floats a 2 decimales (precisión de 1 cm) antes de serializar JSON por WebSocket.
 * Reduce el ancho de banda por snapshot ~45% sin afectar la simulación ni la precisión visual.
 */
function compactSnapshotForNetwork(snap: SimulationSnapshot): SimulationSnapshot {
  return {
    tick: snap.tick,
    elapsedTime: r2(snap.elapsedTime),
    windmillAngle: r2(snap.windmillAngle),
    match: {
      ...snap.match,
      timeRemainingSec: r2(snap.match.timeRemainingSec),
      countdownTimer: r2(snap.match.countdownTimer),
    },
    players: snap.players.map((p) => ({
      ...p,
      position: { x: r2(p.position.x), y: r2(p.position.y), z: r2(p.position.z) },
      prevPosition: { x: r2(p.position.x), y: r2(p.position.y), z: r2(p.position.z) },
      velocity: { x: r2(p.velocity.x), y: r2(p.velocity.y), z: r2(p.velocity.z) },
      yaw: r2(p.yaw),
      prevYaw: r2(p.yaw),
      speedRatio: r2(p.speedRatio),
      instability: r2(p.instability),
      abilityCooldown: r2(p.abilityCooldown),
      dashTimer: r2(p.dashTimer),
      stunTimer: r2(p.stunTimer),
      speedBoostTimer: r2(p.speedBoostTimer),
      shieldTimer: r2(p.shieldTimer),
      magnetTimer: r2(p.magnetTimer),
      invisibleTimer: r2(p.invisibleTimer),
      slowTimer: r2(p.slowTimer),
    })),
    chickens: snap.chickens.map((c) => ({
      ...c,
      position: { x: r2(c.position.x), y: r2(c.position.y), z: r2(c.position.z) },
      prevPosition: { x: r2(c.position.x), y: r2(c.position.y), z: r2(c.position.z) },
      velocity: { x: r2(c.velocity.x), y: r2(c.velocity.y), z: r2(c.velocity.z) },
      yaw: r2(c.yaw),
      prevYaw: r2(c.yaw),
      stepPhase: r2(c.stepPhase),
      wingFlapPhase: r2(c.wingFlapPhase),
      fearLevel: r2(c.fearLevel),
      stateTimer: r2(c.stateTimer),
      targetX: r2(c.targetX),
      targetZ: r2(c.targetZ),
    })),
    items: snap.items.map((it) => ({
      ...it,
      x: r2(it.x),
      y: r2(it.y),
      z: r2(it.z),
      respawnTimer: r2(it.respawnTimer),
    })),
    foxes: snap.foxes.map((f) => ({
      ...f,
      position: { x: r2(f.position.x), y: r2(f.position.y), z: r2(f.position.z) },
      prevPosition: { x: r2(f.position.x), y: r2(f.position.y), z: r2(f.position.z) },
      velocity: { x: r2(f.velocity.x), y: r2(f.velocity.y), z: r2(f.velocity.z) },
      yaw: r2(f.yaw),
    })),
    metrics: {
      ...snap.metrics,
      stepTimeMs: r2(snap.metrics.stepTimeMs),
      physicsTimeMs: r2(snap.metrics.physicsTimeMs),
      aiTimeMs: r2(snap.metrics.aiTimeMs),
    },
  };
}

function setCorsHeaders(req: http.IncomingMessage, res: http.ServerResponse): void {
  const origin = req.headers.origin;
  if (origin) {
    res.setHeader('Access-Control-Allow-Origin', process.env.CORS_ORIGIN || origin);
    res.setHeader('Access-Control-Allow-Credentials', 'true');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  }
}

function readJsonBody(req: http.IncomingMessage): Promise<Record<string, unknown>> {
  return new Promise((resolve) => {
    let raw = '';
    req.on('data', (chunk: Buffer) => {
      raw += chunk.toString('utf8');
      if (raw.length > 8192) req.destroy();
    });
    req.on('end', () => {
      try {
        const parsed: unknown = JSON.parse(raw || '{}');
        resolve(isObject(parsed) ? parsed : {});
      } catch {
        resolve({});
      }
    });
    req.on('error', () => resolve({}));
  });
}

async function handleApiAuth(
  req: http.IncomingMessage,
  res: http.ServerResponse,
  pathname: string,
  hostPassword: string
): Promise<boolean> {
  if (!pathname.startsWith('/api/auth/')) return false;
  setCorsHeaders(req, res);

  if (req.method === 'OPTIONS') {
    res.writeHead(204);
    res.end();
    return true;
  }

  const hostAuthRequired = hostPassword.length > 0;
  const cookieToken = parseCookieValue(req.headers.cookie, HOST_COOKIE_NAME);
  const bearerHeader = req.headers.authorization?.replace(/^Bearer\s+/i, '').trim();
  const isAuthed =
    !hostAuthRequired ||
    verifyHostToken(cookieToken, hostPassword) ||
    verifyHostToken(bearerHeader, hostPassword);

  if (pathname === '/api/auth/status' && req.method === 'GET') {
    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify({ hostAuthRequired, authenticated: isAuthed }));
    return true;
  }

  if (pathname === '/api/auth/login' && req.method === 'POST') {
    const body = await readJsonBody(req);
    const candidate = typeof body.password === 'string' ? body.password : '';
    if (!verifyHostPassword(candidate, hostPassword)) {
      res.writeHead(401, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ ok: false, error: 'Contraseña de anfitrión incorrecta.' }));
      return true;
    }
    const token = hostAuthRequired ? signHostToken(hostPassword) : 'open';
    const isSecure = req.headers['x-forwarded-proto'] === 'https';
    const cookieParts = [
      `${HOST_COOKIE_NAME}=${encodeURIComponent(token)}`,
      'HttpOnly',
      'SameSite=Lax',
      'Path=/',
      'Max-Age=43200',
    ];
    if (isSecure) cookieParts.push('Secure');
    res.writeHead(200, {
      'Content-Type': 'application/json; charset=utf-8',
      'Set-Cookie': cookieParts.join('; '),
    });
    res.end(JSON.stringify({ ok: true, hostToken: token }));
    return true;
  }

  if (pathname === '/api/auth/logout' && req.method === 'POST') {
    res.writeHead(200, {
      'Content-Type': 'application/json; charset=utf-8',
      'Set-Cookie': `${HOST_COOKIE_NAME}=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0`,
    });
    res.end(JSON.stringify({ ok: true }));
    return true;
  }

  res.writeHead(404, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify({ ok: false, error: 'Not found' }));
  return true;
}

export function startMultiplayerServer(port = PORT): {
  httpServer: http.Server;
  io: Server<ClientToServerEvents, ServerToClientEvents>;
  roomManager: RoomManager;
  close: () => Promise<void>;
} {
  const hostPassword = getConfiguredHostPassword();

  const httpServer = http.createServer((req, res) => {
    const pathname = parsePathname(req.url);
    if (pathname === null) {
      res.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Bad Request');
      return;
    }
    if (pathname.startsWith('/api/auth/')) {
      handleApiAuth(req, res, pathname, hostPassword).catch((err: unknown) => {
        console.error('[ChickenHeist Server] Error en autenticación:', err);
        res.destroy();
      });
      return;
    }
    serveStaticClient(pathname, res);
  });

  const io = new Server<ClientToServerEvents, ServerToClientEvents>(httpServer, {
    pingInterval: 15000,
    pingTimeout: 30000,
    perMessageDeflate: false,
    cors: {
      origin: process.env.CORS_ORIGIN || true,
      credentials: true,
      methods: ['GET', 'POST'],
    },
  });

  const roomManager = new RoomManager();
  let serverTick = 0;

  io.on('connection', (socket) => {
    // Un fallo atendiendo a un cliente no debe tumbar el servidor de todos
    const on = (event: keyof ClientToServerEvents, handler: (...args: unknown[]) => void): void => {
      const safeHandler = (...args: unknown[]): void => {
        try {
          handler(...args);
        } catch (err) {
          console.error(`[ChickenHeist Server] Error en "${event}":`, err);
        }
      };
      socket.on(event, safeHandler as never);
    };

    /** El cliente puede omitir la función de respuesta o enviar otra cosa en su lugar. */
    const reply = <T>(cb: unknown, value: T): void => {
      if (typeof cb === 'function') (cb as (v: T) => void)(value);
    };
    const badRequest = { ok: false, error: 'Petición inválida.' };

    on('room:create', (raw, cb) => {
      const payload = parseCreatePayload(raw);
      if (!payload) return reply(cb, badRequest);
      if (hostPassword.length > 0) {
        const cookieToken = parseCookieValue(socket.handshake.headers.cookie, HOST_COOKIE_NAME);
        const authToken =
          payload.hostToken ??
          (typeof socket.handshake.auth?.hostToken === 'string'
            ? socket.handshake.auth.hostToken
            : undefined);
        if (
          !verifyHostToken(cookieToken, hostPassword) &&
          !verifyHostToken(authToken, hostPassword)
        ) {
          return reply(cb, {
            ok: false,
            error: 'Solo el anfitrión autorizado con contraseña puede crear salas.',
          });
        }
      }
      const res = roomManager.createRoom(socket.id, payload);
      if (res.ok && res.code && res.room) {
        void socket.join(res.code);
        io.to(res.code).emit('room:state', res.room);
      }
      reply(cb, res);
    });

    on('room:join', (raw, cb) => {
      const payload = parseJoinPayload(raw);
      if (!payload) return reply(cb, badRequest);
      const res = roomManager.joinRoom(socket.id, payload);
      if (res.ok && res.code && res.room) {
        void socket.join(res.code);
        io.to(res.code).emit('room:state', res.room);

        const managed = roomManager.getRoomByCode(res.code);
        if (managed?.world) {
          const member = managed.members.find((m) => m.socketId === socket.id);
          if (managed.status === 'playing') {
            // Reconexión o espectador con la partida en curso: sincronizar inicio
            socket.emit('game:started', {
              room: res.room,
              mapSeed: managed.mapSeed,
              localPlayerId: member?.isSpectator ? null : (member?.playerId ?? null),
              isSpectator: Boolean(member?.isSpectator),
            });
            socket.emit('game:snapshot', managed.world.getSnapshot());
          } else if (payload.sessionToken && member?.playerId === res.localPlayerId) {
            // Se desconectó antes del final: enviar el resultado de la partida
            const snap = managed.world.getSnapshot();
            if (snap.players.some((p) => p.id === member?.playerId)) {
              socket.emit('game:snapshot', snap);
            }
          }
        }
      }
      reply(cb, res);
    });

    on('room:updateMember', (raw, cb) => {
      const patch = parseMemberPatch(raw);
      if (!patch) return reply(cb, badRequest);
      const res = roomManager.updateMember(socket.id, patch);
      if (res.room) {
        const serialized = roomManager.serializeRoom(res.room);
        io.to(res.room.code).emit('room:state', serialized);
        reply(cb, { ok: true, room: serialized });
      } else {
        reply(cb, { ok: false, error: res.error ?? 'No se pudo actualizar.' });
      }
    });

    on('room:updateConfig', (raw) => {
      const room = roomManager.updateConfig(socket.id, parseRoomConfig(raw));
      if (room) {
        io.to(room.code).emit('room:state', roomManager.serializeRoom(room));
      }
    });

    on('room:kick', (targetSocketId) => {
      if (typeof targetSocketId !== 'string') return;
      const res = roomManager.kickMember(socket.id, targetSocketId);
      if (res) {
        io.to(targetSocketId).emit('room:kicked', {
          reason: 'El anfitrión te ha expulsado de la sala.',
        });
        const targetSocket = io.sockets.sockets.get(targetSocketId);
        void targetSocket?.leave(res.room.code);
        io.to(res.room.code).emit('room:state', roomManager.serializeRoom(res.room));
      }
    });

    const emitMatchStart = (cb: unknown): void => {
      const res = roomManager.startMatch(socket.id);
      if (res.ok && res.managedRoom && res.room) {
        const managed = res.managedRoom;
        for (const m of managed.members) {
          if (!m.connected) continue;
          io.to(m.socketId).emit('game:started', {
            room: res.room,
            mapSeed: managed.mapSeed,
            localPlayerId: m.isSpectator ? null : m.playerId,
            isSpectator: m.isSpectator,
          });
        }
      }
      // `managedRoom` es estado interno (incluye tokens de sesión): no se envía al cliente
      const { managedRoom: _internal, ...publicResult } = res;
      reply(cb, publicResult);
    };

    on('room:start', (cb) => emitMatchStart(cb));
    on('room:rematch', (cb) => emitMatchStart(cb));

    on('game:input', (raw) => {
      const packet = parseInputPacket(raw);
      if (packet) roomManager.handleInput(socket.id, packet);
    });

    on('room:leave', () => {
      const existing = roomManager.getRoomBySocket(socket.id);
      const code = existing?.code;
      const updated = roomManager.leaveRoom(socket.id, false);
      if (code) void socket.leave(code);
      if (updated) {
        io.to(updated.code).emit('room:state', roomManager.serializeRoom(updated));
      }
    });

    socket.on('disconnect', () => {
      const updated = roomManager.leaveRoom(socket.id, true);
      if (updated) {
        io.to(updated.code).emit('room:state', roomManager.serializeRoom(updated));
      }
    });
  });

  // Bucle de simulación autoritativo a 60 Hz con acumulador de reloj real (evita cámara lenta en Render)
  // y emisión volátil compactada a 20 Hz (evita acumulación de paquetes viejos en móvil/4G).
  let lastTickWallMs = performance.now();
  let accumulatorSec = 0;

  const tickInterval = setInterval(() => {
    const nowMs = performance.now();
    const elapsedSec = Math.min(0.1, Math.max(0, (nowMs - lastTickWallMs) / 1000));
    lastTickWallMs = nowMs;
    accumulatorSec += elapsedSec;

    let steps = 0;
    const maxSteps = 4;
    while (accumulatorSec >= FIXED_DT && steps < maxSteps) {
      accumulatorSec -= FIXED_DT;
      steps += 1;
      serverTick += 1;

      if (serverTick % (SIM_HZ * 30) === 0) {
        roomManager.cleanupExpiredRooms();
      }

      const shouldBroadcast = serverTick % SNAPSHOT_EVERY_N_TICKS === 0;
      for (const room of roomManager.getAllActiveRooms()) {
        if (room.status !== 'playing') continue;
        const { stepped, finished } = roomManager.stepRoomFixedOnly(room, FIXED_DT);
        if (!stepped) continue;

        if (finished) {
          const finalSnap = roomManager.getRoomSnapshot(room);
          if (finalSnap) {
            // El snapshot final siempre se envía de forma garantizada (no volátil)
            io.to(room.code).emit('game:snapshot', compactSnapshotForNetwork(finalSnap));
          }
          io.to(room.code).emit('room:state', roomManager.serializeRoom(room));
        } else if (shouldBroadcast) {
          const snap = roomManager.getRoomSnapshot(room);
          if (snap) {
            io.to(room.code).volatile.emit('game:snapshot', compactSnapshotForNetwork(snap));
          }
        }
      }
    }
  }, 15);

  httpServer.listen(port, '0.0.0.0', () => {
    console.log(`[ChickenHeist Server] Escuchando en http://localhost:${port}`);
  });

  return {
    httpServer,
    io,
    roomManager,
    close: async () => {
      clearInterval(tickInterval);
      await new Promise<void>((resolve) => io.close(() => resolve()));
      await new Promise<void>((resolve) => httpServer.close(() => resolve()));
    },
  };
}

// Ejecutar automáticamente solo cuando se invoca directamente como script principal
const isDirectRun =
  process.argv[1] &&
  (process.argv[1].endsWith('index.ts') || process.argv[1].endsWith('index.js'));
if (isDirectRun) {
  startMultiplayerServer();
}
