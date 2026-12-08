import React, { useEffect, useRef, useState } from 'react';
import {
  Download,
  Edit3,
  Music,
  Play,
  Square,
  Trash2,
} from 'lucide-react';
import { pianoEngine } from '../audio/pianoEngine';
import { AppSettings, PianoRecording } from '../types/music';
import { downloadRecordingAsMidi } from '../utils/storage';
import { PianoKeyboard } from './PianoKeyboard';

interface RecordingsViewProps {
  recordings: PianoRecording[];
  settings: AppSettings;
  onDelete: (id: string) => void;
  onRename: (id: string, title: string) => void;
  onGoFreePiano: () => void;
}

export const RecordingsView: React.FC<RecordingsViewProps> = ({
  recordings,
  settings,
  onDelete,
  onRename,
  onGoFreePiano,
}) => {
  const [playingId, setPlayingId] = useState<string | null>(null);
  const [playbackActiveNotes, setPlaybackActiveNotes] = useState<Set<number>>(
    new Set()
  );
  const [playbackProgressMs, setPlaybackProgressMs] = useState(0);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');

  const timeoutsRef = useRef<number[]>([]);
  const progressTimerRef = useRef<number | null>(null);

  const stopPlayback = () => {
    timeoutsRef.current.forEach((id) => window.clearTimeout(id));
    timeoutsRef.current = [];
    if (progressTimerRef.current !== null) {
      window.clearInterval(progressTimerRef.current);
      progressTimerRef.current = null;
    }
    pianoEngine.stopAllNotes();
    setPlayingId(null);
    setPlaybackActiveNotes(new Set());
    setPlaybackProgressMs(0);
  };

  useEffect(() => {
    return () => {
      stopPlayback();
    };
  }, []);

  const playRecording = (rec: PianoRecording) => {
    stopPlayback();
    pianoEngine.unlock();
    pianoEngine.setPreset(rec.preset);

    setPlayingId(rec.id);
    setPlaybackProgressMs(0);

    const startTime = performance.now();
    progressTimerRef.current = window.setInterval(() => {
      setPlaybackProgressMs(performance.now() - startTime);
    }, 50);

    rec.events.forEach((ev) => {
      const t = window.setTimeout(() => {
        if (ev.type === 'noteOn' && ev.midi !== undefined) {
          pianoEngine.noteOn(ev.midi, ev.velocity ?? 0.85);
          setPlaybackActiveNotes((prev) => {
            const next = new Set(prev);
            next.add(ev.midi!);
            return next;
          });
        } else if (ev.type === 'noteOff' && ev.midi !== undefined) {
          pianoEngine.noteOff(ev.midi);
          setPlaybackActiveNotes((prev) => {
            const next = new Set(prev);
            next.delete(ev.midi!);
            return next;
          });
        } else if (ev.type === 'sustain') {
          pianoEngine.setSustain(!!ev.sustain);
        }
      }, ev.timeMs);
      timeoutsRef.current.push(t);
    });

    const endTimeout = window.setTimeout(() => {
      stopPlayback();
      pianoEngine.setPreset(settings.preset);
    }, rec.durationMs + 400);
    timeoutsRef.current.push(endTimeout);
  };

  const formatDuration = (ms: number) => {
    const s = Math.max(1, Math.round(ms / 1000));
    const m = Math.floor(s / 60);
    const rem = s % 60;
    return `${m}:${String(rem).padStart(2, '0')}`;
  };

  const playingRec = recordings.find((r) => r.id === playingId);

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-800 bg-[#0F1420] p-5">
        <div>
          <h2 className="font-display text-2xl font-bold text-white">
            My Recordings
          </h2>
          <p className="mt-1 text-sm text-slate-400">
            Listen back to your saved piano performances, watch live key
            playback, or export as Standard MIDI (.mid).
          </p>
        </div>

        <button
          type="button"
          onClick={onGoFreePiano}
          className="min-h-[42px] rounded-xl bg-sky-500 px-5 py-2 text-xs font-bold text-slate-950 hover:bg-sky-400 transition-colors whitespace-nowrap"
        >
          Record New Session
        </button>
      </div>

      {/* Live Playback Visualizer Keyboard */}
      {playingRec && (
        <div className="flex flex-col gap-3 rounded-xl border border-purple-500/40 bg-[#0F1420] p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <span className="text-xs font-medium text-purple-300">
                Now Playing
              </span>
              <h3 className="font-display text-lg font-bold text-white">
                {playingRec.title}
              </h3>
            </div>
            <div className="flex items-center gap-3">
              <span className="font-mono text-xs text-slate-300 tabular-nums">
                {formatDuration(playbackProgressMs)} /{' '}
                {formatDuration(playingRec.durationMs)}
              </span>
              <button
                type="button"
                onClick={stopPlayback}
                className="min-h-[38px] flex items-center gap-1.5 rounded-lg bg-rose-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-rose-500"
              >
                <Square className="h-3.5 w-3.5 fill-white" />
                <span>Stop</span>
              </button>
            </div>
          </div>

          <PianoKeyboard
            octaveStart={48}
            visibleOctaves={2}
            activeNotes={playbackActiveNotes}
            showNoteNames={settings.showNoteNames}
            enableComputerKeyboard={false}
            onNoteOn={(m, v) => pianoEngine.noteOn(m, v)}
            onNoteOff={(m) => pianoEngine.noteOff(m)}
            heightClass="h-40 sm:h-48"
          />
        </div>
      )}

      {recordings.length === 0 ? (
        <div className="rounded-2xl border border-slate-800 bg-[#0F1420] p-10 text-center">
          <Music className="mx-auto h-10 w-10 text-slate-600 mb-3" />
          <h3 className="font-display text-lg font-bold text-white">
            No Recordings Yet
          </h3>
          <p className="mt-1 text-sm text-slate-400">
            Open Free Piano and press Record Performance to capture your
            melodies and chord progressions locally.
          </p>
          <button
            type="button"
            onClick={onGoFreePiano}
            className="mt-5 min-h-[44px] rounded-xl bg-purple-600 px-6 py-2.5 text-sm font-semibold text-white hover:bg-purple-500"
          >
            Go to Free Piano
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {recordings.map((rec) => {
            const isThisPlaying = playingId === rec.id;
            const isEditing = editingId === rec.id;
            return (
              <div
                key={rec.id}
                className={`flex flex-col justify-between rounded-xl border p-4 transition-colors ${
                  isThisPlaying
                    ? 'border-purple-400 bg-purple-500/10'
                    : 'border-slate-800 bg-[#0F1420]'
                }`}
              >
                <div>
                  {isEditing ? (
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        onRename(rec.id, editTitle.trim() || rec.title);
                        setEditingId(null);
                      }}
                      className="flex gap-2"
                    >
                      <input
                        type="text"
                        value={editTitle}
                        onChange={(e) => setEditTitle(e.target.value)}
                        className="flex-1 rounded-lg border border-slate-700 bg-[#07090F] px-2.5 py-1.5 text-sm text-white"
                      />
                      <button
                        type="submit"
                        className="rounded-lg bg-sky-500 px-3 py-1.5 text-xs font-bold text-slate-950"
                      >
                        Save
                      </button>
                    </form>
                  ) : (
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="font-display text-base font-bold text-white">
                        {rec.title}
                      </h3>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingId(rec.id);
                          setEditTitle(rec.title);
                        }}
                        aria-label="Rename recording"
                        className="text-slate-400 hover:text-white p-1"
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  )}

                  <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs text-slate-400">
                    <span className="font-mono tabular-nums">
                      {formatDuration(rec.durationMs)}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">
                      {rec.noteCount} notes
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="capitalize">{rec.preset}</span>
                    <span aria-hidden="true">·</span>
                    <span>
                      {new Date(rec.createdAt).toLocaleDateString()}
                    </span>
                  </div>
                </div>

                <div className="mt-4 flex flex-wrap items-center gap-2">
                  {isThisPlaying ? (
                    <button
                      type="button"
                      onClick={stopPlayback}
                      className="min-h-[40px] flex-1 flex items-center justify-center gap-1.5 rounded-lg bg-rose-600 px-3 py-2 text-xs font-semibold text-white hover:bg-rose-500"
                    >
                      <Square className="h-3.5 w-3.5 fill-white" />
                      <span>Stop</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => playRecording(rec)}
                      className="min-h-[40px] flex-1 flex items-center justify-center gap-1.5 rounded-lg bg-sky-500 px-3 py-2 text-xs font-bold text-slate-950 hover:bg-sky-400"
                    >
                      <Play className="h-3.5 w-3.5 fill-slate-950" />
                      <span>Play</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => downloadRecordingAsMidi(rec)}
                    className="min-h-[40px] flex items-center gap-1.5 rounded-lg border border-slate-700 px-3 py-2 text-xs font-medium text-slate-200 hover:bg-slate-800"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>MIDI</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      if (isThisPlaying) stopPlayback();
                      onDelete(rec.id);
                    }}
                    aria-label="Delete recording"
                    className="min-h-[40px] flex items-center justify-center rounded-lg border border-rose-500/30 px-3 py-2 text-xs font-medium text-rose-300 hover:bg-rose-500/15"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
