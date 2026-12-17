/**
 * Short tones for the Taboo game, made with Web Audio so no sound files are
 * downloaded. The class can turn them off; the choice stays on this device.
 */

export type TabooSound = "correct" | "taboo" | "pass" | "tick" | "end" | "win";

const KEY = "mimo-taboo-sound";

let ctx: AudioContext | null = null;

export function soundOn(): boolean {
  try {
    return localStorage.getItem(KEY) !== "off";
  } catch {
    return true;
  }
}

export function setSoundOn(on: boolean) {
  try {
    localStorage.setItem(KEY, on ? "on" : "off");
  } catch {
    // Blocked storage: the choice lasts for this visit only.
  }
}

function audio(): AudioContext | null {
  if (typeof window === "undefined") return null;
  const Ctor = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  if (!ctx) ctx = new Ctor();
  if (ctx.state === "suspended") void ctx.resume();
  return ctx;
}

/** Call from a tap, so phones allow sound later in the turn. */
export function unlockSound() {
  audio();
}

function tone(a: AudioContext, freq: number, start: number, length: number, type: OscillatorType, volume: number, slideTo?: number) {
  const o = a.createOscillator();
  const g = a.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, start);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, start + length);
  g.gain.setValueAtTime(0.0001, start);
  g.gain.exponentialRampToValueAtTime(volume, start + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, start + length);
  o.connect(g).connect(a.destination);
  o.start(start);
  o.stop(start + length + 0.02);
}

export function playSound(kind: TabooSound) {
  if (!soundOn()) return;
  const a = audio();
  if (!a) return;
  const t = a.currentTime + 0.01;
  switch (kind) {
    case "correct":
      tone(a, 660, t, 0.12, "sine", 0.22);
      tone(a, 990, t + 0.08, 0.18, "sine", 0.2);
      break;
    case "taboo":
      tone(a, 180, t, 0.32, "square", 0.08, 120);
      break;
    case "pass":
      tone(a, 420, t, 0.14, "triangle", 0.18, 300);
      break;
    case "tick":
      tone(a, 1200, t, 0.04, "square", 0.04);
      break;
    case "end":
      tone(a, 520, t, 0.18, "triangle", 0.2);
      tone(a, 390, t + 0.2, 0.18, "triangle", 0.2);
      tone(a, 260, t + 0.4, 0.4, "triangle", 0.22);
      break;
    case "win":
      [523, 659, 784, 1047].forEach((f, i) => tone(a, f, t + i * 0.11, 0.22, "sine", 0.2));
      break;
  }
}
