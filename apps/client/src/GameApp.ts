import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import type { ItemKind, SimulationSnapshot, TimeOfDay, WeatherKind } from '@chicken-heist/shared';
import type { GameStartedPacket } from '@chicken-heist/network';
import {
  DEFAULT_FARM_CONFIG,
  createScaledFarmMap,
  getScenarioDefinition,
  type FarmMapConfig,
} from '@chicken-heist/game-config';
import { createSimulationWorld, drawbridgePhase, fogPhase, type SimulationWorld } from '@chicken-heist/simulation';
import type { BuiltFarmScene } from './render/FarmSceneBuilder.js';
import { buildScenarioScene } from './render/scenarios/SceneRegistry.js';
import { EnvironmentDecorationManager } from './render/decoration/EnvironmentDecorationManager.js';
import type { AmbientDensity } from './render/decoration/ScenarioDecorationProfiles.js';
import { createCharacterRig, type CharacterRig } from './render/CharacterRig.js';
import { createFoxSpriteTexture } from './render/CharacterSprites.js';
import { createChickenRig, type ChickenRig } from './render/ChickenModel.js';
import { VfxSystem } from './render/VfxSystem.js';
import { CameraController } from './render/CameraController.js';
import { QualityManager } from './render/QualityManager.js';
import { SoundManager } from './audio/SoundManager.js';
import { InputManager } from './input/InputManager.js';
import { UIManager } from './ui/UIManager.js';
import { MenuFlowController, type MatchLaunchConfig } from './ui/MenuFlow.js';
import { OnlineClient } from './network/OnlineClient.js';
import { OnlineLobbyUI } from './ui/OnlineLobbyUI.js';
import { TournamentController } from './ui/TournamentController.js';

const ITEM_COLORS: Record<ItemKind, number> = {
  banana: 0xffe047,
  speedBoots: 0x45d6ff,
  shield: 0x5ce1e6,
  magnet: 0xff5ca8,
  egg: 0xfff8e7,
  mud: 0x7c4d2b,
  pie: 0xffb3c1,
  flour: 0xf4f6f8,
  featherTornado: 0xb388ff,
  trampoline: 0x2ecc71,
  boxingGlove: 0xe63946,
};

export class GameApp {
  private readonly canvas: HTMLCanvasElement;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene: THREE.Scene;
  private readonly envRT: THREE.WebGLRenderTarget;
  private readonly hemiLight: THREE.HemisphereLight;
  private readonly sunLight: THREE.DirectionalLight;

  private activeMap: FarmMapConfig = DEFAULT_FARM_CONFIG;
  private world: SimulationWorld;
  private farm: BuiltFarmScene;
  private decoration: EnvironmentDecorationManager;
  private ambientDensity: AmbientDensity = 'auto';
  private weatherPoints: THREE.Points | null = null;
  private weatherKind: WeatherKind = 'clear';

  private readonly playerRigs = new Map<string, CharacterRig>();
  private readonly chickenRigs = new Map<string, ChickenRig>();
  private readonly itemMeshes = new Map<string, THREE.Mesh>();
  private readonly foxMeshes = new Map<string, THREE.Mesh>();
  private readonly vfx: VfxSystem;
  private readonly cameraController: CameraController;
  private readonly qualityManager: QualityManager;
  private readonly soundManager: SoundManager;
  private readonly inputManager: InputManager;
  private readonly uiManager: UIManager;
  private readonly menuFlow: MenuFlowController;
  private readonly onlineClient: OnlineClient;
  private readonly onlineLobbyUI: OnlineLobbyUI;
  private readonly tournament = new TournamentController();
  private recordedTournamentFinish = false;

  private inMenu = true;
  private onlineActive = false;
  private onlineIsSpectator = false;
  private onlineLocalPlayerId: string | null = null;
  private onlineSnapshot: SimulationSnapshot | null = null;
  private prevOnlineSnapshot: SimulationSnapshot | null = null;
  private onlineInterpElapsed = 0;
  private onlineSnapInterval = 0.05;
  private lastOnlineSnapWallMs = 0;
  private onlineInputTimer = 0;
  private lastLaunchConfig: MatchLaunchConfig | null = null;
  private rafId: number | null = null;
  private lastFrameTime = performance.now();
  private smoothFps = 60;
  private diagTimer = 0;
  private prevGrounded = true;
  private prevAirJumps = 1;
  private lastSfxImpactTick = -1;
  private lastSfxCaptureTick = -1;
  private lastSfxDeliverTick = -1;
  private lastMatchPhase = '';
  private baseSunIntensity = 1.45;
  private baseHemiIntensity = 0.92;
  private baseBgHex = 0x88d4fb;
  /** Cuánta niebla fantasmal hay ahora en el castillo (0 = despejado, 1 = espesa). */
  private castleFogMix = 0;
  /** Última fase conocida de cada puente y de la niebla, para sonar solo al empezar el aviso. */
  private prevBridgePhases: string[] = [];
  private prevFogPhase = 'idle';

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;

    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.06;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.setSize(window.innerWidth, window.innerHeight, false);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x88d4fb);
    this.scene.fog = new THREE.Fog(0xb3e4ff, 95, 220);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.envRT = pmrem.fromScene(new RoomEnvironment(), 0.04);
    this.scene.environment = this.envRT.texture;
    this.scene.environmentIntensity = 0.42;
    pmrem.dispose();

    this.hemiLight = new THREE.HemisphereLight(0xd9f3ff, 0x77bf54, 0.92);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xfff5dc, 1.45);
    this.sunLight.position.set(42, 58, 30);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.camera.near = 10;
    this.sunLight.shadow.camera.far = 165;
    const shadowBound = 54;
    this.sunLight.shadow.camera.left = -shadowBound;
    this.sunLight.shadow.camera.right = shadowBound;
    this.sunLight.shadow.camera.top = shadowBound;
    this.sunLight.shadow.camera.bottom = -shadowBound;
    this.sunLight.shadow.bias = -0.00045;
    this.scene.add(this.sunLight);

    const fillLight = new THREE.DirectionalLight(0xbce8ff, 0.35);
    fillLight.position.set(-36, 24, -28);
    this.scene.add(fillLight);

    // Escena inicial viva de fondo para el Menú Principal (4 bots paseando en La Granja)
    this.world = createSimulationWorld(this.activeMap, {
      seed: 202604,
      enableBots: true,
      allBots: true,
      participantCount: 4,
      countdownSec: 0,
      matchDurationSec: 9999,
    });

    this.farm = buildScenarioScene(this.activeMap);
    this.scene.add(this.farm.group);

    const savedDensity = localStorage.getItem('ch_ambient_density') as AmbientDensity | null;
    if (savedDensity && ['auto', 'minimal', 'low', 'medium', 'high', 'ultra'].includes(savedDensity)) {
      this.ambientDensity = savedDensity;
    }
    this.decoration = new EnvironmentDecorationManager(this.activeMap, this.ambientDensity);
    this.scene.add(this.decoration.group);

    this.vfx = new VfxSystem();
    this.vfx.setDustColor(this.decoration.getFootstepDustColor());
    this.scene.add(this.vfx.group);

    this.syncEntityVisuals(this.world.getSnapshot());

    this.cameraController = new CameraController(
      window.innerWidth / Math.max(1, window.innerHeight)
    );
    this.cameraController.snapToTarget(this.world.getPrimaryPlayer().position);

    this.qualityManager = new QualityManager(this.renderer, this.sunLight, this.scene);

    this.soundManager = new SoundManager((subtitle) => {
      if (!this.inMenu) this.uiManager?.showNarratorSubtitle(subtitle);
    });

    this.uiManager = new UIManager({
      onToggleCameraMode: () => {
        const nextMode = this.cameraController.toggleMode();
        this.uiManager.updateCameraModeLabel(nextMode);
      },
      onRecenter: () => {
        this.cameraController.recenter(this.world.getPrimaryPlayer().yaw);
      },
      onQualityChange: (preset) => {
        this.qualityManager.setPreset(preset);
      },
      onAmbientDensityChange: (density) => {
        this.ambientDensity = density;
        this.rebuildDecorationLayer();
      },
      onBotDifficultyChange: (diff) => {
        this.world.setBotDifficulty(diff);
      },
      onReset: () => {
        this.resetScene();
      },
      onReturnToMenu: () => {
        this.returnToMainMenu();
      },
      onDebugCollidersChange: (visible) => {
        this.farm.setDebugCollidersVisible(visible);
      },
      onToggleMute: () => this.soundManager.toggleMute(),
      onMusicVolumeChange: (v) => this.soundManager.setMusicVolume(v),
      onSfxVolumeChange: (v) => this.soundManager.setSfxVolume(v),
      onAmbientVolumeChange: (v) => this.soundManager.setAmbientVolume(v),
      onNarratorChange: (enabled) => this.soundManager.setNarratorEnabled(enabled),
    });
    this.uiManager.updateCameraModeLabel(this.cameraController.getMode());

    this.onlineClient = new OnlineClient({
      onRoomState: (room) => {
        if (!this.onlineActive) {
          this.onlineLobbyUI.renderRoomState(room);
        }
        this.uiManager.setRematchVisible(!this.onlineActive || this.onlineClient.isHost());
      },
      onGameStarted: (payload) => this.startOnlineMatch(payload),
      onSnapshot: (snapshot) => {
        const now = performance.now();
        if (this.lastOnlineSnapWallMs > 0) {
          const dtSnap = (now - this.lastOnlineSnapWallMs) / 1000;
          if (dtSnap >= 0.02 && dtSnap <= 0.25) {
            this.onlineSnapInterval = this.onlineSnapInterval * 0.7 + dtSnap * 0.3;
          }
        }
        this.lastOnlineSnapWallMs = now;
        this.prevOnlineSnapshot = this.onlineSnapshot;
        // Enlazar prevPosition/prevYaw con el snapshot anterior para interpolar suavemente a 60 FPS
        if (this.prevOnlineSnapshot) {
          const prevPlayers = new Map(this.prevOnlineSnapshot.players.map((p) => [p.id, p]));
          for (const p of snapshot.players) {
            const prev = prevPlayers.get(p.id);
            if (prev) {
              p.prevPosition.x = prev.position.x;
              p.prevPosition.y = prev.position.y;
              p.prevPosition.z = prev.position.z;
              p.prevYaw = prev.yaw;
            }
          }
          const prevChickens = new Map(this.prevOnlineSnapshot.chickens.map((c) => [c.id, c]));
          for (const c of snapshot.chickens) {
            const prev = prevChickens.get(c.id);
            if (prev) {
              c.prevPosition.x = prev.position.x;
              c.prevPosition.y = prev.position.y;
              c.prevPosition.z = prev.position.z;
              c.prevYaw = prev.yaw;
            }
          }
        }
        this.onlineSnapshot = snapshot;
        this.onlineInterpElapsed = 0;
      },
      onKicked: (reason) => {
        this.onlineActive = false;
        this.onlineSnapshot = null;
        this.inMenu = true;
        this.menuFlow.showMainMenu();
        this.onlineLobbyUI.handleKicked(reason);
      },
    });
    this.onlineLobbyUI = new OnlineLobbyUI(this.onlineClient);

    this.menuFlow = new MenuFlowController(
      (cfg) => {
        this.tournament.stopTournament();
        this.launchConfiguredMatch(cfg);
      },
      () => this.uiManager.setPauseVisible(true),
      (prefillCode) => {
        const prefs = this.menuFlow.getPreferences();
        this.onlineLobbyUI.open(prefs.playerName, prefs.playerCharacterId, prefillCode);
      },
      (tCfg) => {
        const firstRound = this.tournament.startTournament(tCfg);
        this.launchConfiguredMatch(firstRound);
      },
      (scenarioId) => this.soundManager.previewScenarioTrack(scenarioId)
    );

    this.inputManager = new InputManager(this.canvas, {
      onOrbit: (dyaw, dpitch) => this.cameraController.addOrbit(dyaw, dpitch),
      onZoom: (delta) => this.cameraController.addZoom(delta),
      onRecenter: () => this.cameraController.recenter(this.world.getPrimaryPlayer().yaw),
      onToggleCameraMode: () => {
        const nextMode = this.cameraController.toggleMode();
        this.uiManager.updateCameraModeLabel(nextMode);
      },
      onToggleDiagnostics: () => this.uiManager.toggleDiagnostics(),
      onTogglePause: () => {
        if (!this.inMenu) this.uiManager.togglePause();
      },
    });

    const touchEls = this.uiManager.getTouchElements();
    this.inputManager.bindTouchControls(
      touchEls.joystickBase,
      touchEls.joystickKnob,
      touchEls.buttons
    );

    // Sincronizar preferencias táctiles (Modalidad A/B/C, zurdos, carrera automática)
    const touchLayerEl = document.getElementById('touch-layer');
    const selTouchMode = document.getElementById('select-touch-mode') as HTMLSelectElement | null;
    const chkTouchLeft = document.getElementById('chk-touch-left') as HTMLInputElement | null;
    const chkAutoSprint = document.getElementById('chk-touch-autosprint') as HTMLInputElement | null;
    const initialTouch = this.inputManager.getTouchPrefs();
    if (selTouchMode) selTouchMode.value = initialTouch.mode;
    if (chkTouchLeft) chkTouchLeft.checked = initialTouch.leftHanded;
    if (chkAutoSprint) chkAutoSprint.checked = initialTouch.autoSprint;
    touchLayerEl?.classList.toggle('is-left-handed', initialTouch.leftHanded);

    const applyTouchPrefs = (): void => {
      const next = {
        ...this.inputManager.getTouchPrefs(),
        mode: (selTouchMode?.value as 'fixed' | 'floating' | 'slide') ?? 'fixed',
        leftHanded: Boolean(chkTouchLeft?.checked),
        autoSprint: Boolean(chkAutoSprint?.checked),
      };
      this.inputManager.setTouchPrefs(next);
      touchLayerEl?.classList.toggle('is-left-handed', next.leftHanded);
    };
    selTouchMode?.addEventListener('change', applyTouchPrefs);
    chkTouchLeft?.addEventListener('change', applyTouchPrefs);
    chkAutoSprint?.addEventListener('change', applyTouchPrefs);

    window.addEventListener('resize', this.handleResize);
    this.handleResize();

    void this.initAccessFlow();
  }

  private async initAccessFlow(): Promise<void> {
    const roomParam = new URLSearchParams(window.location.search).get('room')?.trim().toUpperCase();
    const { hostAuthRequired, authenticated } = await this.onlineClient.checkHostAuth();

    if (hostAuthRequired && !authenticated) {
      if (roomParam) {
        // Invitado con enlace ?room=CODIGO: acceso restringido únicamente a esa sala
        const prefs = this.menuFlow.getPreferences();
        this.onlineLobbyUI.open('Invitado', prefs.playerCharacterId, roomParam, true);
        return;
      }

      // Acceso bloqueado hasta ingresar la contraseña de anfitrión (HOST_PASSWORD)
      const gateModal = document.getElementById('host-gate-modal')!;
      const pwdInput = document.getElementById('host-password-input') as HTMLInputElement;
      const loginBtn = document.getElementById('host-login-btn') as HTMLButtonElement;
      const errEl = document.getElementById('host-auth-error')!;
      gateModal.classList.remove('hidden');

      const attemptLogin = async (): Promise<void> => {
        errEl.classList.add('hidden');
        loginBtn.disabled = true;
        const res = await this.onlineClient.loginAsHost(pwdInput.value);
        loginBtn.disabled = false;
        if (!res.ok) {
          errEl.textContent = res.error ?? 'Contraseña incorrecta.';
          errEl.classList.remove('hidden');
          pwdInput.focus();
          return;
        }
        pwdInput.value = '';
        gateModal.classList.add('hidden');
        this.menuFlow.startInitialScreen();
      };

      loginBtn.addEventListener('click', () => void attemptLogin());
      pwdInput.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') void attemptLogin();
      });
      pwdInput.focus();
      return;
    }

    this.menuFlow.startInitialScreen();
  }

  private rebuildDecorationLayer(): void {
    this.scene.remove(this.decoration.group);
    this.decoration.dispose();
    this.decoration = new EnvironmentDecorationManager(this.activeMap, this.ambientDensity);
    this.scene.add(this.decoration.group);
    this.vfx.setDustColor(this.decoration.getFootstepDustColor());
  }

  private clearDynamicVisuals(): void {
    for (const rig of this.playerRigs.values()) {
      this.scene.remove(rig.root);
      rig.dispose();
    }
    this.playerRigs.clear();

    for (const rig of this.chickenRigs.values()) {
      this.scene.remove(rig.root);
      rig.dispose();
    }
    this.chickenRigs.clear();

    for (const mesh of this.itemMeshes.values()) {
      this.scene.remove(mesh);
      mesh.geometry.dispose();
      (mesh.material as THREE.Material).dispose();
    }
    this.itemMeshes.clear();

    for (const mesh of this.foxMeshes.values()) {
      this.scene.remove(mesh);
      mesh.geometry.dispose();
      (mesh.material as THREE.Material).dispose();
    }
    this.foxMeshes.clear();
  }

  private applyAtmosphere(timeOfDay: TimeOfDay, weather: WeatherKind, isFrozen: boolean): void {
    if (timeOfDay === 'sunset') {
      this.scene.background = new THREE.Color(0xffb570);
      this.sunLight.color.setHex(0xffb86b);
      this.sunLight.intensity = 1.35;
      this.hemiLight.color.setHex(0xffd2a6);
      this.hemiLight.intensity = 0.78;
    } else if (timeOfDay === 'night') {
      this.scene.background = new THREE.Color(0x1b294a);
      this.sunLight.color.setHex(0x8fb5ff);
      this.sunLight.intensity = 0.85;
      this.hemiLight.color.setHex(0x4f6da8);
      this.hemiLight.intensity = 0.65;
    } else {
      const scenTheme = getScenarioDefinition(this.activeMap.scenarioId);
      this.scene.background = new THREE.Color(scenTheme.skyHex);
      this.sunLight.color.setHex(isFrozen ? 0xf2f8ff : 0xfff5dc);
      this.sunLight.intensity = 1.45;
      this.hemiLight.color.setHex(0xd9f3ff);
      this.hemiLight.intensity = 0.92;
    }

    // Niebla y luz rojizas en el cráter; el resto de escenarios usa la niebla azulada
    const isVolcano = this.activeMap.scenarioId === 'el-volcan';
    const isCastle = this.activeMap.scenarioId === 'castillo-encantado';
    const fog = this.scene.fog as THREE.Fog;
    fog.color.setHex(isVolcano ? 0x5a2326 : isCastle ? 0x3b3d6b : 0xb3e4ff);
    if (isVolcano && timeOfDay === 'day') {
      this.sunLight.color.setHex(0xffd0a8);
      this.hemiLight.color.setHex(0xffc4a3);
    }
    // El Castillo: luz fría violeta; la niebla fantasmal se ajusta cada frame
    if (isCastle && timeOfDay === 'day') {
      this.sunLight.color.setHex(0xcfd2ff);
      this.hemiLight.color.setHex(0xa6aee6);
    }
    this.castleFogMix = 0;
    fog.near = 95;
    fog.far = this.qualityManager?.getSettings().fogFar ?? 220;

    this.baseSunIntensity = this.sunLight.intensity;
    this.baseHemiIntensity = this.hemiLight.intensity;
    this.baseBgHex = (this.scene.background as THREE.Color).getHex();

    // Partículas ambientales específicas por escenario y clima (nieve, lluvia, brasas, confeti, arena, luciérnagas)
    if (this.weatherPoints) {
      this.scene.remove(this.weatherPoints);
      this.weatherPoints.geometry.dispose();
      (this.weatherPoints.material as THREE.Material).dispose();
      this.weatherPoints = null;
    }
    this.weatherKind = weather;
    const sid = this.activeMap.scenarioId;
    const fxMode =
      weather === 'snow' || sid === 'granja-congelada' || sid === 'navidad-granja'
        ? 'snow'
        : weather === 'rain' || sid === 'barco-pirata'
          ? 'rain'
          : sid === 'el-volcan' || sid === 'valle-jurasico'
            ? 'embers'
            : sid === 'reino-dulces' || sid === 'parque-diversiones'
              ? 'confetti'
              : sid === 'invasion-extraterrestre' || sid === 'granja-embrujada' || sid === 'castillo-encantado'
                ? 'magic'
                : sid === 'desierto-egipcio' || sid === 'viejo-oeste' || sid === 'tren-carga' || sid === 'los-tejados'
                  ? 'wind'
                  : 'none';

    if (fxMode !== 'none') {
      const count = 340;
      const positions = new Float32Array(count * 3);
      const span = this.activeMap.halfSize * 2.2;
      for (let i = 0; i < count; i++) {
        positions[i * 3] = (Math.random() - 0.5) * span;
        positions[i * 3 + 1] = Math.random() * 26;
        positions[i * 3 + 2] = (Math.random() - 0.5) * span;
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
      const colorMap: Record<string, number> = {
        snow: 0xffffff,
        rain: 0xa3d8ff,
        embers: 0xff6b2b,
        confetti: 0xff85c0,
        magic: 0x55efc4,
        wind: 0xf6d88b,
      };
      const mat = new THREE.PointsMaterial({
        color: colorMap[fxMode] ?? 0xffffff,
        size: fxMode === 'rain' ? 0.34 : 0.62,
        transparent: true,
        opacity: fxMode === 'rain' ? 0.65 : 0.88,
      });
      this.weatherPoints = new THREE.Points(geo, mat);
      this.weatherPoints.userData.fxMode = fxMode;
      this.scene.add(this.weatherPoints);
    }
  }

  private launchConfiguredMatch(cfg: MatchLaunchConfig): void {
    this.onlineActive = false;
    this.onlineIsSpectator = false;
    this.onlineLocalPlayerId = null;
    this.onlineSnapshot = null;
    this.inMenu = false;
    this.recordedTournamentFinish = false;
    this.lastLaunchConfig = cfg;
    this.uiManager.hideResults();
    this.uiManager.setRematchVisible(true);
    this.uiManager.setRematchLabel(
      this.tournament.isActive()
        ? this.tournament.getRoundInfo().isFinal
          ? '¡Nuevo Torneo!'
          : `Siguiente Ronda (${this.tournament.getRoundInfo().current + 1}/${this.tournament.getRoundInfo().total})`
        : '¡Revancha!'
    );
    this.uiManager.setPauseVisible(false);

    const nextMap = createScaledFarmMap(
      cfg.participantCount,
      cfg.mode,
      cfg.scenarioId,
      cfg.teamCount,
      Date.now() & 0xfffff
    );

    // Reconstruir escenario 3D si cambió de mapa o escala
    this.clearDynamicVisuals();
    this.scene.remove(this.farm.group);
    this.farm.dispose();
    this.activeMap = nextMap;
    this.farm = buildScenarioScene(this.activeMap);
    this.scene.add(this.farm.group);
    this.rebuildDecorationLayer();

    this.applyAtmosphere(cfg.timeOfDay, cfg.weather, this.activeMap.isFrozen);
    this.soundManager.setUrgentTempo(false);
    this.soundManager.setScenarioTrack(cfg.scenarioId);

    this.world = createSimulationWorld(this.activeMap, {
      seed: Date.now() & 0xfffff,
      enableBots: true,
      participantCount: cfg.participantCount,
      botDifficulty: cfg.botDifficulty,
      matchDurationSec: cfg.durationSec,
      countdownSec: 5,
      mode: cfg.mode,
      scenarioId: cfg.scenarioId,
      teamCount: cfg.teamCount,
      targetScore: cfg.targetScore,
      playerCharacterId: cfg.playerCharacterId,
      playerName: cfg.playerName,
      eventProfile: cfg.eventProfile,
    });

    this.lastSfxImpactTick = -1;
    this.lastSfxCaptureTick = -1;
    this.lastSfxDeliverTick = -1;
    this.prevBridgePhases = [];
    this.prevFogPhase = 'idle';
    this.lastMatchPhase = '';
    this.syncEntityVisuals(this.world.getSnapshot());

    // En escenarios grandes (5..12 jugadores) acercar ligeramente para mantener gran legibilidad
    this.cameraController.setMode('isometric');
    this.uiManager.updateCameraModeLabel('isometric');
    if (cfg.participantCount > 4) {
      this.cameraController.addZoom(-2.4);
    }
    this.cameraController.snapToTarget(this.world.getPrimaryPlayer().position);
  }

  private startOnlineMatch(payload: GameStartedPacket): void {
    const cfg = payload.room.config;
    const humanCount = payload.room.members.filter((m) => !m.isSpectator).length;
    const participantCount = cfg.fillWithBots
      ? cfg.maxPlayers
      : Math.max(2, humanCount);

    this.onlineActive = true;
    this.onlineIsSpectator = payload.isSpectator;
    this.onlineLocalPlayerId = payload.localPlayerId;
    this.onlineSnapshot = null;
    this.prevOnlineSnapshot = null;
    this.onlineInterpElapsed = 0;
    this.onlineSnapInterval = 0.05;
    this.lastOnlineSnapWallMs = 0;
    this.onlineInputTimer = 0;
    this.inMenu = false;

    this.onlineLobbyUI.close();
    this.menuFlow.enterMatchHud();
    this.uiManager.hideResults();
    this.uiManager.setPauseVisible(false);
    this.uiManager.setRematchVisible(this.onlineClient.isHost());
    if (payload.isSpectator) {
      this.uiManager.setTouchControlsVisible(false);
    }

    const nextMap = createScaledFarmMap(
      participantCount,
      cfg.mode,
      cfg.scenarioId,
      cfg.teamCount,
      payload.mapSeed
    );

    this.clearDynamicVisuals();
    this.scene.remove(this.farm.group);
    this.farm.dispose();
    this.activeMap = nextMap;
    this.farm = buildScenarioScene(this.activeMap);
    this.scene.add(this.farm.group);
    this.rebuildDecorationLayer();

    this.applyAtmosphere(cfg.timeOfDay, cfg.weather, this.activeMap.isFrozen);
    this.soundManager.setUrgentTempo(false);
    this.soundManager.setScenarioTrack(cfg.scenarioId);

    this.lastSfxImpactTick = -1;
    this.lastSfxCaptureTick = -1;
    this.lastSfxDeliverTick = -1;
    this.prevBridgePhases = [];
    this.prevFogPhase = 'idle';
    this.lastMatchPhase = '';

    const mode = payload.isSpectator ? 'panoramic' : 'isometric';
    this.cameraController.setMode(mode);
    this.uiManager.updateCameraModeLabel(mode);
    if (!payload.isSpectator && participantCount > 4) {
      this.cameraController.addZoom(-2.4);
    }
    this.cameraController.snapToTarget({ x: 0, y: 0, z: 0 });
  }

  private returnToMainMenu(): void {
    this.tournament.stopTournament();
    if (this.onlineActive) {
      this.onlineClient.leaveRoom();
      this.onlineActive = false;
      this.onlineIsSpectator = false;
      this.onlineLocalPlayerId = null;
      this.onlineSnapshot = null;
    }
    this.inMenu = true;
    this.soundManager.setUrgentTempo(false);
    this.soundManager.setScenarioTrack('la-granja');
    this.inputManager.clearAllInputs();
    if (this.onlineLobbyUI.isGuestInviteOnly()) {
      const roomParam = new URLSearchParams(window.location.search).get('room')?.trim().toUpperCase();
      document.getElementById('hud-root')?.classList.add('hidden');
      this.onlineLobbyUI.open('Invitado', this.menuFlow.getPreferences().playerCharacterId, roomParam, true);
      return;
    }
    this.menuFlow.showMainMenu();
  }

  private syncEntityVisuals(snap: SimulationSnapshot): void {

      // 1. Prune stale player rigs (corrige el bug de Don Pancho fantasma al cambiar a otro personaje/online)
      const livePlayerIds = new Set<string>();
      for (const p of snap.players) {
        livePlayerIds.add(p.id);
        if (!this.playerRigs.has(p.id)) {
          const rig = createCharacterRig(p, p.colorHex);
          this.playerRigs.set(p.id, rig);
          this.scene.add(rig.root);
        }
      }
      for (const [id, rig] of this.playerRigs.entries()) {
        if (!livePlayerIds.has(id)) {
          this.scene.remove(rig.root);
          rig.dispose();
          this.playerRigs.delete(id);
        }
      }

    const liveChickenIds = new Set<string>();
    for (const c of snap.chickens) {
      liveChickenIds.add(c.id);
      if (!this.chickenRigs.has(c.id)) {
        const rig = createChickenRig(c, this.activeMap.scenarioId);
        this.chickenRigs.set(c.id, rig);
        this.scene.add(rig.root);
      }
    }
    for (const [id, rig] of this.chickenRigs.entries()) {
      if (!liveChickenIds.has(id)) {
        this.scene.remove(rig.root);
        rig.dispose();
        this.chickenRigs.delete(id);
      }
    }

    for (const item of snap.items) {
      let mesh = this.itemMeshes.get(item.id);
      if (!mesh) {
        const geo = new THREE.OctahedronGeometry(0.68, 0);
        const mat = new THREE.MeshToonMaterial({ color: ITEM_COLORS[item.kind] });
        mesh = new THREE.Mesh(geo, mat);
        mesh.castShadow = true;
        this.itemMeshes.set(item.id, mesh);
        this.scene.add(mesh);
      }
      mesh.visible = item.active;
      mesh.position.set(item.x, item.y + Math.sin(snap.elapsedTime * 4 + item.x) * 0.22, item.z);
      mesh.rotation.y = snap.elapsedTime * 2.2;
    }

    // Zorros invasores en modo cooperativo Defiende tu granja
    const liveFoxIds = new Set<string>();
    for (const fox of snap.foxes) {
      liveFoxIds.add(fox.id);
      let mesh = this.foxMeshes.get(fox.id);
      if (!mesh) {
        const geo = new THREE.PlaneGeometry(2.6, 2.6);
        const mat = new THREE.MeshBasicMaterial({
          map: createFoxSpriteTexture(),
          transparent: true,
          alphaTest: 0.25,
          side: THREE.DoubleSide,
        });
        mesh = new THREE.Mesh(geo, mat);
        this.foxMeshes.set(fox.id, mesh);
        this.scene.add(mesh);
      }
      const hop = Math.abs(Math.sin(snap.elapsedTime * 11 + fox.position.x)) * 0.26;
      mesh.position.set(fox.position.x, fox.position.y + 1.15 + hop, fox.position.z);
    }
    for (const [id, mesh] of this.foxMeshes.entries()) {
      if (!liveFoxIds.has(id)) {
        this.scene.remove(mesh);
        mesh.geometry.dispose();
        (mesh.material as THREE.Material).dispose();
        this.foxMeshes.delete(id);
      }
    }
  }

  public start(): void {
    if (this.rafId !== null) return;
    this.lastFrameTime = performance.now();
    this.rafId = requestAnimationFrame(this.loop);
  }

  public resetScene(): void {
    if (this.onlineActive) {
      if (this.onlineClient.isHost()) {
        void this.onlineClient.rematch();
      }
      return;
    }
    if (this.tournament.isActive()) {
      const nextCfg = this.tournament.advanceToNextRound();
      if (nextCfg) {
        this.launchConfiguredMatch(nextCfg);
        return;
      }
    }
    if (this.lastLaunchConfig) {
      this.launchConfiguredMatch(this.lastLaunchConfig);
      return;
    }
    this.world.reset();
    this.inputManager.clearAllInputs();
    this.syncEntityVisuals(this.world.getSnapshot());
  }

  private readonly handleResize = (): void => {
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.renderer.setSize(w, h, false);
    this.cameraController.onResize(w, h);
  };

  private readonly loop = (now: number): void => {
    this.rafId = requestAnimationFrame(this.loop);

    const frameTimeMs = Math.max(0.001, now - this.lastFrameTime);
    const frameDt = Math.min(0.1, frameTimeMs / 1000);
    this.lastFrameTime = now;

    const instantFps = 1000 / frameTimeMs;
    this.smoothFps = this.smoothFps * 0.92 + instantFps * 0.08;
    this.qualityManager.recordFrameFps(this.smoothFps, frameDt);

    let alpha = 1;
    let snap: SimulationSnapshot;

    if (this.onlineActive) {
      if (!this.uiManager.isPaused() && !this.onlineIsSpectator) {
        this.onlineInputTimer += frameDt;
        const input = this.inputManager.sampleInput(this.cameraController.getYaw());
        const urgentAction = input.jump || input.push || input.ability || input.action;
        if (this.onlineInputTimer >= 1 / 30 || (urgentAction && this.onlineInputTimer >= 1 / 50)) {
          this.onlineInputTimer = 0;
          this.onlineClient.sendInput(input);
        }
      }
      if (!this.onlineSnapshot) {
        this.renderer.render(this.scene, this.cameraController.getActiveCamera());
        return;
      }
      this.onlineInterpElapsed += frameDt;
      alpha = Math.min(1.0, this.onlineInterpElapsed / Math.max(0.033, this.onlineSnapInterval));
      snap = this.onlineSnapshot;
    } else {
      alpha = 0;
      if (!this.uiManager.isPaused()) {
        if (!this.inMenu) {
          const input = this.inputManager.sampleInput(this.cameraController.getYaw());
          const player = this.world.getPrimaryPlayer();
          this.world.setPlayerInput(player.id, input);
        }
        alpha = this.world.advance(frameDt);
      }
      snap = this.world.getSnapshot();
    }

    this.syncEntityVisuals(snap);

    const primary =
      (this.onlineActive && this.onlineLocalPlayerId
        ? snap.players.find((p) => p.id === this.onlineLocalPlayerId)
        : undefined) ?? snap.players[0]!;
    const primaryRig = this.playerRigs.get(primary.id)!;

    this.cameraController.update(
      primaryRig.root.position,
      this.farm.occludableMeshes,
      frameDt,
      snap.elapsedTime
    );

    const activeCam = this.cameraController.getActiveCamera();
    const camYaw = this.cameraController.getYaw();
    const camQuat = activeCam.quaternion;

    for (const p of snap.players) {
      this.playerRigs.get(p.id)?.update(p, alpha, frameDt, snap.elapsedTime, camYaw, camQuat);
    }
    const giantScale = snap.match.activeEvent?.id === 'giant-chickens' ? 1.65 : 1.0;
    for (const c of snap.chickens) {
      const rig = this.chickenRigs.get(c.id);
      if (rig) {
        rig.update(c, alpha, frameDt, snap.elapsedTime, camYaw, camQuat);
        rig.root.scale.setScalar(giantScale);
      }
    }

    // Efecto visual del evento Apagón en la granja (restauración automática al terminar)
    if (snap.match.activeEvent?.id === 'blackout') {
      this.sunLight.intensity = 0.28;
      this.hemiLight.intensity = 0.25;
      (this.scene.background as THREE.Color).setHex(0x0d1526);
    } else {
      this.sunLight.intensity = this.baseSunIntensity;
      this.hemiLight.intensity = this.baseHemiIntensity;
      (this.scene.background as THREE.Color).setHex(this.baseBgHex);
    }

    for (const mesh of this.foxMeshes.values()) {
      mesh.quaternion.copy(camQuat);
    }

    // Niebla fantasmal del Castillo: se espesa con el aviso y la fase activa, y se disipa sola
    if (this.activeMap.castle) {
      const phase = fogPhase(snap.elapsedTime);
      const target = phase === 'active' ? 1 : phase === 'warn' ? 0.25 : 0;
      this.castleFogMix += (target - this.castleFogMix) * Math.min(1, frameDt * 1.6);
      const fog = this.scene.fog as THREE.Fog;
      fog.near = 95 * (1 - 0.55 * this.castleFogMix);
      fog.far = this.qualityManager.getSettings().fogFar * (1 - 0.55 * this.castleFogMix);
    }

    this.farm.updateVisuals(
      snap.elapsedTime,
      snap.windmillAngle,
      this.qualityManager.getSettings().enableSway
    );
    this.decoration.update(
      snap.elapsedTime,
      frameDt,
      this.qualityManager.getSettings().enableSway
    );

    // Animar partículas temáticas del escenario (nieve, lluvia, brasas subiendo, viento lateral, magia)
    if (this.weatherPoints) {
      const posAttr = this.weatherPoints.geometry.attributes.position as THREE.BufferAttribute;
      const fxMode = (this.weatherPoints.userData.fxMode as string) || this.weatherKind;
      const span = this.activeMap.halfSize * 2.2;
      // Castillo en calidad baja: la mitad de las partículas
      if (this.activeMap.castle) {
        const half = !this.qualityManager.getSettings().enableSway;
        this.weatherPoints.geometry.setDrawRange(0, half ? Math.floor(posAttr.count / 2) : posAttr.count);
      }
      for (let i = 0; i < posAttr.count; i++) {
        let x = posAttr.getX(i);
        let y = posAttr.getY(i);
        if (fxMode === 'embers' || fxMode === 'magic') {
          y += (fxMode === 'embers' ? 4.8 : 1.8) * frameDt;
          if (y > 26) y = 0.5;
        } else if (fxMode === 'wind') {
          x += 18 * frameDt;
          if (x > span * 0.5) x = -span * 0.5;
        } else {
          const fallSpeed = fxMode === 'rain' ? 19.5 : 4.2;
          y -= fallSpeed * frameDt;
          if (y < 0) y = 26;
        }
        posAttr.setXYZ(i, x, y, posAttr.getZ(i));
      }
      posAttr.needsUpdate = true;
    }

    this.vfx.update(primary, snap.chickens, frameDt, snap.elapsedTime, () => {
      if (!this.inMenu) this.cameraController.addShake(0.45);
    });

    if (!this.inMenu) {
      if (snap.match.phase !== this.lastMatchPhase) {
        this.lastMatchPhase = snap.match.phase;
        if (snap.match.phase === 'active') {
          this.uiManager.showNarratorSubtitle('¡Se armó el gallinero!');
        } else if (snap.match.phase === 'final30') {
          this.soundManager.setUrgentTempo(true);
          this.uiManager.showNarratorSubtitle('¡Últimos 30 segundos!');
        } else if (snap.match.phase === 'final10') {
          this.soundManager.setUrgentTempo(true);
          this.uiManager.showNarratorSubtitle('¡Últimos 10 segundos!');
        }
      }

      if (this.prevGrounded && !primary.grounded && primary.velocity.y > 2) {
        this.soundManager.playJump(false);
      } else if (!primary.grounded && primary.airJumpsRemaining < this.prevAirJumps) {
        this.soundManager.playJump(true);
      } else if (!this.prevGrounded && primary.grounded) {
        this.soundManager.playLand();
      }
      this.prevGrounded = primary.grounded;
      this.prevAirJumps = primary.airJumpsRemaining;

      const pSpeed = Math.hypot(primary.velocity.x, primary.velocity.z);
      if (primary.grounded && pSpeed > 2.2) {
        this.soundManager.playFootstep(primary.inWater && !this.activeMap.isFrozen);
      }
      if (primary.lastImpactTick >= 0 && primary.lastImpactTick !== this.lastSfxImpactTick) {
        this.lastSfxImpactTick = primary.lastImpactTick;
        this.soundManager.playDash();
      }
      if (primary.lastCaptureTick >= 0 && primary.lastCaptureTick !== this.lastSfxCaptureTick) {
        this.lastSfxCaptureTick = primary.lastCaptureTick;
        this.soundManager.playCapture();
      }
      if (primary.lastDeliverTick >= 0 && primary.lastDeliverTick !== this.lastSfxDeliverTick) {
        this.lastSfxDeliverTick = primary.lastDeliverTick;
        this.soundManager.playDeliver();
      }
      for (const c of snap.chickens) {
        if (c.aiState === 'flee' || c.aiState === 'panic') {
          this.soundManager.playCluck(false);
          break;
        }
      }

      // Castillo: cadenas al empezar el aviso de un puente (más bajas cuanto más lejos) y campanada ante la niebla
      const castle = this.activeMap.castle;
      if (castle) {
        const bridgeDist = (axis: string): number => {
          const r = castle.moatInnerHalf + (castle.moatOuterHalf - castle.moatInnerHalf) / 2;
          const bx = axis === 'x+' ? r : axis === 'x-' ? -r : 0;
          const bz = axis === 'z+' ? r : axis === 'z-' ? -r : 0;
          return Math.hypot(primary.position.x - bx, primary.position.z - bz);
        };
        castle.bridgeAxes.forEach((axis, i) => {
          const phase = drawbridgePhase(i, snap.elapsedTime);
          if (phase === 'warn' && this.prevBridgePhases[i] !== 'warn') {
            this.soundManager.playCastleChains(Math.max(0.25, 1 - bridgeDist(axis) / 45));
            if (bridgeDist(axis) < 30) this.uiManager.showNarratorSubtitle('¡Se alza un puente levadizo!');
          }
          this.prevBridgePhases[i] = phase;
        });
        const fog = fogPhase(snap.elapsedTime);
        if (fog === 'warn' && this.prevFogPhase !== 'warn') {
          this.soundManager.playCastleBell();
          this.uiManager.showNarratorSubtitle('Llega la niebla fantasmal…');
        }
        this.prevFogPhase = fog;
      }
    }

    const r0 = performance.now();
    this.renderer.render(this.scene, activeCam);
    const renderTimeMs = performance.now() - r0;

    this.diagTimer += frameDt;
    if (this.diagTimer >= 0.12 && !this.inMenu) {
      this.diagTimer = 0;
      if (
        snap.match.phase === 'finished' &&
        this.tournament.isActive() &&
        !this.recordedTournamentFinish
      ) {
        this.recordedTournamentFinish = true;
        const standings = this.tournament.recordRoundResults(snap.players);
        const info = this.tournament.getRoundInfo();
        const top3 = standings
          .slice(0, 3)
          .map((s, idx) => `${idx + 1}. ${s.name} (${s.points} pts)`)
          .join(' · ');
        this.uiManager.showNarratorSubtitle(
          info.isFinal
            ? `¡Campeón del Torneo: ${standings[0]?.name ?? ''}! (${top3})`
            : `Torneo Ronda ${info.current}/${info.total}: ${top3}`
        );
      }
      this.uiManager.updateMatchHud(
        snap.match,
        snap.players,
        this.activeMap,
        snap.chickens,
        this.onlineActive ? this.onlineLocalPlayerId : null,
        this.onlineActive && this.onlineIsSpectator,
        this.tournament.isActive() ? this.tournament.getRoundInfo() : undefined,
        snap.elapsedTime
      );
      this.uiManager.updateDiagnostics({
        fps: this.smoothFps,
        frameTimeMs,
        renderTimeMs,
        sim: snap.metrics,
        drawCalls: this.renderer.info.render.calls,
        triangles: this.renderer.info.render.triangles,
        textures: this.renderer.info.memory.textures,
        qualityPreset: this.qualityManager.getPreset(),
        effectiveTier: this.qualityManager.getEffectiveTier(),
      });
    }
  };

  public dispose(): void {
    if (this.rafId !== null) cancelAnimationFrame(this.rafId);
    window.removeEventListener('resize', this.handleResize);
    this.inputManager.dispose();
    this.onlineClient.dispose();
    this.clearDynamicVisuals();
    this.farm.dispose();
    this.decoration.dispose();
    this.vfx.dispose();
    this.soundManager.dispose();
    this.envRT.dispose();
    this.renderer.dispose();
  }
}
