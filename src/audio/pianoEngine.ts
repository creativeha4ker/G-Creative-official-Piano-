import { midiToFrequency } from '../data/musicTheory';
import { InstrumentPreset } from '../types/music';

interface ActiveVoice {
  midi: number;
  gainNode: GainNode;
  oscillators: OscillatorNode[];
  stopTimeout?: number;
  sustained: boolean;
}

class PianoAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private dryGain: GainNode | null = null;
  private wetGain: GainNode | null = null;
  private compressor: DynamicsCompressorNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  private activeVoices: Map<number, ActiveVoice> = new Map();
  private sustainedNotes: Set<number> = new Set();

  private volume = 0.85;
  private reverbAmount = 0.28;
  private preset: InstrumentPreset = 'grand';
  private sustainPedal = false;
  private sfxEnabled = true;

  // Metronome scheduler state
  private metronomeTimer: number | null = null;
  private metronomeNextTime = 0;
  private metronomeBeat = 0;
  private metronomeBpm = 100;
  private metronomeCallback: ((beat: number) => void) | null = null;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;

    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtx) return null;

      this.ctx = new AudioCtx({ latencyHint: 'interactive' });

      this.compressor = this.ctx.createDynamicsCompressor();
      this.compressor.threshold.value = -14;
      this.compressor.knee.value = 18;
      this.compressor.ratio.value = 6;
      this.compressor.attack.value = 0.003;
      this.compressor.release.value = 0.2;

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.volume;

      this.dryGain = this.ctx.createGain();
      this.dryGain.gain.value = 1;

      this.wetGain = this.ctx.createGain();
      this.wetGain.gain.value = this.reverbAmount * 0.45;

      // Lightweight stereo hall feedback delay network (low CPU for Android)
      const delayL = this.ctx.createDelay(0.2);
      const delayR = this.ctx.createDelay(0.2);
      delayL.delayTime.value = 0.037;
      delayR.delayTime.value = 0.053;

      const fbL = this.ctx.createGain();
      const fbR = this.ctx.createGain();
      fbL.gain.value = 0.42;
      fbR.gain.value = 0.42;

      const reverbFilter = this.ctx.createBiquadFilter();
      reverbFilter.type = 'lowpass';
      reverbFilter.frequency.value = 2800;

      this.dryGain.connect(this.compressor);
      this.wetGain.connect(delayL);
      this.wetGain.connect(delayR);
      delayL.connect(fbL);
      fbL.connect(delayR);
      delayR.connect(fbR);
      fbR.connect(reverbFilter);
      reverbFilter.connect(delayL);
      delayL.connect(this.compressor);
      delayR.connect(this.compressor);

      this.compressor.connect(this.masterGain);
      this.masterGain.connect(this.ctx.destination);

      // Pre-generate short noise buffer for acoustic piano hammer transient
      const sampleRate = this.ctx.sampleRate;
      const len = Math.floor(sampleRate * 0.025);
      this.noiseBuffer = this.ctx.createBuffer(1, len, sampleRate);
      const data = this.noiseBuffer.getChannelData(0);
      for (let i = 0; i < len; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (len * 0.22));
      }
    }

    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  public unlock() {
    this.ensureContext();
  }

  public setVolume(vol: number) {
    this.volume = Math.max(0, Math.min(1, vol));
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(
        this.volume,
        this.ctx.currentTime,
        0.015
      );
    }
  }

  public setReverb(amount: number) {
    this.reverbAmount = Math.max(0, Math.min(1, amount));
    if (this.wetGain && this.ctx) {
      this.wetGain.gain.setTargetAtTime(
        this.reverbAmount * 0.45,
        this.ctx.currentTime,
        0.02
      );
    }
  }

  public setPreset(preset: InstrumentPreset) {
    this.preset = preset;
  }

  public setSfxEnabled(enabled: boolean) {
    this.sfxEnabled = enabled;
  }

  public setSustain(enabled: boolean) {
    this.sustainPedal = enabled;
    if (!enabled) {
      const toRelease = Array.from(this.sustainedNotes);
      this.sustainedNotes.clear();
      toRelease.forEach((midi) => {
        const voice = this.activeVoices.get(midi);
        if (voice && voice.sustained) {
          this.releaseVoice(midi, 0.22);
        }
      });
    }
  }

  public noteOn(midi: number, velocity = 0.85) {
    const ctx = this.ensureContext();
    if (!ctx || !this.dryGain || !this.wetGain) return;

    // Retrigger cleanly if already sounding
    if (this.activeVoices.has(midi)) {
      this.releaseVoice(midi, 0.03);
    }

    // Cap polyphony at 24 voices for smooth low-end mobile performance
    if (this.activeVoices.size >= 24) {
      const oldestKey = this.activeVoices.keys().next().value;
      if (oldestKey !== undefined) {
        this.releaseVoice(oldestKey, 0.04);
      }
    }

    const now = ctx.currentTime;
    const freq = midiToFrequency(midi);
    const vel = Math.max(0.15, Math.min(1, velocity));

    const voiceGain = ctx.createGain();
    const filter = ctx.createBiquadFilter();
    const panner = ctx.createStereoPanner();
    // Subtle stereo spread from low bass (left) to high treble (right)
    panner.pan.value = Math.max(-0.55, Math.min(0.55, ((midi - 60) / 36) * 0.45));

    filter.connect(voiceGain);
    voiceGain.connect(panner);
    panner.connect(this.dryGain);
    panner.connect(this.wetGain);

    const oscillators: OscillatorNode[] = [];
    // Pitch-dependent decay: bass notes sustain longer than upper treble
    const pitchFactor = Math.max(0.35, Math.min(1.6, 1.35 - (midi - 48) * 0.02));

    if (this.preset === 'grand') {
      filter.type = 'lowpass';
      const brightness = Math.min(9500, freq * (4.5 + vel * 3.5));
      filter.frequency.setValueAtTime(brightness, now);
      filter.frequency.exponentialRampToValueAtTime(
        Math.max(450, freq * 2.1),
        now + 1.1 * pitchFactor
      );

      // Multi-partial acoustic grand piano harmonics
      const partials: Array<{ ratio: number; gain: number; type: OscillatorType }> = [
        { ratio: 1, gain: 0.56, type: 'triangle' },
        { ratio: 2, gain: 0.28, type: 'sine' },
        { ratio: 3, gain: 0.12, type: 'sine' },
        { ratio: 4, gain: 0.06, type: 'sine' },
      ];

      partials.forEach((p, idx) => {
        const osc = ctx.createOscillator();
        const pGain = ctx.createGain();
        osc.type = p.type;
        osc.frequency.setValueAtTime(freq * p.ratio, now);
        // Subtle string detuning for warmth
        if (idx === 1) osc.detune.value = 1.8;
        if (idx === 2) osc.detune.value = -1.5;

        pGain.gain.setValueAtTime(p.gain * vel, now);
        pGain.gain.exponentialRampToValueAtTime(
          0.001,
          now + (3.2 - idx * 0.55) * pitchFactor
        );
        osc.connect(pGain);
        pGain.connect(filter);
        osc.start(now);
        oscillators.push(osc);
      });

      // Hammer strike transient
      if (this.noiseBuffer) {
        const hammer = ctx.createBufferSource();
        hammer.buffer = this.noiseBuffer;
        const hFilter = ctx.createBiquadFilter();
        hFilter.type = 'bandpass';
        hFilter.frequency.value = Math.min(4500, freq * 3.2 + 400);
        hFilter.Q.value = 1.4;
        const hGain = ctx.createGain();
        hGain.gain.setValueAtTime(0.18 * vel, now);
        hGain.gain.exponentialRampToValueAtTime(0.001, now + 0.028);
        hammer.connect(hFilter);
        hFilter.connect(hGain);
        hGain.connect(voiceGain);
        hammer.start(now);
      }

      voiceGain.gain.setValueAtTime(0.001, now);
      voiceGain.gain.linearRampToValueAtTime(0.45 * vel, now + 0.006);
      voiceGain.gain.exponentialRampToValueAtTime(
        0.16 * vel,
        now + 0.35 * pitchFactor
      );
      voiceGain.gain.exponentialRampToValueAtTime(
        0.0008,
        now + 3.6 * pitchFactor
      );
    } else if (this.preset === 'rhodes') {
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(Math.min(7000, freq * 5), now);
      filter.frequency.exponentialRampToValueAtTime(freq * 1.8, now + 0.7);

      const osc1 = ctx.createOscillator();
      osc1.type = 'sine';
      osc1.frequency.setValueAtTime(freq, now);

      const osc2 = ctx.createOscillator();
      osc2.type = 'sine';
      osc2.frequency.setValueAtTime(freq * 4, now);
      const tineGain = ctx.createGain();
      tineGain.gain.setValueAtTime(0.24 * vel, now);
      tineGain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);

      osc1.connect(filter);
      osc2.connect(tineGain);
      tineGain.connect(filter);
      osc1.start(now);
      osc2.start(now);
      oscillators.push(osc1, osc2);

      voiceGain.gain.setValueAtTime(0.001, now);
      voiceGain.gain.linearRampToValueAtTime(0.42 * vel, now + 0.008);
      voiceGain.gain.exponentialRampToValueAtTime(0.001, now + 2.8 * pitchFactor);
    } else if (this.preset === 'organ') {
      filter.type = 'lowpass';
      filter.frequency.value = 4200;

      [0.5, 1, 1.5, 2, 3].forEach((ratio, idx) => {
        const osc = ctx.createOscillator();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq * ratio, now);
        const drawbar = ctx.createGain();
        drawbar.gain.value = [0.22, 0.38, 0.16, 0.2, 0.09][idx] * vel;
        osc.connect(drawbar);
        drawbar.connect(filter);
        osc.start(now);
        oscillators.push(osc);
      });

      voiceGain.gain.setValueAtTime(0.001, now);
      voiceGain.gain.linearRampToValueAtTime(0.35 * vel, now + 0.018);
    } else {
      // Warm Studio Pad
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(1400, now);
      filter.frequency.linearRampToValueAtTime(3200, now + 0.35);

      [-7, 0, 7].forEach((detune) => {
        const osc = ctx.createOscillator();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(freq, now);
        osc.detune.value = detune;
        const g = ctx.createGain();
        g.gain.value = 0.12 * vel;
        osc.connect(g);
        g.connect(filter);
        osc.start(now);
        oscillators.push(osc);
      });

      voiceGain.gain.setValueAtTime(0.001, now);
      voiceGain.gain.linearRampToValueAtTime(0.32 * vel, now + 0.07);
    }

    const voice: ActiveVoice = {
      midi,
      gainNode: voiceGain,
      oscillators,
      sustained: false,
    };

    this.activeVoices.set(midi, voice);
    this.sustainedNotes.delete(midi);
  }

  public noteOff(midi: number) {
    const voice = this.activeVoices.get(midi);
    if (!voice) return;

    if (this.sustainPedal) {
      voice.sustained = true;
      this.sustainedNotes.add(midi);
      return;
    }

    this.releaseVoice(midi, this.preset === 'organ' ? 0.08 : 0.25);
  }

  private releaseVoice(midi: number, releaseTime: number) {
    const voice = this.activeVoices.get(midi);
    if (!voice || !this.ctx) return;

    this.activeVoices.delete(midi);
    this.sustainedNotes.delete(midi);

    const now = this.ctx.currentTime;
    try {
      voice.gainNode.gain.cancelScheduledValues(now);
      voice.gainNode.gain.setValueAtTime(
        Math.max(0.0001, voice.gainNode.gain.value),
        now
      );
      voice.gainNode.gain.exponentialRampToValueAtTime(
        0.0001,
        now + releaseTime
      );
      voice.oscillators.forEach((osc) => {
        try {
          osc.stop(now + releaseTime + 0.03);
        } catch {
          // ignore already stopped
        }
      });
    } catch {
      // ignore cleanup issues
    }
  }

  public stopAllNotes() {
    this.sustainPedal = false;
    this.sustainedNotes.clear();
    Array.from(this.activeVoices.keys()).forEach((midi) => {
      this.releaseVoice(midi, 0.06);
    });
  }

  public playChord(notes: number[], durationMs = 700, velocity = 0.78) {
    notes.forEach((n, idx) => {
      window.setTimeout(() => {
        this.noteOn(n, velocity);
      }, idx * 14);
    });
    window.setTimeout(() => {
      notes.forEach((n) => this.noteOff(n));
    }, durationMs);
  }

  // Lookahead metronome scheduler (40 - 240 BPM)
  public startMetronome(bpm: number, onBeat?: (beat: number) => void) {
    const ctx = this.ensureContext();
    if (!ctx) return;

    this.stopMetronome();
    this.metronomeBpm = Math.max(40, Math.min(240, bpm));
    this.metronomeBeat = 0;
    this.metronomeNextTime = ctx.currentTime + 0.04;
    this.metronomeCallback = onBeat || null;

    this.metronomeTimer = window.setInterval(() => {
      if (!this.ctx) return;
      const lookahead = 0.1;
      while (this.metronomeNextTime < this.ctx.currentTime + lookahead) {
        const currentBeat = this.metronomeBeat % 4;
        this.scheduleMetronomeClick(this.metronomeNextTime, currentBeat === 0);
        const cb = this.metronomeCallback;
        const beatIndex = currentBeat;
        const delayMs = Math.max(
          0,
          (this.metronomeNextTime - this.ctx.currentTime) * 1000
        );
        if (cb) {
          window.setTimeout(() => cb(beatIndex), delayMs);
        }
        this.metronomeNextTime += 60 / this.metronomeBpm;
        this.metronomeBeat++;
      }
    }, 25);
  }

  public updateMetronomeBpm(bpm: number) {
    this.metronomeBpm = Math.max(40, Math.min(240, bpm));
  }

  public stopMetronome() {
    if (this.metronomeTimer !== null) {
      window.clearInterval(this.metronomeTimer);
      this.metronomeTimer = null;
    }
    this.metronomeCallback = null;
  }

  private scheduleMetronomeClick(time: number, accent: boolean) {
    if (!this.ctx || !this.masterGain) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(accent ? 1320 : 880, time);
    osc.frequency.exponentialRampToValueAtTime(accent ? 660 : 440, time + 0.03);

    gain.gain.setValueAtTime(accent ? 0.32 : 0.18, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.045);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(time);
    osc.stop(time + 0.05);
  }

  public playSfx(type: 'hit' | 'perfect' | 'miss' | 'levelUp' | 'success' | 'click') {
    if (!this.sfxEnabled) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;

    if (type === 'click') {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(720, now);
      g.gain.setValueAtTime(0.08, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.04);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.05);
      return;
    }

    if (type === 'miss') {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(160, now);
      osc.frequency.exponentialRampToValueAtTime(85, now + 0.18);
      g.gain.setValueAtTime(0.16, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.21);
      return;
    }

    if (type === 'hit' || type === 'perfect') {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(type === 'perfect' ? 1046.5 : 880, now);
      g.gain.setValueAtTime(0.09, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.13);
      return;
    }

    // levelUp or success arpeggio chime
    const freqs = type === 'levelUp' ? [523.25, 659.25, 783.99, 1046.5] : [587.33, 739.99, 880];
    freqs.forEach((f, i) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      const t = now + i * 0.065;
      osc.frequency.setValueAtTime(f, t);
      g.gain.setValueAtTime(0.14, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
      osc.connect(g);
      g.connect(this.masterGain!);
      osc.start(t);
      osc.stop(t + 0.24);
    });
  }
}

export const pianoEngine = new PianoAudioEngine();
