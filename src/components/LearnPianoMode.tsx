import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  ChevronRight,
  RotateCcw,
  Volume2,
} from 'lucide-react';
import { pianoEngine } from '../audio/pianoEngine';
import { LEARN_LESSONS, midiToNoteName } from '../data/musicTheory';
import { AppSettings, LearnLesson } from '../types/music';
import {
  loadCompletedLessons,
  markLessonCompleted,
} from '../utils/storage';
import { PianoKeyboard } from './PianoKeyboard';

interface LearnPianoModeProps {
  settings: AppSettings;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  activeNotes: Set<number>;
  onNoteOn: (midi: number, velocity?: number) => void;
  onNoteOff: (midi: number) => void;
}

const CATEGORIES: { id: LearnLesson['category']; label: string }[] = [
  { id: 'notes', label: 'Notes (C–B)' },
  { id: 'scales', label: 'Scales' },
  { id: 'chords', label: 'Basic Chords' },
  { id: 'progressions', label: 'Gospel & African Grooves' },
];

export const LearnPianoMode: React.FC<LearnPianoModeProps> = ({
  settings,
  onUpdateSettings,
  activeNotes,
  onNoteOn,
  onNoteOff,
}) => {
  const [category, setCategory] = useState<LearnLesson['category']>('notes');
  const [lessonId, setLessonId] = useState<string>(LEARN_LESSONS[0].id);
  const [stepIdx, setStepIdx] = useState(0);
  const [completedLessons, setCompletedLessons] = useState<string[]>(() =>
    loadCompletedLessons()
  );
  const [lessonFinished, setLessonFinished] = useState(false);
  const [successFlash, setSuccessFlash] = useState<Set<number>>(new Set());

  // Track recently pressed notes within a short chord window so touchscreen/mouse users can also complete chord steps
  const recentChordHitsRef = useRef<Map<number, number>>(new Map());
  const advancingRef = useRef(false);

  const filteredLessons = useMemo(
    () => LEARN_LESSONS.filter((l) => l.category === category),
    [category]
  );

  const currentLesson = useMemo(
    () =>
      LEARN_LESSONS.find((l) => l.id === lessonId) || filteredLessons[0],
    [lessonId, filteredLessons]
  );

  useEffect(() => {
    if (
      filteredLessons.length > 0 &&
      !filteredLessons.some((l) => l.id === lessonId)
    ) {
      setLessonId(filteredLessons[0].id);
      setStepIdx(0);
      setLessonFinished(false);
    }
  }, [filteredLessons, lessonId]);

  const currentStep = currentLesson.steps[stepIdx];

  const highlightedNotes = useMemo(() => {
    if (lessonFinished || !currentStep) return new Set<number>();
    return new Set(currentStep.notes);
  }, [currentStep, lessonFinished]);

  const handlePlayDemo = () => {
    if (!currentStep) return;
    pianoEngine.unlock();
    pianoEngine.playChord(currentStep.notes, 750, 0.8);
  };

  const selectLesson = (lesson: LearnLesson) => {
    setLessonId(lesson.id);
    setStepIdx(0);
    setLessonFinished(false);
    recentChordHitsRef.current.clear();
    advancingRef.current = false;

    // Auto-frame keyboard around C3-B5 if needed
    const minNote = Math.min(...lesson.steps.flatMap((s) => s.notes));
    if (minNote < settings.octaveStart) {
      onUpdateSettings({ octaveStart: 48 });
    }
  };

  const handleLessonNoteOn = (midi: number, velocity?: number) => {
    onNoteOn(midi, velocity);
    if (lessonFinished || !currentStep || advancingRef.current) return;

    const targetNotes = currentStep.notes;

    if (currentLesson.mode === 'sequence') {
      if (targetNotes.includes(midi)) {
        advanceStep(targetNotes);
      }
    } else {
      // Chord mode: check if held simultaneously OR tapped within 1.4s
      const now = Date.now();
      recentChordHitsRef.current.set(midi, now);
      const allMatched = targetNotes.every((n) => {
        if (activeNotes.has(n) || n === midi) return true;
        const ts = recentChordHitsRef.current.get(n);
        return ts !== undefined && now - ts < 1400;
      });
      if (allMatched) {
        recentChordHitsRef.current.clear();
        advanceStep(targetNotes);
      }
    }
  };

  const advanceStep = (matchedNotes: number[]) => {
    advancingRef.current = true;
    setSuccessFlash(new Set(matchedNotes));

    window.setTimeout(() => {
      setSuccessFlash(new Set());
      advancingRef.current = false;

      if (stepIdx + 1 >= currentLesson.steps.length) {
        setLessonFinished(true);
        const nextCompleted = markLessonCompleted(currentLesson.id);
        setCompletedLessons(nextCompleted);
        pianoEngine.playSfx('levelUp');
      } else {
        setStepIdx((prev) => prev + 1);
      }
    }, 280);
  };

  return (
    <div className="flex flex-col gap-4">
      {/* Category Selector */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-800 bg-[#0F1420] p-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {CATEGORIES.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setCategory(cat.id)}
              className={`min-h-[40px] rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                category === cat.id
                  ? 'bg-sky-500 text-slate-950'
                  : 'bg-[#07090F] text-slate-300 border border-slate-800 hover:border-slate-700'
              }`}
            >
              {cat.label}
            </button>
          ))}
        </div>

        <span className="font-mono text-xs text-slate-400 tabular-nums">
          Completed: {completedLessons.length} / {LEARN_LESSONS.length}
        </span>
      </div>

      {/* Lessons List + Active Prompt Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        <div className="lg:col-span-4 flex flex-col gap-2">
          {filteredLessons.map((lesson) => {
            const isSelected = lesson.id === currentLesson.id;
            const isDone = completedLessons.includes(lesson.id);
            return (
              <button
                key={lesson.id}
                type="button"
                onClick={() => selectLesson(lesson)}
                className={`text-left rounded-xl border p-3.5 transition-colors ${
                  isSelected
                    ? 'border-amber-400/70 bg-amber-500/10'
                    : 'border-slate-800 bg-[#0F1420] hover:border-slate-700'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-display text-sm font-bold text-white">
                    {lesson.title}
                  </span>
                  {isDone && (
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
                  )}
                </div>
                <p className="mt-1 text-xs text-slate-400">{lesson.subtitle}</p>
              </button>
            );
          })}
        </div>

        {/* Active Guided Instruction Card */}
        <div className="lg:col-span-8 flex flex-col justify-between rounded-xl border border-slate-800 bg-[#0F1420] p-5">
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-medium text-amber-300">
                {currentLesson.title} · Step {Math.min(stepIdx + 1, currentLesson.steps.length)} of{' '}
                {currentLesson.steps.length}
              </span>
              <button
                type="button"
                onClick={() => {
                  setStepIdx(0);
                  setLessonFinished(false);
                }}
                className="flex items-center gap-1 text-xs text-slate-400 hover:text-white"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Restart</span>
              </button>
            </div>

            {!lessonFinished && currentStep ? (
              <div className="mt-4">
                <h2 className="font-display text-2xl sm:text-3xl font-bold text-white">
                  Play: <span className="text-amber-300">{currentStep.label}</span>
                </h2>
                <p className="mt-2 text-sm text-slate-300">
                  {currentStep.hint}
                </p>

                <div className="mt-4 flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={handlePlayDemo}
                    className="min-h-[42px] flex items-center gap-2 rounded-lg bg-purple-600 px-4 py-2 text-xs font-semibold text-white hover:bg-purple-500 transition-colors"
                  >
                    <Volume2 className="h-4 w-4" />
                    <span>Hear Example</span>
                  </button>

                  <span className="font-mono text-xs text-slate-400">
                    Keys highlighted in gold:{' '}
                    <strong className="text-amber-300">
                      {currentStep.notes
                        .map((n) => midiToNoteName(n, true))
                        .join(' + ')}
                    </strong>
                  </span>
                </div>
              </div>
            ) : (
              <div className="mt-4">
                <h2 className="font-display text-2xl font-bold text-emerald-300">
                  Lesson Complete
                </h2>
                <p className="mt-1 text-sm text-slate-300">
                  You mastered {currentLesson.title}. Try the next lesson or
                  practice freely!
                </p>
                <div className="mt-4 flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      const idx = LEARN_LESSONS.findIndex(
                        (l) => l.id === currentLesson.id
                      );
                      const next =
                        LEARN_LESSONS[(idx + 1) % LEARN_LESSONS.length];
                      setCategory(next.category);
                      selectLesson(next);
                    }}
                    className="min-h-[42px] flex items-center gap-1.5 rounded-lg bg-sky-500 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-sky-400"
                  >
                    <span>Next Lesson</span>
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Step Progress Bar */}
          <div className="mt-6 flex items-center gap-1.5">
            {currentLesson.steps.map((s, idx) => (
              <div
                key={`${s.label}-${idx}`}
                className={`h-2 flex-1 rounded-full transition-colors ${
                  lessonFinished || idx < stepIdx
                    ? 'bg-emerald-400'
                    : idx === stepIdx
                      ? 'bg-amber-400'
                      : 'bg-slate-800'
                }`}
              />
            ))}
          </div>
        </div>
      </div>

      {/* Guided Interactive Piano Keyboard (Always show note names in Learn Mode!) */}
      <PianoKeyboard
        octaveStart={48}
        visibleOctaves={2}
        activeNotes={activeNotes}
        highlightedNotes={highlightedNotes}
        successNotes={successFlash}
        showNoteNames={true}
        showKeyboardHints={settings.showKeyboardHints}
        onNoteOn={handleLessonNoteOn}
        onNoteOff={onNoteOff}
        heightClass="h-52 sm:h-60 md:h-68"
      />
    </div>
  );
};
