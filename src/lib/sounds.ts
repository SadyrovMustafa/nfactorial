let audioCtx: AudioContext | null = null;

function ctx(): AudioContext | null {
  if (typeof window === "undefined") return null;
  const Ctx = window.AudioContext ?? (window as typeof window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;
  if (!audioCtx) audioCtx = new Ctx();
  return audioCtx;
}

function beep(
  frequency: number,
  durationMs: number,
  volume = 0.06,
  type: OscillatorType = "sine",
): void {
  const c = ctx();
  if (!c) return;
  if (c.state === "suspended") void c.resume();
  const osc = c.createOscillator();
  const gain = c.createGain();
  osc.type = type;
  osc.frequency.value = frequency;
  gain.gain.value = volume;
  const now = c.currentTime;
  osc.connect(gain);
  gain.connect(c.destination);
  osc.start(now);
  osc.stop(now + durationMs / 1000);
}

export function playClickSound(): void {
  beep(520, 35, 0.045, "square");
}

export function playWinSound(): void {
  const c = ctx();
  if (!c) return;
  if (c.state === "suspended") void c.resume();
  const now = c.currentTime;
  const notes = [523.25, 659.25, 783.99, 1046.5];
  notes.forEach((freq, i) => {
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = "triangle";
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0.0001, now + i * 0.07);
    gain.gain.exponentialRampToValueAtTime(0.07, now + i * 0.07 + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.07 + 0.18);
    osc.connect(gain);
    gain.connect(c.destination);
    osc.start(now + i * 0.07);
    osc.stop(now + i * 0.07 + 0.2);
  });
}
