"use client";

import type { RealtimeChannel } from "@supabase/supabase-js";
import { supabase } from "@/lib/store/remote";
import { fairIndex } from "./draw";

/**
 * The link between the board and the teacher's phone.
 *
 * Pairing: the board shows a one-time 6-digit code (and a QR with it) and listens on a channel
 * named after the code. The phone sends its public key there; the board answers with its own
 * public key and, sealed with the key both now share (ECDH P-256 → AES-GCM), the name of a new
 * private channel. The board then leaves the pairing channel, so the code is used up: a photo of
 * the QR is worth nothing, and anyone who only listened saw two public keys and nothing else.
 *
 * After that every message is sealed (AES-GCM) and carries a time stamp that must grow, so a
 * message can't be read, changed or played again by anyone else. Nothing is stored on the server:
 * realtime messages pass through and are gone. Names never leave the board.
 */

export type ScoreScale = 5 | 10 | 100;

export type RemoteCmd =
  | { k: "sync" }
  | { k: "speaker" }
  | { k: "draw" }
  | { k: "score"; q: number; v: number | null }
  | { k: "timer"; on: boolean }
  | { k: "skipName" }
  | { k: "leave" };

export type RemoteState = {
  step: "idle" | "turn" | "spinning" | "question" | "name";
  speaker: number | null;
  nextSpeaker: number;
  question: { n: number; q: string } | null;
  asked: number;
  perSpeaker: number;
  canDraw: boolean;
  scale: ScoreScale;
  score: number | null;
  seconds: number;
  left: number | null;
};

const PAIR_EVENT = "pair";
const LINK_EVENT = "link";

type Box = { iv: string; ct: string };

const b64 = (buf: ArrayBuffer | Uint8Array) => btoa(String.fromCharCode(...new Uint8Array(buf as ArrayBuffer)));
const unb64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

async function keyPair() {
  return crypto.subtle.generateKey({ name: "ECDH", namedCurve: "P-256" }, false, ["deriveKey"]);
}
async function publicOf(pair: CryptoKeyPair) {
  return b64(await crypto.subtle.exportKey("raw", pair.publicKey));
}
async function shared(pair: CryptoKeyPair, theirs: string) {
  const pub = await crypto.subtle.importKey("raw", unb64(theirs), { name: "ECDH", namedCurve: "P-256" }, false, []);
  return crypto.subtle.deriveKey({ name: "ECDH", public: pub }, pair.privateKey, { name: "AES-GCM", length: 256 }, true, ["encrypt", "decrypt"]);
}
async function exportKey(k: CryptoKey) {
  return b64(await crypto.subtle.exportKey("raw", k));
}
async function importKey(raw: string) {
  return crypto.subtle.importKey("raw", unb64(raw), { name: "AES-GCM" }, true, ["encrypt", "decrypt"]);
}
async function seal(key: CryptoKey, value: unknown): Promise<Box> {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, new TextEncoder().encode(JSON.stringify(value)));
  return { iv: b64(iv), ct: b64(ct) };
}
async function open<T>(key: CryptoKey, box: Box): Promise<T | null> {
  try {
    const pt = await crypto.subtle.decrypt({ name: "AES-GCM", iv: unb64(box.iv) }, key, unb64(box.ct));
    return JSON.parse(new TextDecoder().decode(pt)) as T;
  } catch {
    return null;
  }
}

/** A 6-digit code, every one equally likely. */
export function pairCode() {
  return String(fairIndex(1_000_000)).padStart(6, "0");
}

function join(name: string, onEvent: (event: string, payload: unknown) => void): Promise<RealtimeChannel | null> {
  const sb = supabase();
  if (!sb) return Promise.resolve(null);
  return new Promise((resolve) => {
    const ch = sb.channel(name, { config: { broadcast: { self: false, ack: false } } });
    for (const ev of [PAIR_EVENT, LINK_EVENT]) ch.on("broadcast", { event: ev }, (m) => onEvent(ev, m.payload));
    let done = false;
    ch.subscribe((status) => {
      if (done) return;
      if (status === "SUBSCRIBED") {
        done = true;
        resolve(ch);
      } else if (status === "CHANNEL_ERROR" || status === "TIMED_OUT") {
        done = true;
        void sb.removeChannel(ch);
        resolve(null);
      }
    });
  });
}
function leave(ch: RealtimeChannel | null) {
  if (ch) void supabase()?.removeChannel(ch);
}

type Saved = { room: string; key: string };
type Sealed = { box: Box };
type Message<T> = { at: number; body: T };

/** Sends sealed messages with a growing time stamp, and opens only newer ones. */
class Pipe<In, Out> {
  private last = 0;
  private sent = 0;
  constructor(
    private ch: RealtimeChannel,
    private key: CryptoKey,
    private onIn: (m: In) => void,
  ) {}
  async receive(payload: unknown) {
    const box = (payload as Sealed | null)?.box;
    if (!box) return;
    const m = await open<Message<In>>(this.key, box);
    if (!m || typeof m.at !== "number" || m.at <= this.last) return;
    this.last = m.at;
    this.onIn(m.body);
  }
  async send(body: Out) {
    this.sent = Math.max(Date.now(), this.sent + 1);
    const box = await seal(this.key, { at: this.sent, body } satisfies Message<Out>);
    await this.ch.send({ type: "broadcast", event: LINK_EVENT, payload: { box } });
  }
  close() {
    leave(this.ch);
  }
}

type BoardOut = { state: RemoteState } | { bye: true };
type PhoneOut = { cmd: RemoteCmd };

/** The board's side. Keeps one paired phone, remembered on this device until "Disconnect". */
export class BoardLink {
  static KEY = "mimo.speaking.board-link";
  private pairCh: RealtimeChannel | null = null;
  private pipe: Pipe<PhoneOut, BoardOut> | null = null;
  private expiry: ReturnType<typeof setTimeout> | null = null;
  constructor(
    private onCmd: (c: RemoteCmd) => void,
    private onStatus: (s: "off" | "pairing" | "paired" | "expired") => void,
  ) {}

  /** Comes back to the phone paired before (after a reload of the board). */
  async resume() {
    const saved = readSaved(BoardLink.KEY);
    if (!saved) return false;
    await this.connect(saved);
    return true;
  }

  /** Shows a new code: the first phone to use it is the one that controls the board. */
  async startPairing(code: string) {
    this.stopPairing();
    const pair = await keyPair();
    const mine = await publicOf(pair);
    let used = false;
    this.pairCh = await join(`sp-pair-${code}`, async (ev, payload) => {
      const theirs = (payload as { hello?: string } | null)?.hello;
      if (ev !== PAIR_EVENT || used || typeof theirs !== "string") return;
      used = true;
      const key = await shared(pair, theirs).catch(() => null);
      if (!key) return;
      const room = crypto.randomUUID();
      const box = await seal(key, { room });
      await this.pairCh?.send({ type: "broadcast", event: PAIR_EVENT, payload: { welcome: mine, box } });
      this.stopPairing();
      const saved = { room, key: await exportKey(key) };
      writeSaved(BoardLink.KEY, saved);
      await this.connect(saved);
    });
    if (!this.pairCh) return false;
    this.onStatus("pairing");
    this.expiry = setTimeout(() => {
      this.stopPairing();
      this.onStatus("expired");
    }, 3 * 60_000);
    return true;
  }

  stopPairing() {
    if (this.expiry) clearTimeout(this.expiry);
    this.expiry = null;
    leave(this.pairCh);
    this.pairCh = null;
  }

  private async connect(saved: Saved) {
    const key = await importKey(saved.key);
    let pipe: Pipe<PhoneOut, BoardOut> | null = null;
    const ch = await join(`sp-${saved.room}`, (ev, payload) => {
      if (ev === LINK_EVENT) void pipe?.receive(payload);
    });
    if (!ch) {
      // No internet now: the board goes on alone and tries again later.
      setTimeout(() => readSaved(BoardLink.KEY) && !this.pipe && void this.connect(saved), 15_000);
      this.onStatus("paired");
      return;
    }
    pipe = new Pipe<PhoneOut, BoardOut>(ch, key, (m) => m.cmd && this.onCmd(m.cmd));
    this.pipe = pipe;
    this.onStatus("paired");
  }

  async sendState(state: RemoteState) {
    await this.pipe?.send({ state }).catch(() => {});
  }

  async disconnect() {
    this.stopPairing();
    await this.pipe?.send({ bye: true }).catch(() => {});
    this.pipe?.close();
    this.pipe = null;
    forget(BoardLink.KEY);
    this.onStatus("off");
  }

  close() {
    this.stopPairing();
    this.pipe?.close();
    this.pipe = null;
  }
}

/** The phone's side. */
export class PhoneLink {
  static KEY = "mimo.speaking.phone-link";
  private pipe: Pipe<BoardOut, PhoneOut> | null = null;
  constructor(
    private onState: (s: RemoteState) => void,
    private onStatus: (s: "off" | "joining" | "paired" | "failed" | "ended") => void,
  ) {}

  async resume() {
    const saved = readSaved(PhoneLink.KEY);
    if (!saved) return false;
    this.onStatus("joining");
    await this.connect(saved);
    return true;
  }

  /** Uses the code on the board. Fails if the code is wrong, expired or already used. */
  async pair(code: string) {
    this.onStatus("joining");
    const pair = await keyPair();
    const mine = await publicOf(pair);
    let ch: RealtimeChannel | null = null;
    const answer = new Promise<{ welcome: string; box: Box } | null>((resolve) => {
      setTimeout(() => resolve(null), 10_000);
      void join(`sp-pair-${code}`, (ev, payload) => {
        const p = payload as { welcome?: string; box?: Box } | null;
        if (ev === PAIR_EVENT && p?.welcome && p.box) resolve({ welcome: p.welcome, box: p.box });
      }).then((c) => {
        ch = c;
        if (!c) resolve(null);
        else void c.send({ type: "broadcast", event: PAIR_EVENT, payload: { hello: mine } });
      });
    });
    const got = await answer;
    leave(ch);
    if (!got) {
      this.onStatus("failed");
      return false;
    }
    const key = await shared(pair, got.welcome).catch(() => null);
    const inside = key ? await open<{ room: string }>(key, got.box) : null;
    if (!key || !inside?.room) {
      this.onStatus("failed");
      return false;
    }
    const saved = { room: inside.room, key: await exportKey(key) };
    writeSaved(PhoneLink.KEY, saved);
    await this.connect(saved);
    return true;
  }

  private async connect(saved: Saved) {
    const key = await importKey(saved.key);
    let pipe: Pipe<BoardOut, PhoneOut> | null = null;
    const ch = await join(`sp-${saved.room}`, (ev, payload) => {
      if (ev === LINK_EVENT) void pipe?.receive(payload);
    });
    if (!ch) {
      this.onStatus("failed");
      return;
    }
    pipe = new Pipe<BoardOut, PhoneOut>(ch, key, (m) => {
      if ("bye" in m) {
        forget(PhoneLink.KEY);
        this.close();
        this.onStatus("ended");
      } else if (m.state) this.onState(m.state);
    });
    this.pipe = pipe;
    this.onStatus("paired");
    await this.send({ k: "sync" });
  }

  async send(cmd: RemoteCmd) {
    await this.pipe?.send({ cmd }).catch(() => {});
  }

  async forget() {
    await this.send({ k: "leave" });
    forget(PhoneLink.KEY);
    this.close();
    this.onStatus("off");
  }

  close() {
    this.pipe?.close();
    this.pipe = null;
  }
}

function readSaved(k: string): Saved | null {
  try {
    const v = JSON.parse(localStorage.getItem(k) ?? "null") as Saved | null;
    return v && typeof v.room === "string" && typeof v.key === "string" ? v : null;
  } catch {
    return null;
  }
}
function writeSaved(k: string, v: Saved) {
  try {
    localStorage.setItem(k, JSON.stringify(v));
  } catch {
    // Kept for this page only.
  }
}
function forget(k: string) {
  try {
    localStorage.removeItem(k);
  } catch {
    // Nothing kept.
  }
}
