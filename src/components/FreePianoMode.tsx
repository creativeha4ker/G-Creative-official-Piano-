import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Circle,
  Music,
  Play,
  Save,
  Square,
  Sparkles,
} from 'lucide-react';
import { pianoEngine } from '../audio/pianoEngine';
import {
  CHORD_PROGRESSIONS,
  CHORD_TYPES,
  midiToNoteName,
  NOTE_NAMES,
} from '../data/musicTheory';
import {
  AppSettings,
  NoteEvent,
  PianoRecording,
  ProgressionStyle,
} from '../types/music';
import { PianoKeyboard } from './PianoKeyboard';
import { StudioControlsBar } from './StudioControlsBar';

interface FreePianoModeProps {
  settings: AppSettings;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  activeNotes: Set<number>;
  sustain: boolean;
  onToggleSustain: () => void;
  metronomeActive: boolean;
  metronomeBeat: number;
  onToggleMetronome: () => void;
  midiDeviceCount: number;
  onNoteOn: (midi: number, velocity?: number) => void;
  onNoteOff: (midi: number) => void;
  isRecording: boolean;
  recordingDurationMs: number;
  recordedEvents: NoteEvent[];
  onStartRecording: () => void;
  onStopRecording: () => void;
  onSaveRecording: (title: string) => void;
  onDiscardRecording: () => void;
}

const STYLE_OPTIONS: { id: ProgressionStyle; label: string }[] = [
  { id: 'gospel', label: 'Gospel' },
  { id: 'afrobeat', label: 'Afrobeat' },
  { id: 'makossa', label: 'Makossa' },
  { id: 'worship', label: 'Worship' },
];

export const FreePianoMode: React.FC<FreePianoModeProps> = ({
  settings,
  onUpdateSettings,
  activeNotes,
  sustain,
  onToggleSustain,
  metronomeActive,
  metronomeBeat,
  onToggleMetronome,
  midiDeviceCount,
  onNoteOn,
  onNoteOff,
  isRecording,
  recordingDurationMs,
  recordedEvents,
  onStartRecording,
  onStopRecording,
  onSaveRecording,
  onDiscardRecording,
}) => {
  const [labTab, setLabTab] = useState<'progressions' | 'chords'>(
    'progressions'
  );
  const [selectedStyle, setSelectedStyle] =
    useState<ProgressionStyle>('gospel');
  const [selectedProgId, setSelectedProgId] = useState<string>(
    CHORD_PROGRESSIONS[0].id
  );
  const [progKeyRoot, setProgKeyRoot] = useState<number>(0); // C
  const [isPlayingProg, setIsPlayingProg] = useState(false);
  const [activeChordIdx, setActiveChordIdx] = useState<number | null>(null);
  const [highlightedNotes, setHighlightedNotes] = useState<Set<number>>(
    new Set()
  );

  // Chord Pad state
  const [chordRoot, setChordRoot] = useState<number>(0); // C
  const [chordTypeId, setChordTypeId] = useState<string>('maj');

  // Save recording modal/prompt state
  const [recordingTitle, setRecordingTitle] = useState('');
  const [showSavePrompt, setShowSavePrompt] = useState(false);

  const progTimerRef = useRef<number | null>(null);
  const activeProgNotesRef = useRef<number[]>([]);

  // Live detected notes / chord readout
  const activeNotesDisplay = useMemo(() => {
    const sorted = Array.from(activeNotes).sort((a, b) => a - b);
    if (sorted.length === 0) return 'Ready to play';
    const names = sorted.map((m) => midiToNoteName(m, true)).join(' · ');

    if (sorted.length >= 3) {
      const pitchClasses = Array.from(new Set(sorted.map((m) => m % 12)));
      for (const root of pitchClasses) {
        const intervals = pitchClasses
          .map((pc) => (pc - root + 12) % 12)
          .sort((a, b) => a - b);
        for (const def of CHORD_TYPES) {
          const defSet = def.intervals.map((i) => i % 12);
          if (
            defSet.every((i) => intervals.includes(i)) &&
            intervals.length <= defSet.length + 1
          ) {
            return `${NOTE_NAMES[root]}${def.symbol}  (${names})`;
          }
        }
      }
    }
    return names;
  }, [activeNotes]);

  const filteredProgressions = useMemo(
    () => CHORD_PROGRESSIONS.filter((p) => p.style === selectedStyle),
    [selectedStyle]
  );

  const currentProgression = useMemo(
    () =>
      CHORD_PROGRESSIONS.find((p) => p.id === selectedProgId) ||
      filteredProgressions[0],
    [selectedProgId, filteredProgressions]
  );

  useEffect(() => {
    if (
      filteredProgressions.length > 0 &&
      !filteredProgressions.some((p) => p.id === selectedProgId)
    ) {
      setSelectedProgId(filteredProgressions[0].id);
      setProgKeyRoot(filteredProgressions[0].defaultKey);
    }
  }, [filteredProgressions, selectedProgId]);

  const stopProgression = () => {
    if (progTimerRef.current !== null) {
      window.clearTimeout(progTimerRef.current);
      progTimerRef.current = null;
    }
    activeProgNotesRef.current.forEach((n) => pianoEngine.noteOff(n));
    activeProgNotesRef.current = [];
    setIsPlayingProg(false);
    setActiveChordIdx(null);
    setHighlightedNotes(new Set());
  };

  useEffect(() => {
    return () => {
      stopProgression();
    };
  }, []);

  const triggerProgressionChord = (chordIdx: number, holdMs = 700) => {
    if (!currentProgression) return;
    const chord = currentProgression.chords[chordIdx];
    const baseMidi = 60 + progKeyRoot;
    const chordRootMidi = baseMidi + chord.rootOffset;
    const notes = chord.intervals.map((iv) => chordRootMidi + iv);
    if (chord.bassOffset !== undefined) {
      notes.unshift(48 + progKeyRoot + chord.bassOffset);
    }

    activeProgNotesRef.current.forEach((n) => pianoEngine.noteOff(n));
    activeProgNotesRef.current = notes;
    setActiveChordIdx(chordIdx);
    setHighlightedNotes(new Set(notes));
    pianoEngine.playChord(notes, holdMs, 0.72);
  };

  const togglePlayProgression = () => {
    if (isPlayingProg) {
      stopProgression();
      return;
    }
    if (!currentProgression) return;
    pianoEngine.unlock();
    setIsPlayingProg(true);

    let step = 0;
    const bpm = settings.bpm || currentProgression.defaultBpm;
    const beatMs = (60 / bpm) * 1000;

    const scheduleNext = () => {
      if (!currentProgression) return;
      const chord = currentProgression.chords[step];
      const durationMs = chord.beats * beatMs;
      triggerProgressionChord(step, Math.max(250, durationMs - 60));

      step = (step + 1) % currentProgression.chords.length;
      progTimerRef.current = window.setTimeout(scheduleNext, durationMs);
    };

    scheduleNext();
  };

  const handlePlaySingleChord = (rootOffset: number, typeId: string) => {
    pianoEngine.unlock();
    const def = CHORD_TYPES.find((c) => c.id === typeId) || CHORD_TYPES[0];
    const rootMidi = 60 + rootOffset;
    const notes = def.intervals.map((iv) => rootMidi + iv);
    setHighlightedNotes(new Set(notes));
    pianoEngine.playChord(notes, 900, 0.8);
    window.setTimeout(() => {
      setHighlightedNotes((prev) => {
        const next = new Set(prev);
        notes.forEach((n) => next.delete(n));
        return next;
      });
    }, 900);
  };

  const handleStopAndPromptSave = () => {
    onStopRecording();
    setRecordingTitle(
      `Session ${new Date().toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit',
      })}`
    );
    setShowSavePrompt(true);
  };

  const handleConfirmSave = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveRecording(recordingTitle.trim() || 'Untitled Piano Session');
    setShowSavePrompt(false);
    setRecordingTitle('');
  };

  const formatTimer = (ms: number) => {
    const totalSec = Math.floor(ms / 1000);
    const m = Math.floor(totalSec / 60);
    const s = totalSec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  return (
    <div className="flex flex-col gap-4">
      {/* Top Studio Readout & Recording Strip */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-800/80 bg-[#0F1420] px-4 py-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-sky-500/15 text-sky-400 border border-sky-500/30">
            <Music className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <p className="text-xs font-medium text-slate-400">
              Free Piano · Active Notes
            </p>
            <p className="truncate font-mono text-sm sm:text-base font-semibold text-sky-300">
              {activeNotesDisplay}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {!isRecording ? (
            <button
              type="button"
              onClick={() => {
                setShowSavePrompt(false);
                onStartRecording();
              }}
              className="min-h-[40px] flex items-center gap-2 rounded-lg border border-rose-500/50 bg-rose-500/15 px-3.5 py-2 text-xs font-semibold text-rose-300 hover:bg-rose-500/25 transition-colors whitespace-nowrap"
            >
              <Circle className="h-3.5 w-3.5 fill-rose-500 text-rose-500" />
              <span>Record Performance</span>
            </button>
          ) : (
            <div className="flex items-center gap-2">
              <span className="font-mono text-xs font-semibold text-rose-300 tabular-nums px-2">
                REC {formatTimer(recordingDurationMs)} ·{' '}
                {recordedEvents.filter((e) => e.type === 'noteOn').length} notes
              </span>
              <button
                type="button"
                onClick={handleStopAndPromptSave}
                className="min-h-[40px] flex items-center gap-1.5 rounded-lg bg-rose-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-rose-500 transition-colors whitespace-nowrap"
              >
                <Square className="h-3.5 w-3.5 fill-white" />
                <span>Stop & Save</span>
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Save Recording Inline Bar */}
      {showSavePrompt && (
        <form
          onSubmit={handleConfirmSave}
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-500/40 bg-[#121826] p-3.5"
        >
          <div className="flex flex-1 flex-wrap items-center gap-3">
            <span className="text-xs font-semibold text-amber-300 whitespace-nowrap">
              Save Recording:
            </span>
            <input
              type="text"
              value={recordingTitle}
              onChange={(e) => setRecordingTitle(e.target.value)}
              placeholder="Name your performance..."
              className="min-w-[200px] flex-1 rounded-lg border border-slate-700 bg-[#07090F] px-3 py-2 text-sm text-white focus:border-sky-400 focus:outline-none"
            />
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                onDiscardRecording();
                setShowSavePrompt(false);
              }}
              className="min-h-[40px] rounded-lg border border-slate-700 px-3 py-2 text-xs font-medium text-slate-300 hover:bg-slate-800"
            >
              Discard
            </button>
            <button
              type="submit"
              className="min-h-[40px] flex items-center gap-1.5 rounded-lg bg-amber-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-amber-400"
            >
              <Save className="h-3.5 w-3.5" />
              <span>Save to My Recordings</span>
            </button>
          </div>
        </form>
      )}

      {/* Studio Controls */}
      <StudioControlsBar
        settings={settings}
        onUpdateSettings={onUpdateSettings}
        sustain={sustain}
        onToggleSustain={onToggleSustain}
        metronomeActive={metronomeActive}
        metronomeBeat={metronomeBeat}
        onToggleMetronome={onToggleMetronome}
        midiDeviceCount={midiDeviceCount}
      />

      {/* Interactive Piano Keyboard */}
      <PianoKeyboard
        octaveStart={settings.octaveStart}
        visibleOctaves={settings.visibleOctaves}
        activeNotes={activeNotes}
        highlightedNotes={highlightedNotes}
        showNoteNames={settings.showNoteNames}
        showKeyboardHints={settings.showKeyboardHints}
        onNoteOn={onNoteOn}
        onNoteOff={onNoteOff}
        onSustainToggle={(down) => {
          if (down !== sustain) onToggleSustain();
        }}
        heightClass="h-52 sm:h-60 md:h-72"
      />

      {/* Chord & African/Gospel Progression Backing Lab */}
      <div className="rounded-xl border border-slate-800/80 bg-[#0F1420] p-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-3 mb-4">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-purple-400" />
            <h2 className="font-display text-base font-semibold text-white">
              Chords & Style Progressions
            </h2>
          </div>

          <div className="flex items-center gap-1 rounded-lg bg-[#07090F] p-1 border border-slate-800">
            <button
              type="button"
              onClick={() => setLabTab('progressions')}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                labTab === 'progressions'
                  ? 'bg-purple-500/25 text-purple-200 border border-purple-500/40'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Gospel · Afrobeat · Makossa · Worship
            </button>
            <button
              type="button"
              onClick={() => {
                stopProgression();
                setLabTab('chords');
              }}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                labTab === 'chords'
                  ? 'bg-sky-500/25 text-sky-200 border border-sky-500/40'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Major & Minor Chord Pad
            </button>
          </div>
        </div>

        {labTab === 'progressions' && currentProgression ? (
          <div className="flex flex-col gap-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              {/* Style Filter */}
              <div className="flex flex-wrap items-center gap-1.5">
                {STYLE_OPTIONS.map((style) => (
                  <button
                    key={style.id}
                    type="button"
                    onClick={() => {
                      stopProgression();
                      setSelectedStyle(style.id);
                    }}
                    className={`min-h-[36px] rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                      selectedStyle === style.id
                        ? 'bg-sky-500 text-slate-950'
                        : 'bg-[#07090F] text-slate-300 border border-slate-800 hover:border-slate-700'
                    }`}
                  >
                    {style.label}
                  </button>
                ))}
              </div>

              {/* Key Transposer + Play Groove */}
              <div className="flex flex-wrap items-center gap-2">
                <label className="flex items-center gap-2 text-xs text-slate-400">
                  <span>Key</span>
                  <select
                    value={progKeyRoot}
                    onChange={(e) => setProgKeyRoot(Number(e.target.value))}
                    className="rounded-lg border border-slate-700 bg-[#07090F] px-2.5 py-1.5 text-xs font-semibold text-white"
                  >
                    {NOTE_NAMES.map((n, idx) => (
                      <option key={n} value={idx}>
                        {n}
                      </option>
                    ))}
                  </select>
                </label>

                <button
                  type="button"
                  onClick={togglePlayProgression}
                  className={`min-h-[40px] flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                    isPlayingProg
                      ? 'bg-amber-500 text-slate-950 hover:bg-amber-400'
                      : 'bg-purple-600 text-white hover:bg-purple-500'
                  }`}
                >
                  {isPlayingProg ? (
                    <>
                      <Square className="h-3.5 w-3.5 fill-slate-950" />
                      <span>Stop Groove</span>
                    </>
                  ) : (
                    <>
                      <Play className="h-3.5 w-3.5 fill-white" />
                      <span>Play Progression</span>
                    </>
                  )}
                </button>
              </div>
            </div>

            {/* Progression Selector */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
              {filteredProgressions.map((prog) => (
                <button
                  key={prog.id}
                  type="button"
                  onClick={() => {
                    stopProgression();
                    setSelectedProgId(prog.id);
                    setProgKeyRoot(prog.defaultKey);
                    onUpdateSettings({ bpm: prog.defaultBpm });
                  }}
                  className={`text-left rounded-xl border p-3 transition-colors ${
                    currentProgression.id === prog.id
                      ? 'border-purple-500/60 bg-purple-500/10'
                      : 'border-slate-800 bg-[#07090F]/70 hover:border-slate-700'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-display text-sm font-semibold text-white">
                      {prog.title}
                    </span>
                    <span className="font-mono text-xs text-slate-400 tabular-nums">
                      {prog.defaultBpm} BPM
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-slate-400">
                    {prog.description}
                  </p>
                </button>
              ))}
            </div>

            {/* Interactive Chord Step Buttons */}
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-2">
              {currentProgression.chords.map((chord, idx) => {
                const chordRootName =
                  NOTE_NAMES[(progKeyRoot + chord.rootOffset) % 12];
                const isActiveStep = activeChordIdx === idx;
                return (
                  <button
                    key={`${chord.label}-${idx}`}
                    type="button"
                    onClick={() => triggerProgressionChord(idx, 650)}
                    className={`min-h-[56px] flex flex-col items-center justify-center rounded-xl border p-2 transition-all ${
                      isActiveStep
                        ? 'border-amber-400 bg-amber-500/20 text-amber-200 shadow-[0_0_16px_rgba(245,158,11,0.25)]'
                        : 'border-slate-800 bg-[#07090F] text-slate-200 hover:border-sky-500/50'
                    }`}
                  >
                    <span className="font-display text-sm font-bold">
                      {chordRootName} · {chord.label}
                    </span>
                    <span className="font-mono text-[11px] text-slate-400">
                      {chord.numeral} · {chord.beats}b
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            <div className="flex flex-wrap items-center gap-1.5">
              {CHORD_TYPES.map((ct) => (
                <button
                  key={ct.id}
                  type="button"
                  onClick={() => {
                    setChordTypeId(ct.id);
                    handlePlaySingleChord(chordRoot, ct.id);
                  }}
                  className={`min-h-[38px] rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                    chordTypeId === ct.id
                      ? 'bg-sky-500 text-slate-950'
                      : 'border border-slate-800 bg-[#07090F] text-slate-300 hover:border-slate-700'
                  }`}
                >
                  {ct.name}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-4 sm:grid-cols-6 md:grid-cols-12 gap-2">
              {NOTE_NAMES.map((note, idx) => {
                const selectedType =
                  CHORD_TYPES.find((c) => c.id === chordTypeId) ||
                  CHORD_TYPES[0];
                return (
                  <button
                    key={note}
                    type="button"
                    onClick={() => {
                      setChordRoot(idx);
                      handlePlaySingleChord(idx, chordTypeId);
                    }}
                    className={`min-h-[48px] rounded-xl border font-display text-sm font-bold transition-all ${
                      chordRoot === idx
                        ? 'border-sky-400 bg-sky-500/20 text-sky-200'
                        : 'border-slate-800 bg-[#07090F] text-slate-200 hover:border-purple-500/50'
                    }`}
                  >
                    {note}
                    {selectedType.symbol}
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
