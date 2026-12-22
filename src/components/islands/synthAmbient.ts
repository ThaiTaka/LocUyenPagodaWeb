// Web Audio fallback used while no CC0 audio file is configured.
export interface Ambient {
  /** Retry playback; only succeeds inside a user gesture when autoplay is blocked. */
  resume(): void;
  setVolume(value: number): void;
  stop(): void;
}

function noiseSource(ctx: AudioContext): AudioBufferSourceNode {
  const buffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  let last = 0;
  for (let i = 0; i < data.length; i++) {
    last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02; // brown noise: soft, no hiss
    data[i] = last * 3.5;
  }
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  source.loop = true;
  return source;
}

/** A single decaying tone, optionally gliding to another pitch. */
function tone(
  ctx: AudioContext,
  out: AudioNode,
  from: number,
  to: number,
  peak: number,
  secs: number,
) {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  const t = ctx.currentTime;
  osc.frequency.setValueAtTime(from, t);
  osc.frequency.exponentialRampToValueAtTime(to, t + secs * 0.6);
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.exponentialRampToValueAtTime(peak, t + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + secs);
  osc.connect(gain).connect(out);
  osc.start(t);
  osc.stop(t + secs);
}

export function startSynth(
  trackId: string,
  volume: number,
  onRunning: (running: boolean) => void,
): Ambient {
  const ctx = new AudioContext();
  const master = ctx.createGain();
  master.gain.value = volume;
  master.connect(ctx.destination);

  const water = trackId === 'stream-birds';
  const noise = noiseSource(ctx);
  const filter = ctx.createBiquadFilter();
  filter.type = water ? 'bandpass' : 'lowpass';
  filter.frequency.value = water ? 900 : 420;
  const bed = ctx.createGain();
  bed.gain.value = water ? 0.5 : 0.35;
  noise.connect(filter).connect(bed).connect(master);
  noise.start();

  // Slow swell, so wind and water do not sound static.
  const lfo = ctx.createOscillator();
  const depth = ctx.createGain();
  lfo.frequency.value = water ? 0.3 : 0.08;
  depth.gain.value = water ? 250 : 180;
  lfo.connect(depth).connect(filter.frequency);
  lfo.start();

  let timer = 0;
  const schedule = () => {
    // A blocked context has a frozen clock: queuing tones then would play them all at once.
    if (ctx.state === 'running') {
      if (water) {
        const base = 2200 + Math.random() * 1400;
        for (let i = 0; i < 3; i++) {
          window.setTimeout(() => {
            if (ctx.state === 'running') tone(ctx, master, base, base * 1.35, 0.06, 0.16);
          }, i * 180);
        }
      } else {
        const notes = [523.25, 587.33, 659.25, 783.99, 880];
        const note = notes[Math.floor(Math.random() * notes.length)]!;
        tone(ctx, master, note, note, 0.14, 5);
        tone(ctx, master, note * 2.76, note * 2.76, 0.04, 2.5);
      }
    }
    timer = window.setTimeout(schedule, 3500 + Math.random() * 5000);
  };
  timer = window.setTimeout(schedule, 800);

  const report = () => onRunning(ctx.state === 'running');
  ctx.onstatechange = report;
  const resume = () => void ctx.resume().then(report, report);
  report();
  resume();

  return {
    resume,
    setVolume: (value) => master.gain.setTargetAtTime(value, ctx.currentTime, 0.1),
    stop: () => {
      window.clearTimeout(timer);
      ctx.onstatechange = null;
      void ctx.close();
    },
  };
}
