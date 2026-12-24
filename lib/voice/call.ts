"use client";

import { useEffect, useSyncExternalStore } from "react";
import type { RealtimeChannel } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/client";
import { watchError } from "@/lib/watch";
import { leaveLofi } from "./lofi";
import { ICE, Mesh, readNotes, type LineState, type Note } from "./mesh";
import { onVoicePrefs, saveVoicePrefs, voicePrefs } from "./prefs";
import { TALKING, audioContext, meter, tone } from "./sound";

/**
 * Voice rooms: the list of them, and the one you are in. It lives outside the pages,
 * so you keep talking when you go to another page of MIMO.
 */
export type VoicePerson = { id: number; user: string; name: string; muted: boolean; deaf: boolean; silenced: boolean };
export type VoiceRoom = { id: string; name: string; open: boolean; owner: string; people: number; /** May come in without the code. */ pass: boolean; /** Taken out. */ out: boolean; /** Null: locked, so only a number shows. */ members: VoicePerson[] | null };
export type Call = {
  room: string;
  /** The number of this visit. */
  member: number;
  muted: boolean;
  deaf: boolean;
  /** The browser gave no microphone: you can still listen. */
  noMic: boolean;
  /** The browser waits for a tap before it plays sound. */
  needsTap: boolean;
  talking: ReadonlySet<number>;
  lines: ReadonlyMap<number, LineState>;
};
export type VoiceState = { rooms: VoiceRoom[]; loaded: boolean; joining: boolean; call: Call | null; /** Why the last call ended or didn't start. */ note: string | null };

export const VOICE_MAX = 8;
const EMPTY: VoiceState = { rooms: [], loaded: false, joining: false, call: null, note: null };
let state = EMPTY;
const subs = new Set<() => void>();
const set = (p: Partial<VoiceState>) => {
  state = { ...state, ...p };
  subs.forEach((f) => f());
};
const setCall = (p: Partial<Call>) => state.call && set({ call: { ...state.call, ...p } });

export function voiceError(message: string | undefined): string {
  const m = message ?? "";
  if (m.includes("muted")) return "You can’t talk or write for a while.";
  if (m.includes("accept the rules")) return "Accept the rules of The Dock first.";
  if (m.includes("taken out")) return "You were taken out of this room. To come back, you need the new code.";
  if (m.includes("too many rooms")) return "There are too many voice rooms right now. Join one of them!";
  if (m.includes("not there")) return "This person isn’t in the room any more.";
  return watchError(m);
}

const client = () => {
  try {
    return createClient();
  } catch {
    return null;
  }
};
export async function voiceRpc(fn: string, args: Record<string, unknown>): Promise<string | null> {
  const { error } = (await client()?.rpc(fn, args)) ?? { error: { message: "" } };
  return error ? voiceError(error.message) : null;
}

// The list of rooms -------------------------------------------------------------------------
let user: string | null = null;
let token: string | null = null;
let watchers = 0;
let live: RealtimeChannel | null = null;
let soonTimer: number | undefined;
let asked = 0;

export async function loadVoice() {
  const sb = client();
  if (!sb || !user) return;
  const n = ++asked;
  const visit = state.call?.member;
  const { data, error } = await sb.rpc("voice_list");
  if (n !== asked || error || !Array.isArray(data)) return;
  const rooms = data as VoiceRoom[];
  set({ rooms, loaded: true });
  // Asked before I came in: it can't know about me.
  if (!state.call || state.call.member !== visit) return;
  const mine = rooms.find((r) => r.id === state.call!.room);
  if (!mine?.members?.some((m) => m.id === visit)) return end(mine?.out ? "You were taken out of the room." : mine ? "You left the room, or joined on another device." : "The room was closed.");
  heard(mine.members);
}
const soon = () => {
  window.clearTimeout(soonTimer);
  soonTimer = window.setTimeout(() => void loadVoice(), 120);
};
const back = () => document.visibilityState === "visible" && (soon(), void pull());

function listen() {
  const sb = client();
  const want = Boolean(user && (watchers > 0 || state.call || state.joining));
  if (want === Boolean(live) || !sb) return;
  if (live) {
    void sb.removeChannel(live);
    live = null;
    document.removeEventListener("visibilitychange", back);
    window.removeEventListener("online", back);
    return;
  }
  // Not only when the live channel is up: some networks never let it through.
  soon();
  live = sb
    .channel(`voice-rooms-${Math.random().toString(36).slice(2)}`)
    .on("postgres_changes", { event: "UPDATE", schema: "public", table: "voice_pulse" }, soon)
    .on("postgres_changes", { event: "INSERT", schema: "public", table: "voice_signals", filter: `to_user=eq.${user}` }, () => void pull())
    .subscribe((s) => s === "SUBSCRIBED" && (soon(), void pull()));
  document.addEventListener("visibilitychange", back);
  window.addEventListener("online", back);
}

// The call ----------------------------------------------------------------------------------
let mesh: Mesh | null = null;
let mic: MediaStream | null = null;
let held = false;
let known: VoicePerson[] = [];
let lastNote = 0;
let pulling = false;
let pullAgain = false;
let timers: number[] = [];
type Ear = { audio: HTMLAudioElement; meter: ReturnType<typeof meter> };
const ears = new Map<number, Ear>();
let mouth: ReturnType<typeof meter> = null;
const lastHeard = new Map<number, number>();

const me = () => known.find((m) => m.id === state.call?.member);
const userOf = (id: number) => known.find((m) => m.id === id)?.user ?? "";

/** Lets the microphone through only when it should be heard. */
function gate() {
  const c = state.call;
  const open = Boolean(c && !c.muted && !c.deaf && !me()?.silenced && (voicePrefs().key === null || held));
  mic?.getAudioTracks().forEach((t) => (t.enabled = open));
}
function volumes() {
  const p = voicePrefs();
  for (const [id, ear] of ears) {
    const who = known.find((m) => m.id === id);
    // Muted for everyone: each device keeps this rule.
    ear.audio.muted = Boolean(state.call?.deaf || who?.silenced);
    ear.audio.volume = p.volumes[userOf(id)] ?? 1;
    const a = ear.audio as HTMLAudioElement & { setSinkId?: (id: string) => Promise<void>; sinkId?: string };
    if (a.setSinkId && (a.sinkId ?? "") !== p.speaker) void a.setSinkId(p.speaker).catch(() => {});
  }
}

function heard(members: VoicePerson[]) {
  const before = new Set(known.map((m) => m.id));
  const first = known.length === 0;
  known = members;
  if (!first && voicePrefs().sounds) {
    if (members.some((m) => !before.has(m.id))) tone("in");
    else if (members.length < before.size) tone("out");
  }
  mesh?.setMembers(members.map((m) => m.id));
  gate();
  volumes();
}

/** Fetches my notes, in order. The live channel only says that there are some. */
async function pull() {
  const c = state.call;
  if (!c || !mesh) return;
  if (pulling) return void (pullAgain = true);
  pulling = true;
  try {
    const { data } = (await client()?.from("voice_signals").select("id,from_member,data").eq("to_member", c.member).gt("id", lastNote).order("id").limit(100)) ?? { data: null };
    if (state.call?.member === c.member)
      for (const n of (data as { id: number; from_member: number; data: string }[] | null) ?? []) {
        lastNote = n.id;
        mesh?.receive(n.from_member, readNotes(n.data));
      }
  } finally {
    pulling = false;
    if (pullAgain) {
      pullAgain = false;
      void pull();
    }
  }
}

function sound(id: number, stream: MediaStream | null) {
  const old = ears.get(id);
  if (old) {
    old.meter?.stop();
    old.audio.srcObject = null;
    ears.delete(id);
  }
  if (!stream) return;
  const audio = new Audio();
  audio.autoplay = true;
  audio.srcObject = stream;
  ears.set(id, { audio, meter: meter(stream) });
  volumes();
  void audio.play().catch((e) => e instanceof DOMException && e.name === "NotAllowedError" && setCall({ needsTap: true }));
}

/** After a tap: play what waits. */
export function hearVoice() {
  audioContext();
  setCall({ needsTap: false });
  for (const { audio } of ears.values()) void audio.play().catch(() => {});
}

function whoTalks() {
  const c = state.call;
  if (!c) return;
  const t = performance.now();
  if (mouth && mouth.level() > TALKING) lastHeard.set(c.member, t);
  for (const [id, ear] of ears) if (!known.find((m) => m.id === id)?.silenced && (ear.meter?.level() ?? 0) > TALKING) lastHeard.set(id, t);
  const now = new Set([...lastHeard].filter(([, at]) => t - at < 350).map(([id]) => id));
  if (now.size !== c.talking.size || [...now].some((id) => !c.talking.has(id))) setCall({ talking: now });
}

async function openMic(): Promise<boolean> {
  const p = voicePrefs();
  const want = (deviceId: string): MediaStreamConstraints => ({ audio: { ...(deviceId ? { deviceId: { exact: deviceId } } : {}), echoCancellation: true, noiseSuppression: p.noise, autoGainControl: true } });
  let next: MediaStream;
  try {
    next = await navigator.mediaDevices.getUserMedia(want(p.mic)).catch((e) => {
      // The chosen microphone isn't there any more.
      if (p.mic && e instanceof DOMException && (e.name === "OverconstrainedError" || e.name === "NotFoundError")) return navigator.mediaDevices.getUserMedia(want(""));
      throw e;
    });
  } catch {
    return false;
  }
  closeMic();
  mic = next;
  mouth = meter(next);
  const track = next.getAudioTracks()[0];
  // Unplugged.
  track.addEventListener("ended", () => mic === next && void openMic().then((ok) => !ok && lostMic()));
  gate();
  mesh?.setTrack(track);
  return true;
}
function closeMic() {
  mouth?.stop();
  mouth = null;
  mic?.getTracks().forEach((t) => t.stop());
  mic = null;
}
function lostMic() {
  closeMic();
  mesh?.setTrack(null);
  setCall({ noMic: true, muted: true });
  tell();
}

let tellTimer: number | undefined;
/** The others see the small signs beside my name. */
function tell() {
  gate();
  volumes();
  window.clearTimeout(tellTimer);
  // The request only leaves with .then().
  tellTimer = window.setTimeout(() => state.call && void client()?.rpc("voice_state", { p_member: state.call.member, p_muted: state.call.muted || state.call.deaf, p_deaf: state.call.deaf }).then(() => {}), 250);
}

/** The helpers that let two devices meet. With a relay, it also works in networks that keep devices apart. */
async function relay(): Promise<RTCIceServer[]> {
  try {
    const r = await fetch("/api/voice-relay", { method: "POST", signal: AbortSignal.timeout(5000) });
    const { iceServers } = (await r.json()) as { iceServers?: RTCIceServer[] | null };
    if (r.ok && Array.isArray(iceServers)) return iceServers;
  } catch {}
  return ICE;
}

/** Go into a room. Call it from a tap, so the browser allows the sound. With a code, the room can be null. */
export async function joinVoice(room: string | null, code: string | null = null): Promise<string | null> {
  if (state.joining) return null;
  const sb = client();
  if (!sb || !user) return "Sign in first.";
  if (state.call && state.call.room === room) return null;
  audioContext();
  set({ joining: true, note: null });
  leaveLofi();
  listen();
  const old = state.call;
  const muted = old?.muted ?? false;
  const deaf = old?.deaf ?? false;
  const hasMic = mic ? true : await openMic();
  const { data, error } = await sb.rpc("voice_enter", { p_room: room, p_code: code, p_muted: muted || !hasMic, p_deaf: deaf });
  const got = data as { room?: unknown; member?: unknown } | null;
  if (error || typeof got?.room !== "string" || typeof got.member !== "number") {
    if (!old) closeMic();
    set({ joining: false });
    listen();
    return voiceError(error?.message);
  }
  hangUp(true);
  const member = got.member;
  const servers = await relay();
  // Left, or into another room, while it asked.
  if (!state.joining) return null;
  lastNote = 0;
  mesh = new Mesh(member, async (to: number, notes: Note[]) => {
    const r = await sb.rpc("voice_signal", { p_member: member, p_to: to, p_data: JSON.stringify(notes) });
    if (r.error) throw new Error(r.error.message);
    return r.data !== false;
  }, { state: () => mesh && setCall({ lines: mesh.states() }), sound }, servers);
  mesh.setTrack(mic?.getAudioTracks()[0] ?? null);
  set({ joining: false, call: { room: got.room, member, muted: muted || !hasMic, deaf, noMic: !hasMic, needsTap: false, talking: new Set(), lines: new Map() } });
  gate();
  if (voicePrefs().sounds) tone("in");
  timers = [
    window.setInterval(async () => {
      const { data: here, error: lost } = await sb.rpc("voice_ping", { p_member: member });
      if (!lost && here === false && state.call?.member === member) void loadVoice().then(() => state.call?.member === member && end("You aren’t in the room any more."));
    }, 20_000),
    // Notes that the live channel lost.
    window.setInterval(() => state.call && [...state.call.lines.values()].some((l) => l !== "on" && l !== "blocked") && void pull(), 3000),
    window.setInterval(() => void loadVoice(), 60_000),
    window.setInterval(whoTalks, 90),
  ];
  await loadVoice();
  void pull();
  return null;
}

/** Closes the lines. `keepMic`: straight on to the next room. */
function hangUp(keepMic = false) {
  timers.forEach((t) => window.clearInterval(t));
  timers = [];
  const m = mesh;
  mesh = null;
  m?.close();
  for (const id of [...ears.keys()]) sound(id, null);
  lastHeard.clear();
  known = [];
  held = false;
  if (!keepMic) closeMic();
}
function end(note: string | null) {
  if (!state.call) return;
  hangUp();
  set({ call: null, note });
  if (voicePrefs().sounds) tone("out");
  listen();
}
export function leaveVoice() {
  const c = state.call;
  if (!c) return;
  end(null);
  void client()?.rpc("voice_leave", { p_member: c.member }).then(() => soon());
}

export async function toggleMute() {
  const c = state.call;
  if (!c) return;
  if (c.noMic) {
    if (!(await openMic())) return set({ note: "MIMO can’t use your microphone. Allow it in the browser, beside the address, and try again." });
    set({ note: null });
    setCall({ noMic: false, muted: false, deaf: false });
  } else if (c.deaf) setCall({ deaf: false, muted: false });
  else setCall({ muted: !c.muted });
  if (voicePrefs().sounds) tone(state.call?.muted ? "mute" : "unmute");
  tell();
}
export function toggleDeaf() {
  const c = state.call;
  if (!c) return;
  setCall({ deaf: !c.deaf });
  if (voicePrefs().sounds) tone(c.deaf ? "unmute" : "mute");
  tell();
}
export const clearVoiceNote = () => state.note && set({ note: null });
export const setVolume = (who: string, v: number) => saveVoicePrefs({ volumes: { ...voicePrefs().volumes, [who]: v } });

// Push to talk, other settings, and closing the page -------------------------------------------
const typing = (t: EventTarget | null) => t instanceof HTMLElement && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName));
function hold(on: boolean) {
  if (held === on) return;
  held = on;
  gate();
}
if (typeof window !== "undefined") {
  window.addEventListener("keydown", (e) => {
    if (!state.call || e.code !== voicePrefs().key || typing(e.target)) return;
    e.preventDefault();
    hold(true);
  });
  window.addEventListener("keyup", (e) => e.code === voicePrefs().key && hold(false));
  window.addEventListener("blur", () => hold(false));
  window.addEventListener("pagehide", () => {
    const c = state.call;
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    if (!c || !url || !key || !token) return;
    void fetch(`${url}/rest/v1/rpc/voice_leave`, { method: "POST", keepalive: true, headers: { "Content-Type": "application/json", apikey: key, Authorization: `Bearer ${token}` }, body: JSON.stringify({ p_member: c.member, p_closing: true }) }).catch(() => {});
  });
  let last = "";
  onVoicePrefs(() => {
    const p = voicePrefs();
    gate();
    volumes();
    const now = `${p.mic}|${p.noise}`;
    if (last !== now && state.call && !state.call.noMic) void openMic();
    last = now;
  });
  const p = voicePrefs();
  last = `${p.mic}|${p.noise}`;
}
/** Push to talk with a finger. */
export const holdToTalk = hold;

/** Tells the voice rooms who is signed in. Call it once, near the top of the app. */
export function useVoiceAccount(id: string | null) {
  useEffect(() => {
    if (user !== id) {
      end(null);
      asked++;
      user = null;
      listen();
      user = id;
      set({ rooms: [], loaded: false });
    }
    listen();
    const sb = client();
    if (!sb || !id) return;
    void sb.auth.getSession().then(({ data }) => (token = data.session?.access_token ?? null));
    const { data } = sb.auth.onAuthStateChange((_, s) => (token = s?.access_token ?? null));
    return () => data.subscription.unsubscribe();
  }, [id]);
}

const subscribe = (f: () => void) => {
  subs.add(f);
  return () => void subs.delete(f);
};
export const useVoice = () => useSyncExternalStore(subscribe, () => state, () => EMPTY);
/** The same, and keeps the list of rooms fresh while a page shows it. */
export function useVoiceRooms() {
  useEffect(() => {
    watchers++;
    listen();
    return () => {
      watchers--;
      listen();
    };
  }, []);
  return useVoice();
}
