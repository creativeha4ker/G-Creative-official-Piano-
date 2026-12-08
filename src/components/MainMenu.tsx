import React from 'react';
import {
  BookOpen,
  Disc,
  Gamepad2,
  Info,
  Music,
  Play,
  Settings,
  Trophy,
} from 'lucide-react';
import { AppSection } from '../types/music';
import { PianoKeyboard } from './PianoKeyboard';

interface MainMenuProps {
  onNavigate: (section: AppSection) => void;
  activeNotes: Set<number>;
  onNoteOn: (midi: number, velocity?: number) => void;
  onNoteOff: (midi: number) => void;
  recordingsCount: number;
  completedLessonsCount: number;
  totalLessonsCount: number;
}

export const MainMenu: React.FC<MainMenuProps> = ({
  onNavigate,
  activeNotes,
  onNoteOn,
  onNoteOff,
  recordingsCount,
  completedLessonsCount,
  totalLessonsCount,
}) => {
  return (
    <div className="flex flex-col gap-6">
      {/* Studio Hero Stage */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch rounded-2xl border border-slate-800/90 bg-[#0F1420] p-6 sm:p-8 shadow-2xl">
        <div className="lg:col-span-7 flex flex-col justify-between gap-5">
          <div>
            <div className="flex items-center gap-3 mb-4">
              <svg
                className="h-10 w-10 shrink-0"
                viewBox="0 0 64 64"
                fill="none"
                aria-hidden="true"
              >
                <rect width="64" height="64" rx="14" fill="#07090F" />
                <rect
                  x="2"
                  y="2"
                  width="60"
                  height="60"
                  rx="12"
                  stroke="#1E293B"
                  strokeWidth="2"
                />
                <rect x="12" y="18" width="9" height="28" rx="2" fill="#F8FAFC" />
                <rect x="23" y="18" width="9" height="28" rx="2" fill="#38BDF8" />
                <rect x="34" y="18" width="9" height="28" rx="2" fill="#F8FAFC" />
                <rect x="45" y="18" width="9" height="28" rx="2" fill="#F8FAFC" />
                <rect x="19" y="18" width="6" height="16" rx="1.5" fill="#07090F" />
                <rect x="30" y="18" width="6" height="16" rx="1.5" fill="#07090F" />
                <rect x="41" y="18" width="6" height="16" rx="1.5" fill="#07090F" />
              </svg>
              <div>
                <p className="font-display text-sm font-bold text-sky-300">
                  G-Creative Piano Game
                </p>
                <p className="text-xs text-slate-400">
                  Concert Grand Engine · Multitouch · Offline PWA
                </p>
              </div>
            </div>

            <h1
              className="font-display text-3xl sm:text-4xl lg:text-5xl font-extrabold text-white tracking-tight leading-[1.1]"
              style={{ textWrap: 'balance' }}
            >
              Play, Learn & Master Piano Anywhere
            </h1>
            <p className="mt-3 text-sm sm:text-base text-slate-300 max-w-xl leading-relaxed">
              Experience zero-latency Web Audio synthesis, falling piano tiles,
              interactive note & chord lessons, Gospel, Afrobeat, Makossa and
              Worship progressions, plus performance recording.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => onNavigate('tile-game')}
              className="min-h-[48px] flex items-center gap-2 rounded-xl bg-sky-500 px-6 py-3 text-sm font-bold text-slate-950 hover:bg-sky-400 transition-colors whitespace-nowrap"
            >
              <Play className="h-4 w-4 fill-slate-950" />
              <span>Play Game</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('free-piano')}
              className="min-h-[48px] flex items-center gap-2 rounded-xl border border-purple-500/50 bg-purple-500/15 px-6 py-3 text-sm font-semibold text-purple-200 hover:bg-purple-500/25 transition-colors whitespace-nowrap"
            >
              <Music className="h-4 w-4" />
              <span>Free Piano</span>
            </button>
          </div>
        </div>

        {/* Interactive Hero Mini Piano */}
        <div className="lg:col-span-5 flex flex-col justify-between gap-2 rounded-xl border border-slate-800 bg-[#07090F] p-3">
          <div className="flex items-center justify-between px-1">
            <span className="text-xs font-medium text-slate-400">
              Tap keys to preview sound
            </span>
            <span className="font-mono text-xs text-amber-300">C4 – C5</span>
          </div>
          <PianoKeyboard
            octaveStart={60}
            visibleOctaves={1}
            activeNotes={activeNotes}
            showNoteNames={true}
            showKeyboardHints={false}
            enableComputerKeyboard={false}
            onNoteOn={onNoteOn}
            onNoteOff={onNoteOff}
            heightClass="h-44 sm:h-48 lg:h-52"
          />
        </div>
      </section>

      {/* Main Menu 7 Destinations */}
      <section aria-label="Main Menu">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-display text-lg font-bold text-white">
            Game Modes & Studio Menu
          </h2>
          <span className="text-xs text-slate-400">
            Touch, Computer Keyboard & MIDI Ready
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {/* 1. Play Game */}
          <button
            type="button"
            onClick={() => onNavigate('tile-game')}
            className="group text-left flex flex-col justify-between rounded-xl border border-slate-800 bg-[#0F1420] p-5 hover:border-sky-400/70 transition-colors min-h-[140px]"
          >
            <div className="flex items-center justify-between">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-sky-500/15 text-sky-400 border border-sky-500/30">
                <Gamepad2 className="h-5 w-5" />
              </div>
              <span className="font-mono text-xs text-sky-300">Arcade</span>
            </div>
            <div className="mt-4">
              <h3 className="font-display text-lg font-bold text-white group-hover:text-sky-300 transition-colors">
                Play Game
              </h3>
              <p className="mt-1 text-xs text-slate-400">
                Tap falling piano tiles across rising speed levels and combos.
              </p>
            </div>
          </button>

          {/* 2. Free Piano */}
          <button
            type="button"
            onClick={() => onNavigate('free-piano')}
            className="group text-left flex flex-col justify-between rounded-xl border border-slate-800 bg-[#0F1420] p-5 hover:border-purple-400/70 transition-colors min-h-[140px]"
          >
            <div className="flex items-center justify-between">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-purple-500/15 text-purple-400 border border-purple-500/30">
                <Music className="h-5 w-5" />
              </div>
              <span className="font-mono text-xs text-purple-300">Classic</span>
            </div>
            <div className="mt-4">
              <h3 className="font-display text-lg font-bold text-white group-hover:text-purple-300 transition-colors">
                Free Piano
              </h3>
              <p className="mt-1 text-xs text-slate-400">
                Play freely with sustain, metronome, Gospel & Afrobeat chords.
              </p>
            </div>
          </button>

          {/* 3. Learn Piano */}
          <button
            type="button"
            onClick={() => onNavigate('learn')}
            className="group text-left flex flex-col justify-between rounded-xl border border-slate-800 bg-[#0F1420] p-5 hover:border-amber-400/70 transition-colors min-h-[140px]"
          >
            <div className="flex items-center justify-between">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-amber-500/15 text-amber-400 border border-amber-500/30">
                <BookOpen className="h-5 w-5" />
              </div>
              <span className="font-mono text-xs text-amber-300 tabular-nums">
                {completedLessonsCount}/{totalLessonsCount}
              </span>
            </div>
            <div className="mt-4">
              <h3 className="font-display text-lg font-bold text-white group-hover:text-amber-300 transition-colors">
                Learn Piano
              </h3>
              <p className="mt-1 text-xs text-slate-400">
                Step-by-step C–B notes, major & minor scales, and chords.
              </p>
            </div>
          </button>

          {/* 4. Challenge */}
          <button
            type="button"
            onClick={() => onNavigate('challenge')}
            className="group text-left flex flex-col justify-between rounded-xl border border-slate-800 bg-[#0F1420] p-5 hover:border-amber-400/70 transition-colors min-h-[140px]"
          >
            <div className="flex items-center justify-between">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-amber-500/15 text-amber-400 border border-amber-500/30">
                <Trophy className="h-5 w-5" />
              </div>
              <span className="font-mono text-xs text-slate-400">
                Easy–Expert
              </span>
            </div>
            <div className="mt-4">
              <h3 className="font-display text-lg font-bold text-white group-hover:text-amber-300 transition-colors">
                Challenge
              </h3>
              <p className="mt-1 text-xs text-slate-400">
                Timed note and chord challenges with high-score leaderboard.
              </p>
            </div>
          </button>

          {/* 5. My Recordings */}
          <button
            type="button"
            onClick={() => onNavigate('recordings')}
            className="group text-left flex flex-col justify-between rounded-xl border border-slate-800 bg-[#0F1420] p-5 hover:border-sky-400/70 transition-colors min-h-[130px]"
          >
            <div className="flex items-center justify-between">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-slate-800 text-sky-300 border border-slate-700">
                <Disc className="h-5 w-5" />
              </div>
              <span className="font-mono text-xs text-slate-400 tabular-nums">
                {recordingsCount} saved
              </span>
            </div>
            <div className="mt-3">
              <h3 className="font-display text-base font-bold text-white group-hover:text-sky-300 transition-colors">
                My Recordings
              </h3>
              <p className="mt-1 text-xs text-slate-400">
                Replay saved sessions or export as Standard MIDI.
              </p>
            </div>
          </button>

          {/* 6. Settings */}
          <button
            type="button"
            onClick={() => onNavigate('settings')}
            className="group text-left flex flex-col justify-between rounded-xl border border-slate-800 bg-[#0F1420] p-5 hover:border-purple-400/70 transition-colors min-h-[130px]"
          >
            <div className="flex items-center justify-between">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-slate-800 text-purple-300 border border-slate-700">
                <Settings className="h-5 w-5" />
              </div>
              <span className="font-mono text-xs text-slate-400">Audio & MIDI</span>
            </div>
            <div className="mt-3">
              <h3 className="font-display text-base font-bold text-white group-hover:text-purple-300 transition-colors">
                Settings
              </h3>
              <p className="mt-1 text-xs text-slate-400">
                Volume, octave range, MIDI devices, and offline storage.
              </p>
            </div>
          </button>

          {/* 7. About G-Creative */}
          <button
            type="button"
            onClick={() => onNavigate('about')}
            className="sm:col-span-2 group text-left flex flex-col justify-between rounded-xl border border-slate-800 bg-[#0F1420] p-5 hover:border-amber-400/70 transition-colors min-h-[130px]"
          >
            <div className="flex items-center justify-between">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-slate-800 text-amber-300 border border-slate-700">
                <Info className="h-5 w-5" />
              </div>
              <span className="font-mono text-xs text-slate-400">
                G-Creative Studio
              </span>
            </div>
            <div className="mt-3">
              <h3 className="font-display text-base font-bold text-white group-hover:text-amber-300 transition-colors">
                About G-Creative
              </h3>
              <p className="mt-1 text-xs text-slate-400">
                Explore keyboard shortcuts, MIDI keyboard setup, and offline
                installation details for Android, tablet, and desktop.
              </p>
            </div>
          </button>
        </div>
      </section>
    </div>
  );
};
