import crypto from 'node:crypto';
import { clamp } from '@chicken-heist/shared';
import type { CharacterId, SimulationSnapshot } from '@chicken-heist/shared';
import { createScaledFarmMap } from '@chicken-heist/game-config';
import {
  createSimulationWorld,
  type HumanParticipantSlot,
  type SimulationWorld,
} from '@chicken-heist/simulation';
import type {
  CreateRoomPayload,
  JoinRoomPayload,
  NetworkInputPacket,
  RoomActionResult,
  RoomConfig,
  RoomMemberInfo,
  RoomStatePacket,
} from '@chicken-heist/network';

interface InternalMember extends RoomMemberInfo {
  socketId: string;
  readonly sessionToken: string;
  lastSeq: number;
  packetsThisSec: number;
  rateWindowStartMs: number;
}

export interface ManagedRoom {
  readonly code: string;
  readonly pin: string;
  hostSocketId: string;
  status: 'lobby' | 'playing';
  config: RoomConfig;
  readonly members: InternalMember[];
  mapSeed: number;
  world: SimulationWorld | null;
}

const DEFAULT_ROOM_CONFIG: RoomConfig = {
  mode: 'free-for-all',
  scenarioId: 'la-granja',
  maxPlayers: 4,
  teamCount: 2,
  botDifficulty: 'normal',
  durationSec: 180,
  targetScore: 15,
  timeOfDay: 'day',
  weather: 'clear',
  eventProfile: 'classic',
  fillWithBots: true,
};

const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function generateRoomCode(): string {
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)]!;
  }
  return code;
}

function generateSessionToken(): string {
  return crypto.randomBytes(12).toString('hex');
}

function sanitizeName(name: string): string {
  const clean = name.trim().slice(0, 14);
  return clean.length > 0 ? clean : 'Jugador';
}

export class RoomManager {
  private readonly rooms = new Map<string, ManagedRoom>();
  private readonly socketToRoom = new Map<string, string>();
  private playerCounter = 1;

  public getRoomByCode(code: string): ManagedRoom | undefined {
    return this.rooms.get(code.toUpperCase());
  }

  public getRoomBySocket(socketId: string): ManagedRoom | undefined {
    const code = this.socketToRoom.get(socketId);
    return code ? this.rooms.get(code) : undefined;
  }

  public getAllActiveRooms(): ManagedRoom[] {
    return [...this.rooms.values()];
  }

  public serializeRoom(room: ManagedRoom): RoomStatePacket {
    const activeMembers = room.members.filter((m) => !m.isSpectator);
    const spectatorCount = room.members.filter((m) => m.isSpectator && m.connected).length;
    return {
      code: room.code,
      hasPin: room.pin.length > 0,
      hostSocketId: room.hostSocketId,
      status: room.status,
      config: { ...room.config },
      members: activeMembers.map((m) => ({
        socketId: m.socketId,
        playerId: m.playerId,
        name: m.name,
        characterId: m.characterId,
        isHost: m.socketId === room.hostSocketId,
        isSpectator: m.isSpectator,
        ready: m.ready,
        connected: m.connected,
      })),
      spectatorCount,
    };
  }

  public createRoom(socketId: string, payload: CreateRoomPayload): RoomActionResult {
    this.leaveRoom(socketId);

    let code = generateRoomCode();
    while (this.rooms.has(code)) {
      code = generateRoomCode();
    }

    const sessionToken = generateSessionToken();
    const playerId = `net-p-${this.playerCounter++}`;
    const config: RoomConfig = {
      ...DEFAULT_ROOM_CONFIG,
      ...payload.config,
      maxPlayers: clamp(payload.config?.maxPlayers ?? DEFAULT_ROOM_CONFIG.maxPlayers, 2, 12),
    };

    const hostMember: InternalMember = {
      socketId,
      sessionToken,
      playerId,
      name: sanitizeName(payload.name),
      characterId: payload.characterId,
      isHost: true,
      isSpectator: false,
      ready: true,
      connected: true,
      lastSeq: -1,
      packetsThisSec: 0,
      rateWindowStartMs: Date.now(),
    };

    const room: ManagedRoom = {
      code,
      pin: (payload.pin ?? '').trim().slice(0, 8),
      hostSocketId: socketId,
      status: 'lobby',
      config,
      members: [hostMember],
      mapSeed: Date.now() & 0xfffff,
      world: null,
    };

    this.rooms.set(code, room);
    this.socketToRoom.set(socketId, code);

    return {
      ok: true,
      code,
      sessionToken,
      localPlayerId: playerId,
      room: this.serializeRoom(room),
    };
  }

  public joinRoom(socketId: string, payload: JoinRoomPayload): RoomActionResult {
    const code = payload.code.trim().toUpperCase();
    const room = this.rooms.get(code);
    if (!room) {
      return { ok: false, error: 'Sala no encontrada. Verifica el código.' };
    }

    // 1. Intentar reconexión mediante sessionToken (conserva identidad, personaje y puntuación)
    if (payload.sessionToken) {
      const existing = room.members.find((m) => m.sessionToken === payload.sessionToken);
      if (existing) {
        this.socketToRoom.delete(existing.socketId);
        existing.socketId = socketId;
        existing.connected = true;
        if (existing.isHost || !room.members.some((m) => m.connected && m.socketId === room.hostSocketId)) {
          room.hostSocketId = socketId;
          existing.isHost = true;
        }
        this.socketToRoom.set(socketId, code);
        return {
          ok: true,
          code,
          sessionToken: existing.sessionToken,
          localPlayerId: existing.playerId,
          room: this.serializeRoom(room),
        };
      }
    }

    // 2. Validar PIN si la sala está protegida
    if (room.pin.length > 0 && (payload.pin ?? '').trim() !== room.pin) {
      return { ok: false, error: 'PIN incorrecto para esta sala.' };
    }

    const isSpectator = Boolean(payload.spectator);
    const activeCount = room.members.filter((m) => !m.isSpectator).length;

    if (!isSpectator) {
      if (room.status === 'playing') {
        return {
          ok: false,
          error: 'La partida ya comenzó. Puedes unirte como espectador.',
        };
      }
      if (activeCount >= room.config.maxPlayers) {
        return {
          ok: false,
          error: `La sala está llena (${room.config.maxPlayers} jugadores). Puedes entrar como espectador.`,
        };
      }
    }

    this.leaveRoom(socketId);

    const sessionToken = generateSessionToken();
    const playerId = isSpectator ? `spec-${this.playerCounter++}` : `net-p-${this.playerCounter++}`;
    const member: InternalMember = {
      socketId,
      sessionToken,
      playerId,
      name: sanitizeName(payload.name),
      characterId: payload.characterId,
      isHost: false,
      isSpectator,
      ready: false,
      connected: true,
      lastSeq: -1,
      packetsThisSec: 0,
      rateWindowStartMs: Date.now(),
    };

    room.members.push(member);
    this.socketToRoom.set(socketId, code);

    return {
      ok: true,
      code,
      sessionToken,
      localPlayerId: isSpectator ? undefined : playerId,
      room: this.serializeRoom(room),
    };
  }

  public updateMember(
    socketId: string,
    patch: { name?: string; characterId?: CharacterId; ready?: boolean }
  ): ManagedRoom | null {
    const room = this.getRoomBySocket(socketId);
    if (!room) return null;
    const m = room.members.find((x) => x.socketId === socketId);
    if (!m) return null;
    if (patch.name !== undefined) m.name = sanitizeName(patch.name);
    if (patch.characterId !== undefined) m.characterId = patch.characterId;
    if (patch.ready !== undefined) m.ready = patch.ready;
    return room;
  }

  public updateConfig(socketId: string, patch: Partial<RoomConfig>): ManagedRoom | null {
    const room = this.getRoomBySocket(socketId);
    if (!room || room.hostSocketId !== socketId || room.status !== 'lobby') return null;
    room.config = {
      ...room.config,
      ...patch,
      maxPlayers: clamp(patch.maxPlayers ?? room.config.maxPlayers, 2, 12),
    };
    return room;
  }

  public kickMember(hostSocketId: string, targetSocketId: string): { room: ManagedRoom; kicked: boolean } | null {
    const room = this.getRoomBySocket(hostSocketId);
    if (!room || room.hostSocketId !== hostSocketId || hostSocketId === targetSocketId) {
      return null;
    }
    const idx = room.members.findIndex((m) => m.socketId === targetSocketId);
    if (idx < 0) return null;
    room.members.splice(idx, 1);
    this.socketToRoom.delete(targetSocketId);
    return { room, kicked: true };
  }

  public startMatch(hostSocketId: string): RoomActionResult & { managedRoom?: ManagedRoom } {
    const room = this.getRoomBySocket(hostSocketId);
    if (!room) return { ok: false, error: 'No estás en una sala.' };
    if (room.hostSocketId !== hostSocketId) {
      return { ok: false, error: 'Solo el anfitrión puede iniciar la partida.' };
    }

    const humanMembers = room.members.filter((m) => !m.isSpectator && m.connected);
    const totalParticipants = room.config.fillWithBots
      ? clamp(Math.max(humanMembers.length, room.config.maxPlayers), 2, 12)
      : clamp(Math.max(2, humanMembers.length), 2, 12);

    room.mapSeed = (Date.now() ^ Math.floor(Math.random() * 0xfffff)) & 0xfffff;
    const map = createScaledFarmMap(
      totalParticipants,
      room.config.mode,
      room.config.scenarioId,
      room.config.teamCount,
      room.mapSeed
    );

    const humanSlots: HumanParticipantSlot[] = humanMembers.map((m) => ({
      id: m.playerId,
      name: m.name,
      characterId: m.characterId,
    }));

    room.world = createSimulationWorld(map, {
      seed: room.mapSeed,
      enableBots: room.config.fillWithBots || humanSlots.length < 2,
      participantCount: totalParticipants,
      botDifficulty: room.config.botDifficulty,
      matchDurationSec: room.config.durationSec,
      countdownSec: 5,
      mode: room.config.mode,
      scenarioId: room.config.scenarioId,
      teamCount: room.config.teamCount,
      targetScore: room.config.targetScore,
      eventProfile: room.config.eventProfile ?? 'classic',
      humanSlots,
    });
    room.status = 'playing';

    return {
      ok: true,
      code: room.code,
      room: this.serializeRoom(room),
      managedRoom: room,
    };
  }

  public handleInput(socketId: string, packet: NetworkInputPacket): boolean {
    const room = this.getRoomBySocket(socketId);
    if (!room || room.status !== 'playing' || !room.world) return false;

    const member = room.members.find((m) => m.socketId === socketId);
    if (!member || member.isSpectator) return false;

    // Evitar mensajes duplicados o fuera de orden
    if (packet.sequence <= member.lastSeq) return false;

    // Límite de frecuencia de entrada (anti-spam: máx 75 paquetes/seg)
    const now = Date.now();
    if (now - member.rateWindowStartMs >= 1000) {
      member.rateWindowStartMs = now;
      member.packetsThisSec = 0;
    }
    member.packetsThisSec += 1;
    if (member.packetsThisSec > 75) return false;

    member.lastSeq = packet.sequence;
    room.world.setPlayerInput(member.playerId, {
      moveX: clamp(Number(packet.moveX) || 0, -1, 1),
      moveZ: clamp(Number(packet.moveZ) || 0, -1, 1),
      jump: Boolean(packet.jump),
      sprint: Boolean(packet.sprint),
      action: Boolean(packet.action),
      ability: Boolean(packet.ability),
      push: Boolean(packet.push),
      drop: Boolean(packet.drop),
      cameraYaw: Number.isFinite(packet.cameraYaw) ? packet.cameraYaw : 0,
    });
    return true;
  }

  public stepRoom(room: ManagedRoom, dt = 1 / 60): SimulationSnapshot | null {
    if (room.status !== 'playing' || !room.world) return null;
    room.world.stepFixed(dt);
    return room.world.getSnapshot();
  }

  public leaveRoom(socketId: string, isDisconnect = false): ManagedRoom | null {
    const code = this.socketToRoom.get(socketId);
    if (!code) return null;
    this.socketToRoom.delete(socketId);

    const room = this.rooms.get(code);
    if (!room) return null;

    const idx = room.members.findIndex((m) => m.socketId === socketId);
    if (idx < 0) return room;

    const member = room.members[idx]!;
    if (isDisconnect && room.status === 'playing' && !member.isSpectator) {
      // Conservar identidad y puntuación en partida activa para permitir reconexión
      member.connected = false;
    } else {
      room.members.splice(idx, 1);
    }

    // Si el anfitrión salió, transferir automáticamente al siguiente jugador conectado
    if (room.hostSocketId === socketId) {
      const nextHost = room.members.find((m) => m.connected && !m.isSpectator);
      if (nextHost) {
        room.hostSocketId = nextHost.socketId;
        nextHost.isHost = true;
      }
    }

    // Cerrar sala automáticamente si no queda ningún cliente conectado
    const anyConnected = room.members.some((m) => m.connected);
    if (!anyConnected) {
      room.world = null;
      this.rooms.delete(code);
      return null;
    }

    return room;
  }
}
