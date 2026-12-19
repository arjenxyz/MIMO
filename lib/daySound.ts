/**
 * Short sounds for the national days, made in the browser with Web Audio: no recordings, so nothing to license.
 * The tunes are MIMO's own. They only start from a tap, never by themselves.
 */

type Ctx = AudioContext;

function tone(ctx: Ctx, out: AudioNode, freq: number, at: number, dur: number, type: OscillatorType, peak: number, glideTo?: number) {
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, at);
  if (glideTo) o.frequency.exponentialRampToValueAtTime(glideTo, at + dur);
  g.gain.setValueAtTime(0.0001, at);
  g.gain.exponentialRampToValueAtTime(peak, at + Math.min(0.03, dur / 4));
  g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
  o.connect(g).connect(out);
  o.start(at);
  o.stop(at + dur + 0.05);
}

/** A bell: a sine with two quiet overtones. */
function bell(ctx: Ctx, out: AudioNode, freq: number, at: number, dur = 1.2, peak = 0.18) {
  tone(ctx, out, freq, at, dur, "sine", peak);
  tone(ctx, out, freq * 2.01, at, dur * 0.6, "sine", peak * 0.25);
  tone(ctx, out, freq * 3.02, at, dur * 0.35, "sine", peak * 0.1);
}

function noise(ctx: Ctx, out: AudioNode, at: number, dur: number, peak: number, filter: { type: BiquadFilterType; freq: number; q?: number }) {
  const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
  const src = ctx.createBufferSource();
  src.buffer = buf;
  const f = ctx.createBiquadFilter();
  f.type = filter.type;
  f.frequency.value = filter.freq;
  f.Q.value = filter.q ?? 1;
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, at);
  g.gain.exponentialRampToValueAtTime(peak, at + Math.min(0.02, dur / 5));
  g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
  src.connect(f).connect(g).connect(out);
  src.start(at);
  src.stop(at + dur + 0.05);
}

/** A firework: a rising whistle, then a soft crackle. */
function firework(ctx: Ctx, out: AudioNode, at: number) {
  tone(ctx, out, 700, at, 0.45, "sine", 0.05, 1800);
  noise(ctx, out, at + 0.45, 0.5, 0.22, { type: "bandpass", freq: 2200, q: 0.7 });
  noise(ctx, out, at + 0.5, 0.9, 0.08, { type: "highpass", freq: 4000 });
}

const N: Record<string, number> = { C4: 261.6, D4: 293.7, E4: 329.6, F4: 349.2, G4: 392, A4: 440, B4: 493.9, C5: 523.3, D5: 587.3, E5: 659.3, F5: 698.5, G5: 784, A5: 880, C6: 1046.5, A3: 220, E3: 164.8 };

function melody(ctx: Ctx, out: AudioNode, notes: string, at: number, step: number, type: OscillatorType, peak: number) {
  notes.split(" ").forEach((n, i) => {
    if (n === "-") return;
    tone(ctx, out, N[n], at + i * step, step * 1.6, type, peak);
  });
}

/** Plays the day's sound; returns a function that stops it. */
export function playDaySound(id: string): () => void {
  const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AC) return () => {};
  const ctx = new AC();
  const out = ctx.createGain();
  out.gain.value = 0.9;
  out.connect(ctx.destination);
  const t = ctx.currentTime + 0.05;

  switch (id) {
    case "yilbasi":
      [0, 0.25, 0.5, 0.75].forEach((d, i) => bell(ctx, out, [N.G5, N.E5, N.C6, N.G5][i], t + d, 0.9, 0.12));
      firework(ctx, out, t + 1.1);
      firework(ctx, out, t + 1.9);
      break;
    case "23-nisan":
      melody(ctx, out, "C5 E5 G5 E5 F5 A5 G5 - E5 G5 C6", t, 0.16, "triangle", 0.12);
      noise(ctx, out, t + 1.9, 0.6, 0.05, { type: "bandpass", freq: 3000, q: 0.5 });
      break;
    case "1-mayis":
      melody(ctx, out, "E5 D5 C5 D5 E5 E5 G5", t, 0.26, "sine", 0.12);
      break;
    case "19-mayis":
      tone(ctx, out, 110, t, 1.3, "sawtooth", 0.05);
      tone(ctx, out, 146.8, t, 1.3, "sawtooth", 0.04);
      noise(ctx, out, t + 0.2, 2.6, 0.05, { type: "lowpass", freq: 600 });
      tone(ctx, out, 1300, t + 1.6, 0.25, "sine", 0.04, 900);
      tone(ctx, out, 1250, t + 1.95, 0.25, "sine", 0.03, 880);
      melody(ctx, out, "G4 C5 E5 G5", t + 2.3, 0.18, "triangle", 0.1);
      break;
    case "30-agustos":
      noise(ctx, out, t, 0.9, 0.12, { type: "bandpass", freq: 180, q: 0.8 });
      melody(ctx, out, "C4 C4 G4 - C5 E5 G5 - C5", t + 0.9, 0.15, "sawtooth", 0.035);
      melody(ctx, out, "C4 C4 G4 - C5 E5 G5 - C5", t + 0.9, 0.15, "triangle", 0.09);
      break;
    case "29-ekim":
      melody(ctx, out, "G4 C5 E5 G5 - E5 G5 C6", t, 0.15, "triangle", 0.11);
      melody(ctx, out, "G4 C5 E5 G5 - E5 G5 C6", t, 0.15, "sawtooth", 0.025);
      firework(ctx, out, t + 1.3);
      firework(ctx, out, t + 1.8);
      firework(ctx, out, t + 2.6);
      break;
    case "24-kasim":
      [N.C5, N.E5, N.G5, N.E5, N.C6].forEach((f, i) => bell(ctx, out, f, t + i * 0.28, 1, 0.1));
      break;
    case "18-mart":
      noise(ctx, out, t, 4, 0.04, { type: "lowpass", freq: 500 });
      bell(ctx, out, N.A3, t + 0.4, 3.2, 0.08);
      break;
    case "12-mart":
    case "15-temmuz":
      bell(ctx, out, N.A3, t, 3, 0.07);
      bell(ctx, out, N.E4, t + 1.2, 3, 0.05);
      break;
    case "10-kasim":
      // A single, low, quiet tone.
      bell(ctx, out, N.E3, t, 4, 0.06);
      break;
    default:
      bell(ctx, out, N.C5, t, 1, 0.1);
  }

  const stop = window.setTimeout(() => void ctx.close().catch(() => {}), 6000);
  return () => {
    window.clearTimeout(stop);
    void ctx.close().catch(() => {});
  };
}

/**
 * A long, steady siren for the 09.05 minute on 10 Kasım, made here (no recording). It rises slowly, holds and
 * fades at the end. Returns `running` false when the browser holds sound back until a tap; `resume` then starts it.
 */
export function playSiren(seconds: number): { running: boolean; resume: () => Promise<boolean>; stop: () => void } {
  const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AC || seconds <= 1) return { running: false, resume: async () => false, stop: () => {} };
  const ctx = new AC();
  const filter = ctx.createBiquadFilter();
  filter.type = "lowpass";
  filter.frequency.value = 1100;
  const out = ctx.createGain();
  filter.connect(out).connect(ctx.destination);

  const schedule = () => {
    const t = ctx.currentTime + 0.05;
    const end = t + seconds;
    out.gain.cancelScheduledValues(t);
    out.gain.setValueAtTime(0.0001, t);
    out.gain.exponentialRampToValueAtTime(0.07, t + 3);
    out.gain.setValueAtTime(0.07, Math.max(t + 3, end - 5));
    out.gain.exponentialRampToValueAtTime(0.0001, end);
    for (const detune of [-6, 6]) {
      const o = ctx.createOscillator();
      o.type = "sawtooth";
      o.detune.value = detune;
      o.frequency.setValueAtTime(220, t);
      o.frequency.exponentialRampToValueAtTime(420, t + 5);
      // A slow, small wobble, like a real siren far away.
      const lfo = ctx.createOscillator();
      const depth = ctx.createGain();
      lfo.frequency.value = 0.25;
      depth.gain.value = 5;
      lfo.connect(depth).connect(o.frequency);
      o.connect(filter);
      o.start(t);
      lfo.start(t);
      o.stop(end + 0.1);
      lfo.stop(end + 0.1);
    }
  };

  let started = false;
  if (ctx.state === "running") {
    schedule();
    started = true;
  }
  return {
    running: started,
    resume: async () => {
      if (started) return true;
      try {
        await ctx.resume();
      } catch {
        return false;
      }
      if (ctx.state !== "running") return false;
      schedule();
      started = true;
      return true;
    },
    stop: () => void ctx.close().catch(() => {}),
  };
}
