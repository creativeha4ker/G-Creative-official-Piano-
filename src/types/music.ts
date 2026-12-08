export type AppSection =
  | 'menu'
  | 'tile-game'
  | 'free-piano'
  | 'learn'
  | 'challenge'
  | 'recordings'
  | 'settings'
  | 'about';

export type InstrumentPreset = 'grand' | 'rhodes' | 'organ' | 'synth';

export type ChallengeDifficulty = 'easy' | 'medium' | 'hard' | 'expert';

export type ProgressionStyle = 'gospel' | 'afrobeat' | 'makossa' | 'worship';

export interface NoteEvent {
  type: 'noteOn' | 'noteOff' | 'sustain';
  midi?: number;
  velocity?: number;
  sustain?: boolean;
  timeMs: number;
}

export interface PianoRecording {
  id: string;
  title: string;
  createdAt: number;
  durationMs: number;
  noteCount: number;
  preset: InstrumentPreset;
  transpose: number;
  events: NoteEvent[];
}

export interface AppSettings {
  volume: number;
  preset: InstrumentPreset;
  showNoteNames: boolean;
  showKeyboardHints: boolean;
  octaveStart: number; // MIDI note of leftmost C (e.g. 48 = C3, 60 = C4)
  visibleOctaves: number; // 1 to 4
  transpose: number; // -12 to +12
  bpm: number; // 40 to 240
  reverbAmount: number; // 0 to 1
  soundEffects: boolean;
}

export interface ChallengeScoreEntry {
  id: string;
  playerName: string;
  difficulty: ChallengeDifficulty;
  score: number;
  accuracy: number;
  maxCombo: number;
  date: number;
}

export interface TileGameScoreEntry {
  songId: string;
  highScore: number;
  bestLevel: number;
  bestAccuracy: number;
  updatedAt: number;
}

export interface ChordDefinition {
  id: string;
  name: string;
  symbol: string;
  intervals: number[]; // semitones from root
  category: 'major' | 'minor' | 'seventh' | 'extended';
}

export interface ProgressionChord {
  label: string;
  numeral: string;
  rootOffset: number; // semitones above key root
  intervals: number[]; // chord voicing relative to chord root
  bassOffset?: number; // bass note semitones above key root (relative to octave below)
  beats: number;
}

export interface ChordProgression {
  id: string;
  title: string;
  style: ProgressionStyle;
  defaultBpm: number;
  defaultKey: number; // 0 = C, 1 = C#, etc.
  description: string;
  chords: ProgressionChord[];
}

export interface LearnLesson {
  id: string;
  category: 'notes' | 'scales' | 'chords' | 'progressions';
  title: string;
  subtitle: string;
  description: string;
  mode: 'sequence' | 'chord';
  steps: {
    label: string;
    hint: string;
    notes: number[]; // MIDI note numbers (base octave C4=60)
  }[];
}

export interface TileSong {
  id: string;
  title: string;
  style: string;
  bpm: number;
  difficulty: 'Beginner' | 'Intermediate' | 'Advanced';
  notes: number[]; // Sequence of MIDI notes played as tiles are hit
}
