import { useEffect, useRef, useState } from 'preact/hooks';
import { startSynth, type Ambient } from './synthAmbient';

interface Track {
  id: string;
  name: string;
  src: string | null;
}

const KEY = 'locuyen-ambient';
// Scrolling does not count as a user gesture in current browsers, but retrying on it is harmless.
const UNLOCK_EVENTS = [
  'pointerdown',
  'pointerup',
  'keydown',
  'touchstart',
  'touchend',
  'click',
  'scroll',
];

function startFile(
  src: string,
  volume: number,
  onRunning: (running: boolean) => void,
  onBroken: () => void,
): Ambient {
  const audio = new Audio(src);
  audio.loop = true;
  audio.volume = volume;
  audio.onplaying = () => onRunning(true);
  audio.onpause = () => onRunning(false);
  audio.onerror = onBroken;
  const resume = () => void audio.play().catch(() => onRunning(false));
  resume();
  return {
    resume,
    setVolume: (value) => (audio.volume = value),
    stop: () => {
      audio.onpause = audio.onerror = null;
      audio.pause();
    },
  };
}

type Status = 'off' | 'waiting' | 'playing';

const LABELS: Record<Status, string> = {
  off: 'Bật nhạc',
  waiting: 'Chạm để phát nhạc',
  playing: 'Tắt nhạc',
};

// Tries to play on load; browsers that block autoplay start it at the first gesture instead.
// A visitor who turned it off stays off on later pages.
export default function AmbientPlayer({ tracks }: { tracks: Track[] }) {
  const [status, setStatus] = useState<Status>('off');
  const [open, setOpen] = useState(false);
  const prefs = useRef({ volume: 0.3, trackId: tracks[0]!.id, off: false });
  const [, redraw] = useState(0);
  const ambient = useRef<Ambient | null>(null);
  const root = useRef<HTMLDivElement>(null);

  const remember = (change: Partial<typeof prefs.current>) => {
    Object.assign(prefs.current, change);
    redraw((n) => n + 1);
    try {
      localStorage.setItem(KEY, JSON.stringify(prefs.current));
    } catch {
      // Preference is optional.
    }
  };

  const onRunning = (running: boolean) => setStatus(running ? 'playing' : 'waiting');

  const start = () => {
    ambient.current?.stop();
    const { trackId, volume } = prefs.current;
    const track = tracks.find((item) => item.id === trackId)!;
    const synth = () => {
      ambient.current = startSynth(trackId, volume, onRunning);
    };
    if (!track.src) return synth();
    ambient.current = startFile(track.src, volume, onRunning, () => {
      ambient.current?.stop();
      synth();
    });
  };

  const stop = () => {
    ambient.current?.stop();
    ambient.current = null;
    setStatus('off');
  };

  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<typeof prefs.current>;
      if (typeof saved.volume === 'number' && saved.volume >= 0 && saved.volume <= 1) {
        prefs.current.volume = saved.volume;
      }
      if (tracks.some((track) => track.id === saved.trackId))
        prefs.current.trackId = saved.trackId!;
      prefs.current.off = saved.off === true;
      redraw((n) => n + 1);
    } catch {
      // Keep the defaults.
    }
    if (!prefs.current.off) {
      setStatus('waiting');
      start();
    }
    return () => ambient.current?.stop();
  }, []);

  useEffect(() => {
    if (status !== 'waiting') return;
    const unlock = (event: Event) => {
      // The player's own buttons handle their clicks.
      if (!root.current?.contains(event.target as Node)) ambient.current?.resume();
    };
    UNLOCK_EVENTS.forEach((name) => addEventListener(name, unlock, { passive: true }));
    return () => UNLOCK_EVENTS.forEach((name) => removeEventListener(name, unlock));
  }, [status]);

  const toggle = () => {
    if (status === 'playing') {
      remember({ off: true });
      return stop();
    }
    remember({ off: false });
    if (status === 'waiting') return ambient.current?.resume();
    start();
  };

  const { volume, trackId } = prefs.current;

  return (
    <div
      ref={root}
      class="fixed right-3 bottom-3 z-40 rounded-xl border border-line bg-surface p-1.5 text-ink shadow-md"
    >
      {open && (
        <div id="ambient-panel" class="mb-2 w-56 space-y-2 p-1 text-sm">
          <label class="block">
            <span class="text-muted">Bản nhạc nền</span>
            <select
              class="field mt-1"
              value={trackId}
              onChange={(event) => {
                remember({ trackId: event.currentTarget.value });
                if (status !== 'off') start();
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
                ambient.current?.setVolume(value);
                remember({ volume: value });
              }}
            />
          </label>
        </div>
      )}
      <div class="flex items-center justify-end gap-1">
        <button
          type="button"
          class="btn"
          data-ambient={status}
          aria-pressed={status === 'playing'}
          onClick={toggle}
        >
          <svg
            class="h-5 w-5"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            aria-hidden="true"
          >
            <path d="M4 9v6h4l5 4V5L8 9H4Z" />
            {status === 'playing' ? (
              <path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a9 9 0 0 1 0 12" />
            ) : (
              <path d="m16 9 6 6m0-6-6 6" />
            )}
          </svg>
          <span class="sr-only sm:not-sr-only">{LABELS[status]}</span>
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
