import type { ScenarioId } from '@chicken-heist/shared';
import { SCENARIO_MUSIC_TRACKS } from './ScenarioTracks.js';

export interface AudioSettings {
  muted: boolean;
  musicVolume: number;
  sfxVolume: number;
  ambientVolume: number;
  narratorEnabled: boolean;
}

const DEFAULT_AUDIO_SETTINGS: AudioSettings = {
  muted: false,
  musicVolume: 0.42,
  sfxVolume: 0.72,
  ambientVolume: 0.25,
  narratorEnabled: false,
};

const CAPTURE_LINES = [
  '¡Agarren a ese pollo!',
  '¡Esa gallina ya tiene dueño!',
  '¡Directo a los brazos de Pancho!',
];

const DELIVER_LINES = [
  '¡Directo al corral!',
  '¡Se armó el gallinero!',
  '¡Puntos para el Corral Rojo!',
];

/**
 * Motor de audio procedural en Web Audio API (sin archivos externos pesados):
 * - Música alegre de granja estilo banjo/cartoon en bucle.
 * - Efectos cómicos (pisadas, salpicaduras, salto, doble salto, dash, cacareos, captura, entrega).
 * - Control de volúmenes independientes, límite de voces simultáneas y narrador cómico.
 */
export class SoundManager {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private ambientGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  private settings: AudioSettings = { ...DEFAULT_AUDIO_SETTINGS };
  private musicTimerId: number | null = null;
  private musicStep = 0;
  private currentScenario: ScenarioId = 'la-granja';
  private urgentTempo = false;
  private unlocked = false;

  private lastCluckTime = 0;
  private lastStepTime = 0;
  private lastNarratorTime = 0;
  private activeSfxVoices = 0;
  private readonly maxSfxVoices = 12;

  constructor(private readonly onNarratorSubtitle?: (text: string) => void) {
    this.bindAutoUnlock();
  }

  private bindAutoUnlock(): void {
    const unlock = (): void => {
      this.unlockFromUserGesture();
    };

    window.addEventListener('touchstart', unlock, { passive: true });
    window.addEventListener('touchend', unlock, { passive: true });
    window.addEventListener('click', unlock, { passive: true });
    window.addEventListener('pointerdown', unlock, { passive: true });
    window.addEventListener('keydown', unlock, { passive: true });

    // Gestión móvil (iOS/Android): suspender al ocultar y reanudar al volver
    document.addEventListener('visibilitychange', () => {
      if (!this.ctx) return;
      if (document.hidden && this.ctx.state === 'running') {
        void this.ctx.suspend();
      } else if (!document.hidden && !this.settings.muted && this.ctx.state !== 'running') {
        void this.ctx.resume();
      }
    });
  }

  /**
   * Desbloqueo compatible con iPhone Safari y Chrome Android:
   * - Crea/reanuda AudioContext dentro de touchend/click.
   * - Dispara un buffer silencioso de 1 muestra para despertar el hardware de audio en iOS.
   * - Mantiene los listeners activos hasta confirmar state === 'running'.
   */
  public unlockFromUserGesture(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    if (ctx.state !== 'running') {
      void ctx.resume().then(() => {
        if (!this.unlocked) {
          this.unlocked = true;
          this.startMusicLoop();
        }
      });
      // Truco estándar de iOS Safari: reproducir 1 muestra silenciosa dentro del gesto táctil
      try {
        const silent = ctx.createBuffer(1, 1, 22050);
        const src = ctx.createBufferSource();
        src.buffer = silent;
        src.connect(ctx.destination);
        src.start(0);
      } catch {
        // Ignorar si ya estaba desbloqueado
      }
    }

    if (!this.unlocked) {
      this.unlocked = true;
      this.startMusicLoop();
    }
  }

  public setScenarioTrack(scenarioId: ScenarioId): void {
    if (this.currentScenario === scenarioId && this.musicTimerId !== null) return;
    this.currentScenario = scenarioId;
    this.musicStep = 0;
    if (this.unlocked) {
      this.restartMusicLoop();
    }
  }

  public previewScenarioTrack(scenarioId: ScenarioId): void {
    this.ensureContext();
    if (this.ctx && this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    this.unlocked = true;
    this.currentScenario = scenarioId;
    this.musicStep = 0;
    this.restartMusicLoop();
  }

  public setUrgentTempo(urgent: boolean): void {
    if (this.urgentTempo === urgent) return;
    this.urgentTempo = urgent;
    if (this.unlocked) {
      this.restartMusicLoop();
    }
  }

  private restartMusicLoop(): void {
    if (this.musicTimerId !== null) {
      window.clearInterval(this.musicTimerId);
      this.musicTimerId = null;
    }
    this.startMusicLoop();
  }

  private ensureContext(): AudioContext | null {
    if (this.ctx) return this.ctx;
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;

    this.ctx = new AudioCtx();
    this.masterGain = this.ctx.createGain();
    this.musicGain = this.ctx.createGain();
    this.sfxGain = this.ctx.createGain();
    this.ambientGain = this.ctx.createGain();

    this.musicGain.connect(this.masterGain);
    this.sfxGain.connect(this.masterGain);
    this.ambientGain.connect(this.masterGain);
    this.masterGain.connect(this.ctx.destination);

    // Buffer de ruido blanco reutilizable para pisadas, agua y dash
    const sampleRate = this.ctx.sampleRate;
    const len = Math.floor(sampleRate * 0.45);
    this.noiseBuffer = this.ctx.createBuffer(1, len, sampleRate);
    const ch = this.noiseBuffer.getChannelData(0);
    for (let i = 0; i < len; i++) {
      ch[i] = Math.random() * 2 - 1;
    }

    this.applyVolumes();
    return this.ctx;
  }

  public getSettings(): Readonly<AudioSettings> {
    return this.settings;
  }

  public setMuted(muted: boolean): void {
    this.settings.muted = muted;
    this.applyVolumes();
    if (muted && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
  }

  public toggleMute(): boolean {
    this.unlockFromUserGesture();
    this.setMuted(!this.settings.muted);
    return this.settings.muted;
  }

  public setMusicVolume(v: number): void {
    this.settings.musicVolume = Math.max(0, Math.min(1, v));
    this.applyVolumes();
  }

  public setSfxVolume(v: number): void {
    this.settings.sfxVolume = Math.max(0, Math.min(1, v));
    this.applyVolumes();
  }

  public setAmbientVolume(v: number): void {
    this.settings.ambientVolume = Math.max(0, Math.min(1, v));
    this.applyVolumes();
  }

  public setNarratorEnabled(enabled: boolean): void {
    this.settings.narratorEnabled = enabled;
    if (!enabled && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
  }

  private applyVolumes(): void {
    if (!this.ctx || !this.masterGain || !this.musicGain || !this.sfxGain || !this.ambientGain) {
      return;
    }
    const now = this.ctx.currentTime;
    this.masterGain.gain.setTargetAtTime(this.settings.muted ? 0 : 1, now, 0.03);
    this.musicGain.gain.setTargetAtTime(this.settings.musicVolume, now, 0.04);
    this.sfxGain.gain.setTargetAtTime(this.settings.sfxVolume, now, 0.04);
    this.ambientGain.gain.setTargetAtTime(this.settings.ambientVolume, now, 0.04);
  }

  private canSpawnSfx(): boolean {
    if (!this.ctx || !this.sfxGain || this.settings.muted || this.ctx.state !== 'running') {
      return false;
    }
    return this.activeSfxVoices < this.maxSfxVoices;
  }

  private trackVoice(durationSec: number): void {
    this.activeSfxVoices += 1;
    window.setTimeout(() => {
      this.activeSfxVoices = Math.max(0, this.activeSfxVoices - 1);
    }, Math.ceil(durationSec * 1000) + 40);
  }

  // =========================================================================
  // MÚSICA ALEGRE DE GRANJA MULTICAPA (BANJO + ACORDES + BAJO + BATERÍA + FLAUTA)
  // =========================================================================
  private startMusicLoop(): void {
    if (this.musicTimerId !== null) return;

    // 64 pasos (4 compases x 16 semicorcheas) en Do Mayor con sección A y B para cero monotonía
    const C5 = 523.25, D5 = 587.33, E5 = 659.25, F5 = 698.46, G5 = 783.99, A5 = 880.0, B5 = 987.77, C6 = 1046.5;
    const G4 = 392.0, A4 = 440.0;

    // Melodía principal juguetona estilo Mario Party / Banjo-Kazooie (64 pasos)
    const leadMelody: (number | null)[] = [
      // Sección A (C - G - Am - F)
      E5, null, G5, E5,  C6, null, A5, G5,  E5, G5, A5, null,  G5, null, E5, D5,
      D5, null, G5, B5,  A5, null, G5, E5,  D5, E5, G5, null,  E5, null, null, null,
      // Sección B (F - C - Dm/G - C)
      F5, null, A5, F5,  C6, null, A5, F5,  E5, null, G5, E5,  C6, null, G5, E5,
      D5, F5, A5, G5,    F5, E5, D5, B5,    C6, null, G5, E5,  C5, null, G4, A4,
    ];

    // Progresión de acordes por bloque de 8 pasos (oom-pah country en contratiempos)
    const chordProg: readonly [number, number, number][] = [
      [261.63, 329.63, 392.0],  // C
      [261.63, 329.63, 392.0],  // C
      [196.0, 246.94, 293.66],  // G
      [220.0, 261.63, 329.63],  // Am
      [174.61, 220.0, 261.63],  // F
      [261.63, 329.63, 392.0],  // C
      [196.0, 246.94, 349.23],  // G7
      [261.63, 329.63, 392.0],  // C
    ];

    // Bajo caminante (walking bass) en negras (cada 2 pasos)
    const walkingBass: number[] = [
      130.81, 164.81, 196.0, 164.81,  130.81, 146.83, 164.81, 196.0,
      98.0,   123.47, 146.83, 123.47, 110.0,  130.81, 164.81, 146.83,
      174.61, 220.0,  174.61, 146.83, 130.81, 164.81, 196.0,  164.81,
      146.83, 174.61, 196.0,  123.47, 130.81, 196.0,  130.81, 98.0,
    ];

    const track = SCENARIO_MUSIC_TRACKS[this.currentScenario] ?? SCENARIO_MUSIC_TRACKS['la-granja'];
    const useOriginalCountry = this.currentScenario === 'la-granja';
    const stepMs = Math.round(
      (useOriginalCountry ? 148 : track.stepMs) * (this.urgentTempo ? 0.86 : 1.0)
    );
    this.musicTimerId = window.setInterval(() => {
      if (!this.ctx || !this.musicGain || this.settings.muted || this.ctx.state !== 'running') {
        return;
      }
      if (this.settings.musicVolume <= 0.01) return;

      const now = this.ctx.currentTime;
      const step = this.musicStep % 64;
      const chord = useOriginalCountry
        ? chordProg[Math.floor(step / 8) % chordProg.length]!
        : track.chords[Math.floor(step / 16) % track.chords.length]!;
      const note = useOriginalCountry
        ? leadMelody[step]
        : (step < 32 ? track.melodyA : track.melodyB)[step % 16];
      const activeBassArr = useOriginalCountry ? walkingBass : track.bass;
      const activeBassWave: OscillatorType = useOriginalCountry ? 'triangle' : track.bassWave;
      const activeLeadWave: OscillatorType = useOriginalCountry ? 'triangle' : track.leadWave;

      // 1. Batería cartoon: Bombo en tiempos 0, 4, 8, 12 (cada 4 pasos)
      if (step % 4 === 0) {
        const kick = this.ctx.createOscillator();
        const kG = this.ctx.createGain();
        kick.type = 'sine';
        kick.frequency.setValueAtTime(145, now);
        kick.frequency.exponentialRampToValueAtTime(46, now + 0.09);
        kG.gain.setValueAtTime(0.32, now);
        kG.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
        kick.connect(kG);
        kG.connect(this.musicGain);
        kick.start(now);
        kick.stop(now + 0.12);
      }

      // 2. Caja / cepillo alegre en contratiempos (pasos 2, 6, 10, 14) + shaker suave
      if (this.noiseBuffer && step % 2 === 1) {
        const hat = this.ctx.createBufferSource();
        hat.buffer = this.noiseBuffer;
        const hp = this.ctx.createBiquadFilter();
        hp.type = 'highpass';
        hp.frequency.setValueAtTime(5200, now);
        const hG = this.ctx.createGain();
        hG.gain.setValueAtTime(0.045, now);
        hG.gain.exponentialRampToValueAtTime(0.001, now + 0.045);
        hat.connect(hp);
        hp.connect(hG);
        hG.connect(this.musicGain);
        hat.start(now);
        hat.stop(now + 0.05);
      }
      if (this.noiseBuffer && step % 4 === 2) {
        const snare = this.ctx.createBufferSource();
        snare.buffer = this.noiseBuffer;
        const bp = this.ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.setValueAtTime(1900, now);
        const sG = this.ctx.createGain();
        sG.gain.setValueAtTime(0.11, now);
        sG.gain.exponentialRampToValueAtTime(0.001, now + 0.085);
        snare.connect(bp);
        bp.connect(sG);
        sG.connect(this.musicGain);
        snare.start(now);
        snare.stop(now + 0.09);
      }

      // 3. Bajo caminante cálido cada 2 pasos
      if (step % 2 === 0) {
        const bassFreq = activeBassArr[Math.floor(step / 2) % activeBassArr.length]!;
        const bOsc = this.ctx.createOscillator();
        const bFilter = this.ctx.createBiquadFilter();
        const bGain = this.ctx.createGain();
        bOsc.type = activeBassWave;
        bOsc.frequency.setValueAtTime(bassFreq, now);
        bFilter.type = 'lowpass';
        bFilter.frequency.setValueAtTime(420, now);
        bGain.gain.setValueAtTime(0.001, now);
        bGain.gain.linearRampToValueAtTime(0.28, now + 0.015);
        bGain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
        bOsc.connect(bFilter);
        bFilter.connect(bGain);
        bGain.connect(this.musicGain);
        bOsc.start(now);
        bOsc.stop(now + 0.26);
      }

      // 4. Rasgueo de acordes estilo banjo/guitarra country en contratiempos (2, 6, 10, 14)
      if (step % 4 === 2) {
        chord.forEach((freq, ci) => {
          const t = now + ci * 0.012; // Pequeño arpegio de rasgueo
          const cOsc = this.ctx!.createOscillator();
          const cFilter = this.ctx!.createBiquadFilter();
          const cGain = this.ctx!.createGain();
          cOsc.type = 'sawtooth';
          cOsc.frequency.setValueAtTime(freq, t);
          cFilter.type = 'lowpass';
          cFilter.frequency.setValueAtTime(1650, t);
          cFilter.frequency.exponentialRampToValueAtTime(620, t + 0.14);
          cGain.gain.setValueAtTime(0.001, t);
          cGain.gain.linearRampToValueAtTime(0.065, t + 0.01);
          cGain.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
          cOsc.connect(cFilter);
          cFilter.connect(cGain);
          cGain.connect(this.musicGain!);
          cOsc.start(t);
          cOsc.stop(t + 0.17);
        });
      }

      // 5. Melodía principal expresiva (doble oscilador cálido con timbre por escenario)
      if (note) {
        const osc1 = this.ctx.createOscillator();
        osc1.type = activeLeadWave;
        const osc2 = this.ctx.createOscillator();
        const lpf = this.ctx.createBiquadFilter();
        const g = this.ctx.createGain();

        osc1.type = 'triangle';
        osc2.type = 'sawtooth';
        osc1.frequency.setValueAtTime(note, now);
        osc2.frequency.setValueAtTime(note * 1.004, now);

        lpf.type = 'lowpass';
        lpf.frequency.setValueAtTime(2400, now);
        lpf.frequency.exponentialRampToValueAtTime(980, now + 0.22);

        g.gain.setValueAtTime(0.001, now);
        g.gain.linearRampToValueAtTime(0.14, now + 0.014);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.24);

        const mix2 = this.ctx.createGain();
        mix2.gain.value = 0.28;

        osc1.connect(lpf);
        osc2.connect(mix2);
        mix2.connect(lpf);
        lpf.connect(g);
        g.connect(this.musicGain);

        osc1.start(now);
        osc2.start(now);
        osc1.stop(now + 0.25);
        osc2.stop(now + 0.25);
      }

      // Paisaje sonoro ambiental específico por escenario
      if (this.ambientGain && this.settings.ambientVolume > 0.02) {
        if (this.currentScenario === 'tren-carga' && (step % 8 === 0 || step % 8 === 2)) {
          this.playTrainRailClack(now, step % 8 === 0);
        } else if (this.currentScenario === 'granja-congelada' && this.musicStep % 24 === 7) {
          this.playWinterChime(now);
        } else if (this.currentScenario === 'barco-pirata' && this.musicStep % 28 === 5) {
          this.playOceanWaveSwell(now);
        } else if (this.currentScenario === 'el-volcan') {
          if (this.musicStep % 48 === 9) this.playVolcanoRumble(now);
          else if (this.musicStep % 7 === 3) this.playLavaBubble(now);
        } else if (this.currentScenario === 'castillo-encantado' && this.musicStep % 13 === 6) {
          this.playMoatDrip(now);
        } else if (this.currentScenario === 'isla-tropical' || this.currentScenario === 'isla-tesoro' || this.currentScenario === 'reino-submarino') {
          if (this.musicStep % 28 === 5) this.playOceanWaveSwell(now);
        } else if (
          (this.currentScenario === 'invasion-extraterrestre' || this.currentScenario === 'estacion-espacial' || this.currentScenario === 'fabrica-robots') &&
          this.musicStep % 20 === 3
        ) {
          this.playSciFiPing(now);
        } else if (
          (this.currentScenario === 'parque-diversiones' ||
            this.currentScenario === 'navidad-granja' ||
            this.currentScenario === 'reino-dulces' ||
            this.currentScenario === 'bosque-encantado' ||
            this.currentScenario === 'habitacion-juguetes') &&
          this.musicStep % 24 === 11
        ) {
          this.playWinterChime(now);
        } else if (
          (this.currentScenario === 'granja-embrujada' || this.currentScenario === 'mansion-embrujada') &&
          this.musicStep % 24 === 9
        ) {
          this.playMoatDrip(now);
        } else if (
          (this.currentScenario === 'valle-jurasico' || this.currentScenario === 'reino-dragones' || this.currentScenario === 'mina-oro') &&
          this.musicStep % 40 === 15
        ) {
          this.playVolcanoRumble(now);
        } else if (this.musicStep % 32 === 13) {
          this.playAmbientBird(now);
        }
      }

      this.musicStep += 1;
    }, stepMs);
  }

  private playSciFiPing(now: number): void {
    if (!this.ctx || !this.ambientGain) return;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(1180, now + 0.16);
    osc.frequency.exponentialRampToValueAtTime(640, now + 0.32);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.06, now + 0.03);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.34);
    osc.connect(g);
    g.connect(this.ambientGain);
    osc.start(now);
    osc.stop(now + 0.36);
  }

  private playLavaBubble(now: number): void {
    if (!this.ctx || !this.ambientGain) return;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    const base = 90 + (this.musicStep % 5) * 22;
    osc.frequency.setValueAtTime(base, now);
    osc.frequency.exponentialRampToValueAtTime(base * 2.6, now + 0.09);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.07, now + 0.02);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
    osc.connect(g);
    g.connect(this.ambientGain);
    osc.start(now);
    osc.stop(now + 0.13);
  }

  private playVolcanoRumble(now: number): void {
    if (!this.ctx || !this.ambientGain) return;
    const osc = this.ctx.createOscillator();
    const lpf = this.ctx.createBiquadFilter();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(48, now);
    osc.frequency.linearRampToValueAtTime(31, now + 1.1);
    lpf.type = 'lowpass';
    lpf.frequency.setValueAtTime(150, now);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.16, now + 0.35);
    g.gain.exponentialRampToValueAtTime(0.001, now + 1.3);
    osc.connect(lpf);
    lpf.connect(g);
    g.connect(this.ambientGain);
    osc.start(now);
    osc.stop(now + 1.35);
  }

  /** Gota que cae en el agua del foso del castillo. */
  private playMoatDrip(now: number): void {
    if (!this.ctx || !this.ambientGain) return;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    const base = 620 + (this.musicStep % 4) * 90;
    osc.frequency.setValueAtTime(base, now);
    osc.frequency.exponentialRampToValueAtTime(base * 1.9, now + 0.06);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.06, now + 0.01);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
    osc.connect(g);
    g.connect(this.ambientGain);
    osc.start(now);
    osc.stop(now + 0.24);
  }

  /**
   * Aviso de un puente levadizo del castillo: cadenas de metal que tintinean durante unos 1,4 s.
   * `volume` (0–1) baja con la distancia al puente.
   */
  public playCastleChains(volume = 1): void {
    if (!this.canSpawnSfx() || !this.ctx || !this.sfxGain) return;
    const start = this.ctx.currentTime;
    const clinks = 9;
    for (let k = 0; k < clinks; k++) {
      const t = start + k * 0.145 + Math.random() * 0.04;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      const f = 2100 + Math.random() * 1500;
      osc.frequency.setValueAtTime(f, t);
      osc.frequency.exponentialRampToValueAtTime(f * 0.62, t + 0.07);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime((0.05 + 0.04 * (k % 3 === 0 ? 1 : 0.4)) * volume, t + 0.004);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.085);
      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(t);
      osc.stop(t + 0.09);
    }
    this.trackVoice(1.5);
  }

  /** Campanada grave que anuncia la niebla fantasmal del castillo. */
  public playCastleBell(volume = 1): void {
    if (!this.canSpawnSfx() || !this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const hum = 110;
    for (const [ratio, level] of [[1, 0.2], [2, 0.09], [2.76, 0.1], [5.4, 0.035]] as const) {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(hum * ratio, now);
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(level * volume, now + 0.015);
      g.gain.exponentialRampToValueAtTime(0.001, now + 2.3);
      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(now);
      osc.stop(now + 2.35);
    }
    this.trackVoice(2.4);
  }

  private playTrainRailClack(now: number, accent: boolean): void {
    if (!this.ctx || !this.ambientGain) return;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(accent ? 190 : 145, now);
    osc.frequency.exponentialRampToValueAtTime(52, now + 0.05);
    g.gain.setValueAtTime(accent ? 0.12 : 0.08, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
    osc.connect(g);
    g.connect(this.ambientGain);
    osc.start(now);
    osc.stop(now + 0.065);
  }

  private playWinterChime(now: number): void {
    if (!this.ctx || !this.ambientGain) return;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(1568, now);
    osc.frequency.exponentialRampToValueAtTime(2093, now + 0.14);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.065, now + 0.02);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.34);
    osc.connect(g);
    g.connect(this.ambientGain);
    osc.start(now);
    osc.stop(now + 0.36);
  }

  private playOceanWaveSwell(now: number): void {
    if (!this.ctx || !this.ambientGain) return;
    const osc = this.ctx.createOscillator();
    const lpf = this.ctx.createBiquadFilter();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(84, now);
    osc.frequency.linearRampToValueAtTime(64, now + 0.45);
    lpf.type = 'lowpass';
    lpf.frequency.setValueAtTime(260, now);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.06, now + 0.18);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.55);
    osc.connect(lpf);
    lpf.connect(g);
    g.connect(this.ambientGain);
    osc.start(now);
    osc.stop(now + 0.58);
  }

  private playAmbientBird(now: number): void {
    if (!this.ctx || !this.ambientGain) return;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(1650, now);
    osc.frequency.exponentialRampToValueAtTime(2400, now + 0.07);
    osc.frequency.exponentialRampToValueAtTime(1850, now + 0.14);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.09, now + 0.02);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    osc.connect(g);
    g.connect(this.ambientGain);
    osc.start(now);
    osc.stop(now + 0.17);
  }

  // =========================================================================
  // EFECTOS DE SONIDO CARTOON (SFX)
  // =========================================================================
  public playFootstep(inWater: boolean): void {
    if (!this.canSpawnSfx() || !this.ctx || !this.sfxGain || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    if (now - this.lastStepTime < (inWater ? 0.18 : 0.22)) return;
    this.lastStepTime = now;

    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = inWater ? 'bandpass' : 'lowpass';
    filter.frequency.setValueAtTime(inWater ? 1150 : 340, now);

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(inWater ? 0.18 : 0.1, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + (inWater ? 0.14 : 0.08));

    src.connect(filter);
    filter.connect(g);
    g.connect(this.sfxGain);
    src.start(now);
    src.stop(now + 0.15);
    this.trackVoice(0.15);
  }

  public playJump(isDoubleJump: boolean): void {
    if (!this.canSpawnSfx() || !this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    const startFreq = isDoubleJump ? 360 : 210;
    const endFreq = isDoubleJump ? 860 : 540;
    osc.frequency.setValueAtTime(startFreq, now);
    osc.frequency.exponentialRampToValueAtTime(endFreq, now + 0.14);

    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.24, now + 0.015);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.17);

    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.18);
    this.trackVoice(0.18);
  }

  public playLand(): void {
    if (!this.canSpawnSfx() || !this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(140, now);
    osc.frequency.exponentialRampToValueAtTime(55, now + 0.09);

    g.gain.setValueAtTime(0.2, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.1);

    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.11);
    this.trackVoice(0.11);
  }

  public playDash(): void {
    if (!this.canSpawnSfx() || !this.ctx || !this.sfxGain || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;

    // Whoosh de impulso
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(900, now);
    filter.frequency.exponentialRampToValueAtTime(260, now + 0.18);

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.28, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
    src.connect(filter);
    filter.connect(g);
    g.connect(this.sfxGain);
    src.start(now);
    src.stop(now + 0.21);

    // Golpe cómico tipo Smash
    const pop = this.ctx.createOscillator();
    const popG = this.ctx.createGain();
    pop.type = 'square';
    pop.frequency.setValueAtTime(260, now);
    pop.frequency.exponentialRampToValueAtTime(95, now + 0.1);
    popG.gain.setValueAtTime(0.18, now);
    popG.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
    pop.connect(popG);
    popG.connect(this.sfxGain);
    pop.start(now);
    pop.stop(now + 0.12);
    this.trackVoice(0.21);
  }

  public playCluck(excited = false): void {
    if (!this.canSpawnSfx() || !this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    if (!excited && now - this.lastCluckTime < 0.75) return;
    this.lastCluckTime = now;

    // Dos sílabas rápidas "¡clo-cló!" con filtro formante
    for (let i = 0; i < 2; i++) {
      const t = now + i * 0.085;
      const osc = this.ctx.createOscillator();
      const filter = this.ctx.createBiquadFilter();
      const g = this.ctx.createGain();

      osc.type = 'sawtooth';
      const base = excited ? 620 : 480;
      osc.frequency.setValueAtTime(base + i * 90, t);
      osc.frequency.exponentialRampToValueAtTime(base * 1.45, t + 0.03);
      osc.frequency.exponentialRampToValueAtTime(base * 0.78, t + 0.07);

      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(1400, t);
      filter.Q.setValueAtTime(3.2, t);

      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.18, t + 0.012);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.075);

      osc.connect(filter);
      filter.connect(g);
      g.connect(this.sfxGain);
      osc.start(t);
      osc.stop(t + 0.08);
    }
    this.trackVoice(0.2);
  }

  public playCapture(): void {
    if (!this.canSpawnSfx() || !this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const notes = [440, 659.25];
    notes.forEach((freq, i) => {
      const t = now + i * 0.055;
      const osc = this.ctx!.createOscillator();
      const g = this.ctx!.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(0.24, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
      osc.connect(g);
      g.connect(this.sfxGain!);
      osc.start(t);
      osc.stop(t + 0.15);
    });
    this.playCluck(true);
    this.speakNarrator(CAPTURE_LINES);
    this.trackVoice(0.22);
  }

  public playDeliver(): void {
    if (!this.canSpawnSfx() || !this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    // Fanfarria alegre Do-Mi-Sol-Do
    const fanfare = [523.25, 659.25, 783.99, 1046.5];
    fanfare.forEach((freq, i) => {
      const t = now + i * 0.075;
      const osc = this.ctx!.createOscillator();
      const g = this.ctx!.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(0.26, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
      osc.connect(g);
      g.connect(this.sfxGain!);
      osc.start(t);
      osc.stop(t + 0.25);
    });
    this.speakNarrator(DELIVER_LINES);
    this.trackVoice(0.45);
  }

  private speakNarrator(lines: readonly string[]): void {
    const nowMs = performance.now();
    if (nowMs - this.lastNarratorTime < 2600) return;
    this.lastNarratorTime = nowMs;

    const line = lines[Math.floor(Math.random() * lines.length)]!;
    this.onNarratorSubtitle?.(line);

    if (this.settings.muted || !this.settings.narratorEnabled) return;
    if (!('speechSynthesis' in window)) return;
    try {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(line);
      utter.lang = 'es-ES';
      utter.rate = 1.15;
      utter.pitch = 1.18;
      utter.volume = Math.min(1, this.settings.sfxVolume);
      window.speechSynthesis.speak(utter);
    } catch {
      // Ignorar si el navegador bloquea síntesis de voz
    }
  }

  public dispose(): void {
    if (this.musicTimerId !== null) {
      clearInterval(this.musicTimerId);
      this.musicTimerId = null;
    }
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
  }
}
