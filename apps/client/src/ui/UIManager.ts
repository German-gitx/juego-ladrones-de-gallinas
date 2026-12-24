import type {
  BotDifficulty,
  CameraMode,
  ChickenState,
  MatchState,
  PlayerState,
  QualityPreset,
  SimulationMetrics,
} from '@chicken-heist/shared';
import { CHARACTER_CONFIGS, getGameModeDefinition, type FarmMapConfig } from '@chicken-heist/game-config';
import { drawbridgePhase } from '@chicken-heist/simulation';
import type { EffectiveQualityTier } from '../render/QualityManager.js';
import type { AmbientDensity } from '../render/decoration/ScenarioDecorationProfiles.js';
import { getCharacterPortraitUrl } from './CharacterPortraits.js';

export interface DiagnosticsData {
  fps: number;
  frameTimeMs: number;
  renderTimeMs: number;
  sim: SimulationMetrics;
  drawCalls: number;
  triangles: number;
  textures: number;
  qualityPreset: QualityPreset;
  effectiveTier: EffectiveQualityTier;
}

export interface UICallbacks {
  onToggleCameraMode(): void;
  onRecenter(): void;
  onQualityChange(preset: QualityPreset): void;
  onAmbientDensityChange(density: AmbientDensity): void;
  onBotDifficultyChange(diff: BotDifficulty): void;
  onReset(): void;
  onReturnToMenu(): void;
  onDebugCollidersChange(visible: boolean): void;
  onToggleMute(): boolean;
  onMusicVolumeChange(v: number): void;
  onSfxVolumeChange(v: number): void;
  onAmbientVolumeChange(v: number): void;
  onNarratorChange(enabled: boolean): void;
}

interface ChromeMemoryPerformance extends Performance {
  memory?: { usedJSHeapSize: number };
}

const CAMERA_MODE_LABELS: Record<CameraMode, string> = {
  isometric: 'Isométrica',
  follow: '3ra Persona',
  panoramic: 'Panorámica',
};

function formatClock(sec: number): string {
  const clamped = Math.max(0, Math.ceil(sec));
  const m = Math.floor(clamped / 60);
  const s = clamped % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export class UIManager {
  private readonly leftGroup = document.getElementById('hud-left-group')!;
  private readonly rightPlayers = document.getElementById('hud-right-players')!;
  private readonly timerEl = document.getElementById('hud-timer')!;
  private readonly modeChip = document.getElementById('hud-mode-chip')!;
  private readonly abilityChip = document.getElementById('hud-ability-chip')!;
  private readonly instabChip = document.getElementById('hud-instab-chip')!;
  private readonly minimapCanvas = document.getElementById('minimap-canvas') as HTMLCanvasElement;
  private readonly minimapCtx = this.minimapCanvas.getContext('2d')!;
  private readonly countdownBanner = document.getElementById('countdown-banner')!;
  private readonly eventBanner = document.getElementById('event-banner')!;
  private readonly btnMenu = document.getElementById('btn-menu')!;
  private readonly btnMute = document.getElementById('btn-mute')!;
  private readonly iconSoundOn = document.getElementById('icon-sound-on')!;
  private readonly iconSoundOff = document.getElementById('icon-sound-off')!;
  private readonly narratorToast = document.getElementById('narrator-toast')!;
  private readonly rangeMusic = document.getElementById('range-music') as HTMLInputElement;
  private readonly rangeSfx = document.getElementById('range-sfx') as HTMLInputElement;
  private readonly rangeAmbient = document.getElementById('range-ambient') as HTMLInputElement;
  private readonly chkNarrator = document.getElementById('chk-narrator') as HTMLInputElement;
  private readonly btnCameraMode = document.getElementById('btn-camera-mode')!;
  private readonly btnCameraQuick = document.getElementById('btn-camera-quick')!;
  private readonly btnRecenter = document.getElementById('btn-recenter')!;
  private readonly selectQuality = document.getElementById('select-quality') as HTMLSelectElement;
  private readonly selectAmbientDensity = document.getElementById('select-ambient-density') as HTMLSelectElement | null;
  private readonly selectBotDiff = document.getElementById('select-bot-diff') as HTMLSelectElement;
  private readonly btnTouchToggle = document.getElementById('btn-touch-toggle')!;
  private readonly btnReset = document.getElementById('btn-reset')!;
  private readonly btnBackMenu = document.getElementById('btn-back-menu')!;
  private readonly btnResultsMenu = document.getElementById('btn-results-menu')!;
  private readonly btnDiag = document.getElementById('btn-diag')!;
  private readonly diagPanel = document.getElementById('diag-panel')!;
  private readonly diagGrid = document.getElementById('diag-grid')!;
  private readonly chkDebugColliders = document.getElementById('chk-debug-colliders') as HTMLInputElement;
  private readonly touchLayer = document.getElementById('touch-layer')!;
  private readonly pauseModal = document.getElementById('pause-modal')!;
  private readonly btnResume = document.getElementById('btn-resume')!;
  private readonly resultsModal = document.getElementById('results-modal')!;
  private readonly resultsWinnerTitle = document.getElementById('results-winner-title')!;
  private readonly podiumGrid = document.getElementById('podium-grid')!;
  private readonly awardsList = document.getElementById('awards-list')!;
  private readonly btnRematch = document.getElementById('btn-rematch')!;

  private diagVisible = false;
  private pauseVisible = false;
  private touchVisible = false;
  private resultsShown = false;
  private toastTimerId: number | null = null;
  private lastPillsKey = '';

  constructor(private readonly callbacks: UICallbacks) {
    // Mostrar controles táctiles únicamente en celulares y tabletas (nunca en PC de escritorio/portátil)
    const isCoarseOnly =
      (window.matchMedia?.('(pointer: coarse) and (hover: none)').matches ?? false) &&
      !(window.matchMedia?.('(any-pointer: fine)').matches ?? false);
    const isMobileUA = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent);
    const isMobileTouch = isCoarseOnly || (isMobileUA && navigator.maxTouchPoints > 0);
    this.setTouchControlsVisible(isMobileTouch);

    this.btnMenu.addEventListener('click', () => this.togglePause());
    this.btnMute.addEventListener('click', () => {
      const muted = this.callbacks.onToggleMute();
      this.updateMuteIcon(muted);
    });
    this.rangeMusic.addEventListener('input', () => {
      this.callbacks.onMusicVolumeChange(Number(this.rangeMusic.value) / 100);
    });
    this.rangeSfx.addEventListener('input', () => {
      this.callbacks.onSfxVolumeChange(Number(this.rangeSfx.value) / 100);
    });
    this.rangeAmbient.addEventListener('input', () => {
      this.callbacks.onAmbientVolumeChange(Number(this.rangeAmbient.value) / 100);
    });
    this.chkNarrator.addEventListener('change', () => {
      this.callbacks.onNarratorChange(this.chkNarrator.checked);
    });
    this.btnCameraMode.addEventListener('click', () => this.callbacks.onToggleCameraMode());
    this.btnCameraQuick.addEventListener('click', () => this.callbacks.onToggleCameraMode());
    this.btnRecenter.addEventListener('click', () => {
      this.callbacks.onRecenter();
      this.setPauseVisible(false);
    });
    this.selectQuality.addEventListener('change', () => {
      this.callbacks.onQualityChange(this.selectQuality.value as QualityPreset);
    });
    if (this.selectAmbientDensity) {
      const savedDensity = localStorage.getItem('ch_ambient_density') as AmbientDensity | null;
      if (savedDensity && ['auto', 'minimal', 'low', 'medium', 'high', 'ultra'].includes(savedDensity)) {
        this.selectAmbientDensity.value = savedDensity;
      }
      this.selectAmbientDensity.addEventListener('change', () => {
        const val = this.selectAmbientDensity!.value as AmbientDensity;
        localStorage.setItem('ch_ambient_density', val);
        this.callbacks.onAmbientDensityChange(val);
      });
    }
    this.selectBotDiff.addEventListener('change', () => {
      this.callbacks.onBotDifficultyChange(this.selectBotDiff.value as BotDifficulty);
    });
    this.btnTouchToggle.addEventListener('click', () => {
      this.setTouchControlsVisible(!this.touchVisible);
    });
    this.btnReset.addEventListener('click', () => {
      this.hideResults();
      this.callbacks.onReset();
      this.setPauseVisible(false);
    });
    this.btnBackMenu.addEventListener('click', () => {
      this.hideResults();
      this.setPauseVisible(false);
      this.callbacks.onReturnToMenu();
    });
    this.btnResultsMenu.addEventListener('click', () => {
      this.hideResults();
      this.callbacks.onReturnToMenu();
    });
    this.btnRematch.addEventListener('click', () => {
      this.hideResults();
      this.callbacks.onReset();
    });
    this.btnDiag.addEventListener('click', () => this.toggleDiagnostics());
    this.btnResume.addEventListener('click', () => this.setPauseVisible(false));
    this.chkDebugColliders.addEventListener('change', () => {
      this.callbacks.onDebugCollidersChange(this.chkDebugColliders.checked);
    });
  }

  public getTouchElements(): {
    joystickBase: HTMLElement;
    joystickKnob: HTMLElement;
    buttons: {
      jump: HTMLElement;
      sprint: HTMLElement;
      action: HTMLElement;
      push: HTMLElement;
      ability: HTMLElement;
    };
  } {
    return {
      joystickBase: document.getElementById('joystick-base')!,
      joystickKnob: document.getElementById('joystick-knob')!,
      buttons: {
        jump: document.getElementById('touch-jump')!,
        sprint: document.getElementById('touch-sprint')!,
        action: document.getElementById('touch-action')!,
        push: document.getElementById('touch-push')!,
        ability: document.getElementById('touch-ability')!,
      },
    };
  }

  public setTouchControlsVisible(visible: boolean): void {
    this.touchVisible = visible;
    this.touchLayer.classList.toggle('hidden', !visible);
  }

  public toggleDiagnostics(): void {
    this.diagVisible = !this.diagVisible;
    this.diagPanel.classList.toggle('hidden', !this.diagVisible);
  }

  public togglePause(): void {
    this.setPauseVisible(!this.pauseVisible);
  }

  public setPauseVisible(visible: boolean): void {
    this.pauseVisible = visible;
    this.pauseModal.classList.toggle('hidden', !visible);
  }

  public isPaused(): boolean {
    return this.pauseVisible;
  }

  public hideResults(): void {
    this.resultsShown = false;
    this.resultsModal.classList.add('hidden');
  }

  public setRematchVisible(visible: boolean): void {
    this.btnRematch.classList.toggle('hidden', !visible);
  }

  public setRematchLabel(label: string): void {
    this.btnRematch.textContent = label;
  }

  public updateCameraModeLabel(mode: CameraMode): void {
    const label = CAMERA_MODE_LABELS[mode];
    this.btnCameraMode.textContent = label;
    this.btnCameraQuick.textContent = `V · Vista ${label.toLowerCase()}`;
  }

  public updateMuteIcon(muted: boolean): void {
    this.iconSoundOn.classList.toggle('hidden', muted);
    this.iconSoundOff.classList.toggle('hidden', !muted);
  }

  public showNarratorSubtitle(text: string): void {
    this.narratorToast.textContent = text;
    this.narratorToast.classList.remove('hidden');
    if (this.toastTimerId !== null) window.clearTimeout(this.toastTimerId);
    this.toastTimerId = window.setTimeout(() => {
      this.narratorToast.classList.add('hidden');
      this.toastTimerId = null;
    }, 2400);
  }

  public updateMatchHud(
    match: MatchState,
    players: readonly PlayerState[],
    map: FarmMapConfig,
    chickens: readonly ChickenState[],
    localPlayerId?: string | null,
    isSpectator = false,
    tournamentRound?: { current: number; total: number; isFinal: boolean },
    elapsedSec = 0
  ): void {
    const primary =
      (localPlayerId ? players.find((p) => p.id === localPlayerId) : undefined) ?? players[0]!;
    const modeDef = getGameModeDefinition(match.mode);

    // Marcador adaptable: con <= 4 muestra todos; con 5..12 muestra jugador local + Top 3 líderes
    const displayList =
      players.length <= 4
        ? players
        : [
            primary,
            ...[...players]
              .filter((p) => p.id !== primary.id)
              .sort((a, b) => b.score - a.score)
              .slice(0, 3),
          ];

    const renderPill = (p: PlayerState, isPrimary: boolean): string => {
      const scoreVal = modeDef.usesTeams ? match.teamScores[p.teamId] ?? p.score : p.score;
      const carryHtml = isPrimary && !isSpectator
        ? `<span class="carry-badge">${p.carriedChickens}/${p.maxCarry}</span>`
        : '';
      const avatarUrl = getCharacterPortraitUrl(p.characterId);
      const avatarHtml = `<div class="portrait-frame"><img src="${avatarUrl}" alt="${p.name}" class="portrait-img" /></div>`;
      return `
        <div class="player-pill ${isPrimary ? '' : 'pill-compact'}" style="background:${p.colorCss}">
          ${avatarHtml}
          <strong class="player-name">${p.name}</strong>
          <span class="score-num">${scoreVal}</span>
          ${carryHtml}
        </div>`;
    };

    const pillsKey =
      `${match.mode}|${primary.id}|${isSpectator ? 1 : 0}|` +
      displayList
        .map((p) => {
          const scoreVal = modeDef.usesTeams ? match.teamScores[p.teamId] ?? p.score : p.score;
          const urlTag = getCharacterPortraitUrl(p.characterId).slice(-12);
          return `${p.id}:${p.characterId}:${scoreVal}:${p.carriedChickens}:${urlTag}`;
        })
        .join(',');

    if (pillsKey !== this.lastPillsKey) {
      this.lastPillsKey = pillsKey;
      const leftPlayers = displayList.slice(0, Math.ceil(displayList.length / 2));
      const rightList = displayList.slice(Math.ceil(displayList.length / 2));
      this.leftGroup.innerHTML = leftPlayers
        .map((p) => renderPill(p, !isSpectator && p.id === primary.id))
        .join('');
      this.rightPlayers.innerHTML = rightList
        .map((p) => renderPill(p, !isSpectator && p.id === primary.id))
        .join('');
    }

    const charCfg = CHARACTER_CONFIGS[primary.characterId];
    const cd = Math.ceil(primary.abilityCooldown);
    const tourneyPrefix = tournamentRound
      ? `Torneo R${tournamentRound.current}/${tournamentRound.total} · `
      : '';
    const coopSuffix =
      match.mode === 'defend-farm'
        ? ` · Oleada ${Math.max(1, match.foxWave)} (${match.foxesRepelled} zorros)`
        : players.length > 4
          ? ` · ${players.length}J`
          : '';
    this.modeChip.textContent = `${tourneyPrefix}${modeDef.name}${coopSuffix}`;
    if (isSpectator) {
      this.abilityChip.textContent = 'Modo Espectador';
      this.instabChip.textContent = 'Vista panorámica (V)';
      this.instabChip.classList.remove('is-high');
    } else {
      this.abilityChip.textContent =
        cd > 0 ? `Q · ${charCfg.abilityName} (${cd}s)` : `Q · ${charCfg.abilityName}: Listo`;
      const inst = Math.round(primary.instability);
      this.instabChip.textContent = `Inestabilidad: ${inst}%`;
      this.instabChip.classList.toggle('is-high', inst >= 51);
    }

    this.timerEl.textContent = formatClock(match.timeRemainingSec);
    this.timerEl.classList.toggle('is-warning', match.phase === 'final30');
    this.timerEl.classList.toggle('is-urgent', match.phase === 'final10');

    if (match.activeEvent) {
      this.eventBanner.classList.remove('hidden');
      this.eventBanner.innerHTML = `<strong>${match.activeEvent.name}</strong> <span>${match.activeEvent.description}</span> <em>${Math.ceil(match.activeEvent.remainingSec)}s</em>`;
    } else {
      this.eventBanner.classList.add('hidden');
    }

    if (match.phase === 'countdown') {
      this.countdownBanner.classList.remove('hidden');
      const sec = Math.ceil(match.countdownTimer);
      this.countdownBanner.textContent = sec > 0 ? String(sec) : '¡YA!';
    } else {
      this.countdownBanner.classList.add('hidden');
    }

    // Minimapa automático para escenarios grandes (5 a 12 participantes)
    const showMinimap = players.length > 4 && !this.touchVisible;
    this.minimapCanvas.classList.toggle('hidden', !showMinimap);
    if (showMinimap) {
      this.drawMinimap(map, players, chickens, elapsedSec);
    }

    if (match.phase === 'finished' && !this.resultsShown) {
      this.showResults(match, players);
    }
  }

  private drawMinimap(
    map: FarmMapConfig,
    players: readonly PlayerState[],
    chickens: readonly ChickenState[],
    elapsedSec = 0
  ): void {
    const ctx = this.minimapCtx;
    const w = this.minimapCanvas.width;
    const h = this.minimapCanvas.height;
    const toX = (x: number) => ((x + map.halfSize) / (map.halfSize * 2)) * w;
    const toY = (z: number) => ((z + map.halfSize) / (map.halfSize * 2)) * h;

    ctx.clearRect(0, 0, w, h);

    if (map.scenarioId === 'barco-pirata') {
      // Océano + cubierta del galeón
      ctx.fillStyle = '#146ca3';
      ctx.fillRect(0, 0, w, h);
      const bx = map.boundsHalfX ?? map.halfSize;
      const bz = map.boundsHalfZ ?? map.halfSize;
      ctx.fillStyle = '#a67242';
      ctx.fillRect(toX(-bx), toY(-bz), (bx * 2 / (map.halfSize * 2)) * w, (bz * 2 / (map.halfSize * 2)) * h);
      ctx.strokeStyle = '#5c3818';
      ctx.lineWidth = 2;
      ctx.strokeRect(toX(-bx), toY(-bz), (bx * 2 / (map.halfSize * 2)) * w, (bz * 2 / (map.halfSize * 2)) * h);
    } else if (map.scenarioId === 'tren-carga') {
      // Cañón desértico + vías + vagones alargados
      ctx.fillStyle = '#c2925e';
      ctx.fillRect(0, 0, w, h);
      const bx = map.boundsHalfX ?? map.halfSize;
      const bz = map.boundsHalfZ ?? map.halfSize;
      ctx.fillStyle = '#595550';
      ctx.fillRect(0, toY(-bz - 2), w, ((bz * 2 + 4) / (map.halfSize * 2)) * h);
      ctx.fillStyle = '#8f6239';
      ctx.fillRect(toX(-bx), toY(-bz), (bx * 2 / (map.halfSize * 2)) * w, (bz * 2 / (map.halfSize * 2)) * h);
    } else if (map.scenarioId === 'invasion-extraterrestre') {
      ctx.fillStyle = '#0e1326';
      ctx.fillRect(0, 0, w, h);
      const r = ((map.boundsRadius ?? map.halfSize - 1) / (map.halfSize * 2)) * w;
      ctx.fillStyle = '#253152';
      ctx.beginPath();
      ctx.arc(w * 0.5, h * 0.5, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#00f5d4';
      ctx.lineWidth = 2;
      ctx.stroke();
      // Portales cuánticos en el minimapa
      for (const p of map.portals ?? []) {
        ctx.fillStyle = `#${p.colorHex.toString(16).padStart(6, '0')}`;
        ctx.beginPath();
        ctx.arc(toX(p.x), toY(p.z), 3.5, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (map.scenarioId === 'isla-tropical') {
      ctx.fillStyle = '#0c8bb0';
      ctx.fillRect(0, 0, w, h);
      const r = ((map.boundsRadius ?? map.halfSize - 1) / (map.halfSize * 2)) * w;
      ctx.fillStyle = '#f5d98e';
      ctx.beginPath();
      ctx.arc(w * 0.5, h * 0.5, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#5bbf4c';
      ctx.beginPath();
      ctx.arc(w * 0.5, h * 0.5, r * 0.52, 0, Math.PI * 2);
      ctx.fill();
      // Laguna turquesa lateral
      for (const zObj of map.surfaceZones ?? []) {
        if (zObj.kind !== 'wetDeck') continue;
        ctx.fillStyle = '#18c4d8';
        ctx.beginPath();
        ctx.ellipse(toX(zObj.x), toY(zObj.z), (zObj.rx / (map.halfSize * 2)) * w, (zObj.rz / (map.halfSize * 2)) * h, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (map.scenarioId === 'los-tejados') {
      ctx.fillStyle = '#7e8796';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#b8523c';
      ctx.lineWidth = 3;
      ctx.strokeRect(1.5, 1.5, w - 3, h - 3);
      ctx.fillStyle = '#9aa3b2';
      ctx.fillRect(toX(-6), toY(-5), (12 / (map.halfSize * 2)) * w, (10 / (map.halfSize * 2)) * h);
      for (const pad of map.jumpPads ?? []) {
        ctx.fillStyle = '#90e0ef';
        ctx.beginPath();
        ctx.arc(toX(pad.x), toY(pad.z), 3.2, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (map.scenarioId === 'parque-diversiones') {
      ctx.fillStyle = '#62bd52';
      ctx.fillRect(0, 0, w, h);
      const r = ((map.boundsRadius ?? map.halfSize - 1) / (map.halfSize * 2)) * w;
      ctx.fillStyle = '#ffe5b0';
      ctx.beginPath();
      ctx.arc(w * 0.5, h * 0.5, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#e63946';
      ctx.beginPath();
      ctx.arc(w * 0.5, h * 0.5, ((map.carousel?.radius ?? 9.5) / (map.halfSize * 2)) * w, 0, Math.PI * 2);
      ctx.fill();
    } else if (map.scenarioId === 'viejo-oeste') {
      ctx.fillStyle = '#d9a466';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#bd8246';
      ctx.fillRect(0, toY(-7), w, (14 / (map.halfSize * 2)) * h);
      ctx.fillStyle = '#2b8cbe';
      ctx.beginPath();
      ctx.arc(w * 0.5, h * 0.5, 4, 0, Math.PI * 2);
      ctx.fill();
    } else if (map.scenarioId === 'reino-dulces') {
      ctx.fillStyle = '#ffb3d9';
      ctx.fillRect(0, 0, w, h);
      const r = ((map.boundsRadius ?? map.halfSize - 1) / (map.halfSize * 2)) * w;
      ctx.fillStyle = '#ffd6eb';
      ctx.beginPath();
      ctx.arc(w * 0.5, h * 0.5, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fff5fa';
      ctx.beginPath();
      ctx.arc(w * 0.5, h * 0.5, (6.4 / (map.halfSize * 2)) * w, 0, Math.PI * 2);
      ctx.fill();
    } else if (map.scenarioId === 'valle-jurasico') {
      ctx.fillStyle = '#4c8c3a';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#f4ecd8';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(toX(-6), toY(0));
      ctx.lineTo(toX(6), toY(0));
      ctx.stroke();
    } else if (map.scenarioId === 'desierto-egipcio') {
      ctx.fillStyle = '#edd08a';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#d9af62';
      ctx.fillRect(toX(-6), toY(-6), (12 / (map.halfSize * 2)) * w, (12 / (map.halfSize * 2)) * h);
      ctx.fillStyle = '#18b7c9';
      ctx.beginPath();
      ctx.arc(toX(14.5), toY(-13.5), 7, 0, Math.PI * 2);
      ctx.fill();
    } else if (map.scenarioId === 'granja-embrujada') {
      ctx.fillStyle = '#3b3554';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#ff7b1c';
      ctx.beginPath();
      ctx.arc(w * 0.5, h * 0.5, 4.5, 0, Math.PI * 2);
      ctx.fill();
    } else if (map.scenarioId === 'navidad-granja') {
      ctx.fillStyle = '#e8f5ff';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#8be0ff';
      ctx.beginPath();
      ctx.arc(w * 0.5, h * 0.5, (12.5 / (map.halfSize * 2)) * w, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#166b3c';
      ctx.beginPath();
      ctx.arc(w * 0.5, h * 0.5, 5, 0, Math.PI * 2);
      ctx.fill();
    } else if (map.hasRiver === false && !map.castle && !map.volcano && map.scenarioId !== 'granja-congelada') {
      // Minimapa temático automático para los 12 nuevos escenarios (17 al 28)
      const bgMap: Partial<Record<string, string>> = {
        'mansion-embrujada': '#4a2e38',
        'isla-tesoro': '#0b7fab',
        'reino-submarino': '#0b6e99',
        'estacion-espacial': '#1e293b',
        'aldea-ninja': '#7cb862',
        'fabrica-robots': '#374151',
        'bosque-encantado': '#2d6a4f',
        'reino-dragones': '#7dd3fc',
        'habitacion-juguetes': '#fef3c7',
        'cocina-gigante': '#e6f2f5',
        'mina-oro': '#5c4b3c',
        'hacienda-cafetera': '#52a641',
      };
      ctx.fillStyle = bgMap[map.scenarioId] ?? '#3a7a38';
      ctx.fillRect(0, 0, w, h);

      if (map.boundsRadius) {
        const r = (map.boundsRadius / (map.halfSize * 2)) * w;
        ctx.fillStyle =
          map.scenarioId === 'isla-tesoro'
            ? '#ebd18e'
            : map.scenarioId === 'reino-submarino'
              ? '#56cfe1'
              : map.scenarioId === 'reino-dragones'
                ? '#7c746c'
                : 'rgba(255,255,255,0.14)';
        ctx.beginPath();
        ctx.arc(w * 0.5, h * 0.5, r, 0, Math.PI * 2);
        ctx.fill();
      }

      // Cintas transportadoras en el minimapa (Fábrica de Robots, Mina de Oro)
      for (const belt of map.conveyors ?? []) {
        ctx.fillStyle = '#f59e0b';
        ctx.fillRect(
          toX(belt.x - belt.halfX),
          toY(belt.z - belt.halfZ),
          (belt.halfX * 2 / (map.halfSize * 2)) * w,
          (belt.halfZ * 2 / (map.halfSize * 2)) * h
        );
      }
      // Portales en el minimapa
      for (const p of map.portals ?? []) {
        ctx.fillStyle = `#${p.colorHex.toString(16).padStart(6, '0')}`;
        ctx.beginPath();
        ctx.arc(toX(p.x), toY(p.z), 3.4, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (map.castle) {
      // Castillo: patio de piedra, foso cuadrado, salón central y cuatro puentes levadizos
      const c = map.castle;
      const scale = w / (map.halfSize * 2);
      const square = (half: number, color: string): void => {
        ctx.fillStyle = color;
        ctx.fillRect(toX(-half), toY(-half), half * 2 * scale, half * 2 * scale);
      };
      square(map.halfSize, '#6f7787');
      square(c.moatOuterHalf, '#3b4a8c');
      square(c.moatInnerHalf, '#9aa3b8');
      // Muros interiores
      ctx.strokeStyle = '#3d4254';
      ctx.lineWidth = 2;
      for (const b of map.boxColliders) {
        if (!b.id.startsWith('col-castle-wall-')) continue;
        ctx.strokeRect(toX(b.x - b.halfX), toY(b.z - b.halfZ), b.halfX * 2 * scale, b.halfZ * 2 * scale);
      }
      // Puentes: marrón en reposo, parpadeo rojo en aviso y ausente mientras están alzados
      const blink = Math.floor(elapsedSec * 6) % 2 === 0;
      const len = c.moatOuterHalf - c.moatInnerHalf;
      c.bridgeAxes.forEach((axis, i) => {
        const phase = drawbridgePhase(i, elapsedSec);
        if (phase === 'active') return;
        ctx.fillStyle = phase === 'warn' && blink ? '#ff3b2a' : '#8b5a2b';
        const sign = axis.endsWith('+') ? 1 : -1;
        const mid = sign * (c.moatInnerHalf + len / 2);
        const horizontal = axis[0] === 'x';
        const bw = len * scale;
        const bh = c.bridgeHalfWidth * 2 * scale;
        if (horizontal) ctx.fillRect(toX(mid) - bw / 2, toY(0) - bh / 2, bw, bh);
        else ctx.fillRect(toX(0) - bh / 2, toY(mid) - bw / 2, bh, bw);
      });
    } else if (map.volcano) {
      // Cráter: meseta circular, lago de lava, puentes e isla central
      const v = map.volcano;
      const scale = w / (map.halfSize * 2);
      const disc = (r: number, color: string): void => {
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.arc(toX(0), toY(0), r * scale, 0, Math.PI * 2);
        ctx.fill();
      };
      disc(map.halfSize, '#4a3b3d');
      disc(v.outerRadius, '#ff6a1a');
      ctx.strokeStyle = '#8a7370';
      ctx.lineWidth = v.bridgeHalfWidth * 2 * scale;
      for (const a of v.bridgeAngles) {
        ctx.beginPath();
        ctx.moveTo(toX(0), toY(0));
        ctx.lineTo(toX(Math.cos(a) * v.outerRadius), toY(Math.sin(a) * v.outerRadius));
        ctx.stroke();
      }
      disc(v.innerRadius, '#8a6656');
    } else if (map.scenarioId === 'granja-congelada') {
      // Nieve + lago congelado central irregular (sin río)
      ctx.fillStyle = '#e6f4ff';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#6ec8f2';
      for (const zObj of map.surfaceZones ?? []) {
        if (zObj.kind !== 'ice') continue;
        ctx.beginPath();
        ctx.ellipse(
          toX(zObj.x),
          toY(zObj.z),
          (zObj.rx / (map.halfSize * 2)) * w,
          (zObj.rz / (map.halfSize * 2)) * h,
          0,
          0,
          Math.PI * 2
        );
        ctx.fill();
      }
    } else {
      ctx.fillStyle = map.isFrozen ? '#cfe8ff' : '#3a7a38';
      ctx.fillRect(0, 0, w, h);

      // Río (solo si el escenario tiene río)
      if (map.hasRiver !== false) {
        ctx.fillStyle = '#36b5e0';
        ctx.fillRect(0, toY(-4), w, (8 / (map.halfSize * 2)) * h);
      }
    }

    // Corrales
    for (const c of map.corrals) {
      ctx.strokeStyle = c.colorCss;
      ctx.lineWidth = 2;
      ctx.strokeRect(
        toX(c.centerX - c.halfX),
        toY(c.centerZ - c.halfZ),
        (c.halfX * 2 / (map.halfSize * 2)) * w,
        (c.halfZ * 2 / (map.halfSize * 2)) * h
      );
    }

    // Gallina dorada
    for (const ch of chickens) {
      if (ch.type === 'golden' && ch.corralId === null) {
        ctx.fillStyle = '#ffe047';
        ctx.beginPath();
        ctx.arc(toX(ch.position.x), toY(ch.position.z), 3.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Participantes
    for (const p of players) {
      if (p.invisibleTimer > 0 && p.id !== 'player-1') continue;
      ctx.fillStyle = p.colorCss;
      ctx.beginPath();
      ctx.arc(toX(p.position.x), toY(p.position.z), p.id === 'player-1' ? 4.5 : 3, 0, Math.PI * 2);
      ctx.fill();
      if (p.id === 'player-1') {
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }
    }
  }

  private showResults(match: MatchState, players: readonly PlayerState[]): void {
    this.resultsShown = true;
    const sorted = [...players].sort((a, b) => b.score - a.score);
    const winners = players.filter((p) => match.winnerIds.includes(p.id));
    this.resultsWinnerTitle.textContent =
      winners.length > 1
        ? `¡Empate: ${winners.slice(0, 2).map((w) => w.name).join(' y ')}!`
        : `¡Ganó ${winners[0]?.name ?? 'Pancho'}!`;

    this.podiumGrid.innerHTML = sorted
      .slice(0, 8)
      .map(
        (p, idx) => `
        <div class="podium-col rank-${idx + 1}">
          <span class="podium-rank">#${idx + 1}</span>
          <strong>${p.name}</strong>
          <span class="podium-score">${p.score} pts</span>
          <span class="podium-meta">${p.stats.deliveries} ent. · ${p.stats.stolenChickens} rob.</span>
        </div>`
      )
      .join('');

    this.awardsList.innerHTML = match.awards
      .map(
        (a) => `
        <div class="award-item">
          <strong>${a.title}</strong>
          <span>${a.playerName} — ${a.detail}</span>
        </div>`
      )
      .join('');

    this.resultsModal.classList.remove('hidden');
  }

  public updateDiagnostics(data: DiagnosticsData): void {
    if (!this.diagVisible) return;
    const perfMem = (performance as ChromeMemoryPerformance).memory;
    const memStr = perfMem ? `${(perfMem.usedJSHeapSize / (1024 * 1024)).toFixed(1)} MB` : 'N/D';
    const rows: [string, string][] = [
      ['FPS', data.fps.toFixed(1)],
      ['Fotograma', `${data.frameTimeMs.toFixed(2)} ms`],
      ['Simulación (60Hz)', `${data.sim.stepTimeMs.toFixed(2)} ms`],
      ['Físicas', `${data.sim.physicsTimeMs.toFixed(2)} ms`],
      ['IA Gallinas/Bots', `${data.sim.aiTimeMs.toFixed(2)} ms`],
      ['Renderizado', `${data.renderTimeMs.toFixed(2)} ms`],
      ['Entidades', String(data.sim.entityCount)],
      ['Gallinas / Bots', `${data.sim.chickenCount} / ${data.sim.botCount}`],
      ['Draw Calls', String(data.drawCalls)],
      ['Triángulos', data.triangles.toLocaleString('es-ES')],
      ['Texturas activas', String(data.textures)],
      ['Memoria JS', memStr],
      ['Calidad', `${data.qualityPreset} (${data.effectiveTier})`],
    ];
    this.diagGrid.innerHTML = rows.map(([k, v]) => `<span>${k}</span><span>${v}</span>`).join('');
  }
}
