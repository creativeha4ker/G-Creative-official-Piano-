import {
  ChordDefinition,
  ChordProgression,
  LearnLesson,
  TileSong,
} from '../types/music';

export const NOTE_NAMES = [
  'C',
  'C#',
  'D',
  'D#',
  'E',
  'F',
  'F#',
  'G',
  'G#',
  'A',
  'A#',
  'B',
] as const;

export const FLAT_EQUIVALENTS: Record<string, string> = {
  'C#': 'Db',
  'D#': 'Eb',
  'F#': 'Gb',
  'G#': 'Ab',
  'A#': 'Bb',
};

export function isBlackKey(midi: number): boolean {
  const n = ((midi % 12) + 12) % 12;
  return n === 1 || n === 3 || n === 6 || n === 8 || n === 10;
}

export function midiToFrequency(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

export function midiToNoteName(midi: number, includeOctave = true): string {
  const note = NOTE_NAMES[((midi % 12) + 12) % 12];
  if (!includeOctave) return note;
  const octave = Math.floor(midi / 12) - 1;
  return `${note}${octave}`;
}

// Computer QWERTY keyboard mapping relative to the leftmost C of the visible keyboard
// Lower row + middle row maps 2+ octaves cleanly
export const KEYBOARD_NOTE_OFFSETS: Record<string, number> = {
  a: 0, // C
  w: 1, // C#
  s: 2, // D
  e: 3, // D#
  d: 4, // E
  f: 5, // F
  t: 6, // F#
  g: 7, // G
  y: 8, // G#
  h: 9, // A
  u: 10, // A#
  j: 11, // B
  k: 12, // C (+1 oct)
  o: 13, // C#
  l: 14, // D
  p: 15, // D#
  ';': 16, // E
  "'": 17, // F
};

export const KEY_HINT_LABELS: Record<number, string> = Object.fromEntries(
  Object.entries(KEYBOARD_NOTE_OFFSETS).map(([key, offset]) => [
    offset,
    key.toUpperCase(),
  ])
);

export const CHORD_TYPES: ChordDefinition[] = [
  { id: 'maj', name: 'Major', symbol: '', intervals: [0, 4, 7], category: 'major' },
  { id: 'min', name: 'Minor', symbol: 'm', intervals: [0, 3, 7], category: 'minor' },
  { id: 'maj7', name: 'Major 7th', symbol: 'maj7', intervals: [0, 4, 7, 11], category: 'seventh' },
  { id: 'min7', name: 'Minor 7th', symbol: 'm7', intervals: [0, 3, 7, 10], category: 'seventh' },
  { id: 'dom7', name: 'Dominant 7th', symbol: '7', intervals: [0, 4, 7, 10], category: 'seventh' },
  { id: 'sus4', name: 'Suspended 4th', symbol: 'sus4', intervals: [0, 5, 7], category: 'extended' },
  { id: 'add9', name: 'Add 9', symbol: 'add9', intervals: [0, 4, 7, 14], category: 'extended' },
];

export const CHORD_PROGRESSIONS: ChordProgression[] = [
  {
    id: 'gospel-sunday',
    title: 'Gospel 7-3-6-2-5-1 Turnaround',
    style: 'gospel',
    defaultBpm: 76,
    defaultKey: 0, // C
    description: 'Soulful choir turnaround with rich 7th and 9th voicings.',
    chords: [
      { label: 'Bm7b5', numeral: 'viiø7', rootOffset: 11, intervals: [0, 3, 6, 10], bassOffset: -1, beats: 2 },
      { label: 'E7#9', numeral: 'III7', rootOffset: 4, intervals: [0, 4, 10, 15], bassOffset: 4, beats: 2 },
      { label: 'Am9', numeral: 'vi9', rootOffset: 9, intervals: [0, 3, 7, 10, 14], bassOffset: -3, beats: 4 },
      { label: 'Dm9', numeral: 'ii9', rootOffset: 2, intervals: [0, 3, 7, 10, 14], bassOffset: 2, beats: 2 },
      { label: 'G13', numeral: 'V13', rootOffset: 7, intervals: [0, 4, 10, 14, 21], bassOffset: -5, beats: 2 },
      { label: 'Cmaj9', numeral: 'Imaj9', rootOffset: 0, intervals: [0, 4, 7, 11, 14], bassOffset: 0, beats: 4 },
    ],
  },
  {
    id: 'gospel-praise',
    title: 'Gospel Shout Praise (I - IV - #iv° - V)',
    style: 'gospel',
    defaultBpm: 118,
    defaultKey: 5, // F
    description: 'High-energy church praise progression with classic passing diminished chord.',
    chords: [
      { label: 'I', numeral: 'I', rootOffset: 0, intervals: [0, 4, 7, 12], bassOffset: 0, beats: 4 },
      { label: 'IV', numeral: 'IV', rootOffset: 5, intervals: [0, 4, 7, 12], bassOffset: 5, beats: 2 },
      { label: '#iv°7', numeral: '#iv°7', rootOffset: 6, intervals: [0, 3, 6, 9], bassOffset: 6, beats: 2 },
      { label: 'I/V', numeral: 'I/V', rootOffset: 0, intervals: [0, 4, 7], bassOffset: 7, beats: 2 },
      { label: 'V7', numeral: 'V7', rootOffset: 7, intervals: [0, 4, 7, 10], bassOffset: -5, beats: 2 },
      { label: 'I', numeral: 'I', rootOffset: 0, intervals: [0, 4, 7, 12], bassOffset: 0, beats: 4 },
    ],
  },
  {
    id: 'afrobeat-lagos',
    title: 'Afrobeat Lagos Groove (vi - IV - I - V)',
    style: 'afrobeat',
    defaultBpm: 108,
    defaultKey: 0, // C
    description: 'Warm, infectious West African Afrobeat groove with minor-major bounce.',
    chords: [
      { label: 'vi7', numeral: 'vi7', rootOffset: 9, intervals: [0, 3, 7, 10], bassOffset: -3, beats: 4 },
      { label: 'IVmaj7', numeral: 'IVmaj7', rootOffset: 5, intervals: [0, 4, 7, 11], bassOffset: 5, beats: 4 },
      { label: 'Iadd9', numeral: 'Iadd9', rootOffset: 0, intervals: [0, 4, 7, 14], bassOffset: 0, beats: 4 },
      { label: 'Vsus4', numeral: 'Vsus4', rootOffset: 7, intervals: [0, 5, 7, 10], bassOffset: -5, beats: 4 },
    ],
  },
  {
    id: 'afrobeat-highlife',
    title: 'Afrobeat & Highlife (I - IV - ii - V)',
    style: 'afrobeat',
    defaultBpm: 114,
    defaultKey: 7, // G
    description: 'Joyful syncopated guitar-piano chord cycle from classic Highlife and Afrobeats.',
    chords: [
      { label: 'I', numeral: 'I', rootOffset: 0, intervals: [0, 4, 7], bassOffset: 0, beats: 4 },
      { label: 'IV', numeral: 'IV', rootOffset: 5, intervals: [0, 4, 7], bassOffset: 5, beats: 4 },
      { label: 'ii7', numeral: 'ii7', rootOffset: 2, intervals: [0, 3, 7, 10], bassOffset: 2, beats: 4 },
      { label: 'V7', numeral: 'V7', rootOffset: 7, intervals: [0, 4, 7, 10], bassOffset: -5, beats: 4 },
    ],
  },
  {
    id: 'makossa-classic',
    title: 'Makossa Douala Bounce (I - IV - I - V)',
    style: 'makossa',
    defaultBpm: 122,
    defaultKey: 0, // C
    description: 'Upbeat Cameroonian Makossa cadence built for bright staccato piano comping.',
    chords: [
      { label: 'I', numeral: 'I', rootOffset: 0, intervals: [0, 4, 7, 12], bassOffset: 0, beats: 4 },
      { label: 'IV', numeral: 'IV', rootOffset: 5, intervals: [0, 4, 7, 12], bassOffset: 5, beats: 4 },
      { label: 'I', numeral: 'I', rootOffset: 0, intervals: [0, 4, 7, 12], bassOffset: 0, beats: 4 },
      { label: 'V7', numeral: 'V7', rootOffset: 7, intervals: [0, 4, 7, 10], bassOffset: -5, beats: 4 },
    ],
  },
  {
    id: 'makossa-soukous',
    title: 'Makossa / Soukous Sebene (I - IV - V - IV)',
    style: 'makossa',
    defaultBpm: 128,
    defaultKey: 5, // F
    description: 'Vibrant Central African dance progression that drives the chorus.',
    chords: [
      { label: 'I', numeral: 'I', rootOffset: 0, intervals: [0, 4, 7], bassOffset: 0, beats: 4 },
      { label: 'IV', numeral: 'IV', rootOffset: 5, intervals: [0, 4, 7], bassOffset: 5, beats: 4 },
      { label: 'V', numeral: 'V', rootOffset: 7, intervals: [0, 4, 7], bassOffset: -5, beats: 4 },
      { label: 'IV', numeral: 'IV', rootOffset: 5, intervals: [0, 4, 7], bassOffset: 5, beats: 4 },
    ],
  },
  {
    id: 'worship-anthem',
    title: 'Contemporary Worship (I - V - vi - IV)',
    style: 'worship',
    defaultBpm: 72,
    defaultKey: 0, // C
    description: 'Warm, soaring worship progression with lush sustained chords.',
    chords: [
      { label: 'I', numeral: 'I', rootOffset: 0, intervals: [0, 4, 7, 12], bassOffset: 0, beats: 4 },
      { label: 'V/7', numeral: 'V/VII', rootOffset: 7, intervals: [0, 4, 7], bassOffset: -1, beats: 4 },
      { label: 'vi7', numeral: 'vi7', rootOffset: 9, intervals: [0, 3, 7, 10], bassOffset: -3, beats: 4 },
      { label: 'IVmaj7', numeral: 'IVmaj7', rootOffset: 5, intervals: [0, 4, 7, 11], bassOffset: 5, beats: 4 },
    ],
  },
  {
    id: 'worship-soaking',
    title: 'Deep Worship Atmosphere (IV - I - V - vi)',
    style: 'worship',
    defaultBpm: 66,
    defaultKey: 2, // D
    description: 'Reflective sanctuary progression starting on the warm IV chord.',
    chords: [
      { label: 'IVmaj9', numeral: 'IVmaj9', rootOffset: 5, intervals: [0, 4, 7, 11, 14], bassOffset: 5, beats: 4 },
      { label: 'Iadd9', numeral: 'Iadd9', rootOffset: 0, intervals: [0, 4, 7, 14], bassOffset: 0, beats: 4 },
      { label: 'Vsus4', numeral: 'Vsus4', rootOffset: 7, intervals: [0, 5, 7, 12], bassOffset: -5, beats: 4 },
      { label: 'vi7', numeral: 'vi7', rootOffset: 9, intervals: [0, 3, 7, 10], bassOffset: -3, beats: 4 },
    ],
  },
];

export const LEARN_LESSONS: LearnLesson[] = [
  {
    id: 'lesson-white-keys',
    category: 'notes',
    title: 'Meet the 7 White Keys',
    subtitle: 'C · D · E · F · G · A · B',
    description: 'Learn where every musical letter lives on the piano keyboard by playing C4 through B4.',
    mode: 'sequence',
    steps: [
      { label: 'C4 (Middle C)', hint: 'Just to the left of the group of two black keys.', notes: [60] },
      { label: 'D4', hint: 'Nestled right between the two black keys.', notes: [62] },
      { label: 'E4', hint: 'Just to the right of the two black keys.', notes: [64] },
      { label: 'F4', hint: 'Just to the left of the group of three black keys.', notes: [65] },
      { label: 'G4', hint: 'First gap inside the group of three black keys.', notes: [67] },
      { label: 'A4 (440 Hz)', hint: 'Second gap inside the group of three black keys.', notes: [69] },
      { label: 'B4', hint: 'To the right of the three black keys.', notes: [71] },
      { label: 'C5 (Octave)', hint: 'One full octave above Middle C!', notes: [72] },
    ],
  },
  {
    id: 'lesson-black-keys',
    category: 'notes',
    title: 'Sharps & Flats (Black Keys)',
    subtitle: 'C# · D# · F# · G# · A#',
    description: 'Discover the 5 black keys in groups of 2 and 3 to unlock all 12 notes of the chromatic octave.',
    mode: 'sequence',
    steps: [
      { label: 'C#4 / Db4', hint: 'Left key in the pair of 2 black keys.', notes: [61] },
      { label: 'D#4 / Eb4', hint: 'Right key in the pair of 2 black keys.', notes: [63] },
      { label: 'F#4 / Gb4', hint: 'First key in the group of 3 black keys.', notes: [66] },
      { label: 'G#4 / Ab4', hint: 'Middle key in the group of 3 black keys.', notes: [68] },
      { label: 'A#4 / Bb4', hint: 'Rightmost key in the group of 3 black keys.', notes: [70] },
    ],
  },
  {
    id: 'lesson-c-major-scale',
    category: 'scales',
    title: 'C Major Scale',
    subtitle: 'All White Keys · Bright & Uplifting',
    description: 'Play the foundational C Major scale ascending from C4 to C5.',
    mode: 'sequence',
    steps: [
      { label: 'C4 (1)', hint: 'Root note of C Major', notes: [60] },
      { label: 'D4 (2)', hint: 'Whole step up', notes: [62] },
      { label: 'E4 (3)', hint: 'Major third', notes: [64] },
      { label: 'F4 (4)', hint: 'Half step up from E', notes: [65] },
      { label: 'G4 (5)', hint: 'Perfect fifth', notes: [67] },
      { label: 'A4 (6)', hint: 'Major sixth', notes: [69] },
      { label: 'B4 (7)', hint: 'Leading tone', notes: [71] },
      { label: 'C5 (8)', hint: 'Octave resolved!', notes: [72] },
    ],
  },
  {
    id: 'lesson-a-minor-scale',
    category: 'scales',
    title: 'A Natural Minor Scale',
    subtitle: 'A · B · C · D · E · F · G · A',
    description: 'The relative minor of C Major — expressive, soulful, and essential for Afrobeat & Gospel.',
    mode: 'sequence',
    steps: [
      { label: 'A3 (1)', hint: 'Minor root note', notes: [57] },
      { label: 'B3 (2)', hint: 'Major second', notes: [59] },
      { label: 'C4 (b3)', hint: 'Minor third gives the soulful feel', notes: [60] },
      { label: 'D4 (4)', hint: 'Perfect fourth', notes: [62] },
      { label: 'E4 (5)', hint: 'Perfect fifth', notes: [64] },
      { label: 'F4 (b6)', hint: 'Minor sixth', notes: [65] },
      { label: 'G4 (b7)', hint: 'Subtonic seventh', notes: [67] },
      { label: 'A4 (8)', hint: 'Octave complete!', notes: [69] },
    ],
  },
  {
    id: 'lesson-essential-chords',
    category: 'chords',
    title: 'Essential Major & Minor Chords',
    subtitle: 'C · F · G · Am',
    description: 'Hold all highlighted keys together (or tap them quickly) to form the four most used chords in modern music.',
    mode: 'chord',
    steps: [
      { label: 'C Major (C - E - G)', hint: 'Root, Major 3rd, Perfect 5th', notes: [60, 64, 67] },
      { label: 'G Major (G - B - D)', hint: 'Bright dominant chord', notes: [55, 59, 62] },
      { label: 'A Minor (A - C - E)', hint: 'Warm relative minor chord', notes: [57, 60, 64] },
      { label: 'F Major (F - A - C)', hint: 'Subdominant warmth', notes: [53, 57, 60] },
    ],
  },
  {
    id: 'lesson-gospel-progression',
    category: 'progressions',
    title: 'Worship & Gospel 1 - 5 - 6 - 4',
    subtitle: 'C → G → Am → F',
    description: 'Master the iconic worship progression in C Major with smooth chord voicings.',
    mode: 'chord',
    steps: [
      { label: '1 · C Major', hint: 'C4 + E4 + G4', notes: [60, 64, 67] },
      { label: '5 · G Major', hint: 'B3 + D4 + G4 (smooth inversion)', notes: [59, 62, 67] },
      { label: '6 · A Minor 7', hint: 'A3 + C4 + E4 + G4', notes: [57, 60, 64, 67] },
      { label: '4 · F Major 7', hint: 'F3 + A3 + C4 + E4', notes: [53, 57, 60, 64] },
    ],
  },
  {
    id: 'lesson-afrobeat-makossa',
    category: 'progressions',
    title: 'Makossa & Afrobeat 1 - 4 - 5 - 4',
    subtitle: 'C → F → G → F',
    description: 'Practice the joyful African dance progression used across Makossa, Soukous, and Highlife.',
    mode: 'chord',
    steps: [
      { label: 'I · C Major', hint: 'C4 + E4 + G4', notes: [60, 64, 67] },
      { label: 'IV · F Major', hint: 'C4 + F4 + A4', notes: [60, 65, 69] },
      { label: 'V · G Major', hint: 'B3 + D4 + G4', notes: [59, 62, 67] },
      { label: 'IV · F Major', hint: 'C4 + F4 + A4', notes: [60, 65, 69] },
    ],
  },
];

export const TILE_SONGS: TileSong[] = [
  {
    id: 'gospel-amazing',
    title: 'Amazing Grace (Gospel)',
    style: 'Gospel Classic',
    bpm: 92,
    difficulty: 'Beginner',
    notes: [
      60, 65, 69, 65, 69, 67, 65, 62, 60,
      60, 65, 69, 65, 69, 67, 72,
      69, 72, 69, 65, 60, 62, 65, 65, 62, 60,
      60, 65, 69, 65, 69, 67, 65,
    ],
  },
  {
    id: 'afrobeat-bounce',
    title: 'Lagos Sunset Bounce',
    style: 'Afrobeat Groove',
    bpm: 112,
    difficulty: 'Intermediate',
    notes: [
      69, 72, 74, 72, 69, 67, 64, 67,
      69, 72, 74, 76, 74, 72, 69,
      65, 69, 72, 69, 65, 64, 62, 64,
      67, 69, 72, 71, 69, 67, 64, 60,
    ],
  },
  {
    id: 'makossa-rhythm',
    title: 'Douala Makossa Groove',
    style: 'Makossa',
    bpm: 124,
    difficulty: 'Intermediate',
    notes: [
      60, 64, 67, 64, 60, 64, 67, 69,
      65, 69, 72, 69, 65, 69, 72, 69,
      67, 71, 74, 71, 67, 71, 74, 72,
      65, 69, 72, 69, 67, 64, 62, 60,
    ],
  },
  {
    id: 'ode-to-joy',
    title: 'Ode to Joy',
    style: 'Classical',
    bpm: 108,
    difficulty: 'Beginner',
    notes: [
      64, 64, 65, 67, 67, 65, 64, 62,
      60, 60, 62, 64, 64, 62, 62,
      64, 64, 65, 67, 67, 65, 64, 62,
      60, 60, 62, 64, 62, 60, 60,
    ],
  },
  {
    id: 'fur-elise',
    title: 'Für Elise',
    style: 'Classical Master',
    bpm: 126,
    difficulty: 'Advanced',
    notes: [
      76, 75, 76, 75, 76, 71, 74, 72, 69,
      60, 64, 69, 71, 64, 68, 71, 72,
      64, 76, 75, 76, 75, 76, 71, 74, 72, 69,
      60, 64, 69, 71, 64, 72, 71, 69,
    ],
  },
];
