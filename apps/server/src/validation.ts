/**
 * Validación de los datos que llegan por la red. Los tipos de TypeScript no se
 * comprueban en ejecución, así que todo lo que envía un cliente es `unknown`.
 */
import { GAME_MODES, SCENARIOS } from '@chicken-heist/game-config';
import type { CharacterId } from '@chicken-heist/shared';
import type {
  CreateRoomPayload,
  JoinRoomPayload,
  NetworkInputPacket,
  RoomConfig,
} from '@chicken-heist/network';

type Obj = Record<string, unknown>;

export function isObject(value: unknown): value is Obj {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function optString(value: unknown, maxLength = 256): string | undefined {
  return typeof value === 'string' && value.length <= maxLength ? value : undefined;
}

function optInt(value: unknown, min: number, max: number): number | undefined {
  if (typeof value !== 'number' || !Number.isFinite(value)) return undefined;
  return Math.min(max, Math.max(min, Math.round(value)));
}

function oneOf<T extends string>(value: unknown, allowed: readonly T[]): T | undefined {
  return allowed.find((option) => option === value);
}

function finite(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : 0;
}

/** Conserva solo los campos conocidos con valores válidos; el resto se descarta. */
export function parseRoomConfig(raw: unknown): Partial<RoomConfig> {
  if (!isObject(raw)) return {};
  const config: Partial<RoomConfig> = {
    mode: oneOf(raw.mode, GAME_MODES.map((m) => m.id)),
    scenarioId: oneOf(raw.scenarioId, SCENARIOS.map((s) => s.id)),
    maxPlayers: optInt(raw.maxPlayers, 2, 12),
    teamCount: optInt(raw.teamCount, 2, 4),
    botDifficulty: oneOf(raw.botDifficulty, ['beginner', 'easy', 'normal', 'hard', 'expert']),
    durationSec: optInt(raw.durationSec, 30, 3600),
    targetScore: optInt(raw.targetScore, 1, 999),
    timeOfDay: oneOf(raw.timeOfDay, ['day', 'sunset', 'night']),
    weather: oneOf(raw.weather, ['clear', 'rain', 'snow']),
    eventProfile: oneOf(raw.eventProfile, ['off', 'calm', 'classic', 'chaotic', 'madness']),
    duplicateRule: oneOf(raw.duplicateRule, ['allowed', 'unique-per-team', 'unique-per-match']),
    fillWithBots: typeof raw.fillWithBots === 'boolean' ? raw.fillWithBots : undefined,
  };
  // Quitar los `undefined` para que no pisen la configuración existente
  return Object.fromEntries(Object.entries(config).filter(([, v]) => v !== undefined));
}

export function parseCreatePayload(raw: unknown): CreateRoomPayload | null {
  if (!isObject(raw)) return null;
  const name = optString(raw.name);
  const characterId = optString(raw.characterId) as CharacterId | undefined;
  if (name === undefined || characterId === undefined) return null;
  return {
    name,
    characterId,
    accentColor: optString(raw.accentColor, 32),
    pin: optString(raw.pin),
    hostToken: optString(raw.hostToken),
    config: parseRoomConfig(raw.config),
  };
}

export function parseJoinPayload(raw: unknown): JoinRoomPayload | null {
  if (!isObject(raw)) return null;
  const code = optString(raw.code, 16);
  const name = optString(raw.name);
  const characterId = optString(raw.characterId) as CharacterId | undefined;
  if (code === undefined || name === undefined || characterId === undefined) return null;
  return {
    code,
    name,
    characterId,
    accentColor: optString(raw.accentColor, 32),
    teamId: optInt(raw.teamId, 0, 3),
    pin: optString(raw.pin),
    spectator: raw.spectator === true,
    sessionToken: optString(raw.sessionToken),
  };
}

export function parseMemberPatch(raw: unknown): {
  name?: string;
  characterId?: CharacterId;
  accentColor?: string;
  teamId?: number;
  ready?: boolean;
} | null {
  if (!isObject(raw)) return null;
  return {
    name: optString(raw.name),
    characterId: optString(raw.characterId) as CharacterId | undefined,
    accentColor: optString(raw.accentColor, 32),
    teamId: optInt(raw.teamId, 0, 3),
    ready: typeof raw.ready === 'boolean' ? raw.ready : undefined,
  };
}

export function parseInputPacket(raw: unknown): NetworkInputPacket | null {
  if (!isObject(raw)) return null;
  if (typeof raw.sequence !== 'number' || !Number.isFinite(raw.sequence)) return null;
  return {
    sequence: raw.sequence,
    clientTimeMs: finite(raw.clientTimeMs),
    moveX: finite(raw.moveX),
    moveZ: finite(raw.moveZ),
    jump: raw.jump === true,
    sprint: raw.sprint === true,
    action: raw.action === true,
    ability: raw.ability === true,
    push: raw.push === true,
    drop: raw.drop === true,
    cameraYaw: finite(raw.cameraYaw),
  };
}
