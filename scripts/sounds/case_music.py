"""
Makes the music and two sounds for the detective case, from nothing but maths.
No samples or recordings are used, so the files are MIMO's own.

  python3 scripts/sounds/case_music.py        (needs numpy and ffmpeg)

Writes to public/sounds/:
  music-case-story.mp3   slow noir jazz, loops: the story, the clues, the answers
  music-case-think.mp3   ticking suspense, loops: while the class answers
  music-case-solved.mp3  the case is solved, plays once
  stamp.mp3              a rubber stamp on paper
  type.mp3               one typewriter key
"""

import os
import subprocess
import tempfile
import wave

import numpy as np

SR = 44100
rng = np.random.default_rng(7)
OUT = os.path.join(os.path.dirname(__file__), "..", "..", "public", "sounds")


def hz(m):
    return 440.0 * 2 ** ((m - 69) / 12)


def t_(dur):
    return np.arange(int(dur * SR)) / SR


def band(x, lo, hi):
    """Keeps lo..hi Hz of x (an FFT filter with soft edges)."""
    n = len(x)
    f = np.fft.rfftfreq(n, 1 / SR)
    X = np.fft.rfft(x)
    m = np.clip((f - lo) / (lo * 0.5 + 1), 0, 1) * np.clip((hi - f) / (hi * 0.3 + 1), 0, 1)
    return np.fft.irfft(X * m, n)


def adsr(n, a=0.005, decay=3.0):
    t = np.arange(n) / SR
    e = np.exp(-t * decay)
    k = max(1, int(a * SR))
    e[:k] *= np.linspace(0, 1, k)
    return e


# ───────────────────────── instruments ─────────────────────────


def bass(m, dur):
    t = t_(dur)
    f = hz(m)
    out = np.zeros_like(t)
    for h, (a, d) in enumerate([(1, 2.6), (0.55, 4), (0.28, 6), (0.12, 9), (0.05, 12)], 1):
        out += a * np.sin(2 * np.pi * f * h * t) * np.exp(-t * d)
    out *= adsr(len(t), 0.006, 0.4)
    # the finger on the string
    thump = band(rng.standard_normal(len(t)), 60, 900) * np.exp(-t * 60) * 0.25
    return (out + thump) * 0.5


def pizz(m, dur):
    t = t_(dur)
    f = hz(m)
    out = sum(a * np.sin(2 * np.pi * f * h * t) for h, a in [(1, 1), (2, 0.4), (3, 0.2), (4, 0.08)])
    return out * adsr(len(t), 0.003, 9) * 0.35


def vibe(m, dur, trem=5.5):
    t = t_(dur)
    f = hz(m)
    out = np.sin(2 * np.pi * f * t) + 0.18 * np.sin(2 * np.pi * f * 4.0 * t) * np.exp(-t * 6) + 0.05 * np.sin(2 * np.pi * f * 9.9 * t) * np.exp(-t * 12)
    out *= 1 - 0.28 * (0.5 + 0.5 * np.sin(2 * np.pi * trem * t))
    return out * adsr(len(t), 0.003, 1.1) * 0.22


def keys(m, dur):
    """A soft electric piano note."""
    t = t_(dur)
    f = hz(m)
    out = np.sin(2 * np.pi * f * t + 0.6 * np.sin(2 * np.pi * f * t) * np.exp(-t * 3))
    out += 0.12 * np.sin(2 * np.pi * f * 2 * t) * np.exp(-t * 4)
    return out * adsr(len(t), 0.008, 1.4) * 0.12


def ride(dur=0.9, level=0.035):
    t = t_(dur)
    n = band(rng.standard_normal(len(t)), 5000, 15000) * np.exp(-t * 5)
    ping = sum(np.sin(2 * np.pi * f * t) for f in (3150, 4420, 5933)) * np.exp(-t * 7) * 0.08
    return (n + ping) * level


def brush(dur=0.35, level=0.07):
    t = t_(dur)
    e = np.minimum(1, t / 0.03) * np.exp(-t * 9)
    return band(rng.standard_normal(len(t)), 1500, 9000) * e * level


def kick(dur=0.5, level=0.5, f0=95, f1=42):
    t = t_(dur)
    f = f1 + (f0 - f1) * np.exp(-t * 18)
    ph = 2 * np.pi * np.cumsum(f) / SR
    return np.sin(ph) * np.exp(-t * 9) * level


def tick(f=2600, level=0.12):
    t = t_(0.08)
    click = band(rng.standard_normal(len(t)), 2500, 12000) * np.exp(-t * 400) * 0.6
    return (click + np.sin(2 * np.pi * f * t) * np.exp(-t * 90)) * level


def crash(dur=3.0, level=0.07):
    t = t_(dur)
    return band(rng.standard_normal(len(t)), 3000, 16000) * np.exp(-t * 1.4) * np.minimum(1, t / 0.004) * level


# ───────────────────────── mixing ─────────────────────────


class Track:
    def __init__(self, seconds, loop):
        self.n = int(seconds * SR)
        self.L = np.zeros(self.n)
        self.R = np.zeros(self.n)
        self.loop = loop

    def add(self, x, at, pan=0.0, gain=1.0):
        i = int(at * SR)
        if i >= self.n:
            return
        l = np.sqrt(0.5 * (1 - pan)) * gain
        r = np.sqrt(0.5 * (1 + pan)) * gain
        end = i + len(x)
        if end <= self.n:
            self.L[i:end] += x * l
            self.R[i:end] += x * r
        elif self.loop:
            k = self.n - i
            self.L[i:] += x[:k] * l
            self.R[i:] += x[:k] * r
            rest = x[k:][: self.n]
            self.L[: len(rest)] += rest * l
            self.R[: len(rest)] += rest * r
        else:
            k = self.n - i
            self.L[i:] += x[:k] * l
            self.R[i:] += x[:k] * r

    def reverb(self, wet=0.22, length=2.2, decay=0.55):
        t = t_(length)
        for ch, seed in (("L", 1), ("R", 2)):
            r = np.random.default_rng(seed)
            ir = band(r.standard_normal(len(t)), 200, 7000) * np.exp(-t / decay)
            ir /= np.sqrt(np.sum(ir**2))
            x = getattr(self, ch)
            if self.loop:
                # The tail runs round to the start, so the loop has no seam.
                h = np.zeros(self.n)
                h[: len(ir)] = ir[: self.n]
                y = np.fft.irfft(np.fft.rfft(x) * np.fft.rfft(h), self.n)
            else:
                m = self.n + len(ir)
                y = np.fft.irfft(np.fft.rfft(x, m) * np.fft.rfft(ir, m), m)[: self.n]
            setattr(self, ch, x + wet * y)

    def fade(self, inn=0.0, out=0.0):
        if inn:
            k = int(inn * SR)
            self.L[:k] *= np.linspace(0, 1, k)
            self.R[:k] *= np.linspace(0, 1, k)
        if out:
            k = int(out * SR)
            w = np.linspace(1, 0, k) ** 1.5
            self.L[-k:] *= w
            self.R[-k:] *= w

    def save(self, name, rms_db=-19.0):
        st = np.stack([self.L, self.R], 1)
        rms = np.sqrt(np.mean(st**2)) + 1e-9
        st *= 10 ** (rms_db / 20) / rms
        peak = np.max(np.abs(st))
        if peak > 0.89:
            st = np.tanh(st / 0.89) * 0.89  # a gentle limit, no hard clipping
        write_mp3(st, name)


def write_mp3(st, name):
    pcm = (np.clip(st, -1, 1) * 32767).astype("<i2")
    with tempfile.NamedTemporaryFile(suffix=".wav", delete=False) as f:
        path = f.name
    with wave.open(path, "wb") as w:
        w.setnchannels(pcm.shape[1] if pcm.ndim == 2 else 1)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes(pcm.tobytes())
    dest = os.path.join(OUT, name)
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", path, "-codec:a", "libmp3lame", "-b:a", "112k", dest], check=True)
    os.unlink(path)
    print("wrote", name, f"{len(pcm) / SR:.1f}s")


# ───────────────────────── 1. the story: noir jazz ─────────────────────────


def story():
    bpm = 72
    beat = 60 / bpm
    bar = 4 * beat
    swing = beat * 2 / 3  # the "and" comes late
    # (bass root, chord notes) — two bars each
    chords = [
        (33, [60, 64, 67, 71]),  # Am9
        (29, [57, 60, 64, 67]),  # Fmaj9
        (38, [53, 57, 60, 64]),  # Dm9
        (40, [56, 59, 62, 65]),  # E7(b9)
        (33, [60, 64, 67, 71]),  # Am9
        (29, [57, 60, 64, 67]),  # Fmaj9
        (35, [57, 62, 65, 69]),  # Bm7(b5)
        (40, [56, 59, 62, 65]),  # E7(b9)
    ]
    bars = len(chords) * 2
    tr = Track(bars * bar, loop=True)
    third = {33: 3, 29: 4, 38: 3, 40: 4, 35: 3}
    for ci, (root, notes) in enumerate(chords):
        nxt = chords[(ci + 1) % len(chords)][0]
        for half in range(2):
            b0 = (ci * 2 + half) * bar
            walk = [root, root + 7, root + 12, root + 10] if half == 0 else [root + 7, root + third[root], root + 2, nxt + 1 if nxt < root else nxt - 1]
            for k, m in enumerate(walk):
                tr.add(bass(m, beat * 1.1), b0 + k * beat, pan=-0.05, gain=1.0 if k % 2 == 0 else 0.85)
            # piano comping: beat 1, and the late "and" of 2
            hits = [(0, 1.6, 1.0), (beat + swing, 0.6, 0.75)] if half == 0 else [(beat * 0.0 + swing, 0.5, 0.6), (2 * beat + swing, 1.4, 0.85)]
            for at, d, g in hits:
                for j, m in enumerate(notes):
                    tr.add(keys(m, d * beat + 0.6), b0 + at + j * 0.012, pan=0.25, gain=g)
            # drums: soft kick, brush on 2 and 4, swung ride
            tr.add(kick(level=0.22, f0=80, f1=40), b0, gain=1)
            tr.add(kick(level=0.16, f0=80, f1=40), b0 + 2 * beat)
            for k in (1, 3):
                tr.add(brush(), b0 + k * beat - 0.03, pan=-0.2)
            for k, at in enumerate([0, beat, beat + swing, 2 * beat, 3 * beat, 3 * beat + swing]):
                tr.add(ride(level=0.032 if k in (0, 1, 3, 4) else 0.02), b0 + at, pan=0.45)
    # A slow vibraphone tune over the second half, a few hints in the first.
    tune = [
        (1, 0, 76, 3), (3, 2, 74, 2), (5, 0, 72, 1), (5, 1.67, 74, 1), (5, 2, 72, 2),
        (8, 0, 76, 1.5), (8, 1.67, 79, 1), (8, 3, 76, 1), (9, 0, 74, 2), (9, 2.67, 72, 1.5),
        (10, 0, 72, 1), (10, 1, 69, 3), (11, 2, 68, 2),
        (12, 0, 76, 1), (12, 1.67, 75, 1), (12, 2.67, 74, 1), (13, 0, 72, 3),
        (14, 0, 74, 1.5), (14, 2, 77, 2), (15, 0, 76, 1.5), (15, 2, 68, 2),
    ]
    for b, at, m, d in tune:
        tr.add(vibe(m, d * beat + 1.2), b * bar + at * beat, pan=-0.3, gain=1.0)
    tr.reverb(wet=0.28, length=2.6, decay=0.7)
    tr.save("music-case-story.mp3", rms_db=-20)


# ───────────────────────── 2. thinking: ticking suspense ─────────────────────────


def think():
    bpm = 96
    beat = 60 / bpm
    bar = 4 * beat
    figs = [[45, 48, 52, 48], [45, 48, 53, 48], [45, 50, 53, 50], [44, 47, 52, 47]]  # Am, F/A, Dm/A, E/G#
    bars = 16
    tr = Track(bars * bar, loop=True)
    t = t_(bars * bar)
    # a low, slowly breathing drone on A
    drone = (np.sin(2 * np.pi * hz(33) * t) + 0.5 * np.sin(2 * np.pi * hz(40) * t * 1.001)) * (0.55 + 0.45 * np.sin(2 * np.pi * t / (bar * 2) - np.pi / 2))
    tr.add(drone * 0.07, 0)
    air = band(rng.standard_normal(len(t)), 300, 2500) * 0.012 * (0.6 + 0.4 * np.sin(2 * np.pi * t / (bar * 4)))
    tr.add(air, 0, pan=0.3)
    for b in range(bars):
        b0 = b * bar
        fig = figs[(b // 2) % 4]
        for k in range(8):
            m = fig[k % 4] + (12 if b >= 8 and k % 4 == 2 else 0)
            tr.add(pizz(m, beat * 0.6), b0 + k * beat / 2, pan=0.3 if k % 2 else -0.3, gain=1.0 if k % 2 == 0 else 0.7)
        for k in range(4):
            tr.add(tick(2600 if k % 2 == 0 else 1900, level=0.09), b0 + k * beat, pan=0.6)
        # a heartbeat on 1
        tr.add(kick(level=0.4, f0=70, f1=38), b0)
        tr.add(kick(level=0.25, f0=70, f1=38), b0 + 0.26)
        if b >= 8:
            # high strings, shaking, a little higher every two bars
            m = [76, 77, 79, 80][(b - 8) // 2]
            tt = t_(bar)
            s = (np.sin(2 * np.pi * hz(m) * tt) + 0.3 * np.sin(2 * np.pi * hz(m) * 2 * tt)) * (0.5 + 0.5 * np.sin(2 * np.pi * 7.5 * tt))
            s *= np.minimum(1, tt / 0.8) * np.minimum(1, (bar - tt) / 0.2)
            tr.add(s * 0.03, b0, pan=-0.4)
    tr.reverb(wet=0.25, length=2.0, decay=0.5)
    tr.save("music-case-think.mp3", rms_db=-21)


# ───────────────────────── 3. solved ─────────────────────────


def solved():
    bpm = 112
    beat = 60 / bpm
    tr = Track(11.5, loop=False)
    # a quick brush roll into the first chord
    for k in range(8):
        tr.add(brush(0.2, 0.05 + k * 0.012), k * beat / 4, pan=-0.2)
    up = [57, 61, 64, 69, 73, 76]
    for k, m in enumerate(up):
        tr.add(vibe(m, 1.6), 2 * beat + k * beat / 3, pan=-0.3 + k * 0.1, gain=1.2)
    start = 4 * beat
    chord = [57, 61, 64, 68, 71]  # A maj9
    for j, m in enumerate(chord):
        tr.add(keys(m, 6), start + j * 0.015, pan=0.25, gain=1.3)
    tr.add(bass(33, 3), start)
    tr.add(kick(level=0.45), start)
    tr.add(crash(4.5, 0.06), start, pan=0.4)
    tune = [(0, 76, 1), (1, 78, 1), (2, 80, 1), (3, 81, 3), (6, 80, 0.5), (6.5, 81, 0.5), (7, 85, 4)]
    for at, m, d in tune:
        tr.add(vibe(m, d * beat + 1.5), start + 1 * beat + at * beat, pan=-0.25, gain=1.3)
    walk = [33, 37, 40, 42, 45, 44, 42, 40, 33]
    for k, m in enumerate(walk):
        tr.add(bass(m, beat * 1.1), start + (k + 1) * beat)
        tr.add(ride(level=0.04), start + (k + 1) * beat, pan=0.45)
    end = start + 9 * beat
    for j, m in enumerate([45, 57, 61, 64, 68, 71, 76]):
        tr.add(keys(m, 5) if m > 50 else bass(m, 4), end + j * 0.02, pan=0.2, gain=1.4)
    tr.add(crash(4.5, 0.07), end, pan=-0.3)
    tr.add(kick(level=0.5), end)
    tr.reverb(wet=0.3, length=2.8, decay=0.8)
    tr.fade(inn=0.02, out=2.5)
    tr.save("music-case-solved.mp3", rms_db=-19)


# ───────────────────────── sounds ─────────────────────────


def stamp():
    tr = Track(0.7, loop=False)
    tr.add(kick(0.4, 0.9, f0=120, f1=55), 0)
    t = t_(0.25)
    slap = band(rng.standard_normal(len(t)), 400, 6000) * np.exp(-t * 35) * 0.5
    tr.add(slap, 0.005)
    tr.reverb(wet=0.12, length=0.5, decay=0.12)
    tr.fade(out=0.15)
    tr.save("stamp.mp3", rms_db=-14)


def typekey():
    tr = Track(0.18, loop=False)
    t = t_(0.12)
    clack = band(rng.standard_normal(len(t)), 1200, 9000) * np.exp(-t * 160) * 0.8
    body = np.sin(2 * np.pi * 900 * t) * np.exp(-t * 70) * 0.3
    tr.add(clack + body, 0)
    tr.add(tick(3400, 0.25), 0.03)
    tr.fade(out=0.05)
    tr.save("type.mp3", rms_db=-16)


if __name__ == "__main__":
    story()
    think()
    solved()
    stamp()
    typekey()
