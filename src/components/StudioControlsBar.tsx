import React, { useRef } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Disc,
  Minus,
  Plus,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { midiToNoteName } from '../data/musicTheory';
import { AppSettings, InstrumentPreset } from '../types/music';

interface StudioControlsBarProps {
  settings: AppSettings;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  sustain: boolean;
  onToggleSustain: () => void;
  metronomeActive: boolean;
  metronomeBeat: number;
  onToggleMetronome: () => void;
  midiDeviceCount?: number;
  compact?: boolean;
}

const PRESETS: { id: InstrumentPreset; label: string }[] = [
  { id: 'grand', label: 'Concert Grand' },
  { id: 'rhodes', label: 'Electric Rhodes' },
  { id: 'organ', label: 'Gospel Organ' },
  { id: 'synth', label: 'Warm Pad' },
];

export const StudioControlsBar: React.FC<StudioControlsBarProps> = ({
  settings,
  onUpdateSettings,
  sustain,
  onToggleSustain,
  metronomeActive,
  metronomeBeat,
  onToggleMetronome,
  midiDeviceCount = 0,
  compact = false,
}) => {
  const tapTimesRef = useRef<number[]>([]);

  const handleTapTempo = () => {
    const now = performance.now();
    const recent = tapTimesRef.current.filter((t) => now - t < 2500);
    recent.push(now);
    tapTimesRef.current = recent.slice(-5);

    if (recent.length >= 2) {
      let sum = 0;
      for (let i = 1; i < recent.length; i++) {
        sum += recent[i] - recent[i - 1];
      }
      const avgMs = sum / (recent.length - 1);
      const bpm = Math.round(Math.max(40, Math.min(240, 60000 / avgMs)));
      onUpdateSettings({ bpm });
    }
  };

  const rangeLabel = `${midiToNoteName(settings.octaveStart)} – ${midiToNoteName(
    settings.octaveStart + settings.visibleOctaves * 12
  )}`;

  return (
    <div className="w-full rounded-xl border border-slate-800/80 bg-[#0F1420]/95 p-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        {/* Voice & Sustain & Volume */}
        <div className="flex flex-wrap items-center gap-2.5">
          {!compact && (
            <div className="flex items-center gap-1 rounded-lg bg-[#07090F] p-1 border border-slate-800">
              {PRESETS.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => onUpdateSettings({ preset: p.id })}
                  className={`whitespace-nowrap shrink-0 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors ${
                    settings.preset === p.id
                      ? 'bg-sky-500/20 text-sky-300 border border-sky-500/40'
                      : 'text-slate-400 hover:text-slate-200 border border-transparent'
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>
          )}

          {/* Sustain Pedal */}
          <button
            type="button"
            onClick={onToggleSustain}
            aria-pressed={sustain}
            className={`min-h-[40px] whitespace-nowrap shrink-0 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-all ${
              sustain
                ? 'border-amber-400/70 bg-amber-500/20 text-amber-300 shadow-[0_0_12px_rgba(245,158,11,0.25)]'
                : 'border-slate-700/80 bg-slate-900 text-slate-300 hover:border-slate-600'
            }`}
          >
            Sustain {sustain ? 'ON' : 'OFF'}
          </button>

          {/* Volume Control */}
          <div className="flex items-center gap-2 rounded-lg border border-slate-800 bg-[#07090F] px-2.5 py-1.5 min-h-[40px]">
            <button
              type="button"
              onClick={() =>
                onUpdateSettings({ volume: settings.volume > 0 ? 0 : 0.85 })
              }
              aria-label={settings.volume === 0 ? 'Unmute' : 'Mute'}
              className="text-slate-300 hover:text-sky-400 transition-colors"
            >
              {settings.volume === 0 ? (
                <VolumeX className="h-4 w-4 text-rose-400" />
              ) : (
                <Volume2 className="h-4 w-4 text-sky-400" />
              )}
            </button>
            <input
              type="range"
              min={0}
              max={100}
              value={Math.round(settings.volume * 100)}
              onChange={(e) =>
                onUpdateSettings({ volume: Number(e.target.value) / 100 })
              }
              aria-label="Master Volume"
              className="w-20 sm:w-24 accent-sky-400 cursor-pointer"
            />
            <span className="font-mono text-xs text-slate-400 w-8 text-right tabular-nums">
              {Math.round(settings.volume * 100)}%
            </span>
          </div>
        </div>

        {/* Octave, Transpose & Metronome */}
        <div className="flex flex-wrap items-center gap-2.5">
          {/* Octave Shift */}
          <div className="flex items-center gap-1 rounded-lg border border-slate-800 bg-[#07090F] p-1 min-h-[40px]">
            <button
              type="button"
              onClick={() =>
                onUpdateSettings({
                  octaveStart: Math.max(24, settings.octaveStart - 12),
                })
              }
              disabled={settings.octaveStart <= 24}
              aria-label="Octave Down"
              className="flex h-8 w-8 items-center justify-center rounded-md text-slate-300 hover:bg-slate-800 disabled:opacity-35"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <span className="px-1.5 font-mono text-xs font-medium text-slate-200 whitespace-nowrap tabular-nums">
              {rangeLabel}
            </span>
            <button
              type="button"
              onClick={() =>
                onUpdateSettings({
                  octaveStart: Math.min(72, settings.octaveStart + 12),
                })
              }
              disabled={settings.octaveStart >= 72}
              aria-label="Octave Up"
              className="flex h-8 w-8 items-center justify-center rounded-md text-slate-300 hover:bg-slate-800 disabled:opacity-35"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>

          {/* Visible Octaves */}
          <div className="flex items-center gap-1 rounded-lg border border-slate-800 bg-[#07090F] p-1 min-h-[40px]">
            {[1, 2, 3].map((oct) => (
              <button
                key={oct}
                type="button"
                onClick={() => onUpdateSettings({ visibleOctaves: oct })}
                className={`h-8 px-2 rounded-md font-mono text-xs font-medium transition-colors ${
                  settings.visibleOctaves === oct
                    ? 'bg-purple-500/25 text-purple-200 border border-purple-500/40'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {oct} Oct
              </button>
            ))}
          </div>

          {/* Transpose */}
          <div className="flex items-center gap-1 rounded-lg border border-slate-800 bg-[#07090F] px-2 py-1 min-h-[40px]">
            <span className="text-xs text-slate-400 mr-1">Trans</span>
            <button
              type="button"
              onClick={() =>
                onUpdateSettings({
                  transpose: Math.max(-12, settings.transpose - 1),
                })
              }
              aria-label="Transpose Down"
              className="flex h-7 w-7 items-center justify-center rounded text-slate-300 hover:bg-slate-800"
            >
              <Minus className="h-3.5 w-3.5" />
            </button>
            <span className="font-mono text-xs font-semibold text-amber-300 w-7 text-center tabular-nums">
              {settings.transpose > 0
                ? `+${settings.transpose}`
                : settings.transpose}
            </span>
            <button
              type="button"
              onClick={() =>
                onUpdateSettings({
                  transpose: Math.min(12, settings.transpose + 1),
                })
              }
              aria-label="Transpose Up"
              className="flex h-7 w-7 items-center justify-center rounded text-slate-300 hover:bg-slate-800"
            >
              <Plus className="h-3.5 w-3.5" />
            </button>
          </div>

          {/* Metronome */}
          {!compact && (
            <div className="flex items-center gap-2 rounded-lg border border-slate-800 bg-[#07090F] px-2.5 py-1 min-h-[40px]">
              <button
                type="button"
                onClick={onToggleMetronome}
                className={`flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-semibold transition-colors whitespace-nowrap ${
                  metronomeActive
                    ? 'bg-purple-500/25 text-purple-200 border border-purple-500/50'
                    : 'bg-slate-800/80 text-slate-300 hover:bg-slate-800'
                }`}
              >
                <Disc
                  className={`h-3.5 w-3.5 ${
                    metronomeActive ? 'text-amber-400' : 'text-slate-400'
                  }`}
                />
                <span>Metronome</span>
              </button>

              {metronomeActive && (
                <div className="flex items-center gap-1" aria-hidden="true">
                  {[0, 1, 2, 3].map((b) => (
                    <span
                      key={b}
                      className={`h-2 w-2 rounded-full transition-transform duration-75 ${
                        metronomeBeat === b
                          ? b === 0
                            ? 'scale-125 bg-amber-400'
                            : 'scale-110 bg-sky-400'
                          : 'bg-slate-700'
                      }`}
                    />
                  ))}
                </div>
              )}

              <input
                type="range"
                min={40}
                max={240}
                value={settings.bpm}
                onChange={(e) =>
                  onUpdateSettings({ bpm: Number(e.target.value) })
                }
                aria-label="Metronome BPM"
                className="w-16 sm:w-20 accent-purple-400 cursor-pointer"
              />
              <span className="font-mono text-xs text-slate-200 w-14 tabular-nums">
                {settings.bpm} BPM
              </span>
              <button
                type="button"
                onClick={handleTapTempo}
                className="rounded border border-slate-700 px-2 py-1 text-[11px] font-medium text-slate-300 hover:border-sky-500/50 hover:text-sky-300 whitespace-nowrap"
              >
                Tap
              </button>
            </div>
          )}

          {midiDeviceCount > 0 && (
            <span className="text-xs font-medium text-emerald-400 whitespace-nowrap">
              MIDI Ready ({midiDeviceCount})
            </span>
          )}
        </div>
      </div>
    </div>
  );
};
