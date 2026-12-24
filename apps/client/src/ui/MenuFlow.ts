import type {
  BotDifficulty,
  CharacterId,
  EventProfile,
  GameModeId,
  ScenarioId,
  TimeOfDay,
  WeatherKind,
} from '@chicken-heist/shared';
import {
  ALL_PLAYABLE_CHARACTER_IDS,
  CHARACTER_CONFIGS,
  GAME_MODES,
  SCENARIOS,
  getScenarioCategory,
} from '@chicken-heist/game-config';
import { IntroPlayer } from './IntroPlayer.js';
import { getCharacterPortraitUrl } from './CharacterPortraits.js';

export interface MatchLaunchConfig {
  mode: GameModeId;
  scenarioId: ScenarioId;
  participantCount: number;
  teamCount: number;
  botDifficulty: BotDifficulty;
  durationSec: number;
  targetScore: number;
  timeOfDay: TimeOfDay;
  weather: WeatherKind;
  eventProfile: EventProfile;
  playerCharacterId: CharacterId;
  playerName: string;
}

const STORAGE_KEY = 'chicken_heist_prefs_v1';

export interface SavedPreferences extends MatchLaunchConfig {
  showIntro: boolean;
}

const DEFAULT_PREFS: SavedPreferences = {
  mode: 'free-for-all',
  scenarioId: 'la-granja',
  participantCount: 4,
  teamCount: 2,
  botDifficulty: 'normal',
  durationSec: 180,
  targetScore: 15,
  timeOfDay: 'day',
  weather: 'clear',
  eventProfile: 'classic',
  playerCharacterId: 'pancho',
  playerName: 'Pancho',
  showIntro: true,
};

export function loadPreferences(): SavedPreferences {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_PREFS };
    return { ...DEFAULT_PREFS, ...(JSON.parse(raw) as Partial<SavedPreferences>) };
  } catch {
    return { ...DEFAULT_PREFS };
  }
}

export function savePreferences(prefs: SavedPreferences): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(prefs));
  } catch {
    // Ignorar en modos privados sin almacenamiento
  }
}

export class MenuFlowController {
  private prefs: SavedPreferences = loadPreferences();
  private introActive = false;
  private readonly introPlayer: IntroPlayer;

  private readonly introOverlay = document.getElementById('intro-overlay')!;
  private readonly introCanvas = document.getElementById('intro-canvas') as HTMLCanvasElement;
  private readonly mainMenu = document.getElementById('main-menu')!;
  private readonly wizardModal = document.getElementById('wizard-modal')!;
  private readonly tournamentModal = document.getElementById('tournament-modal')!;
  private readonly howtoModal = document.getElementById('howto-modal')!;
  private readonly creditsModal = document.getElementById('credits-modal')!;
  private readonly hudRoot = document.getElementById('hud-root')!;

  private readonly modeCards = document.getElementById('wizard-modes')!;
  private readonly scenarioCards = document.getElementById('wizard-scenarios')!;
  private readonly charCards = document.getElementById('wizard-characters')!;
  private readonly rangeParticipants = document.getElementById('wiz-participants') as HTMLInputElement;
  private readonly labelParticipants = document.getElementById('wiz-participants-val')!;
  private readonly rowTeams = document.getElementById('wiz-row-teams')!;
  private readonly selectTeams = document.getElementById('wiz-teams') as HTMLSelectElement;
  private readonly rowTarget = document.getElementById('wiz-row-target')!;
  private readonly selectTarget = document.getElementById('wiz-target') as HTMLSelectElement;
  private readonly selectDiff = document.getElementById('wiz-difficulty') as HTMLSelectElement;
  private readonly selectDuration = document.getElementById('wiz-duration') as HTMLSelectElement;
  private readonly selectTime = document.getElementById('wiz-time') as HTMLSelectElement;
  private readonly selectWeather = document.getElementById('wiz-weather') as HTMLSelectElement;
  private readonly selectEvents = document.getElementById('wiz-events') as HTMLSelectElement;
  private readonly inputPlayerName = document.getElementById('wiz-player-name') as HTMLInputElement;
  private readonly chkShowIntro = document.getElementById('chk-show-intro') as HTMLInputElement;

  constructor(
    private readonly onStartMatch: (config: MatchLaunchConfig) => void,
    private readonly onOpenSettings: () => void,
    private readonly onOpenOnline: (prefillCode?: string) => void,
    private readonly onStartTournament: (cfg: {
      totalRounds: number;
      participantCount: number;
      botDifficulty: BotDifficulty;
      playerCharacterId: CharacterId;
      playerName: string;
    }) => void,
    private readonly onPreviewScenarioMusic?: (scenarioId: ScenarioId) => void
  ) {
    this.introPlayer = new IntroPlayer(this.introCanvas, () => {
      this.showMainMenu();
    });
    this.buildSelectorCards();
    this.syncWizardFromPrefs();
    this.bindEvents();
  }

  public getPreferences(): Readonly<SavedPreferences> {
    return this.prefs;
  }

  public startInitialScreen(): void {
    this.hudRoot.classList.add('hidden');
    const roomParam = new URLSearchParams(window.location.search).get('room')?.trim();
    if (roomParam) {
      this.showMainMenu();
      this.onOpenOnline(roomParam.toUpperCase());
      return;
    }
    if (this.prefs.showIntro) {
      this.playIntro();
    } else {
      this.showMainMenu();
    }
  }

  public enterMatchHud(): void {
    this.stopIntro();
    this.mainMenu.classList.add('hidden');
    this.wizardModal.classList.add('hidden');
    this.tournamentModal.classList.add('hidden');
    this.howtoModal.classList.add('hidden');
    this.hudRoot.classList.remove('hidden');
  }

  public showMainMenu(): void {
    this.stopIntro();
    this.hudRoot.classList.add('hidden');
    this.wizardModal.classList.add('hidden');
    this.tournamentModal.classList.add('hidden');
    this.howtoModal.classList.add('hidden');
    this.creditsModal.classList.add('hidden');
    this.mainMenu.classList.remove('hidden');
  }

  private playIntro(): void {
    this.introActive = true;
    this.mainMenu.classList.add('hidden');
    this.introOverlay.classList.remove('hidden');
    this.introPlayer.start();
  }

  private stopIntro(): void {
    this.introActive = false;
    this.introPlayer.stop();
    this.introOverlay.classList.add('hidden');
  }

  private buildSelectorCards(): void {
    this.modeCards.innerHTML = GAME_MODES.map(
      (m) => `
      <button type="button" class="choice-card" data-mode="${m.id}">
        <strong>${m.name}</strong>
        <span>${m.shortDesc}</span>
      </button>`
    ).join('');

    this.scenarioCards.innerHTML = SCENARIOS.map(
      (s) => `
      <div class="choice-card" data-scenario="${s.id}" data-cat="${getScenarioCategory(s.id)}" role="button" tabindex="0">
        <strong>${s.name}</strong>
        <span>${s.specialMechanic}</span>
        <small style="opacity:0.8">${s.difficulty} · ${s.musicStyle}</small>
        <button type="button" class="cartoon-btn" data-preview-music="${s.id}" style="margin-top:4px;padding:3px 8px;font-size:11px;">
          Escuchar música
        </button>
      </div>`
    ).join('');

    const catBar = document.getElementById('wizard-scenario-cats');
    if (catBar) {
      const cats: readonly [string, string][] = [
        ['all', `Todos (${SCENARIOS.length})`],
        ['naturaleza', 'Naturaleza'],
        ['aventura', 'Aventura'],
        ['fantasia', 'Fantasía'],
        ['terror', 'Terror cómico'],
        ['scifi', 'Ciencia ficción'],
        ['urbano', 'Urbano'],
        ['festividades', 'Festividades'],
        ['gigante', 'Mundos gigantes'],
      ];
      catBar.innerHTML = cats
        .map(([id, label], idx) => `<button type="button" class="preset-btn${idx === 0 ? ' is-active' : ''}" data-scen-cat="${id}">${label}</button>`)
        .join('');
      catBar.addEventListener('click', (e) => {
        const btn = (e.target as HTMLElement).closest('[data-scen-cat]') as HTMLElement | null;
        if (!btn) return;
        const chosen = btn.getAttribute('data-scen-cat') ?? 'all';
        catBar.querySelectorAll('[data-scen-cat]').forEach((b) => b.classList.toggle('is-active', b === btn));
        this.scenarioCards.querySelectorAll('.choice-card').forEach((card) => {
          const match = chosen === 'all' || card.getAttribute('data-cat') === chosen;
          card.classList.toggle('hidden', !match);
        });
      });
    }

    document.getElementById('wiz-btn-random-scenario')?.addEventListener('click', () => {
      const pick = SCENARIOS[Math.floor(Math.random() * SCENARIOS.length)]!;
      this.prefs.scenarioId = pick.id;
      savePreferences(this.prefs);
      this.syncWizardFromPrefs();
      const targetCard = this.scenarioCards.querySelector(`[data-scenario="${pick.id}"]`);
      targetCard?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    });

    this.charCards.innerHTML = ALL_PLAYABLE_CHARACTER_IDS
      .map((cid) => {
        const c = CHARACTER_CONFIGS[cid];
        const url = getCharacterPortraitUrl(cid, () => {
          const img = this.charCards.querySelector(`[data-char="${cid}"] img`) as HTMLImageElement | null;
          if (img) img.src = getCharacterPortraitUrl(cid);
        });
        return `
        <button type="button" class="choice-card char-card" data-char="${cid}">
          <img src="${url}" alt="${c.displayName}" class="wiz-char-avatar" loading="lazy" />
          <strong>${c.displayName}</strong>
          <small>${c.roleTitle}</small>
          <span>${c.abilityName} (${c.abilityCooldown}s)</span>
        </button>`;
      })
      .join('');
  }

  private syncWizardFromPrefs(): void {
    this.modeCards.querySelectorAll('.choice-card').forEach((el) => {
      el.classList.toggle('is-selected', el.getAttribute('data-mode') === this.prefs.mode);
    });
    this.scenarioCards.querySelectorAll('.choice-card').forEach((el) => {
      el.classList.toggle('is-selected', el.getAttribute('data-scenario') === this.prefs.scenarioId);
    });
    this.charCards.querySelectorAll('.choice-card').forEach((el) => {
      el.classList.toggle('is-selected', el.getAttribute('data-char') === this.prefs.playerCharacterId);
    });

    this.rangeParticipants.value = String(this.prefs.participantCount);
    this.labelParticipants.textContent = `${this.prefs.participantCount} (${this.prefs.participantCount - 1} bots)`;
    this.selectTeams.value = String(this.prefs.teamCount);
    this.selectTarget.value = String(this.prefs.targetScore);
    this.selectDiff.value = this.prefs.botDifficulty;
    this.selectDuration.value = String(this.prefs.durationSec);
    this.selectTime.value = this.prefs.timeOfDay;
    this.selectWeather.value = this.prefs.weather;
    this.selectEvents.value = this.prefs.eventProfile;
    this.inputPlayerName.value = this.prefs.playerName;
    this.chkShowIntro.checked = this.prefs.showIntro;

    // Mostrar solo opciones aplicables a la modalidad y escenario elegidos
    this.rowTeams.classList.toggle('hidden', this.prefs.mode !== 'team-war');
    this.rowTarget.classList.toggle('hidden', this.prefs.mode !== 'chicken-race');

    const snowOpt = this.selectWeather.querySelector('option[value="snow"]') as HTMLOptionElement | null;
    if (snowOpt) {
      const supportsSnow = this.prefs.scenarioId === 'granja-congelada';
      snowOpt.disabled = !supportsSnow;
      if (!supportsSnow && this.prefs.weather === 'snow') {
        this.prefs.weather = 'clear';
        this.selectWeather.value = 'clear';
      }
    }
  }

  private launch(cfg: MatchLaunchConfig): void {
    this.stopIntro();
    this.mainMenu.classList.add('hidden');
    this.wizardModal.classList.add('hidden');
    this.tournamentModal.classList.add('hidden');
    this.howtoModal.classList.add('hidden');
    this.hudRoot.classList.remove('hidden');
    this.onStartMatch(cfg);
  }

  private bindEvents(): void {
    // Omitir intro con clic, toque, Espacio o Enter
    const skipIntro = (): void => {
      if (this.introActive) this.showMainMenu();
    };
    this.introOverlay.addEventListener('pointerdown', skipIntro);
    window.addEventListener('keydown', (e) => {
      if (this.introActive && (e.code === 'Space' || e.code === 'Enter' || e.code === 'Escape')) {
        e.preventDefault();
        skipIntro();
      }
    });

    // Botones del Menú Principal
    document.getElementById('menu-btn-quick')?.addEventListener('click', () => {
      this.launch({
        mode: 'free-for-all',
        scenarioId: 'la-granja',
        participantCount: 4,
        teamCount: 2,
        botDifficulty: 'normal',
        durationSec: 180,
        targetScore: 0,
        timeOfDay: 'day',
        weather: 'clear',
        eventProfile: 'classic',
        playerCharacterId: this.prefs.playerCharacterId,
        playerName: this.prefs.playerName || 'Pancho',
      });
    });

    document.getElementById('menu-btn-setup')?.addEventListener('click', () => {
      this.syncWizardFromPrefs();
      this.wizardModal.classList.remove('hidden');
    });

    document.getElementById('menu-btn-howto')?.addEventListener('click', () => {
      this.howtoModal.classList.remove('hidden');
    });

    document.getElementById('menu-btn-settings')?.addEventListener('click', () => {
      this.onOpenSettings();
    });

    document.getElementById('menu-btn-replay-intro')?.addEventListener('click', () => {
      this.playIntro();
    });

    document.getElementById('menu-btn-online')?.addEventListener('click', () => {
      this.onOpenOnline();
    });

    document.getElementById('menu-btn-tournament')?.addEventListener('click', () => {
      this.tournamentModal.classList.remove('hidden');
    });

    document.getElementById('tourney-btn-cancel')?.addEventListener('click', () => {
      this.tournamentModal.classList.add('hidden');
    });

    document.getElementById('tourney-btn-start')?.addEventListener('click', () => {
      const rounds = Number((document.getElementById('tourney-rounds') as HTMLSelectElement).value) || 3;
      const participants = Number((document.getElementById('tourney-participants') as HTMLSelectElement).value) || 4;
      const diff = (document.getElementById('tourney-difficulty') as HTMLSelectElement).value as BotDifficulty;
      this.enterMatchHud();
      this.onStartTournament({
        totalRounds: rounds,
        participantCount: participants,
        botDifficulty: diff,
        playerCharacterId: this.prefs.playerCharacterId,
        playerName: this.prefs.playerName || 'Pancho',
      });
    });

    document.getElementById('howto-btn-close')?.addEventListener('click', () => {
      this.howtoModal.classList.add('hidden');
    });

    document.getElementById('menu-btn-credits')?.addEventListener('click', () => {
      this.creditsModal.classList.remove('hidden');
    });

    document.getElementById('credits-btn-close')?.addEventListener('click', () => {
      this.creditsModal.classList.add('hidden');
    });

    // Eventos del Asistente de Configuración Progresiva
    this.modeCards.addEventListener('click', (e) => {
      const btn = (e.target as HTMLElement).closest('[data-mode]');
      if (!btn) return;
      this.prefs.mode = btn.getAttribute('data-mode') as GameModeId;
      savePreferences(this.prefs);
      this.syncWizardFromPrefs();
    });

    this.scenarioCards.addEventListener('click', (e) => {
      const previewBtn = (e.target as HTMLElement).closest('[data-preview-music]');
      if (previewBtn) {
        e.stopPropagation();
        const sid = previewBtn.getAttribute('data-preview-music') as ScenarioId;
        this.onPreviewScenarioMusic?.(sid);
        return;
      }
      const btn = (e.target as HTMLElement).closest('[data-scenario]');
      if (!btn) return;
      this.prefs.scenarioId = btn.getAttribute('data-scenario') as ScenarioId;
      this.prefs.weather =
        this.prefs.scenarioId === 'granja-congelada' || this.prefs.scenarioId === 'navidad-granja'
          ? 'snow'
          : 'clear';
      savePreferences(this.prefs);
      this.syncWizardFromPrefs();
    });

    this.charCards.addEventListener('click', (e) => {
      const btn = (e.target as HTMLElement).closest('[data-char]');
      if (!btn) return;
      const cid = btn.getAttribute('data-char') as CharacterId;
      this.prefs.playerCharacterId = cid;
      this.prefs.playerName = CHARACTER_CONFIGS[cid].displayName;
      savePreferences(this.prefs);
      this.syncWizardFromPrefs();
    });

    this.rangeParticipants.addEventListener('input', () => {
      this.prefs.participantCount = Number(this.rangeParticipants.value);
      savePreferences(this.prefs);
      this.syncWizardFromPrefs();
    });

    this.selectTeams.addEventListener('change', () => {
      this.prefs.teamCount = Number(this.selectTeams.value);
      savePreferences(this.prefs);
    });

    this.selectTarget.addEventListener('change', () => {
      this.prefs.targetScore = Number(this.selectTarget.value);
      savePreferences(this.prefs);
    });

    this.selectDiff.addEventListener('change', () => {
      this.prefs.botDifficulty = this.selectDiff.value as BotDifficulty;
      savePreferences(this.prefs);
    });

    this.selectDuration.addEventListener('change', () => {
      this.prefs.durationSec = Number(this.selectDuration.value);
      savePreferences(this.prefs);
    });

    this.selectTime.addEventListener('change', () => {
      this.prefs.timeOfDay = this.selectTime.value as TimeOfDay;
      savePreferences(this.prefs);
    });

    this.selectWeather.addEventListener('change', () => {
      this.prefs.weather = this.selectWeather.value as WeatherKind;
      savePreferences(this.prefs);
    });

    this.selectEvents.addEventListener('change', () => {
      this.prefs.eventProfile = this.selectEvents.value as EventProfile;
      savePreferences(this.prefs);
    });

    this.inputPlayerName.addEventListener('input', () => {
      this.prefs.playerName = this.inputPlayerName.value.trim() || 'Pancho';
      savePreferences(this.prefs);
    });

    this.chkShowIntro.addEventListener('change', () => {
      this.prefs.showIntro = this.chkShowIntro.checked;
      savePreferences(this.prefs);
    });

    // Presets rápidos del asistente
    document.getElementById('wiz-preset-family')?.addEventListener('click', () => {
      this.prefs.botDifficulty = 'easy';
      this.prefs.participantCount = 4;
      this.prefs.durationSec = 180;
      this.prefs.mode = 'free-for-all';
      savePreferences(this.prefs);
      this.syncWizardFromPrefs();
    });

    document.getElementById('wiz-preset-chaos12')?.addEventListener('click', () => {
      this.prefs.botDifficulty = 'hard';
      this.prefs.participantCount = 12;
      this.prefs.durationSec = 180;
      this.prefs.mode = 'big-heist';
      this.prefs.eventProfile = 'madness';
      savePreferences(this.prefs);
      this.syncWizardFromPrefs();
    });

    document.getElementById('wiz-btn-cancel')?.addEventListener('click', () => {
      this.wizardModal.classList.add('hidden');
    });

    document.getElementById('wiz-btn-start')?.addEventListener('click', () => {
      savePreferences(this.prefs);
      this.launch({ ...this.prefs });
    });
  }
}
