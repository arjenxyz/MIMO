"use client";

import type { Mood, Sfx } from "./episode1";

/**
 * The sound of the series. Every sound is made in the browser with Web Audio,
 * so there are no files to load and no licences to keep.
 */

/** A phrase per mood: notes as half steps from A3, one per beat; null is a rest. */
const MUSIC: Record<Exclude<Mood, "none">, { beat: number; wave: OscillatorType; lead: (number | null)[]; bass: number[]; gain: number }> = {
  sunny: { beat: 0.25, wave: "square", lead: [3, null, 7, 10, 12, null, 10, 7, 8, null, 12, 15, 14, null, 10, null], bass: [-21, -21, -16, -14], gain: 0.028 },
  tense: { beat: 0.25, wave: "square", lead: [0, 1, 0, 1, 0, 1, 0, 1], bass: [-24, -23], gain: 0.026 },
  hero: { beat: 0.22, wave: "sawtooth", lead: [0, 7, 12, 7, 3, 7, 15, 7, -4, 3, 8, 3, -2, 5, 10, 14], bass: [-24, -21, -28, -26], gain: 0.032 },
  evening: { beat: 0.6, wave: "sine", lead: [3, 7, 10, 14, null, 10, 7, null, 0, 3, 7, 12, null, 7, 3, null], bass: [-21, -24, -28, -26], gain: 0.085 },
  dark: { beat: 0.8, wave: "triangle", lead: [0, null, 1, null, -4, null, null, null], bass: [-24, -24, -28, -23], gain: 0.06 },
};
const hz = (n: number) => 220 * 2 ** (n / 12);

export class SeriesSound {
  private ctx: AudioContext | null = null;
  private out: GainNode | null = null;
  private noise: AudioBuffer | null = null;
  private muted = false;

  /** Call this from a tap or a key press: browsers only start sound then. */
  start() {
    if (!this.ctx) {
      const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AC) return;
      const ctx = new AC();
      const limit = ctx.createDynamicsCompressor();
      this.out = ctx.createGain();
      this.out.gain.value = this.muted ? 0 : 0.8;
      this.out.connect(limit).connect(ctx.destination);
      this.noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
      const d = this.noise.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      this.ctx = ctx;
    }
    void this.ctx.resume().catch(() => {});
  }
  stop() {
    void this.ctx?.suspend().catch(() => {});
  }
  close() {
    void this.ctx?.close().catch(() => {});
    this.ctx = null;
  }
  mute(on: boolean) {
    this.muted = on;
    if (this.ctx && this.out) this.out.gain.setTargetAtTime(on ? 0 : 0.8, this.ctx.currentTime, 0.02);
  }

  private tone(wave: OscillatorType, from: number, to: number, len: number, gain: number, wait = 0) {
    const { ctx, out } = this;
    if (!ctx || !out) return;
    const at = ctx.currentTime + wait;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = wave;
    o.frequency.setValueAtTime(from, at);
    o.frequency.exponentialRampToValueAtTime(Math.max(20, to), at + len);
    g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(gain, at + Math.min(0.02, len / 4));
    g.gain.exponentialRampToValueAtTime(0.0001, at + len);
    o.connect(g).connect(out);
    o.start(at);
    o.stop(at + len + 0.05);
  }
  private hiss(type: BiquadFilterType, from: number, to: number, len: number, gain: number, rise = 0.01) {
    const { ctx, out, noise } = this;
    if (!ctx || !out || !noise) return;
    const at = ctx.currentTime;
    const s = ctx.createBufferSource();
    const f = ctx.createBiquadFilter();
    const g = ctx.createGain();
    s.buffer = noise;
    s.loop = true;
    f.type = type;
    f.frequency.setValueAtTime(from, at);
    f.frequency.exponentialRampToValueAtTime(to, at + len);
    g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(gain, at + rise);
    g.gain.exponentialRampToValueAtTime(0.0001, at + len);
    s.connect(f).connect(g).connect(out);
    s.start(at);
    s.stop(at + len + 0.05);
  }

  play(name: Sfx) {
    switch (name) {
      case "hop":
        return this.tone("square", 260, 620, 0.16, 0.06);
      case "splash":
        this.hiss("bandpass", 1800, 500, 0.7, 0.5);
        return this.tone("sine", 300, 70, 0.3, 0.3);
      case "rumble":
        return this.hiss("lowpass", 140, 60, 2.2, 0.9, 0.5);
      case "glow":
        [0, 4, 7, 12, 16, 19, 24].forEach((n, i) => this.tone("triangle", hz(n), hz(n) * 1.01, 1.1, 0.09, i * 0.09));
        return this.hiss("highpass", 1500, 7000, 1.8, 0.09, 1);
      case "whoosh":
        return this.hiss("bandpass", 350, 2600, 0.5, 0.55, 0.3);
      case "hit":
        this.hiss("lowpass", 3500, 180, 0.28, 1);
        return this.tone("sine", 170, 38, 0.4, 0.9);
      case "boom":
        this.hiss("lowpass", 600, 50, 1.4, 0.7);
        return this.tone("sine", 80, 26, 1.1, 0.7);
      case "wind":
        return this.hiss("bandpass", 420, 700, 3, 0.08, 1.2);
      case "heart":
        this.tone("sine", 70, 42, 0.18, 0.8);
        return this.tone("sine", 62, 38, 0.2, 0.55, 0.24);
      case "thunder":
        this.hiss("lowpass", 2500, 60, 2.4, 0.9);
        return this.tone("sine", 60, 24, 1.8, 0.5);
      case "off":
        return this.tone("sawtooth", 180, 30, 0.6, 0.12);
    }
  }

  /** Plays the notes that start between two moments of a shot. */
  music(mood: Mood, from: number, to: number) {
    if (mood === "none") return;
    const m = MUSIC[mood];
    for (let i = Math.floor(from / m.beat) + 1; i <= Math.floor(to / m.beat); i++) {
      const n = m.lead[i % m.lead.length];
      if (n !== null) this.tone(m.wave, hz(n), hz(n), m.beat * (mood === "evening" || mood === "dark" ? 2.4 : 0.9), m.gain);
      if (i % 4 === 0) {
        const b = hz(m.bass[Math.floor(i / 4) % m.bass.length]);
        this.tone("triangle", b * 2, b * 2, m.beat * 3.8, 0.14);
      }
    }
  }
}
