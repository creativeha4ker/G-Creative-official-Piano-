import { useEffect, useRef, useState } from 'react';

interface MidiDeviceInfo {
  id: string;
  name: string;
  manufacturer: string;
}

interface UseMidiOptions {
  enabled?: boolean;
  onNoteOn: (midi: number, velocity: number) => void;
  onNoteOff: (midi: number) => void;
  onSustainChange?: (down: boolean) => void;
}

export function useMidiInput({
  enabled = true,
  onNoteOn,
  onNoteOff,
  onSustainChange,
}: UseMidiOptions) {
  const [isSupported, setIsSupported] = useState<boolean>(false);
  const [devices, setDevices] = useState<MidiDeviceInfo[]>([]);
  const [error, setError] = useState<string | null>(null);

  const callbacksRef = useRef({ onNoteOn, onNoteOff, onSustainChange });
  callbacksRef.current = { onNoteOn, onNoteOff, onSustainChange };

  useEffect(() => {
    if (!enabled) return;

    const nav = navigator as Navigator & {
      requestMIDIAccess?: (options?: { sysex?: boolean }) => Promise<MIDIAccess>;
    };

    if (!nav.requestMIDIAccess) {
      setIsSupported(false);
      return;
    }

    setIsSupported(true);
    let midiAccess: MIDIAccess | null = null;
    let cancelled = false;

    const handleMidiMessage = (event: MIDIMessageEvent) => {
      const data = event.data;
      if (!data || data.length < 2) return;
      const status = data[0] & 0xf0;
      const d1 = data[1];
      const d2 = data.length > 2 ? data[2] : 0;

      if (status === 0x90 && d2 > 0) {
        callbacksRef.current.onNoteOn(d1, Math.max(0.2, d2 / 127));
      } else if (status === 0x80 || (status === 0x90 && d2 === 0)) {
        callbacksRef.current.onNoteOff(d1);
      } else if (status === 0xb0 && d1 === 64) {
        callbacksRef.current.onSustainChange?.(d2 >= 64);
      }
    };

    const syncInputs = (access: MIDIAccess) => {
      const list: MidiDeviceInfo[] = [];
      access.inputs.forEach((input) => {
        list.push({
          id: input.id,
          name: input.name || 'MIDI Keyboard',
          manufacturer: input.manufacturer || 'Generic MIDI',
        });
        input.onmidimessage = handleMidiMessage;
      });
      setDevices(list);
    };

    nav
      .requestMIDIAccess()
      .then((access) => {
        if (cancelled) return;
        midiAccess = access;
        syncInputs(access);
        access.onstatechange = () => {
          if (!cancelled && midiAccess) {
            syncInputs(midiAccess);
          }
        };
      })
      .catch(() => {
        if (!cancelled) {
          setError('MIDI permission denied or unavailable.');
        }
      });

    return () => {
      cancelled = true;
      if (midiAccess) {
        midiAccess.inputs.forEach((input) => {
          input.onmidimessage = null;
        });
        midiAccess.onstatechange = null;
      }
    };
  }, [enabled]);

  return {
    isSupported,
    devices,
    error,
  };
}
