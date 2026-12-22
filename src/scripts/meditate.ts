// Bell, breathing guide and 108-bead counter on /tinh-tam.
const bell = document.querySelector<HTMLButtonElement>('[data-bell]');
let audio: AudioContext | undefined;

bell?.addEventListener('click', () => {
  audio ??= new AudioContext();
  void audio.resume();
  const t = audio.currentTime;
  // Inharmonic partials of a struck bowl bell: [ratio, loudness, seconds].
  for (const [ratio, peak, secs] of [
    [1, 0.3, 7],
    [2.01, 0.12, 5],
    [2.76, 0.08, 4],
    [5.4, 0.03, 2],
  ] as const) {
    const osc = audio.createOscillator();
    const gain = audio.createGain();
    osc.frequency.value = 196 * ratio;
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(peak, t + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + secs);
    osc.connect(gain).connect(audio.destination);
    osc.start(t);
    osc.stop(t + secs);
  }
  bell.classList.remove('is-ringing');
  void bell.offsetWidth; // restart the swing
  bell.classList.add('is-ringing');
  const holder = bell.querySelector('[data-ripples]')!;
  for (let i = 0; i < 3; i++) {
    const ripple = document.createElement('i');
    ripple.style.animationDelay = `${i * 0.5}s`;
    ripple.addEventListener('animationend', () => ripple.remove());
    holder.append(ripple);
  }
});

const breath = document.querySelector<HTMLElement>('[data-breath]');
const toggle = document.querySelector<HTMLButtonElement>('[data-breath-toggle]');
toggle?.addEventListener('click', () => {
  const on = breath!.classList.toggle('is-breathing');
  toggle.textContent = on ? 'Dừng lại' : 'Bắt đầu';
  toggle.setAttribute('aria-pressed', String(on));
});

const KEY = 'lu-mala';
const read = () => {
  try {
    return Math.max(0, Math.floor(Number(localStorage.getItem(KEY)) || 0));
  } catch {
    return 0;
  }
};
let count = read();
const beads = document.querySelectorAll('[data-bead]');
const value = document.querySelector('[data-count-value]');
const rounds = document.querySelector('[data-rounds]');

function render() {
  if (!value) return;
  const inRound = count && count % 108 === 0 ? 108 : count % 108;
  value.textContent = String(inRound);
  beads.forEach((bead, i) => bead.classList.toggle('is-done', i < Math.ceil(inRound / 3)));
  const full = Math.floor(count / 108);
  if (full) rounds!.textContent = `Đã trọn ${full} chuỗi. Hoan hỷ!`;
  else rounds!.textContent = 'Chạm vòng tròn sau mỗi câu niệm.';
}

function save() {
  try {
    localStorage.setItem(KEY, String(count));
  } catch {
    // Private mode: the count lives for this visit only.
  }
  render();
}

document.querySelector('[data-count]')?.addEventListener('click', () => {
  count += 1;
  save();
});
document.querySelector('[data-reset]')?.addEventListener('click', () => {
  count = 0;
  save();
});
render();
