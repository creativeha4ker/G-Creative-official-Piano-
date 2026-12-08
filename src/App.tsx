import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import { pianoEngine } from './audio/pianoEngine';
import { AboutView } from './components/AboutView';
import { ChallengeMode } from './components/ChallengeMode';
import { FreePianoMode } from './components/FreePianoMode';
import { LearnPianoMode } from './components/LearnPianoMode';
import { MainMenu } from './components/MainMenu';
import {
  OfflineIndicator,
  PWAInstallButton,
} from './components/PWAInstallButton';
import { RecordingsView } from './components/RecordingsView';
import { SettingsView } from './components/SettingsView';
import { TileGameMode } from './components/TileGameMode';
import { LEARN_LESSONS } from './data/musicTheory';
import { useMidiInput } from './hooks/useMidiInput';
import {
  AppSection,
  AppSettings,
  NoteEvent,
  PianoRecording,
} from './types/music';
import {
  clearAllLocalData,
  DEFAULT_SETTINGS,
  loadCompletedLessons,
  loadRecordings,
  loadSettings,
  saveRecordings,
  saveSettings,
} from './utils/storage';

const SECTION_LABELS: Record<AppSection, string> = {
  menu: 'Main Menu',
  'tile-game': 'Tile Game',
  'free-piano': 'Free Piano',
  learn: 'Learn Piano',
  challenge: 'Challenge',
  recordings: 'My Recordings',
  settings: 'Settings',
  about: 'About G-Creative',
};

export default function App() {
  const [section, setSection] = useState<AppSection>('menu');
  const [settings, setSettings] = useState<AppSettings>(() => loadSettings());
  const [recordings, setRecordings] = useState<PianoRecording[]>(() =>
    loadRecordings()
  );
  const [activeNotes, setActiveNotes] = useState<Set<number>>(new Set());
  const [sustain, setSustain] = useState(false);

  // Metronome state
  const [metronomeActive, setMetronomeActive] = useState(false);
  const [metronomeBeat, setMetronomeBeat] = useState(0);

  // Recording session state
  const [isRecording, setIsRecording] = useState(false);
  const [recordingDurationMs, setRecordingDurationMs] = useState(0);
  const [recordedEvents, setRecordedEvents] = useState<NoteEvent[]>([]);
  const recordingStartRef = useRef<number>(0);
  const recordingEventsRef = useRef<NoteEvent[]>([]);
  const recordingTimerRef = useRef<number | null>(null);
  const isRecordingRef = useRef(false);
  isRecordingRef.current = isRecording;

  const transposeRef = useRef(settings.transpose);
  transposeRef.current = settings.transpose;

  // Sync audio engine settings
  useEffect(() => {
    pianoEngine.setVolume(settings.volume);
    pianoEngine.setPreset(settings.preset);
    pianoEngine.setReverb(settings.reverbAmount);
    pianoEngine.setSfxEnabled(settings.soundEffects);
  }, [
    settings.volume,
    settings.preset,
    settings.reverbAmount,
    settings.soundEffects,
  ]);

  // Update metronome BPM live when active
  useEffect(() => {
    if (metronomeActive) {
      pianoEngine.updateMetronomeBpm(settings.bpm);
    }
  }, [settings.bpm, metronomeActive]);

  const handleUpdateSettings = useCallback((patch: Partial<AppSettings>) => {
    setSettings((prev) => {
      const next = { ...prev, ...patch };
      saveSettings(next);
      return next;
    });
  }, []);

  const handleNoteOn = useCallback((midi: number, velocity = 0.85) => {
    const soundedMidi = Math.max(21, Math.min(108, midi + transposeRef.current));
    pianoEngine.noteOn(soundedMidi, velocity);
    setActiveNotes((prev) => {
      if (prev.has(midi)) return prev;
      const next = new Set(prev);
      next.add(midi);
      return next;
    });

    if (isRecordingRef.current) {
      const ev: NoteEvent = {
        type: 'noteOn',
        midi: soundedMidi,
        velocity,
        timeMs: performance.now() - recordingStartRef.current,
      };
      recordingEventsRef.current.push(ev);
      setRecordedEvents([...recordingEventsRef.current]);
    }
  }, []);

  const handleNoteOff = useCallback((midi: number) => {
    const soundedMidi = Math.max(21, Math.min(108, midi + transposeRef.current));
    pianoEngine.noteOff(soundedMidi);
    setActiveNotes((prev) => {
      if (!prev.has(midi)) return prev;
      const next = new Set(prev);
      next.delete(midi);
      return next;
    });

    if (isRecordingRef.current) {
      const ev: NoteEvent = {
        type: 'noteOff',
        midi: soundedMidi,
        timeMs: performance.now() - recordingStartRef.current,
      };
      recordingEventsRef.current.push(ev);
      setRecordedEvents([...recordingEventsRef.current]);
    }
  }, []);

  const handleToggleSustain = useCallback(() => {
    setSustain((prev) => {
      const next = !prev;
      pianoEngine.setSustain(next);
      if (isRecordingRef.current) {
        recordingEventsRef.current.push({
          type: 'sustain',
          sustain: next,
          timeMs: performance.now() - recordingStartRef.current,
        });
      }
      return next;
    });
  }, []);

  const handleToggleMetronome = useCallback(() => {
    setMetronomeActive((prev) => {
      if (prev) {
        pianoEngine.stopMetronome();
        return false;
      }
      pianoEngine.startMetronome(settings.bpm, (beat) => {
        setMetronomeBeat(beat);
      });
      return true;
    });
  }, [settings.bpm]);

  // Global MIDI keyboard listener
  const midiState = useMidiInput({
    enabled: true,
    onNoteOn: handleNoteOn,
    onNoteOff: handleNoteOff,
    onSustainChange: (down) => {
      setSustain(down);
      pianoEngine.setSustain(down);
    },
  });

  const startRecording = () => {
    pianoEngine.unlock();
    recordingStartRef.current = performance.now();
    recordingEventsRef.current = [];
    setRecordedEvents([]);
    setRecordingDurationMs(0);
    setIsRecording(true);

    if (recordingTimerRef.current !== null) {
      window.clearInterval(recordingTimerRef.current);
    }
    recordingTimerRef.current = window.setInterval(() => {
      setRecordingDurationMs(performance.now() - recordingStartRef.current);
    }, 100);
  };

  const stopRecording = () => {
    setIsRecording(false);
    if (recordingTimerRef.current !== null) {
      window.clearInterval(recordingTimerRef.current);
      recordingTimerRef.current = null;
    }
    setRecordingDurationMs(performance.now() - recordingStartRef.current);
  };

  const saveCurrentRecording = (title: string) => {
    const events = recordingEventsRef.current;
    const noteCount = events.filter((e) => e.type === 'noteOn').length;
    const newRec: PianoRecording = {
      id: `rec_${Date.now()}`,
      title,
      createdAt: Date.now(),
      durationMs: Math.max(500, recordingDurationMs),
      noteCount,
      preset: settings.preset,
      transpose: settings.transpose,
      events,
    };
    const next = [newRec, ...recordings];
    setRecordings(next);
    saveRecordings(next);
    recordingEventsRef.current = [];
    setRecordedEvents([]);
  };

  const discardCurrentRecording = () => {
    recordingEventsRef.current = [];
    setRecordedEvents([]);
    setRecordingDurationMs(0);
  };

  const handleNavigate = (target: AppSection) => {
    pianoEngine.stopAllNotes();
    setActiveNotes(new Set());
    if (target !== 'free-piano' && metronomeActive) {
      pianoEngine.stopMetronome();
      setMetronomeActive(false);
    }
    setSection(target);
  };

  const handleDeleteRecording = (id: string) => {
    const next = recordings.filter((r) => r.id !== id);
    setRecordings(next);
    saveRecordings(next);
  };

  const handleRenameRecording = (id: string, title: string) => {
    const next = recordings.map((r) => (r.id === id ? { ...r, title } : r));
    setRecordings(next);
    saveRecordings(next);
  };

  const handleResetAllData = () => {
    clearAllLocalData();
    setSettings(DEFAULT_SETTINGS);
    setRecordings([]);
  };

  const completedLessonsCount = loadCompletedLessons().length;

  return (
    <div className="min-h-screen flex flex-col bg-[#07090F] text-slate-100">
      {/* 3-Zone Clean Top Navigation Bar */}
      <header className="sticky top-0 z-40 border-b border-slate-800/90 bg-[#07090F]/92 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-8 px-4 sm:px-6 py-3">
          {/* Zone 1: Brand Title */}
          <button
            type="button"
            onClick={() => handleNavigate('menu')}
            className="flex items-center gap-2.5 text-left whitespace-nowrap shrink-0"
          >
            <svg
              className="h-7 w-7 shrink-0"
              viewBox="0 0 64 64"
              fill="none"
              aria-hidden="true"
            >
              <rect width="64" height="64" rx="14" fill="#0F1420" />
              <rect x="13" y="18" width="9" height="28" rx="2" fill="#F8FAFC" />
              <rect x="24" y="18" width="9" height="28" rx="2" fill="#38BDF8" />
              <rect x="35" y="18" width="9" height="28" rx="2" fill="#F8FAFC" />
              <rect x="46" y="18" width="9" height="28" rx="2" fill="#F8FAFC" />
              <rect x="20" y="18" width="6" height="16" rx="1.5" fill="#07090F" />
              <rect x="31" y="18" width="6" height="16" rx="1.5" fill="#07090F" />
              <rect x="42" y="18" width="6" height="16" rx="1.5" fill="#07090F" />
            </svg>
            <span className="font-display text-base sm:text-lg font-extrabold tracking-tight text-white">
              G-Creative Piano Game
            </span>
          </button>

          {/* Zone 2: Concise Single-Line Navigation Links */}
          <nav
            aria-label="Primary Navigation"
            className="hidden lg:flex items-center gap-6 text-sm font-medium text-slate-400"
          >
            {(
              [
                ['menu', 'Main Menu'],
                ['tile-game', 'Play Game'],
                ['free-piano', 'Free Piano'],
                ['learn', 'Learn Piano'],
                ['challenge', 'Challenge'],
              ] as [AppSection, string][]
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => handleNavigate(id)}
                className={`whitespace-nowrap shrink-0 transition-colors ${
                  section === id
                    ? 'text-sky-300 font-semibold'
                    : 'hover:text-white'
                }`}
              >
                {label}
              </button>
            ))}
          </nav>

          {/* Zone 3: Primary Action + Install */}
          <div className="flex items-center gap-2.5 shrink-0">
            <PWAInstallButton variant="compact" />
            {section !== 'menu' ? (
              <button
                type="button"
                onClick={() => handleNavigate('menu')}
                className="min-h-[40px] flex items-center gap-1.5 rounded-lg border border-slate-700 bg-[#0F1420] px-3.5 py-2 text-xs font-semibold text-white hover:border-sky-400 transition-colors whitespace-nowrap shrink-0"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                <span>Menu</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => handleNavigate('recordings')}
                className="min-h-[40px] rounded-lg bg-purple-600 px-4 py-2 text-xs font-semibold text-white hover:bg-purple-500 transition-colors whitespace-nowrap shrink-0"
              >
                My Recordings
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Main Content Container */}
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 sm:px-6 py-5 sm:py-6">
        {section !== 'menu' && (
          <div className="mb-4 flex items-center justify-between gap-2 text-xs text-slate-400 lg:hidden">
            <span className="font-medium text-slate-200">
              {SECTION_LABELS[section]}
            </span>
            <button
              type="button"
              onClick={() => handleNavigate('settings')}
              className="text-sky-300 hover:underline"
            >
              Settings
            </button>
          </div>
        )}

        {section === 'menu' && (
          <MainMenu
            onNavigate={handleNavigate}
            activeNotes={activeNotes}
            onNoteOn={handleNoteOn}
            onNoteOff={handleNoteOff}
            recordingsCount={recordings.length}
            completedLessonsCount={completedLessonsCount}
            totalLessonsCount={LEARN_LESSONS.length}
          />
        )}

        {section === 'free-piano' && (
          <FreePianoMode
            settings={settings}
            onUpdateSettings={handleUpdateSettings}
            activeNotes={activeNotes}
            sustain={sustain}
            onToggleSustain={handleToggleSustain}
            metronomeActive={metronomeActive}
            metronomeBeat={metronomeBeat}
            onToggleMetronome={handleToggleMetronome}
            midiDeviceCount={midiState.devices.length}
            onNoteOn={handleNoteOn}
            onNoteOff={handleNoteOff}
            isRecording={isRecording}
            recordingDurationMs={recordingDurationMs}
            recordedEvents={recordedEvents}
            onStartRecording={startRecording}
            onStopRecording={stopRecording}
            onSaveRecording={saveCurrentRecording}
            onDiscardRecording={discardCurrentRecording}
          />
        )}

        {section === 'tile-game' && <TileGameMode />}

        {section === 'learn' && (
          <LearnPianoMode
            settings={settings}
            onUpdateSettings={handleUpdateSettings}
            activeNotes={activeNotes}
            onNoteOn={handleNoteOn}
            onNoteOff={handleNoteOff}
          />
        )}

        {section === 'challenge' && (
          <ChallengeMode
            settings={settings}
            activeNotes={activeNotes}
            onNoteOn={handleNoteOn}
            onNoteOff={handleNoteOff}
          />
        )}

        {section === 'recordings' && (
          <RecordingsView
            recordings={recordings}
            settings={settings}
            onDelete={handleDeleteRecording}
            onRename={handleRenameRecording}
            onGoFreePiano={() => handleNavigate('free-piano')}
          />
        )}

        {section === 'settings' && (
          <SettingsView
            settings={settings}
            onUpdateSettings={handleUpdateSettings}
            midiSupported={midiState.isSupported}
            midiDevices={midiState.devices}
            onResetAllData={handleResetAllData}
          />
        )}

        {section === 'about' && <AboutView onNavigate={handleNavigate} />}
      </main>

      {/* Clean Studio Footer */}
      <footer className="border-t border-slate-800/70 bg-[#07090F] px-4 sm:px-6 py-4">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 text-xs text-slate-500">
          <span>© {new Date().getFullYear()} G-Creative · G-Creative Piano Game</span>
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={() => handleNavigate('settings')}
              className="hover:text-slate-300 transition-colors"
            >
              Settings
            </button>
            <button
              type="button"
              onClick={() => handleNavigate('about')}
              className="hover:text-slate-300 transition-colors"
            >
              About G-Creative
            </button>
          </div>
        </div>
      </footer>

      <OfflineIndicator />
    </div>
  );
}
