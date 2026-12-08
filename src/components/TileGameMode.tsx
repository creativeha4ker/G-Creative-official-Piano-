import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Heart,
  Pause,
  Play,
  RotateCcw,
  Trophy,
  Zap,
} from 'lucide-react';
import { pianoEngine } from '../audio/pianoEngine';
import { midiToNoteName, TILE_SONGS } from '../data/musicTheory';
import { TileGameScoreEntry, TileSong } from '../types/music';
import { loadTileScores, saveTileScore } from '../utils/storage';

interface FallingTile {
  id: number;
  lane: number; // 0..3
  y: number; // percentage 0..100
  midi: number;
  hit: boolean;
  missed: boolean;
}

type TileGameState = 'SELECT' | 'PLAYING' | 'PAUSED' | 'GAME_OVER';

const LANE_KEYS = ['D', 'F', 'J', 'K'];
const HIT_ZONE_TOP = 72; // %
const HIT_ZONE_BOTTOM = 94; // %
const TILE_HEIGHT_PCT = 16;

export const TileGameMode: React.FC = () => {
  const [gameState, setGameState] = useState<TileGameState>('SELECT');
  const [selectedSong, setSelectedSong] = useState<TileSong>(TILE_SONGS[0]);
  const [savedScores, setSavedScores] = useState<
    Record<string, TileGameScoreEntry>
  >(() => loadTileScores());

  const [tiles, setTiles] = useState<FallingTile[]>([]);
  const [score, setScore] = useState(0);
  const [combo, setCombo] = useState(0);
  const [maxCombo, setMaxCombo] = useState(0);
  const [lives, setLives] = useState(3);
  const [level, setLevel] = useState(1);
  const [hitsCount, setHitsCount] = useState(0);
  const [totalSpawned, setTotalSpawned] = useState(0);
  const [feedback, setFeedback] = useState<{
    text: string;
    lane: number;
    tone: 'perfect' | 'good' | 'miss';
  } | null>(null);
  const [laneFlash, setLaneFlash] = useState<number | null>(null);

  const tilesRef = useRef<FallingTile[]>([]);
  const rafRef = useRef<number | null>(null);
  const lastFrameRef = useRef<number>(0);
  const spawnTimerRef = useRef<number>(0);
  const noteIdxRef = useRef<number>(0);
  const tileIdRef = useRef<number>(1);
  const scoreRef = useRef(0);
  const comboRef = useRef(0);
  const maxComboRef = useRef(0);
  const livesRef = useRef(3);
  const levelRef = useRef(1);
  const hitsRef = useRef(0);
  const totalSpawnedRef = useRef(0);
  const lastLaneRef = useRef<number>(-1);

  const triggerFeedback = (
    text: string,
    lane: number,
    tone: 'perfect' | 'good' | 'miss'
  ) => {
    setFeedback({ text, lane, tone });
    window.setTimeout(() => {
      setFeedback((prev) => (prev?.text === text ? null : prev));
    }, 420);
  };

  const endGame = useCallback(
    (song: TileSong) => {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      const accuracy =
        totalSpawnedRef.current > 0
          ? Math.round((hitsRef.current / totalSpawnedRef.current) * 100)
          : 0;
      const updated = saveTileScore({
        songId: song.id,
        highScore: scoreRef.current,
        bestLevel: levelRef.current,
        bestAccuracy: accuracy,
        updatedAt: Date.now(),
      });
      setSavedScores(updated);
      pianoEngine.playSfx('miss');
      setGameState('GAME_OVER');
    },
    []
  );

  const spawnNextTile = useCallback((song: TileSong) => {
    const midi = song.notes[noteIdxRef.current % song.notes.length];
    noteIdxRef.current += 1;

    // Pick a varied lane (avoid repeating exact same lane 3x)
    let lane = Math.floor(Math.random() * 4);
    if (lane === lastLaneRef.current) {
      lane = (lane + 1 + Math.floor(Math.random() * 3)) % 4;
    }
    lastLaneRef.current = lane;

    const newTile: FallingTile = {
      id: tileIdRef.current++,
      lane,
      y: -TILE_HEIGHT_PCT,
      midi,
      hit: false,
      missed: false,
    };
    tilesRef.current = [...tilesRef.current, newTile];
    totalSpawnedRef.current += 1;
    setTotalSpawned(totalSpawnedRef.current);
  }, []);

  const startGame = (song: TileSong) => {
    pianoEngine.unlock();
    tilesRef.current = [];
    noteIdxRef.current = 0;
    tileIdRef.current = 1;
    scoreRef.current = 0;
    comboRef.current = 0;
    maxComboRef.current = 0;
    livesRef.current = 3;
    levelRef.current = 1;
    hitsRef.current = 0;
    totalSpawnedRef.current = 0;
    spawnTimerRef.current = 9999; // spawn immediately

    setTiles([]);
    setScore(0);
    setCombo(0);
    setMaxCombo(0);
    setLives(3);
    setLevel(1);
    setHitsCount(0);
    setTotalSpawned(0);
    setSelectedSong(song);
    setGameState('PLAYING');
  };

  useEffect(() => {
    if (gameState !== 'PLAYING') {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
      return;
    }

    lastFrameRef.current = performance.now();

    const tick = (now: number) => {
      const dtSec = Math.min(0.05, (now - lastFrameRef.current) / 1000);
      lastFrameRef.current = now;

      const lvl = levelRef.current;
      // Speed increases smoothly with level & song BPM
      const speedPctPerSec = 36 + (selectedSong.bpm - 85) * 0.28 + (lvl - 1) * 7.5;
      const spawnIntervalMs = Math.max(
        310,
        (60000 / selectedSong.bpm) * (1 - Math.min(0.45, (lvl - 1) * 0.06))
      );

      spawnTimerRef.current += dtSec * 1000;
      if (spawnTimerRef.current >= spawnIntervalMs) {
        spawnTimerRef.current = 0;
        spawnNextTile(selectedSong);
      }

      let missedThisFrame = false;
      const nextTiles: FallingTile[] = [];

      for (const tile of tilesRef.current) {
        const nextY = tile.y + speedPctPerSec * dtSec;
        if (tile.hit) {
          if (nextY < 105) {
            nextTiles.push({ ...tile, y: nextY });
          }
          continue;
        }

        // Check if unhit tile passed bottom threshold
        if (nextY > 98 && !tile.missed) {
          missedThisFrame = true;
          livesRef.current -= 1;
          comboRef.current = 0;
          setLives(livesRef.current);
          setCombo(0);
          triggerFeedback('Miss', tile.lane, 'miss');
          pianoEngine.playSfx('miss');
          continue;
        }

        nextTiles.push({ ...tile, y: nextY });
      }

      tilesRef.current = nextTiles;
      setTiles(nextTiles);

      if (missedThisFrame && livesRef.current <= 0) {
        endGame(selectedSong);
        return;
      }

      rafRef.current = requestAnimationFrame(tick);
    };

    rafRef.current = requestAnimationFrame(tick);

    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    };
  }, [gameState, selectedSong, spawnNextTile, endGame]);

  const handleLaneTap = useCallback(
    (lane: number) => {
      if (gameState !== 'PLAYING') return;
      pianoEngine.unlock();
      setLaneFlash(lane);
      window.setTimeout(() => {
        setLaneFlash((prev) => (prev === lane ? null : prev));
      }, 110);

      // Find lowest active unhit tile in this lane inside or near hit zone
      const candidates = tilesRef.current
        .filter(
          (t) =>
            t.lane === lane &&
            !t.hit &&
            t.y + TILE_HEIGHT_PCT >= 46 &&
            t.y <= 98
        )
        .sort((a, b) => b.y - a.y);

      if (candidates.length === 0) {
        // Empty lane tap breaks combo gently without losing a life unless completely off
        comboRef.current = 0;
        setCombo(0);
        pianoEngine.playSfx('click');
        return;
      }

      const target = candidates[0];
      const tileCenter = target.y + TILE_HEIGHT_PCT / 2;
      const hitCenter = (HIT_ZONE_TOP + HIT_ZONE_BOTTOM) / 2;
      const dist = Math.abs(tileCenter - hitCenter);
      const isPerfect = dist <= 11;

      // Play the actual musical note of the song!
      pianoEngine.noteOn(target.midi, isPerfect ? 0.92 : 0.78);
      window.setTimeout(() => pianoEngine.noteOff(target.midi), 320);

      comboRef.current += 1;
      maxComboRef.current = Math.max(maxComboRef.current, comboRef.current);
      hitsRef.current += 1;

      const multiplier = Math.min(4, 1 + Math.floor(comboRef.current / 8));
      const gained = (isPerfect ? 150 : 100) * multiplier;
      scoreRef.current += gained;

      // Level progression every 14 hits
      const nextLevel = 1 + Math.floor(hitsRef.current / 14);
      if (nextLevel > levelRef.current) {
        levelRef.current = nextLevel;
        setLevel(nextLevel);
        pianoEngine.playSfx('levelUp');
      }

      tilesRef.current = tilesRef.current.map((t) =>
        t.id === target.id ? { ...t, hit: true } : t
      );
      setTiles(tilesRef.current);
      setScore(scoreRef.current);
      setCombo(comboRef.current);
      setMaxCombo(maxComboRef.current);
      setHitsCount(hitsRef.current);
      triggerFeedback(
        isPerfect ? `Perfect +${gained}` : `Good +${gained}`,
        lane,
        isPerfect ? 'perfect' : 'good'
      );
    },
    [gameState]
  );

  // Keyboard support (D, F, J, K)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat) return;
      const k = e.key.toUpperCase();
      const idx = LANE_KEYS.indexOf(k);
      if (idx !== -1) {
        handleLaneTap(idx);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleLaneTap]);

  const accuracyPct =
    totalSpawned > 0 ? Math.round((hitsCount / totalSpawned) * 100) : 100;

  if (gameState === 'SELECT') {
    return (
      <div className="flex flex-col gap-5">
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-800 bg-[#0F1420] p-5">
          <div>
            <h2 className="font-display text-2xl font-bold text-white">
              Tile Game Arcade
            </h2>
            <p className="mt-1 text-sm text-slate-400">
              Tap falling piano tiles before they cross the bottom bar. Every
              tile plays the real melody note! Use touch or keys D, F, J, K.
            </p>
          </div>
          <button
            type="button"
            onClick={() => startGame(selectedSong)}
            className="min-h-[44px] flex items-center gap-2 rounded-xl bg-sky-500 px-6 py-2.5 text-sm font-bold text-slate-950 hover:bg-sky-400 transition-colors whitespace-nowrap"
          >
            <Play className="h-4 w-4 fill-slate-950" />
            <span>Start Selected Song</span>
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {TILE_SONGS.map((song) => {
            const best = savedScores[song.id];
            const isSelected = selectedSong.id === song.id;
            return (
              <div
                key={song.id}
                className={`flex flex-col justify-between rounded-xl border p-4 transition-colors ${
                  isSelected
                    ? 'border-sky-400 bg-sky-500/10'
                    : 'border-slate-800 bg-[#0F1420] hover:border-slate-700'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2 text-xs text-slate-400">
                    <span>{song.style}</span>
                    <span className="font-mono tabular-nums">
                      {song.bpm} BPM · {song.difficulty}
                    </span>
                  </div>
                  <h3 className="mt-2 font-display text-lg font-bold text-white">
                    {song.title}
                  </h3>
                  <p className="mt-2 font-mono text-xs text-amber-300 tabular-nums">
                    Best Score: {best ? best.highScore.toLocaleString() : '—'}
                    {best ? ` · Lv ${best.bestLevel}` : ''}
                  </p>
                </div>

                <div className="mt-4 flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => startGame(song)}
                    className="min-h-[42px] flex-1 flex items-center justify-center gap-2 rounded-lg bg-purple-600 px-4 py-2 text-xs font-semibold text-white hover:bg-purple-500 transition-colors"
                  >
                    <Play className="h-3.5 w-3.5 fill-white" />
                    <span>Play</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedSong(song)}
                    className="min-h-[42px] rounded-lg border border-slate-700 px-3 py-2 text-xs font-medium text-slate-300 hover:bg-slate-800"
                  >
                    {isSelected ? 'Selected' : 'Select'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      {/* Compact Game HUD */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-800 bg-[#0F1420] px-4 py-2.5">
        <div className="flex items-center gap-4">
          <div>
            <p className="text-[11px] text-slate-400">Score</p>
            <p className="font-mono text-lg font-bold text-sky-300 tabular-nums">
              {score.toLocaleString()}
            </p>
          </div>
          <div>
            <p className="text-[11px] text-slate-400">Level</p>
            <p className="font-mono text-lg font-bold text-purple-300 tabular-nums">
              Lv {level}
            </p>
          </div>
          <div>
            <p className="text-[11px] text-slate-400">Combo</p>
            <p className="font-mono text-lg font-bold text-amber-300 tabular-nums flex items-center gap-1">
              <Zap className="h-3.5 w-3.5" />
              {combo}x
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div
            className="flex items-center gap-1.5"
            aria-label={`Lives remaining: ${lives}`}
          >
            {[0, 1, 2].map((idx) => (
              <Heart
                key={idx}
                className={`h-5 w-5 ${
                  idx < lives
                    ? 'fill-rose-500 text-rose-500'
                    : 'text-slate-700'
                }`}
              />
            ))}
          </div>

          <button
            type="button"
            onClick={() =>
              setGameState((s) => (s === 'PLAYING' ? 'PAUSED' : 'PLAYING'))
            }
            className="min-h-[40px] flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-semibold text-slate-200 hover:bg-slate-800"
          >
            {gameState === 'PAUSED' ? (
              <>
                <Play className="h-3.5 w-3.5" />
                <span>Resume</span>
              </>
            ) : (
              <>
                <Pause className="h-3.5 w-3.5" />
                <span>Pause</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => setGameState('SELECT')}
            className="min-h-[40px] rounded-lg border border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-300 hover:bg-slate-800"
          >
            Songs
          </button>
        </div>
      </div>

      {/* 4-Lane Falling Tile Arena */}
      <div className="piano-surface relative mx-auto w-full max-w-2xl h-[460px] sm:h-[520px] overflow-hidden rounded-2xl border border-slate-800 bg-[#07090F] shadow-2xl">
        {/* 4 Vertical Lanes */}
        <div className="absolute inset-0 grid grid-cols-4 divide-x divide-slate-800/80">
          {[0, 1, 2, 3].map((lane) => (
            <div
              key={lane}
              onPointerDown={(e) => {
                e.preventDefault();
                handleLaneTap(lane);
              }}
              className={`relative h-full cursor-pointer transition-colors duration-75 ${
                laneFlash === lane ? 'bg-sky-500/15' : 'bg-transparent'
              }`}
            >
              {/* Bottom Hit Target Pad */}
              <div
                style={{
                  top: `${HIT_ZONE_TOP}%`,
                  height: `${HIT_ZONE_BOTTOM - HIT_ZONE_TOP}%`,
                }}
                className="pointer-events-none absolute inset-x-1.5 rounded-xl border border-sky-500/35 bg-sky-500/5 flex flex-col items-center justify-center"
              >
                <span className="font-mono text-sm font-bold text-slate-400">
                  {LANE_KEYS[lane]}
                </span>
              </div>
            </div>
          ))}
        </div>

        {/* Falling Piano Tiles */}
        {tiles.map((tile) => (
          <div
            key={tile.id}
            onPointerDown={(e) => {
              e.stopPropagation();
              e.preventDefault();
              handleLaneTap(tile.lane);
            }}
            style={{
              left: `${tile.lane * 25 + 1.5}%`,
              width: '22%',
              height: `${TILE_HEIGHT_PCT}%`,
              transform: `translate3d(0, ${tile.y * 5.2}px, 0)`,
              top: 0,
            }}
            className={`absolute z-10 flex flex-col items-center justify-center rounded-xl border transition-opacity duration-100 cursor-pointer ${
              tile.hit
                ? 'opacity-0 scale-95 border-amber-400 bg-amber-400/40'
                : 'border-sky-400/60 bg-gradient-to-b from-slate-900 via-[#0B1224] to-black shadow-[0_8px_20px_rgba(0,0,0,0.7),inset_0_1px_0_rgba(56,189,248,0.4)]'
            }`}
          >
            <div className="h-1 w-8 rounded-full bg-gradient-to-r from-sky-400 via-purple-400 to-amber-400 mb-1.5" />
            <span className="font-mono text-xs font-bold text-sky-200">
              {midiToNoteName(tile.midi, true)}
            </span>
          </div>
        ))}

        {/* Floating Hit Feedback */}
        {feedback && (
          <div
            style={{ left: `${feedback.lane * 25 + 12.5}%`, top: '64%' }}
            className={`pointer-events-none absolute z-20 -translate-x-1/2 font-display text-sm font-bold whitespace-nowrap ${
              feedback.tone === 'perfect'
                ? 'text-amber-300'
                : feedback.tone === 'good'
                  ? 'text-sky-300'
                  : 'text-rose-400'
            }`}
          >
            {feedback.text}
          </div>
        )}

        {/* Paused Overlay */}
        {gameState === 'PAUSED' && (
          <div className="absolute inset-0 z-30 flex flex-col items-center justify-center bg-[#07090F]/85 backdrop-blur-sm p-6 text-center">
            <h3 className="font-display text-2xl font-bold text-white">
              Game Paused
            </h3>
            <p className="mt-1 text-sm text-slate-400">{selectedSong.title}</p>
            <div className="mt-5 flex items-center gap-3">
              <button
                type="button"
                onClick={() => setGameState('PLAYING')}
                className="min-h-[44px] rounded-xl bg-sky-500 px-6 py-2.5 text-sm font-bold text-slate-950 hover:bg-sky-400"
              >
                Resume
              </button>
              <button
                type="button"
                onClick={() => startGame(selectedSong)}
                className="min-h-[44px] rounded-xl border border-slate-700 px-5 py-2.5 text-sm font-semibold text-slate-200 hover:bg-slate-800"
              >
                Restart
              </button>
            </div>
          </div>
        )}

        {/* Game Over Overlay */}
        {gameState === 'GAME_OVER' && (
          <div className="absolute inset-0 z-30 flex flex-col items-center justify-center bg-[#07090F]/92 backdrop-blur-md p-6 text-center">
            <Trophy className="h-10 w-10 text-amber-400 mb-2" />
            <h3 className="font-display text-2xl font-bold text-white">
              Session Complete
            </h3>
            <p className="mt-1 text-sm text-slate-400">{selectedSong.title}</p>

            <div className="mt-5 grid grid-cols-3 gap-4 rounded-xl border border-slate-800 bg-[#0F1420] px-6 py-4">
              <div>
                <p className="text-xs text-slate-400">Final Score</p>
                <p className="font-mono text-xl font-bold text-sky-300 tabular-nums">
                  {score.toLocaleString()}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-400">Max Combo</p>
                <p className="font-mono text-xl font-bold text-amber-300 tabular-nums">
                  {maxCombo}x
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-400">Accuracy</p>
                <p className="font-mono text-xl font-bold text-purple-300 tabular-nums">
                  {accuracyPct}%
                </p>
              </div>
            </div>

            <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => startGame(selectedSong)}
                className="min-h-[44px] flex items-center gap-2 rounded-xl bg-sky-500 px-6 py-2.5 text-sm font-bold text-slate-950 hover:bg-sky-400"
              >
                <RotateCcw className="h-4 w-4" />
                <span>Play Again</span>
              </button>
              <button
                type="button"
                onClick={() => setGameState('SELECT')}
                className="min-h-[44px] rounded-xl border border-slate-700 px-5 py-2.5 text-sm font-semibold text-slate-200 hover:bg-slate-800"
              >
                Choose Song
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
