import React, { useState } from 'react';
import { HardDrive, Keyboard, Sliders, Trash2, Usb } from 'lucide-react';
import { midiToNoteName } from '../data/musicTheory';
import { AppSettings, InstrumentPreset } from '../types/music';
import { PWAInstallButton } from './PWAInstallButton';

interface SettingsViewProps {
  settings: AppSettings;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  midiSupported: boolean;
  midiDevices: { id: string; name: string; manufacturer: string }[];
  onResetAllData: () => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  settings,
  onUpdateSettings,
  midiSupported,
  midiDevices,
  onResetAllData,
}) => {
  const [confirmReset, setConfirmReset] = useState(false);

  return (
    <div className="mx-auto max-w-4xl flex flex-col gap-5">
      <div className="rounded-xl border border-slate-800 bg-[#0F1420] p-5">
        <h2 className="font-display text-2xl font-bold text-white">
          Studio & App Settings
        </h2>
        <p className="mt-1 text-sm text-slate-400">
          All preferences, scores, and recordings are saved locally on your
          device for instant offline play.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Audio Engine Settings */}
        <div className="rounded-xl border border-slate-800 bg-[#0F1420] p-5 flex flex-col gap-4">
          <div className="flex items-center gap-2 border-b border-slate-800 pb-3">
            <Sliders className="h-4 w-4 text-sky-400" />
            <h3 className="font-display text-base font-bold text-white">
              Sound & Audio Engine
            </h3>
          </div>

          <label className="flex flex-col gap-1.5">
            <span className="text-xs font-medium text-slate-300">
              Default Instrument Sound
            </span>
            <select
              value={settings.preset}
              onChange={(e) =>
                onUpdateSettings({
                  preset: e.target.value as InstrumentPreset,
                })
              }
              className="min-h-[42px] rounded-lg border border-slate-700 bg-[#07090F] px-3 py-2 text-sm text-white"
            >
              <option value="grand">Concert Grand Piano</option>
              <option value="rhodes">Electric Rhodes Piano</option>
              <option value="organ">Gospel Drawbar Organ</option>
              <option value="synth">Warm Studio Pad</option>
            </select>
          </label>

          <label className="flex flex-col gap-1.5">
            <div className="flex justify-between text-xs">
              <span className="font-medium text-slate-300">Master Volume</span>
              <span className="font-mono text-sky-300 tabular-nums">
                {Math.round(settings.volume * 100)}%
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={100}
              value={Math.round(settings.volume * 100)}
              onChange={(e) =>
                onUpdateSettings({ volume: Number(e.target.value) / 100 })
              }
              className="accent-sky-400"
            />
          </label>

          <label className="flex flex-col gap-1.5">
            <div className="flex justify-between text-xs">
              <span className="font-medium text-slate-300">
                Studio Hall Reverb
              </span>
              <span className="font-mono text-purple-300 tabular-nums">
                {Math.round(settings.reverbAmount * 100)}%
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={100}
              value={Math.round(settings.reverbAmount * 100)}
              onChange={(e) =>
                onUpdateSettings({ reverbAmount: Number(e.target.value) / 100 })
              }
              className="accent-purple-400"
            />
          </label>

          <label className="flex items-center justify-between gap-3 pt-1 cursor-pointer">
            <span className="text-sm text-slate-200">
              Game & UI Sound Effects
            </span>
            <input
              type="checkbox"
              checked={settings.soundEffects}
              onChange={(e) =>
                onUpdateSettings({ soundEffects: e.target.checked })
              }
              className="h-5 w-5 accent-sky-500"
            />
          </label>
        </div>

        {/* Keyboard & Tuning */}
        <div className="rounded-xl border border-slate-800 bg-[#0F1420] p-5 flex flex-col gap-4">
          <div className="flex items-center gap-2 border-b border-slate-800 pb-3">
            <Keyboard className="h-4 w-4 text-amber-400" />
            <h3 className="font-display text-base font-bold text-white">
              Keyboard & Tuning
            </h3>
          </div>

          <label className="flex flex-col gap-1.5">
            <span className="text-xs font-medium text-slate-300">
              Visible Octaves
            </span>
            <select
              value={settings.visibleOctaves}
              onChange={(e) =>
                onUpdateSettings({ visibleOctaves: Number(e.target.value) })
              }
              className="min-h-[42px] rounded-lg border border-slate-700 bg-[#07090F] px-3 py-2 text-sm text-white"
            >
              <option value={1}>1 Octave (Large Mobile Keys)</option>
              <option value={2}>2 Octaves (Balanced)</option>
              <option value={3}>3 Octaves (Wide Studio)</option>
            </select>
          </label>

          <label className="flex flex-col gap-1.5">
            <span className="text-xs font-medium text-slate-300">
              Starting Octave ({midiToNoteName(settings.octaveStart)})
            </span>
            <select
              value={settings.octaveStart}
              onChange={(e) =>
                onUpdateSettings({ octaveStart: Number(e.target.value) })
              }
              className="min-h-[42px] rounded-lg border border-slate-700 bg-[#07090F] px-3 py-2 text-sm text-white"
            >
              {[24, 36, 48, 60, 72].map((m) => (
                <option key={m} value={m}>
                  {midiToNoteName(m)}
                </option>
              ))}
            </select>
          </label>

          <label className="flex flex-col gap-1.5">
            <div className="flex justify-between text-xs">
              <span className="font-medium text-slate-300">
                Metronome Tempo (40–240 BPM)
              </span>
              <span className="font-mono text-amber-300 tabular-nums">
                {settings.bpm} BPM
              </span>
            </div>
            <input
              type="range"
              min={40}
              max={240}
              value={settings.bpm}
              onChange={(e) =>
                onUpdateSettings({ bpm: Number(e.target.value) })
              }
              className="accent-amber-400"
            />
          </label>

          <label className="flex items-center justify-between gap-3 cursor-pointer">
            <span className="text-sm text-slate-200">
              Show Note Names (C, D, E...)
            </span>
            <input
              type="checkbox"
              checked={settings.showNoteNames}
              onChange={(e) =>
                onUpdateSettings({ showNoteNames: e.target.checked })
              }
              className="h-5 w-5 accent-sky-500"
            />
          </label>

          <label className="flex items-center justify-between gap-3 cursor-pointer">
            <span className="text-sm text-slate-200">
              Show Computer Key Shortcuts
            </span>
            <input
              type="checkbox"
              checked={settings.showKeyboardHints}
              onChange={(e) =>
                onUpdateSettings({ showKeyboardHints: e.target.checked })
              }
              className="h-5 w-5 accent-sky-500"
            />
          </label>
        </div>

        {/* Hardware MIDI Status */}
        <div className="rounded-xl border border-slate-800 bg-[#0F1420] p-5 flex flex-col gap-3">
          <div className="flex items-center gap-2 border-b border-slate-800 pb-3">
            <Usb className="h-4 w-4 text-purple-400" />
            <h3 className="font-display text-base font-bold text-white">
              MIDI Keyboard Input
            </h3>
          </div>

          {!midiSupported ? (
            <p className="text-xs text-slate-400 leading-relaxed">
              Web MIDI is not supported in this browser. Use Chrome, Edge, or
              Android Chrome with a USB-OTG MIDI cable to connect a hardware
              keyboard.
            </p>
          ) : midiDevices.length === 0 ? (
            <p className="text-xs text-slate-400 leading-relaxed">
              Web MIDI is active. Connect any USB or Bluetooth MIDI keyboard to
              play notes and sustain pedal directly.
            </p>
          ) : (
            <ul className="space-y-2">
              {midiDevices.map((dev) => (
                <li
                  key={dev.id}
                  className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-200"
                >
                  Connected: <strong>{dev.name}</strong> ({dev.manufacturer})
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Offline PWA & Local Data Management */}
        <div className="rounded-xl border border-slate-800 bg-[#0F1420] p-5 flex flex-col justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 border-b border-slate-800 pb-3 mb-3">
              <HardDrive className="h-4 w-4 text-sky-400" />
              <h3 className="font-display text-base font-bold text-white">
                Offline App & Local Storage
              </h3>
            </div>
            <PWAInstallButton variant="card" />
          </div>

          <div className="pt-2 border-t border-slate-800">
            {!confirmReset ? (
              <button
                type="button"
                onClick={() => setConfirmReset(true)}
                className="min-h-[42px] flex items-center gap-2 rounded-lg border border-rose-500/40 px-4 py-2 text-xs font-semibold text-rose-300 hover:bg-rose-500/15"
              >
                <Trash2 className="h-4 w-4" />
                <span>Reset Saved Scores & Recordings</span>
              </button>
            ) : (
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs text-rose-300">
                  Erase all local scores, recordings, and settings?
                </span>
                <button
                  type="button"
                  onClick={() => {
                    onResetAllData();
                    setConfirmReset(false);
                  }}
                  className="rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-bold text-white"
                >
                  Confirm Reset
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmReset(false)}
                  className="rounded-lg border border-slate-700 px-3 py-1.5 text-xs text-slate-300"
                >
                  Cancel
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
