import type {
  BotDifficulty,
  CharacterId,
  EventProfile,
  GameModeId,
  PlayerInput,
  ScenarioId,
  SimulationSnapshot,
  TimeOfDay,
  WeatherKind,
} from '@chicken-heist/shared';

export const NETWORK_PROTOCOL_VERSION = 2;

export interface NetworkInputPacket extends PlayerInput {
  readonly sequence: number;
  readonly clientTimeMs: number;
}

export type DuplicateCharacterRule = 'allowed' | 'unique-per-team' | 'unique-per-match';

export interface RoomConfig {
  mode: GameModeId;
  scenarioId: ScenarioId;
  maxPlayers: number;
  teamCount: number;
  botDifficulty: BotDifficulty;
  durationSec: number;
  targetScore: number;
  timeOfDay: TimeOfDay;
  weather: WeatherKind;
  eventProfile?: EventProfile;
  duplicateRule?: DuplicateCharacterRule;
  fillWithBots: boolean;
}

export interface RoomMemberInfo {
  readonly socketId: string;
  readonly playerId: string;
  name: string;
  characterId: CharacterId;
  accentColor?: string;
  teamId?: number;
  isHost: boolean;
  isSpectator: boolean;
  ready: boolean;
  connected: boolean;
}

export interface RoomStatePacket {
  readonly code: string;
  readonly hasPin: boolean;
  readonly hostSocketId: string;
  readonly status: 'lobby' | 'playing';
  readonly config: RoomConfig;
  readonly members: readonly RoomMemberInfo[];
  readonly spectatorCount: number;
}

export interface CreateRoomPayload {
  readonly name: string;
  readonly characterId: CharacterId;
  readonly accentColor?: string;
  readonly pin?: string;
  readonly hostToken?: string;
  readonly config?: Partial<RoomConfig>;
}

export interface JoinRoomPayload {
  readonly code: string;
  readonly name: string;
  readonly characterId: CharacterId;
  readonly accentColor?: string;
  readonly teamId?: number;
  readonly pin?: string;
  readonly spectator?: boolean;
  readonly sessionToken?: string;
}

export interface RoomActionResult {
  readonly ok: boolean;
  readonly error?: string;
  readonly code?: string;
  readonly sessionToken?: string;
  readonly localPlayerId?: string;
  readonly room?: RoomStatePacket;
}

export interface GameStartedPacket {
  readonly room: RoomStatePacket;
  readonly mapSeed: number;
  readonly localPlayerId: string | null;
  readonly isSpectator: boolean;
}

export interface ClientToServerEvents {
  'room:create': (
    payload: CreateRoomPayload,
    cb: (res: RoomActionResult) => void
  ) => void;
  'room:join': (
    payload: JoinRoomPayload,
    cb: (res: RoomActionResult) => void
  ) => void;
  'room:leave': () => void;
  'room:updateMember': (
    payload: {
      name?: string;
      characterId?: CharacterId;
      accentColor?: string;
      teamId?: number;
      ready?: boolean;
    },
    cb?: (res: RoomActionResult) => void
  ) => void;
  'room:updateConfig': (payload: Partial<RoomConfig>) => void;
  'room:kick': (targetSocketId: string) => void;
  'room:start': (cb?: (res: RoomActionResult) => void) => void;
  'room:rematch': (cb?: (res: RoomActionResult) => void) => void;
  'game:input': (packet: NetworkInputPacket) => void;
}

export interface ServerToClientEvents {
  'room:state': (room: RoomStatePacket) => void;
  'room:kicked': (payload: { reason: string }) => void;
  'game:started': (payload: GameStartedPacket) => void;
  'game:snapshot': (snapshot: SimulationSnapshot) => void;
}
