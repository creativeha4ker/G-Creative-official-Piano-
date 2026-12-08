import {
  AppSettings,
  ChallengeDifficulty,
  ChallengeScoreEntry,
  PianoRecording,
  TileGameScoreEntry,
} from '../types/music';

const KEYS = {
  SETTINGS: 'gcreative_piano_settings_v1',
  RECORDINGS: 'gcreative_piano_recordings_v1',
  CHALLENGE_SCORES: 'gcreative_piano_challenge_scores_v1',
  TILE_SCORES: 'gcreative_piano_tile_scores_v1',
  LEARN_COMPLETED: 'gcreative_piano_learn_completed_v1',
};

export const DEFAULT_SETTINGS: AppSettings = {
  volume: 0.85,
  preset: 'grand',
  showNoteNames: true,
  showKeyboardHints: true,
  octaveStart: 48, // C3
  visibleOctaves: 2,
  transpose: 0,
  bpm: 100,
  reverbAmount: 0.28,
  soundEffects: true,
};

export function loadSettings(): AppSettings {
  try {
    const raw = localStorage.getItem(KEYS.SETTINGS);
    if (!raw) return DEFAULT_SETTINGS;
    return { ...DEFAULT_SETTINGS, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function saveSettings(settings: AppSettings) {
  try {
    localStorage.setItem(KEYS.SETTINGS, JSON.stringify(settings));
  } catch {
    // ignore quota errors
  }
}

export function loadRecordings(): PianoRecording[] {
  try {
    const raw = localStorage.getItem(KEYS.RECORDINGS);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveRecordings(recordings: PianoRecording[]) {
  try {
    localStorage.setItem(KEYS.RECORDINGS, JSON.stringify(recordings));
  } catch {
    // ignore
  }
}

export function loadChallengeScores(
  difficulty?: ChallengeDifficulty
): ChallengeScoreEntry[] {
  try {
    const raw = localStorage.getItem(KEYS.CHALLENGE_SCORES);
    if (!raw) return [];
    const list: ChallengeScoreEntry[] = JSON.parse(raw);
    const filtered = difficulty
      ? list.filter((entry) => entry.difficulty === difficulty)
      : list;
    return filtered.sort((a, b) => b.score - a.score);
  } catch {
    return [];
  }
}

export function saveChallengeScore(entry: ChallengeScoreEntry): ChallengeScoreEntry[] {
  const all = loadChallengeScores();
  const next = [...all, entry]
    .sort((a, b) => b.score - a.score)
    .slice(0, 60);
  try {
    localStorage.setItem(KEYS.CHALLENGE_SCORES, JSON.stringify(next));
  } catch {
    // ignore
  }
  return next;
}

export function loadTileScores(): Record<string, TileGameScoreEntry> {
  try {
    const raw = localStorage.getItem(KEYS.TILE_SCORES);
    if (!raw) return {};
    return JSON.parse(raw);
  } catch {
    return {};
  }
}

export function saveTileScore(entry: TileGameScoreEntry) {
  const existing = loadTileScores();
  const prev = existing[entry.songId];
  const merged: TileGameScoreEntry = {
    songId: entry.songId,
    highScore: Math.max(prev?.highScore || 0, entry.highScore),
    bestLevel: Math.max(prev?.bestLevel || 1, entry.bestLevel),
    bestAccuracy: Math.max(prev?.bestAccuracy || 0, entry.bestAccuracy),
    updatedAt: Date.now(),
  };
  const next = { ...existing, [entry.songId]: merged };
  try {
    localStorage.setItem(KEYS.TILE_SCORES, JSON.stringify(next));
  } catch {
    // ignore
  }
  return next;
}

export function loadCompletedLessons(): string[] {
  try {
    const raw = localStorage.getItem(KEYS.LEARN_COMPLETED);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function markLessonCompleted(lessonId: string): string[] {
  const prev = loadCompletedLessons();
  if (prev.includes(lessonId)) return prev;
  const next = [...prev, lessonId];
  try {
    localStorage.setItem(KEYS.LEARN_COMPLETED, JSON.stringify(next));
  } catch {
    // ignore
  }
  return next;
}

export function clearAllLocalData() {
  Object.values(KEYS).forEach((k) => localStorage.removeItem(k));
}

// Export recording as Standard MIDI File (.mid) binary
export function downloadRecordingAsMidi(recording: PianoRecording) {
  const ticksPerBeat = 480;
  const tempoMicros = 500000; // 120 BPM baseline
  const msToTicks = (ms: number) => Math.max(0, Math.round((ms / 500) * ticksPerBeat));

  const writeVarLen = (val: number) => {
    let v = val;
    const bytes = [v & 0x7f];
    while ((v >>= 7) > 0) {
      bytes.unshift((v & 0x7f) | 0x80);
    }
    return bytes;
  };

  const trackBytes: number[] = [
    // Tempo meta event
    0x00,
    0xff,
    0x51,
    0x03,
    (tempoMicros >> 16) & 0xff,
    (tempoMicros >> 8) & 0xff,
    tempoMicros & 0xff,
  ];

  let lastTick = 0;
  for (const ev of recording.events) {
    const tick = msToTicks(ev.timeMs);
    const delta = Math.max(0, tick - lastTick);
    lastTick = tick;

    if (ev.type === 'noteOn' && ev.midi !== undefined) {
      trackBytes.push(
        ...writeVarLen(delta),
        0x90,
        Math.max(0, Math.min(127, ev.midi)),
        Math.round((ev.velocity ?? 0.85) * 110)
      );
    } else if (ev.type === 'noteOff' && ev.midi !== undefined) {
      trackBytes.push(
        ...writeVarLen(delta),
        0x80,
        Math.max(0, Math.min(127, ev.midi)),
        0x00
      );
    } else if (ev.type === 'sustain') {
      trackBytes.push(
        ...writeVarLen(delta),
        0xb0,
        64,
        ev.sustain ? 127 : 0
      );
    }
  }

  // End of track
  trackBytes.push(0x00, 0xff, 0x2f, 0x00);

  const trackLen = trackBytes.length;
  const header = [
    0x4d, 0x54, 0x68, 0x64, // MThd
    0x00, 0x00, 0x00, 0x06,
    0x00, 0x00, // format 0
    0x00, 0x01, // 1 track
    (ticksPerBeat >> 8) & 0xff,
    ticksPerBeat & 0xff,
    0x4d, 0x54, 0x72, 0x6b, // MTrk
    (trackLen >> 24) & 0xff,
    (trackLen >> 16) & 0xff,
    (trackLen >> 8) & 0xff,
    trackLen & 0xff,
  ];

  const blob = new Blob([new Uint8Array([...header, ...trackBytes])], {
    type: 'audio/midi',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${recording.title.replace(/[^a-z0-9-_]+/gi, '_').toLowerCase() || 'recording'}.mid`;
  a.click();
  URL.revokeObjectURL(url);
}
