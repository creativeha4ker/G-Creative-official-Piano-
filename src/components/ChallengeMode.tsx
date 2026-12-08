import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Award, Clock, Play, RotateCcw, Trophy, Zap } from 'lucide-react';
import { pianoEngine } from '../audio/pianoEngine';
import { midiToNoteName, NOTE_NAMES } from '../data/musicTheory';
import {
  AppSettings,
  ChallengeDifficulty,
  ChallengeScoreEntry,
} from '../types/music';
import { loadChallengeScores, saveChallengeScore } from '../utils/storage';
import { PianoKeyboard } from './PianoKeyboard';

interface ChallengeModeProps {
  settings: AppSettings;
  activeNotes: Set<number>;
  onNoteOn: (midi: number, velocity?: number) => void;
  onNoteOff: (midi: number) => void;
}

interface ChallengePrompt {
  label: string;
  sublabel: string;
  targetNotes: number[];
}

const DIFFICULTIES: {
  id: ChallengeDifficulty;
  title: string;
  durationSec: number;
  desc: string;
}[] = [
  {
    id: 'easy',
    title: 'Easy',
    durationSec: 60,
    desc: 'Single white-key notes (C4–B4) with key hints.',
  },
  {
    id: 'medium',
    title: 'Medium',
    durationSec: 60,
    desc: 'All 12 chromatic notes (sharps & flats) across 2 octaves.',
  },
  {
    id: 'hard',
    title: 'Hard',
    durationSec: 75,
    desc: 'Major, Minor, and 7th chords against the clock.',
  },
  {
    id: 'expert',
    title: 'Expert',
    durationSec: 90,
    desc: 'Gospel & Jazz extensions (maj9, m7, dom13) without hints.',
  },
];

function generatePrompt(difficulty: ChallengeDifficulty): ChallengePrompt {
  if (difficulty === 'easy') {
    const whites = [60, 62, 64, 65, 67, 69, 71, 72];
    const midi = whites[Math.floor(Math.random() * whites.length)];
    return {
      label: midiToNoteName(midi, true),
      sublabel: 'Play the highlighted note',
      targetNotes: [midi],
    };
  }

  if (difficulty === 'medium') {
    const midi = 53 + Math.floor(Math.random() * 20); // F3..C5
    return {
      label: midiToNoteName(midi, true),
      sublabel: 'Find this chromatic note',
      targetNotes: [midi],
    };
  }

  if (difficulty === 'hard') {
    const rootIdx = Math.floor(Math.random() * 12);
    const rootMidi = 55 + rootIdx; // G3..F#4
    const variants = [
      { suffix: ' Major', intervals: [0, 4, 7] },
      { suffix: ' Minor', intervals: [0, 3, 7] },
      { suffix: '7', intervals: [0, 4, 7, 10] },
    ];
    const v = variants[Math.floor(Math.random() * variants.length)];
    return {
      label: `${NOTE_NAMES[rootIdx]}${v.suffix}`,
      sublabel: 'Play all notes of this chord',
      targetNotes: v.intervals.map((i) => rootMidi + i),
    };
  }

  // Expert
  const rootIdx = Math.floor(Math.random() * 12);
  const rootMidi = 52 + rootIdx;
  const variants = [
    { suffix: 'maj7', intervals: [0, 4, 7, 11] },
    { suffix: 'm9', intervals: [0, 3, 7, 10, 14] },
    { suffix: 'add9', intervals: [0, 4, 7, 14] },
    { suffix: 'm7b5', intervals: [0, 3, 6, 10] },
  ];
  const v = variants[Math.floor(Math.random() * variants.length)];
  return {
    label: `${NOTE_NAMES[rootIdx]}${v.suffix}`,
    sublabel: 'Expert chord voicing',
    targetNotes: v.intervals.map((i) => rootMidi + i),
  };
}

export const ChallengeMode: React.FC<ChallengeModeProps> = ({
  settings,
  activeNotes,
  onNoteOn,
  onNoteOff,
}) => {
  const [phase, setPhase] = useState<'SETUP' | 'ACTIVE' | 'SUMMARY'>('SETUP');
  const [difficulty, setDifficulty] = useState<ChallengeDifficulty>('easy');
  const [leaderboardFilter, setLeaderboardFilter] =
    useState<ChallengeDifficulty>('easy');
  const [scores, setScores] = useState<ChallengeScoreEntry[]>(() =>
    loadChallengeScores()
  );

  const [timeLeft, setTimeLeft] = useState(60);
  const [score, setScore] = useState(0);
  const [combo, setCombo] = useState(0);
  const [maxCombo, setMaxCombo] = useState(0);
  const [attempts, setAttempts] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [prompt, setPrompt] = useState<ChallengePrompt>(() =>
    generatePrompt('easy')
  );
  const [successFlash, setSuccessFlash] = useState<Set<number>>(new Set());
  const [playerName, setPlayerName] = useState('Player 1');
  const [savedEntry, setSavedEntry] = useState(false);

  const recentHitsRef = useRef<Map<number, number>>(new Map());
  const lockedRef = useRef(false);

  const activeConfig =
    DIFFICULTIES.find((d) => d.id === difficulty) || DIFFICULTIES[0];

  useEffect(() => {
    if (phase !== 'ACTIVE') return;
    const interval = window.setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(interval);
          pianoEngine.playSfx('levelUp');
          setPhase('SUMMARY');
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => window.clearInterval(interval);
  }, [phase]);

  const startChallenge = (diff: ChallengeDifficulty) => {
    pianoEngine.unlock();
    const cfg = DIFFICULTIES.find((d) => d.id === diff) || DIFFICULTIES[0];
    setDifficulty(diff);
    setLeaderboardFilter(diff);
    setTimeLeft(cfg.durationSec);
    setScore(0);
    setCombo(0);
    setMaxCombo(0);
    setAttempts(0);
    setCorrectCount(0);
    setSavedEntry(false);
    recentHitsRef.current.clear();
    lockedRef.current = false;
    setPrompt(generatePrompt(diff));
    setPhase('ACTIVE');
  };

  const handleChallengeNoteOn = (midi: number, velocity?: number) => {
    onNoteOn(midi, velocity);
    if (phase !== 'ACTIVE' || lockedRef.current) return;

    const now = Date.now();
    recentHitsRef.current.set(midi, now);

    // Match by pitch class or exact MIDI for easy/medium
    const isSingle = prompt.targetNotes.length === 1;
    if (isSingle) {
      setAttempts((a) => a + 1);
      if (prompt.targetNotes.includes(midi)) {
        const nextCombo = combo + 1;
        const pts = 100 * Math.min(4, 1 + Math.floor(nextCombo / 5));
        setScore((s) => s + pts);
        setCombo(nextCombo);
        setMaxCombo((m) => Math.max(m, nextCombo));
        setCorrectCount((c) => c + 1);
        pianoEngine.playSfx('perfect');
        lockedRef.current = true;
        setSuccessFlash(new Set(prompt.targetNotes));
        window.setTimeout(() => {
          setSuccessFlash(new Set());
          lockedRef.current = false;
          setPrompt(generatePrompt(difficulty));
        }, 200);
      } else {
        setCombo(0);
        pianoEngine.playSfx('miss');
      }
      return;
    }

    // Chord matching (pitch-class flexible or exact octave)
    const targetPitchClasses = prompt.targetNotes.map((n) => n % 12);
    const allMatched = targetPitchClasses.every((pc) => {
      for (const active of activeNotes) {
        if (active % 12 === pc) return true;
      }
      if (midi % 12 === pc) return true;
      for (const [hitMidi, ts] of recentHitsRef.current.entries()) {
        if (hitMidi % 12 === pc && now - ts < 1300) return true;
      }
      return false;
    });

    if (allMatched) {
      setAttempts((a) => a + 1);
      setCorrectCount((c) => c + 1);
      const nextCombo = combo + 1;
      const pts = 220 * Math.min(4, 1 + Math.floor(nextCombo / 4));
      setScore((s) => s + pts);
      setCombo(nextCombo);
      setMaxCombo((m) => Math.max(m, nextCombo));
      recentHitsRef.current.clear();
      pianoEngine.playSfx('perfect');
      lockedRef.current = true;
      setSuccessFlash(new Set(prompt.targetNotes));
      window.setTimeout(() => {
        setSuccessFlash(new Set());
        lockedRef.current = false;
        setPrompt(generatePrompt(difficulty));
      }, 240);
    }
  };

  const handleSaveScore = (e: React.FormEvent) => {
    e.preventDefault();
    if (savedEntry) return;
    const accuracy =
      attempts > 0 ? Math.min(100, Math.round((correctCount / attempts) * 100)) : 100;
    const next = saveChallengeScore({
      id: `${Date.now()}`,
      playerName: playerName.trim() || 'Player 1',
      difficulty,
      score,
      accuracy,
      maxCombo,
      date: Date.now(),
    });
    setScores(next);
    setSavedEntry(true);
  };

  const filteredLeaderboard = useMemo(
    () =>
      scores
        .filter((s) => s.difficulty === leaderboardFilter)
        .sort((a, b) => b.score - a.score)
        .slice(0, 10),
    [scores, leaderboardFilter]
  );

  const accuracyPct =
    attempts > 0
      ? Math.min(100, Math.round((correctCount / attempts) * 100))
      : 100;

  if (phase === 'SETUP') {
    return (
      <div className="flex flex-col gap-5">
        {/* Difficulty Selector */}
        <div className="rounded-xl border border-slate-800 bg-[#0F1420] p-5">
          <div className="flex flex-wrap items-center justify-between gap-4 mb-4">
            <div>
              <h2 className="font-display text-2xl font-bold text-white">
                Timed Challenge Mode
              </h2>
              <p className="mt-1 text-sm text-slate-400">
                Test your speed, ear, and chord fluency across four difficulty
                tiers.
              </p>
            </div>
            <button
              type="button"
              onClick={() => startChallenge(difficulty)}
              className="min-h-[44px] flex items-center gap-2 rounded-xl bg-amber-500 px-6 py-2.5 text-sm font-bold text-slate-950 hover:bg-amber-400 transition-colors whitespace-nowrap"
            >
              <Play className="h-4 w-4 fill-slate-950" />
              <span>Start {activeConfig.title} Challenge</span>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {DIFFICULTIES.map((d) => {
              const selected = d.id === difficulty;
              return (
                <button
                  key={d.id}
                  type="button"
                  onClick={() => setDifficulty(d.id)}
                  className={`text-left rounded-xl border p-4 transition-colors ${
                    selected
                      ? 'border-amber-400 bg-amber-500/10'
                      : 'border-slate-800 bg-[#07090F] hover:border-slate-700'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-display text-base font-bold text-white">
                      {d.title}
                    </span>
                    <span className="font-mono text-xs text-sky-300 tabular-nums">
                      {d.durationSec}s
                    </span>
                  </div>
                  <p className="mt-2 text-xs text-slate-400">{d.desc}</p>
                </button>
              );
            })}
          </div>
        </div>

        {/* High-Score Leaderboard */}
        <div className="rounded-xl border border-slate-800 bg-[#0F1420] p-5">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <div className="flex items-center gap-2">
              <Trophy className="h-5 w-5 text-amber-400" />
              <h3 className="font-display text-lg font-bold text-white">
                Local Leaderboard
              </h3>
            </div>

            <div className="flex items-center gap-1 rounded-lg bg-[#07090F] p-1 border border-slate-800">
              {DIFFICULTIES.map((d) => (
                <button
                  key={d.id}
                  type="button"
                  onClick={() => setLeaderboardFilter(d.id)}
                  className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
                    leaderboardFilter === d.id
                      ? 'bg-purple-600 text-white'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {d.title}
                </button>
              ))}
            </div>
          </div>

          {filteredLeaderboard.length === 0 ? (
            <p className="py-6 text-center text-sm text-slate-400">
              No scores recorded for {leaderboardFilter} yet. Play a round to
              claim the top spot!
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-800 text-xs text-slate-400">
                    <th className="py-2 pr-3 font-medium">Rank</th>
                    <th className="py-2 pr-3 font-medium">Player</th>
                    <th className="py-2 pr-3 font-medium">Score</th>
                    <th className="py-2 pr-3 font-medium">Accuracy</th>
                    <th className="py-2 font-medium">Max Combo</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70">
                  {filteredLeaderboard.map((entry, idx) => (
                    <tr key={entry.id}>
                      <td className="py-2.5 pr-3 font-mono text-xs text-amber-300 tabular-nums">
                        #{idx + 1}
                      </td>
                      <td className="py-2.5 pr-3 font-medium text-white">
                        {entry.playerName}
                      </td>
                      <td className="py-2.5 pr-3 font-mono font-bold text-sky-300 tabular-nums">
                        {entry.score.toLocaleString()}
                      </td>
                      <td className="py-2.5 pr-3 font-mono text-slate-300 tabular-nums">
                        {entry.accuracy}%
                      </td>
                      <td className="py-2.5 font-mono text-slate-300 tabular-nums">
                        {entry.maxCombo}x
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    );
  }

  if (phase === 'SUMMARY') {
    return (
      <div className="mx-auto max-w-xl rounded-2xl border border-slate-800 bg-[#0F1420] p-6 text-center">
        <Award className="mx-auto h-11 w-11 text-amber-400 mb-2" />
        <h2 className="font-display text-2xl font-bold text-white">
          Challenge Complete
        </h2>
        <p className="mt-1 text-sm text-slate-400">
          Difficulty: {activeConfig.title}
        </p>

        <div className="mt-5 grid grid-cols-3 gap-3 rounded-xl border border-slate-800 bg-[#07090F] p-4">
          <div>
            <p className="text-xs text-slate-400">Score</p>
            <p className="font-mono text-xl font-bold text-sky-300 tabular-nums">
              {score.toLocaleString()}
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-400">Accuracy</p>
            <p className="font-mono text-xl font-bold text-purple-300 tabular-nums">
              {accuracyPct}%
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-400">Max Combo</p>
            <p className="font-mono text-xl font-bold text-amber-300 tabular-nums">
              {maxCombo}x
            </p>
          </div>
        </div>

        {!savedEntry ? (
          <form onSubmit={handleSaveScore} className="mt-5 flex gap-2">
            <input
              type="text"
              value={playerName}
              onChange={(e) => setPlayerName(e.target.value)}
              placeholder="Enter player name"
              className="flex-1 rounded-xl border border-slate-700 bg-[#07090F] px-3.5 py-2.5 text-sm text-white focus:border-sky-400 focus:outline-none"
            />
            <button
              type="submit"
              className="min-h-[44px] rounded-xl bg-amber-500 px-5 py-2.5 text-sm font-bold text-slate-950 hover:bg-amber-400 whitespace-nowrap"
            >
              Save Score
            </button>
          </form>
        ) : (
          <p className="mt-4 text-xs font-semibold text-emerald-400">
            Saved to {activeConfig.title} Leaderboard!
          </p>
        )}

        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={() => startChallenge(difficulty)}
            className="min-h-[44px] flex items-center gap-2 rounded-xl bg-sky-500 px-6 py-2.5 text-sm font-bold text-slate-950 hover:bg-sky-400"
          >
            <RotateCcw className="h-4 w-4" />
            <span>Play Again</span>
          </button>
          <button
            type="button"
            onClick={() => setPhase('SETUP')}
            className="min-h-[44px] rounded-xl border border-slate-700 px-5 py-2.5 text-sm font-semibold text-slate-200 hover:bg-slate-800"
          >
            View Leaderboard
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      {/* Active Challenge HUD */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-800 bg-[#0F1420] px-5 py-3">
        <div className="flex items-center gap-6">
          <div>
            <p className="text-xs text-slate-400">Score</p>
            <p className="font-mono text-xl font-bold text-sky-300 tabular-nums">
              {score.toLocaleString()}
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-400">Combo</p>
            <p className="font-mono text-xl font-bold text-amber-300 tabular-nums flex items-center gap-1">
              <Zap className="h-4 w-4" />
              {combo}x
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-400">Time</p>
            <p
              className={`font-mono text-xl font-bold tabular-nums flex items-center gap-1.5 ${
                timeLeft <= 10 ? 'text-rose-400' : 'text-purple-300'
              }`}
            >
              <Clock className="h-4 w-4" />
              {timeLeft}s
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setPhase('SETUP')}
          className="min-h-[40px] rounded-lg border border-slate-700 px-3.5 py-2 text-xs font-semibold text-slate-300 hover:bg-slate-800"
        >
          End Round
        </button>
      </div>

      {/* Target Card */}
      <div className="rounded-2xl border border-slate-800 bg-[#0F1420] p-6 text-center">
        <p className="text-xs font-medium text-slate-400">
          {activeConfig.title} · {prompt.sublabel}
        </p>
        <p className="mt-2 font-display text-4xl sm:text-5xl font-extrabold text-white tracking-tight">
          {prompt.label}
        </p>
        {difficulty === 'easy' && (
          <p className="mt-2 font-mono text-xs text-amber-300">
            Hint: Key is highlighted in gold below
          </p>
        )}
      </div>

      <PianoKeyboard
        octaveStart={48}
        visibleOctaves={2}
        activeNotes={activeNotes}
        highlightedNotes={
          difficulty === 'easy' ? new Set(prompt.targetNotes) : undefined
        }
        successNotes={successFlash}
        showNoteNames={difficulty !== 'expert' ? settings.showNoteNames : false}
        showKeyboardHints={settings.showKeyboardHints}
        onNoteOn={handleChallengeNoteOn}
        onNoteOff={onNoteOff}
        heightClass="h-52 sm:h-60 md:h-68"
      />
    </div>
  );
};
