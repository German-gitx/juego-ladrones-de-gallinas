import { io, type Socket } from 'socket.io-client';
import type { CharacterId, PlayerInput, SimulationSnapshot } from '@chicken-heist/shared';
import type {
  ClientToServerEvents,
  CreateRoomPayload,
  GameStartedPacket,
  JoinRoomPayload,
  RoomActionResult,
  RoomConfig,
  RoomStatePacket,
  ServerToClientEvents,
} from '@chicken-heist/network';

export interface OnlineClientCallbacks {
  onRoomState?: (room: RoomStatePacket) => void;
  onGameStarted?: (payload: GameStartedPacket) => void;
  onSnapshot?: (snapshot: SimulationSnapshot) => void;
  onKicked?: (reason: string) => void;
  onConnectionChange?: (connected: boolean, message?: string) => void;
}

const SESSION_KEY = 'chicken_heist_online_session_v1';
const HOST_TOKEN_KEY = 'chicken_heist_host_token_v1';

interface StoredSession {
  code: string;
  sessionToken: string;
}

export class OnlineClient {
  private socket: Socket<ServerToClientEvents, ClientToServerEvents> | null = null;
  private currentRoom: RoomStatePacket | null = null;
  private localPlayerId: string | null = null;
  private inputSequence = 0;
  private lastInputHash = '';
  private lastInputSentMs = 0;

  constructor(private readonly callbacks: OnlineClientCallbacks = {}) {}

  private getServerUrl(): string {
    const envUrl = (import.meta as unknown as { env?: Record<string, string | undefined> }).env
      ?.VITE_SERVER_URL;
    if (envUrl) return envUrl;
    // En desarrollo local con Vite (:5173), conectar al servidor Socket.IO en :3001
    if (window.location.port === '5173') {
      const host = window.location.hostname || 'localhost';
      return `http://${host}:3001`;
    }
    // En producción (Render u otro hosting unificado), usar el mismo origen (HTTPS/WSS)
    return window.location.origin;
  }

  private getStoredHostToken(): string | undefined {
    try {
      return sessionStorage.getItem(HOST_TOKEN_KEY) ?? undefined;
    } catch {
      return undefined;
    }
  }

  private saveHostToken(token: string): void {
    try {
      sessionStorage.setItem(HOST_TOKEN_KEY, token);
    } catch {
      // Ignorar
    }
  }

  public async checkHostAuth(): Promise<{ hostAuthRequired: boolean; authenticated: boolean }> {
    try {
      const token = this.getStoredHostToken();
      const headers: Record<string, string> = {};
      if (token) headers.Authorization = `Bearer ${token}`;
      const res = await fetch(`${this.getServerUrl()}/api/auth/status`, {
        method: 'GET',
        credentials: 'include',
        headers,
      });
      if (!res.ok) return { hostAuthRequired: false, authenticated: true };
      const data = (await res.json()) as {
        hostAuthRequired?: boolean;
        authenticated?: boolean;
      };
      return {
        hostAuthRequired: Boolean(data.hostAuthRequired),
        authenticated: Boolean(data.authenticated),
      };
    } catch {
      // Si el servidor online no está encendido en local, permitir juego offline normal
      return { hostAuthRequired: false, authenticated: true };
    }
  }

  public async loginAsHost(password: string): Promise<{ ok: boolean; error?: string }> {
    try {
      const res = await fetch(`${this.getServerUrl()}/api/auth/login`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password }),
      });
      const data = (await res.json()) as { ok?: boolean; error?: string; hostToken?: string };
      if (!res.ok || !data.ok) {
        return { ok: false, error: data.error ?? 'Contraseña incorrecta.' };
      }
      if (data.hostToken) {
        this.saveHostToken(data.hostToken);
      }
      return { ok: true };
    } catch {
      return { ok: false, error: 'No se pudo conectar con el servidor de autenticación.' };
    }
  }

  private ensureSocket(): Promise<Socket<ServerToClientEvents, ClientToServerEvents>> {
    if (this.socket?.connected) {
      return Promise.resolve(this.socket);
    }

    return new Promise((resolve, reject) => {
      if (!this.socket) {
        this.socket = io(this.getServerUrl(), {
          transports: ['websocket', 'polling'],
          withCredentials: true,
          auth: { hostToken: this.getStoredHostToken() },
          timeout: 10000,
          reconnection: true,
          reconnectionAttempts: 12,
          reconnectionDelay: 1000,
        });

        this.socket.on('connect', () => {
          this.callbacks.onConnectionChange?.(true);
          // Re-unirse automáticamente si se reconectó tras una pausa breve (ej. cambiar de pestaña en móvil)
          if (this.currentRoom) {
            const code = this.currentRoom.code;
            const token = this.getStoredTokenFor(code);
            if (token) {
              this.socket?.emit(
                'room:join',
                {
                  code,
                  name: 'Jugador',
                  characterId: 'pancho',
                  sessionToken: token,
                },
                (res) => {
                  if (res.ok && res.room) {
                    this.currentRoom = res.room;
                    this.callbacks.onRoomState?.(res.room);
                  }
                }
              );
            }
          }
        });

        this.socket.on('disconnect', () => {
          this.callbacks.onConnectionChange?.(false, 'Desconectado del servidor');
        });

        this.socket.on('room:state', (room) => {
          this.currentRoom = room;
          this.callbacks.onRoomState?.(room);
        });

        this.socket.on('game:started', (payload) => {
          this.currentRoom = payload.room;
          this.localPlayerId = payload.localPlayerId;
          this.inputSequence = 0;
          this.callbacks.onGameStarted?.(payload);
        });

        this.socket.on('game:snapshot', (snapshot) => {
          this.callbacks.onSnapshot?.(snapshot);
        });

        this.socket.on('room:kicked', ({ reason }) => {
          this.currentRoom = null;
          this.localPlayerId = null;
          this.clearStoredSession();
          this.callbacks.onKicked?.(reason);
        });
      }

      const sock = this.socket;
      const onConnect = (): void => {
        sock.off('connect_error', onError);
        resolve(sock);
      };
      const onError = (err: Error): void => {
        sock.off('connect', onConnect);
        reject(new Error(`No se pudo conectar al servidor (${err.message}). Verifica que npm run dev:server esté activo.`));
      };

      sock.once('connect', onConnect);
      sock.once('connect_error', onError);
      if (!sock.connected) {
        sock.connect();
      }
    });
  }

  private saveSession(code: string, sessionToken: string): void {
    try {
      sessionStorage.setItem(SESSION_KEY, JSON.stringify({ code, sessionToken }));
    } catch {
      // Ignorar si sessionStorage no está disponible
    }
  }

  private getStoredTokenFor(code: string): string | undefined {
    try {
      const raw = sessionStorage.getItem(SESSION_KEY);
      if (!raw) return undefined;
      const parsed = JSON.parse(raw) as Partial<StoredSession>;
      if (parsed.code === code.toUpperCase() && parsed.sessionToken) {
        return parsed.sessionToken;
      }
    } catch {
      return undefined;
    }
    return undefined;
  }

  private clearStoredSession(): void {
    try {
      sessionStorage.removeItem(SESSION_KEY);
    } catch {
      // Ignorar
    }
  }

  public getSocketId(): string | null {
    return this.socket?.id ?? null;
  }

  public getCurrentRoom(): RoomStatePacket | null {
    return this.currentRoom;
  }

  public getLocalPlayerId(): string | null {
    return this.localPlayerId;
  }

  public isHost(): boolean {
    return Boolean(this.currentRoom && this.socket?.id && this.currentRoom.hostSocketId === this.socket.id);
  }

  public async createRoom(payload: CreateRoomPayload): Promise<RoomActionResult> {
    try {
      const sock = await this.ensureSocket();
      return await new Promise<RoomActionResult>((resolve) => {
        sock.emit('room:create', { ...payload, hostToken: this.getStoredHostToken() }, (res) => {
          if (res.ok && res.room) {
            this.currentRoom = res.room;
            this.localPlayerId = res.localPlayerId ?? null;
            if (res.code && res.sessionToken) {
              this.saveSession(res.code, res.sessionToken);
            }
          }
          resolve(res);
        });
      });
    } catch (err) {
      return { ok: false, error: (err as Error).message };
    }
  }

  public async joinRoom(payload: JoinRoomPayload): Promise<RoomActionResult> {
    try {
      const sock = await this.ensureSocket();
      const normalizedCode = payload.code.trim().toUpperCase();
      const storedToken = payload.sessionToken ?? this.getStoredTokenFor(normalizedCode);
      return await new Promise<RoomActionResult>((resolve) => {
        sock.emit(
          'room:join',
          {
            ...payload,
            code: normalizedCode,
            sessionToken: storedToken,
          },
          (res) => {
            if (res.ok && res.room) {
              this.currentRoom = res.room;
              this.localPlayerId = res.localPlayerId ?? null;
              if (res.code && res.sessionToken) {
                this.saveSession(res.code, res.sessionToken);
              }
            }
            resolve(res);
          }
        );
      });
    } catch (err) {
      return { ok: false, error: (err as Error).message };
    }
  }

  public leaveRoom(): void {
    if (this.socket?.connected) {
      this.socket.emit('room:leave');
    }
    this.currentRoom = null;
    this.localPlayerId = null;
    this.clearStoredSession();
  }

  public updateMember(payload: {
    name?: string;
    characterId?: CharacterId;
    accentColor?: string;
    teamId?: number;
    ready?: boolean;
  }): Promise<RoomActionResult> {
    if (!this.socket?.connected) {
      return Promise.resolve({ ok: false, error: 'Sin conexión al servidor.' });
    }
    return new Promise<RoomActionResult>((resolve) => {
      this.socket!.emit('room:updateMember', payload, (res) => {
        if (res?.ok && res.room) {
          this.currentRoom = res.room;
        }
        resolve(res ?? { ok: true });
      });
    });
  }

  public updateConfig(payload: Partial<RoomConfig>): void {
    this.socket?.emit('room:updateConfig', payload);
  }

  public kick(targetSocketId: string): void {
    this.socket?.emit('room:kick', targetSocketId);
  }

  public async startMatch(): Promise<RoomActionResult> {
    if (!this.socket?.connected) {
      return { ok: false, error: 'Sin conexión al servidor.' };
    }
    return new Promise<RoomActionResult>((resolve) => {
      this.socket!.emit('room:start', (res) => resolve(res));
    });
  }

  public async rematch(): Promise<RoomActionResult> {
    if (!this.socket?.connected) {
      return { ok: false, error: 'Sin conexión al servidor.' };
    }
    return new Promise<RoomActionResult>((resolve) => {
      this.socket!.emit('room:rematch', (res) => resolve(res));
    });
  }

  public sendInput(input: PlayerInput): void {
    if (!this.socket?.connected) return;
    const mx = Math.round(input.moveX * 1000) / 1000;
    const mz = Math.round(input.moveZ * 1000) / 1000;
    const yaw = Math.round(input.cameraYaw * 1000) / 1000;
    const hash = `${mx}|${mz}|${input.jump ? 1 : 0}${input.sprint ? 1 : 0}${input.action ? 1 : 0}${input.ability ? 1 : 0}${input.push ? 1 : 0}${input.drop ? 1 : 0}|${yaw}`;
    const now = performance.now();
    // Si el jugador no cambió su entrada y está quieto, enviar solo heartbeat cada 140 ms
    const isIdle = mx === 0 && mz === 0 && !input.jump && !input.action && !input.ability && !input.push && !input.drop;
    if (isIdle && hash === this.lastInputHash && now - this.lastInputSentMs < 140) {
      return;
    }
    this.lastInputHash = hash;
    this.lastInputSentMs = now;
    this.inputSequence += 1;
    // Emisión volátil para que inputs atrasados nunca se acumulen en cola en redes móviles
    this.socket.volatile.emit('game:input', {
      ...input,
      moveX: mx,
      moveZ: mz,
      cameraYaw: yaw,
      sequence: this.inputSequence,
      clientTimeMs: now,
    });
  }

  public dispose(): void {
    this.leaveRoom();
    this.socket?.disconnect();
    this.socket = null;
  }
}
