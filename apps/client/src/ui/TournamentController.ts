import type {
  BotDifficulty,
  CharacterId,
  GameModeId,
  PlayerState,
  ScenarioId,
} from '@chicken-heist/shared';
import { SCENARIOS } from '@chicken-heist/game-config';
import type { MatchLaunchConfig } from './MenuFlow.js';

export interface TournamentConfig {
  totalRounds: number;
  participantCount: number;
  botDifficulty: BotDifficulty;
  playerCharacterId: CharacterId;
  playerName: string;
}

export interface TournamentStanding {
  name: string;
  points: number;
  roundsWon: number;
}

const TOURNAMENT_MODES: readonly GameModeId[] = [
  'free-for-all',
  'big-heist',
  'golden-chicken',
  'explosive-chicken',
  'chicken-race',
  'team-war',
  'defend-farm',
];

const PLACEMENT_POINTS = [10, 7, 5, 3, 2, 1];

export class TournamentController {
  private active = false;
  private config: TournamentConfig | null = null;
  private currentRound = 0;
  private roundScenarios: ScenarioId[] = [];
  private standings = new Map<string, TournamentStanding>();

  public isActive(): boolean {
    return this.active;
  }

  public getRoundInfo(): { current: number; total: number; isFinal: boolean } {
    const total = this.config?.totalRounds ?? 0;
    return {
      current: this.currentRound,
      total,
      isFinal: this.currentRound >= total,
    };
  }

  public startTournament(cfg: TournamentConfig): MatchLaunchConfig {
    this.active = true;
    this.config = { ...cfg };
    this.currentRound = 1;
    // Barajar los 28 escenarios para que cada torneo recorra mundos variados sin repetir
    this.roundScenarios = SCENARIOS.map((s) => s.id).sort(() => Math.random() - 0.5);
    this.standings.clear();
    return this.buildRoundConfig(1);
  }

  public stopTournament(): void {
    this.active = false;
    this.config = null;
    this.currentRound = 0;
    this.standings.clear();
  }

  public recordRoundResults(players: readonly PlayerState[]): TournamentStanding[] {
    const sorted = [...players].sort((a, b) => b.score - a.score);
    sorted.forEach((p, idx) => {
      const pts = PLACEMENT_POINTS[idx] ?? 1;
      const existing = this.standings.get(p.name) ?? {
        name: p.name,
        points: 0,
        roundsWon: 0,
      };
      existing.points += pts;
      if (idx === 0) existing.roundsWon += 1;
      this.standings.set(p.name, existing);
    });
    return this.getSortedStandings();
  }

  public getSortedStandings(): TournamentStanding[] {
    return [...this.standings.values()].sort(
      (a, b) => b.points - a.points || b.roundsWon - a.roundsWon
    );
  }

  public advanceToNextRound(): MatchLaunchConfig | null {
    if (!this.active || !this.config) return null;
    if (this.currentRound >= this.config.totalRounds) {
      return this.startTournament(this.config);
    }
    this.currentRound += 1;
    return this.buildRoundConfig(this.currentRound);
  }

  private buildRoundConfig(roundNum: number): MatchLaunchConfig {
    const cfg = this.config!;
    const mode = TOURNAMENT_MODES[(roundNum - 1) % TOURNAMENT_MODES.length]!;
    const pool = this.roundScenarios.length > 0 ? this.roundScenarios : SCENARIOS.map((s) => s.id);
    const scenarioId = pool[(roundNum - 1) % pool.length]!;
    return {
      mode,
      scenarioId,
      participantCount: cfg.participantCount,
      teamCount: 2,
      botDifficulty: cfg.botDifficulty,
      durationSec: 60,
      targetScore: mode === 'chicken-race' ? 10 : 0,
      timeOfDay: roundNum === cfg.totalRounds ? 'sunset' : 'day',
      weather: scenarioId === 'granja-congelada' || scenarioId === 'navidad-granja' ? 'snow' : 'clear',
      eventProfile: roundNum === cfg.totalRounds ? 'chaotic' : 'classic',
      playerCharacterId: cfg.playerCharacterId,
      playerName: cfg.playerName,
    };
  }
}
