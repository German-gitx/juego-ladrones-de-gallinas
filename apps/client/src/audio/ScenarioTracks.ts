import type { ScenarioId } from '@chicken-heist/shared';

export interface ScenarioMusicProfile {
  readonly id: ScenarioId;
  readonly title: string;
  readonly stepMs: number;
  readonly leadWave: OscillatorType;
  readonly bassWave: OscillatorType;
  /** 16 pasos melódicos (en Hz, null = silencio) repetidos con variaciones armónicas */
  readonly melodyA: readonly (number | null)[];
  readonly melodyB: readonly (number | null)[];
  readonly bass: readonly number[];
  readonly chords: readonly [number, number, number][];
}

// Notas musicales en Hz
const C4 = 261.63, Cs4 = 277.18, D4 = 293.66, Eb4 = 311.13, E4 = 329.63, F4 = 349.23, Fs4 = 369.99, G4 = 392.0, Ab4 = 415.3, A4 = 440.0, Bb4 = 466.16, B4 = 493.88;
const C5 = 523.25, D5 = 587.33, Eb5 = 622.25, E5 = 659.25, F5 = 698.46, Fs5 = 739.99, G5 = 783.99, Ab5 = 830.61, A5 = 880.0, Bb5 = 932.33, B5 = 987.77, C6 = 1046.5;

export const SCENARIO_MUSIC_TRACKS: Record<ScenarioId, ScenarioMusicProfile> = {
  'la-granja': {
    id: 'la-granja',
    title: 'Amanecer en La Granja (Country Banjo)',
    stepMs: 148,
    leadWave: 'triangle',
    bassWave: 'triangle',
    melodyA: [E5, null, G5, E5, C6, null, A5, G5, E5, G5, A5, null, G5, null, E5, D5],
    melodyB: [F5, null, A5, F5, C6, null, A5, F5, E5, null, G5, E5, C6, null, G5, E5],
    bass: [130.81, 164.81, 196.0, 164.81, 98.0, 123.47, 146.83, 123.47],
    chords: [[C4, E4, G4], [G4 * 0.5, B4 * 0.5, D4], [A4 * 0.5, C4, E4], [F4 * 0.5, A4 * 0.5, C4]],
  },
  'granja-congelada': {
    id: 'granja-congelada',
    title: 'Campanas de Escarcha (Celesta Invernal)',
    stepMs: 162,
    leadWave: 'sine',
    bassWave: 'triangle',
    melodyA: [A5, null, E5, null, F5, G5, A5, null, C6, null, B5, A5, G5, null, E5, null],
    melodyB: [D5, F5, A5, null, G5, E5, C5, null, F5, E5, D5, C5, E5, null, A4, null],
    bass: [110.0, 164.81, 130.81, 196.0, 146.83, 174.61, 164.81, 110.0],
    chords: [[A4 * 0.5, C4, E4], [F4 * 0.5, A4 * 0.5, C4], [C4, E4, G4], [G4 * 0.5, B4 * 0.5, D4]],
  },
  'tren-carga': {
    id: 'tren-carga',
    title: 'Expreso Gallinero (Western Acelerado)',
    stepMs: 124,
    leadWave: 'sawtooth',
    bassWave: 'triangle',
    melodyA: [D5, D5, F5, A5, G5, F5, D5, null, C5, D5, F5, G5, A5, null, F5, D5],
    melodyB: [A5, null, Bb5, A5, G5, F5, E5, D5, F5, null, G5, F5, E5, C5, D5, null],
    bass: [146.83, 146.83, 220.0, 146.83, 130.81, 130.81, 196.0, 146.83],
    chords: [[D4, F4, A4], [C4, E4, G4], [Bb4 * 0.5, D4, F4], [A4 * 0.5, Cs4, E4]],
  },
  'barco-pirata': {
    id: 'barco-pirata',
    title: 'Motín de las Plumas (Folk Marinero)',
    stepMs: 138,
    leadWave: 'sawtooth',
    bassWave: 'triangle',
    melodyA: [E5, G5, B5, A5, G5, Fs5, E5, null, D5, Fs5, A5, G5, Fs5, E5, D5, null],
    melodyB: [E5, B4, E5, G5, B5, null, A5, G5, Fs5, D5, Fs5, A5, G5, Fs5, E5, null],
    bass: [164.81, 123.47, 164.81, 196.0, 146.83, 110.0, 146.83, 164.81],
    chords: [[E4, G4, B4], [D4, Fs4, A4], [C4, E4, G4], [B4 * 0.5, D4, Fs4]],
  },
  'el-volcan': {
    id: 'el-volcan',
    title: 'Furia de Magma (Percusión Volcánica)',
    stepMs: 130,
    leadWave: 'sawtooth',
    bassWave: 'sawtooth',
    melodyA: [E4, null, F4, E4, G4, null, Ab4, G4, B4, null, Ab4, G4, F4, E4, null, null],
    melodyB: [E5, null, F5, E5, D5, C5, B4, Ab4, E5, null, D5, C5, B4, null, E4, null],
    bass: [82.41, 82.41, 87.31, 82.41, 98.0, 82.41, 110.0, 82.41],
    chords: [[E4, Ab4, B4], [F4, A4, C5], [E4, G4, B4], [D4, F4, A4]],
  },
  'castillo-encantado': {
    id: 'castillo-encantado',
    title: 'Vals del Torreón (Clavecín Medieval)',
    stepMs: 152,
    leadWave: 'square',
    bassWave: 'triangle',
    melodyA: [A4, C5, E5, A5, Gs5(Ab5), E5, B4, null, C5, E5, G5, F5, E5, D5, C5, B4],
    melodyB: [D5, F5, A5, G5, F5, E5, D5, C5, B4, E5, Ab5, E5, A5, null, E5, null],
    bass: [110.0, 164.81, 123.47, 164.81, 130.81, 196.0, 146.83, 164.81],
    chords: [[A4 * 0.5, C4, E4], [E4, Ab4, B4], [F4 * 0.5, A4 * 0.5, C4], [D4, F4, A4]],
  },
  'invasion-extraterrestre': {
    id: 'invasion-extraterrestre',
    title: 'Abducción Galáctica (Synth Espacial)',
    stepMs: 134,
    leadWave: 'square',
    bassWave: 'sawtooth',
    melodyA: [C5, Eb5, G5, Bb5, C6, null, G5, Eb5, Fs5, G5, Bb5, null, G5, Fs5, Eb5, C5],
    melodyB: [G5, null, C6, Bb5, G5, Fs5, F5, Eb5, C5, Eb5, F5, Fs5, G5, null, C6, null],
    bass: [130.81, 155.56, 196.0, 233.08, 174.61, 155.56, 130.81, 196.0],
    chords: [[C4, Eb4, G4], [Ab4 * 0.5, C4, Eb4], [Bb4 * 0.5, D4, F4], [G4 * 0.5, B4 * 0.5, D4]],
  },
  'isla-tropical': {
    id: 'isla-tropical',
    title: 'Cocos y Marimba (Ritmo Caribeño)',
    stepMs: 144,
    leadWave: 'sine',
    bassWave: 'triangle',
    melodyA: [G5, null, E5, G5, A5, null, G5, E5, D5, F5, A5, null, G5, null, E5, C5],
    melodyB: [C6, null, A5, G5, E5, G5, A5, C6, B5, G5, D5, F5, E5, null, C5, null],
    bass: [130.81, 196.0, 174.61, 196.0, 130.81, 164.81, 146.83, 196.0],
    chords: [[C4, E4, G4], [F4 * 0.5, A4 * 0.5, C4], [G4 * 0.5, B4 * 0.5, D4], [C4, E4, G4]],
  },
  'los-tejados': {
    id: 'los-tejados',
    title: 'Azotea Funky (Groove Urbano)',
    stepMs: 132,
    leadWave: 'square',
    bassWave: 'sawtooth',
    melodyA: [E5, null, G5, null, A5, Bb5, A5, G5, E5, null, D5, E5, G5, null, null, null],
    melodyB: [B5, null, A5, G5, E5, G5, A5, null, G5, E5, D5, B4, E5, null, G5, null],
    bass: [82.41, 110.0, 123.47, 146.83, 82.41, 98.0, 110.0, 123.47],
    chords: [[E4, G4, B4], [A4 * 0.5, C4, E4], [D4, Fs4, A4], [E4, G4, B4]],
  },
  'parque-diversiones': {
    id: 'parque-diversiones',
    title: 'Carrusel de Plumas (Circo Alegre)',
    stepMs: 136,
    leadWave: 'triangle',
    bassWave: 'triangle',
    melodyA: [C5, E5, G5, C6, B5, A5, G5, E5, F5, A5, G5, F5, E5, D5, C5, null],
    melodyB: [G5, Fs5, G5, A5, G5, E5, C5, null, D5, E5, F5, G5, A5, B5, C6, null],
    bass: [130.81, 196.0, 146.83, 196.0, 174.61, 130.81, 146.83, 196.0],
    chords: [[C4, E4, G4], [F4 * 0.5, A4 * 0.5, C4], [G4 * 0.5, B4 * 0.5, D4], [C4, E4, G4]],
  },
  'viejo-oeste': {
    id: 'viejo-oeste',
    title: 'Duelo al Mediodía (Guitarra Western)',
    stepMs: 158,
    leadWave: 'triangle',
    bassWave: 'triangle',
    melodyA: [A4, null, D5, null, F5, E5, D5, null, A4, C5, D5, F5, E5, null, A4, null],
    melodyB: [A5, null, G5, F5, E5, D5, C5, A4, D5, null, F5, E5, D5, null, null, null],
    bass: [146.83, 110.0, 146.83, 130.81, 116.54, 110.0, 146.83, 110.0],
    chords: [[D4, F4, A4], [A4 * 0.5, C4, E4], [Bb4 * 0.5, D4, F4], [A4 * 0.5, Cs4, E4]],
  },
  'reino-dulces': {
    id: 'reino-dulces',
    title: 'Azúcar y Caramelo (Pop Juguetón)',
    stepMs: 135,
    leadWave: 'sine',
    bassWave: 'triangle',
    melodyA: [F5, A5, C6, null, Bb5, A5, G5, F5, G5, Bb5, A5, G5, F5, null, C5, null],
    melodyB: [A5, C6, D5 * 2, C6, Bb5, A5, G5, null, F5, G5, A5, Bb5, C6, null, F5, null],
    bass: [174.61, 130.81, 146.83, 116.54, 174.61, 196.0, 130.81, 174.61],
    chords: [[F4, A4, C5], [Bb4 * 0.5, D4, F4], [C4, E4, G4], [F4, A4, C5]],
  },
  'valle-jurasico': {
    id: 'valle-jurasico',
    title: 'Expedición Jurásica (Aventura Orquestal)',
    stepMs: 146,
    leadWave: 'sawtooth',
    bassWave: 'triangle',
    melodyA: [G4, null, C5, D5, E5, null, G5, F5, E5, D5, C5, null, D5, E5, G5, null],
    melodyB: [A5, null, G5, E5, F5, G5, A5, null, G5, F5, E5, D5, C5, null, G4, null],
    bass: [130.81, 130.81, 196.0, 174.61, 164.81, 146.83, 130.81, 196.0],
    chords: [[C4, E4, G4], [G4 * 0.5, B4 * 0.5, D4], [F4 * 0.5, A4 * 0.5, C4], [G4 * 0.5, B4 * 0.5, D4]],
  },
  'desierto-egipcio': {
    id: 'desierto-egipcio',
    title: 'Dunas del Faraón (Escala Egipcia)',
    stepMs: 150,
    leadWave: 'triangle',
    bassWave: 'triangle',
    melodyA: [D5, Eb5, Fs5, G5, A5, null, G5, Fs5, Eb5, D5, Fs5, Eb5, D5, null, A4, null],
    melodyB: [A5, Bb5, A5, G5, Fs5, Eb5, D5, null, Eb5, Fs5, G5, Fs5, Eb5, D5, null, null],
    bass: [146.83, 155.56, 146.83, 110.0, 146.83, 185.0, 155.56, 146.83],
    chords: [[D4, Fs4, A4], [Eb4, G4, Bb4], [D4, Fs4, A4], [C4, Eb4, G4]],
  },
  'granja-embrujada': {
    id: 'granja-embrujada',
    title: 'Noche de Calabazas (Órgano Cómico)',
    stepMs: 154,
    leadWave: 'square',
    bassWave: 'sawtooth',
    melodyA: [C5, null, Eb5, C5, Fs5, null, G5, Eb5, C5, B4, C5, Eb5, G5, null, Fs5, null],
    melodyB: [G5, Fs5, F5, Eb5, D5, C5, B4, G4, C5, Eb5, G5, B5, C6, null, C5, null],
    bass: [130.81, 155.56, 185.0, 196.0, 130.81, 123.47, 130.81, 98.0],
    chords: [[C4, Eb4, G4], [G4 * 0.5, B4 * 0.5, D4], [Ab4 * 0.5, C4, Eb4], [G4 * 0.5, B4 * 0.5, D4]],
  },
  'navidad-granja': {
    id: 'navidad-granja',
    title: 'Villancico del Gallinero (Campanas Festivas)',
    stepMs: 146,
    leadWave: 'sine',
    bassWave: 'triangle',
    melodyA: [E5, E5, E5, null, E5, E5, E5, null, E5, G5, C5, D5, E5, null, null, null],
    melodyB: [F5, F5, F5, F5, F5, E5, E5, E5, G5, G5, F5, D5, C5, null, G4, null],
    bass: [130.81, 196.0, 130.81, 164.81, 174.61, 130.81, 146.83, 196.0],
    chords: [[C4, E4, G4], [F4 * 0.5, A4 * 0.5, C4], [G4 * 0.5, B4 * 0.5, D4], [C4, E4, G4]],
  },
};

function Gs5(v: number): number {
  return v;
}
