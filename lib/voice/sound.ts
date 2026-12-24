"use client";

/** The ears of a voice room: who is talking, and the small sounds. One audio context for all of it. */
let ctx: AudioContext | null = null;
export function audioContext(): AudioContext | null {
  try {
    ctx ??= new AudioContext();
    if (ctx.state === "suspended") void ctx.resume();
    return ctx;
  } catch {
    return null;
  }
}

const TONES = { in: [523, 784], out: [659, 440], mute: [440, 330], unmute: [330, 440] } as const;
export function tone(name: keyof typeof TONES) {
  const c = audioContext();
  if (!c) return;
  TONES[name].forEach((f, i) => {
    const o = c.createOscillator();
    const g = c.createGain();
    const t = c.currentTime + 0.01 + i * 0.09;
    o.type = "triangle";
    o.frequency.value = f;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.09, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0008, t + 0.16);
    o.connect(g).connect(c.destination);
    o.start(t);
    o.stop(t + 0.18);
  });
}

/** Measures how loud a sound is, 0 to about 1. */
export function meter(stream: MediaStream): { level: () => number; stop: () => void } | null {
  const c = audioContext();
  if (!c || !stream.getAudioTracks().length) return null;
  try {
    const src = c.createMediaStreamSource(stream);
    const a = c.createAnalyser();
    a.fftSize = 512;
    src.connect(a);
    const buf = new Float32Array(a.fftSize);
    return {
      level: () => {
        a.getFloatTimeDomainData(buf);
        let sum = 0;
        for (const v of buf) sum += v * v;
        return Math.min(1, Math.sqrt(sum / buf.length) * 4);
      },
      stop: () => src.disconnect(),
    };
  } catch {
    return null;
  }
}
/** Loud enough to be talking. */
export const TALKING = 0.045;
