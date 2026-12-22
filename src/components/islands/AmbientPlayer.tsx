import { useEffect, useRef, useState } from 'preact/hooks';
import { startSynth, type Ambient } from './synthAmbient';

interface Track {
  id: string;
  name: string;
  src: string | null;
}

const KEY = 'locuyen-ambient';

function startFile(src: string, volume: number, onError: () => void): Ambient {
  const audio = new Audio(src);
  audio.loop = true;
  audio.volume = volume;
  audio.play().catch(onError);
  return {
    setVolume: (value) => (audio.volume = value),
    stop: () => audio.pause(),
  };
}

// Always starts silent: nothing plays until the visitor presses the button.
export default function AmbientPlayer({ tracks }: { tracks: Track[] }) {
  const [playing, setPlaying] = useState(false);
  const [open, setOpen] = useState(false);
  const [volume, setVolume] = useState(0.3);
  const [trackId, setTrackId] = useState(tracks[0]!.id);
  const ambient = useRef<Ambient | null>(null);

  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(KEY) ?? '{}') as {
        volume?: number;
        trackId?: string;
      };
      if (typeof saved.volume === 'number' && saved.volume >= 0 && saved.volume <= 1) {
        setVolume(saved.volume);
      }
      if (tracks.some((track) => track.id === saved.trackId)) setTrackId(saved.trackId!);
    } catch {
      // Keep the defaults.
    }
    return () => ambient.current?.stop();
  }, []);

  const remember = (next: { volume: number; trackId: string }) => {
    try {
      localStorage.setItem(KEY, JSON.stringify(next));
    } catch {
      // Preference is optional.
    }
  };

  const play = (id: string) => {
    ambient.current?.stop();
    const track = tracks.find((item) => item.id === id)!;
    const synth = () => (ambient.current = startSynth(id, volume));
    ambient.current = track.src ? startFile(track.src, volume, synth) : synth();
    setPlaying(true);
  };

  const toggle = () => {
    if (!playing) return play(trackId);
    ambient.current?.stop();
    ambient.current = null;
    setPlaying(false);
  };

  return (
    <div class="fixed right-3 bottom-3 z-40 rounded-2xl border border-line bg-surface p-2 text-ink shadow-lg">
      {open && (
        <div id="ambient-panel" class="mb-2 w-56 space-y-2 p-1 text-sm">
          <label class="block">
            <span class="text-muted">Bản nhạc nền</span>
            <select
              class="field mt-1"
              value={trackId}
              onChange={(event) => {
                const id = event.currentTarget.value;
                setTrackId(id);
                remember({ volume, trackId: id });
                if (playing) play(id);
              }}
            >
              {tracks.map((track) => (
                <option value={track.id}>{track.name}</option>
              ))}
            </select>
          </label>
          <label class="block">
            <span class="text-muted">Âm lượng {Math.round(volume * 100)}%</span>
            <input
              class="w-full accent-brand"
              type="range"
              min="0"
              max="1"
              step="0.05"
              value={volume}
              onInput={(event) => {
                const value = Number(event.currentTarget.value);
                setVolume(value);
                ambient.current?.setVolume(value);
                remember({ volume: value, trackId });
              }}
            />
          </label>
        </div>
      )}
      <div class="flex items-center justify-end gap-1">
        <button type="button" class="btn" aria-pressed={playing} onClick={toggle}>
          <span aria-hidden="true">{playing ? '🔊' : '🔇'}</span>
          <span class="sr-only sm:not-sr-only">{playing ? 'Tắt nhạc' : 'Bật nhạc'}</span>
        </button>
        <button
          type="button"
          class="btn-ghost"
          aria-expanded={open}
          aria-controls="ambient-panel"
          aria-label="Tùy chỉnh nhạc nền"
          onClick={() => setOpen(!open)}
        >
          {open ? '✕' : '⚙'}
        </button>
      </div>
    </div>
  );
}
