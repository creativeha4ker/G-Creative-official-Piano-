import React from 'react';
import { Award, Keyboard, Music2, Smartphone, Usb, WifiOff } from 'lucide-react';
import { AppSection } from '../types/music';

interface AboutViewProps {
  onNavigate: (section: AppSection) => void;
}

export const AboutView: React.FC<AboutViewProps> = ({ onNavigate }) => {
  return (
    <div className="mx-auto max-w-4xl flex flex-col gap-5">
      {/* Brand Hero */}
      <div className="rounded-2xl border border-slate-800 bg-[#0F1420] p-6 sm:p-8">
        <div className="flex items-center gap-4">
          <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-[#07090F] border border-slate-700 shadow-lg">
            <Music2 className="h-7 w-7 text-sky-400" />
          </div>
          <div>
            <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-white">
              G-Creative Piano Game
            </h2>
            <p className="text-sm text-amber-300 font-medium">
              Created by G-Creative · Music Gaming & Interactive Studio
            </p>
          </div>
        </div>

        <p className="mt-4 text-sm sm:text-base text-slate-300 leading-relaxed max-w-2xl">
          G-Creative Piano Game brings a responsive concert piano engine,
          rhythm tile gameplay, guided music education, and authentic Gospel,
          Afrobeat, Makossa, and Worship progressions together in a fast,
          offline-ready web application designed for Android phones, tablets,
          and desktop computers.
        </p>

        <div className="mt-6 flex flex-wrap gap-3">
          <button
            type="button"
            onClick={() => onNavigate('free-piano')}
            className="min-h-[44px] rounded-xl bg-sky-500 px-5 py-2.5 text-sm font-bold text-slate-950 hover:bg-sky-400"
          >
            Open Free Piano
          </button>
          <button
            type="button"
            onClick={() => onNavigate('tile-game')}
            className="min-h-[44px] rounded-xl border border-slate-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-slate-800"
          >
            Play Tile Game
          </button>
        </div>
      </div>

      {/* Feature Matrix */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="rounded-xl border border-slate-800 bg-[#0F1420] p-5">
          <div className="flex items-center gap-2 text-sky-400 mb-2">
            <Smartphone className="h-4 w-4" />
            <h3 className="font-display text-base font-bold text-white">
              Multitouch & Glissando Engine
            </h3>
          </div>
          <p className="text-xs sm:text-sm text-slate-400 leading-relaxed">
            Play multi-finger chords simultaneously on mobile and tablet screens
            or glide across keys smoothly. Powered by real-time Web Audio API
            synthesis with zero external audio lag.
          </p>
        </div>

        <div className="rounded-xl border border-slate-800 bg-[#0F1420] p-5">
          <div className="flex items-center gap-2 text-purple-400 mb-2">
            <Award className="h-4 w-4" />
            <h3 className="font-display text-base font-bold text-white">
              4 Complete Playable Modes
            </h3>
          </div>
          <p className="text-xs sm:text-sm text-slate-400 leading-relaxed">
            Switch between Classic Free Piano, Falling Tile Arcade, Step-by-Step
            Learn Piano, and Timed Challenge mode with Easy through Expert
            difficulty tiers.
          </p>
        </div>

        <div className="rounded-xl border border-slate-800 bg-[#0F1420] p-5">
          <div className="flex items-center gap-2 text-amber-400 mb-2">
            <Keyboard className="h-4 w-4" />
            <h3 className="font-display text-base font-bold text-white">
              Computer Keyboard Shortcuts
            </h3>
          </div>
          <p className="text-xs sm:text-sm text-slate-400 leading-relaxed">
            White keys: <span className="font-mono text-slate-200">A S D F G H J K L ; &apos;</span>
            <br />
            Black keys: <span className="font-mono text-slate-200">W E T Y U O P</span>
            <br />
            Sustain Pedal: <span className="font-mono text-slate-200">Spacebar</span> · Tile Lanes:{' '}
            <span className="font-mono text-slate-200">D F J K</span>
          </p>
        </div>

        <div className="rounded-xl border border-slate-800 bg-[#0F1420] p-5">
          <div className="flex items-center gap-2 text-emerald-400 mb-2">
            <div className="flex items-center gap-1.5">
              <Usb className="h-4 w-4" />
              <WifiOff className="h-4 w-4" />
            </div>
            <h3 className="font-display text-base font-bold text-white">
              Hardware MIDI & Offline PWA
            </h3>
          </div>
          <p className="text-xs sm:text-sm text-slate-400 leading-relaxed">
            Plug in any USB or Bluetooth MIDI keyboard for velocity-sensitive
            play and damper pedal control. Install the app to your home screen
            for 100% offline gameplay without accounts or subscriptions.
          </p>
        </div>
      </div>
    </div>
  );
};
