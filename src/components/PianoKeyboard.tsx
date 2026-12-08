import React, { useEffect, useMemo, useRef } from 'react';
import {
  isBlackKey,
  KEY_HINT_LABELS,
  KEYBOARD_NOTE_OFFSETS,
  midiToNoteName,
} from '../data/musicTheory';

interface PianoKeyboardProps {
  octaveStart: number; // e.g. 48 (C3) or 60 (C4)
  visibleOctaves: number; // 1 to 4
  activeNotes: Set<number>;
  highlightedNotes?: Set<number>;
  successNotes?: Set<number>;
  showNoteNames?: boolean;
  showKeyboardHints?: boolean;
  enableComputerKeyboard?: boolean;
  onNoteOn: (midi: number, velocity?: number) => void;
  onNoteOff: (midi: number) => void;
  onSustainToggle?: (down: boolean) => void;
  heightClass?: string;
}

export const PianoKeyboard: React.FC<PianoKeyboardProps> = ({
  octaveStart,
  visibleOctaves,
  activeNotes,
  highlightedNotes,
  successNotes,
  showNoteNames = true,
  showKeyboardHints = false,
  enableComputerKeyboard = true,
  onNoteOn,
  onNoteOff,
  onSustainToggle,
  heightClass = 'h-48 sm:h-56 md:h-64',
}) => {
  // Track active pointerId -> midiNote for true multitouch & smooth glissando
  const pointerNotesRef = useRef<Map<number, number>>(new Map());
  const keyboardPressedRef = useRef<Map<string, number>>(new Map());

  const callbacksRef = useRef({ onNoteOn, onNoteOff, onSustainToggle });
  callbacksRef.current = { onNoteOn, onNoteOff, onSustainToggle };

  // Build keys array (include top C of final octave for natural piano framing)
  const keys = useMemo(() => {
    const totalSemitones = visibleOctaves * 12 + 1;
    const whiteKeys: { midi: number; index: number }[] = [];
    const blackKeys: { midi: number; leftPercent: number }[] = [];

    for (let i = 0; i < totalSemitones; i++) {
      const midi = octaveStart + i;
      if (!isBlackKey(midi)) {
        whiteKeys.push({ midi, index: whiteKeys.length });
      }
    }

    const totalWhite = whiteKeys.length;
    const whiteWidthPct = 100 / totalWhite;

    let whiteIdx = 0;
    for (let i = 0; i < totalSemitones; i++) {
      const midi = octaveStart + i;
      if (!isBlackKey(midi)) {
        whiteIdx++;
      } else {
        // Position black key centered on border between previous and next white key
        const leftPercent = whiteIdx * whiteWidthPct - whiteWidthPct * 0.31;
        blackKeys.push({ midi, leftPercent });
      }
    }

    return {
      whiteKeys,
      blackKeys,
      whiteWidthPct,
      blackWidthPct: whiteWidthPct * 0.62,
    };
  }, [octaveStart, visibleOctaves]);

  // Global pointerup / pointercancel guard so no touch note ever gets stuck
  useEffect(() => {
    const releasePointer = (e: PointerEvent) => {
      const prevMidi = pointerNotesRef.current.get(e.pointerId);
      if (prevMidi !== undefined) {
        pointerNotesRef.current.delete(e.pointerId);
        // Only release if no other pointer is holding this same midi note
        const stillHeld = Array.from(pointerNotesRef.current.values()).includes(
          prevMidi
        );
        if (!stillHeld) {
          callbacksRef.current.onNoteOff(prevMidi);
        }
      }
    };

    window.addEventListener('pointerup', releasePointer);
    window.addEventListener('pointercancel', releasePointer);
    return () => {
      window.removeEventListener('pointerup', releasePointer);
      window.removeEventListener('pointercancel', releasePointer);
    };
  }, []);

  // Computer QWERTY keyboard support
  useEffect(() => {
    if (!enableComputerKeyboard) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.repeat) return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT')
      ) {
        return;
      }

      if (e.code === 'Space') {
        e.preventDefault();
        callbacksRef.current.onSustainToggle?.(true);
        return;
      }

      const key = e.key.toLowerCase();
      const offset = KEYBOARD_NOTE_OFFSETS[key];
      if (offset !== undefined) {
        const midi = octaveStart + offset;
        if (!keyboardPressedRef.current.has(key)) {
          keyboardPressedRef.current.set(key, midi);
          callbacksRef.current.onNoteOn(midi, 0.88);
        }
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space') {
        callbacksRef.current.onSustainToggle?.(false);
        return;
      }

      const key = e.key.toLowerCase();
      const midi = keyboardPressedRef.current.get(key);
      if (midi !== undefined) {
        keyboardPressedRef.current.delete(key);
        callbacksRef.current.onNoteOff(midi);
      }
    };

    const handleBlur = () => {
      keyboardPressedRef.current.forEach((midi) => {
        callbacksRef.current.onNoteOff(midi);
      });
      keyboardPressedRef.current.clear();
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    window.addEventListener('blur', handleBlur);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      window.removeEventListener('blur', handleBlur);
    };
  }, [enableComputerKeyboard, octaveStart]);

  const getMidiFromPoint = (x: number, y: number): number | null => {
    const el = document.elementFromPoint(x, y) as HTMLElement | null;
    if (!el) return null;
    const keyEl = el.closest('[data-midi]') as HTMLElement | null;
    if (!keyEl) return null;
    const val = Number(keyEl.dataset.midi);
    return Number.isFinite(val) ? val : null;
  };

  const handleSurfacePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    const midi = getMidiFromPoint(e.clientX, e.clientY);
    if (midi === null) return;
    pointerNotesRef.current.set(e.pointerId, midi);
    onNoteOn(midi, 0.9);
  };

  const handleSurfacePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!pointerNotesRef.current.has(e.pointerId)) return;
    const nextMidi = getMidiFromPoint(e.clientX, e.clientY);
    const prevMidi = pointerNotesRef.current.get(e.pointerId);

    if (nextMidi !== prevMidi) {
      if (prevMidi !== undefined) {
        pointerNotesRef.current.delete(e.pointerId);
        const stillHeld = Array.from(pointerNotesRef.current.values()).includes(
          prevMidi
        );
        if (!stillHeld) {
          onNoteOff(prevMidi);
        }
      }
      if (nextMidi !== null) {
        pointerNotesRef.current.set(e.pointerId, nextMidi);
        onNoteOn(nextMidi, 0.86);
      }
    }
  };

  return (
    <div className="w-full rounded-2xl border border-slate-800/90 bg-[#0B0F1A] p-2 sm:p-3 shadow-2xl">
      {/* Felt rail above keys */}
      <div className="mb-1 h-1.5 w-full rounded-full bg-gradient-to-r from-sky-500/40 via-purple-500/40 to-amber-500/40" />

      <div
        onPointerDown={handleSurfacePointerDown}
        onPointerMove={handleSurfacePointerMove}
        className={`piano-surface relative w-full ${heightClass} overflow-hidden rounded-b-xl bg-slate-950`}
        role="application"
        aria-label="Interactive Piano Keyboard"
      >
        {/* White Keys */}
        <div className="flex h-full w-full gap-[2px]">
          {keys.whiteKeys.map(({ midi }) => {
            const isActive = activeNotes.has(midi);
            const isGuide = highlightedNotes?.has(midi) ?? false;
            const isSuccess = successNotes?.has(midi) ?? false;
            const offset = midi - octaveStart;
            const keyHint = showKeyboardHints ? KEY_HINT_LABELS[offset] : undefined;
            const noteLabel = midiToNoteName(midi, true);
            const isC = midi % 12 === 0;

            return (
              <div
                key={midi}
                data-midi={midi}
                className={`relative flex flex-1 flex-col items-center justify-end pb-2 sm:pb-3 rounded-b-lg border-x border-b transition-transform duration-75 ${
                  isActive
                    ? 'translate-y-[2px] border-sky-400 bg-gradient-to-b from-sky-100 via-sky-200 to-sky-300 shadow-[inset_0_2px_10px_rgba(14,165,233,0.45),0_0_18px_rgba(56,189,248,0.45)]'
                    : isSuccess
                      ? 'border-emerald-400 bg-gradient-to-b from-emerald-50 to-emerald-200'
                      : isGuide
                        ? 'border-amber-400 bg-gradient-to-b from-amber-50 via-amber-100 to-amber-200 shadow-[inset_0_-6px_14px_rgba(245,158,11,0.35)]'
                        : 'border-slate-300/80 bg-gradient-to-b from-white via-slate-50 to-slate-200 shadow-[inset_0_-4px_6px_rgba(15,23,42,0.12)] hover:from-white hover:to-slate-100'
                }`}
              >
                {isGuide && !isActive && (
                  <span className="mb-auto mt-3 h-2 w-2 rounded-full bg-amber-500" />
                )}

                {keyHint && (
                  <span
                    className={`mb-1 hidden sm:inline-block font-mono text-[10px] font-semibold ${
                      isActive ? 'text-sky-900' : 'text-slate-400'
                    }`}
                  >
                    {keyHint}
                  </span>
                )}

                {showNoteNames && (
                  <span
                    className={`pointer-events-none select-none font-display text-[11px] sm:text-xs font-bold ${
                      isActive
                        ? 'text-sky-950'
                        : isGuide
                          ? 'text-amber-900'
                          : isC
                            ? 'text-purple-700'
                            : 'text-slate-600'
                    }`}
                  >
                    {noteLabel}
                  </span>
                )}
              </div>
            );
          })}
        </div>

        {/* Black Keys */}
        {keys.blackKeys.map(({ midi, leftPercent }) => {
          const isActive = activeNotes.has(midi);
          const isGuide = highlightedNotes?.has(midi) ?? false;
          const isSuccess = successNotes?.has(midi) ?? false;
          const offset = midi - octaveStart;
          const keyHint = showKeyboardHints ? KEY_HINT_LABELS[offset] : undefined;
          const noteShort = midiToNoteName(midi, false);

          return (
            <div
              key={midi}
              data-midi={midi}
              style={{
                left: `${leftPercent}%`,
                width: `${keys.blackWidthPct}%`,
              }}
              className={`absolute top-0 z-20 flex h-[60%] flex-col items-center justify-end pb-2 rounded-b-md border transition-transform duration-75 ${
                isActive
                  ? 'translate-y-[2px] border-sky-400 bg-gradient-to-b from-slate-800 via-sky-700 to-sky-500 shadow-[0_0_16px_rgba(56,189,248,0.65)]'
                  : isSuccess
                    ? 'border-emerald-400 bg-gradient-to-b from-emerald-800 to-emerald-600'
                    : isGuide
                      ? 'border-amber-400 bg-gradient-to-b from-amber-700 via-amber-600 to-amber-500 shadow-[0_0_14px_rgba(245,158,11,0.55)]'
                      : 'border-slate-700/90 bg-gradient-to-b from-slate-900 via-[#0E1320] to-slate-950 shadow-[0_5px_10px_rgba(0,0,0,0.65),inset_0_-2px_2px_rgba(255,255,255,0.08)]'
              }`}
            >
              {keyHint && (
                <span className="mb-1 hidden sm:inline-block font-mono text-[9px] font-semibold text-slate-400">
                  {keyHint}
                </span>
              )}
              {showNoteNames && (
                <span
                  className={`pointer-events-none select-none text-[9px] sm:text-[10px] font-semibold ${
                    isActive || isGuide ? 'text-white' : 'text-slate-400'
                  }`}
                >
                  {noteShort}
                </span>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
