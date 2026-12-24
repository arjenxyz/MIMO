/**
 * Voice between members, straight from device to device (WebRTC). Everyone in a room has one line to everyone else.
 * Whoever came in later calls the others, so two devices never call each other at the same time.
 * How the notes travel is not known here: `send` takes them away, `receive` brings them.
 */
export type Note =
  | { k: "offer"; e: number; sdp: string }
  | { k: "answer"; e: number; sdp: string }
  | { k: "ice"; e: number; c: RTCIceCandidateInit[] }
  /** "Please call me again": from the one who doesn't call. */
  | { k: "again"; e: number };
export type LineState = "connecting" | "on" | "failed" | "blocked";

type Line = {
  id: number;
  /** I call, they answer. */
  caller: boolean;
  pc: RTCPeerConnection | null;
  /** Counts the calls on this line; notes of an older call are ignored. */
  e: number;
  state: LineState;
  tries: number;
  waiting: RTCIceCandidateInit[];
  out: RTCIceCandidateInit[];
  outTimer?: ReturnType<typeof setTimeout>;
  watch?: ReturnType<typeof setTimeout>;
  /** One note after the other. */
  work: Promise<void>;
  stream: MediaStream | null;
};

export const ICE: RTCIceServer[] = [{ urls: ["stun:stun.l.google.com:19302", "stun:stun.cloudflare.com:3478"] }];
const PATIENCE = 12_000;

/** Reads notes that came from another device: anything else is dropped. */
export function readNotes(text: string): Note[] {
  let list: unknown;
  try {
    list = JSON.parse(text);
  } catch {
    return [];
  }
  if (!Array.isArray(list)) return [];
  return list.slice(0, 50).filter((n): n is Note => {
    if (!n || typeof n !== "object" || !Number.isInteger((n as Note).e)) return false;
    const x = n as Record<string, unknown>;
    if (x.k === "offer" || x.k === "answer") return typeof x.sdp === "string";
    if (x.k === "ice") return Array.isArray(x.c) && x.c.every((c) => c && typeof c === "object");
    return x.k === "again";
  });
}

export class Mesh {
  private lines = new Map<number, Line>();
  private track: MediaStreamTrack | null = null;
  private over = false;

  constructor(
    private me: number,
    /** False: these two don't connect, because one blocked the other. */
    private send: (to: number, notes: Note[]) => Promise<boolean>,
    private on: { state: () => void; sound: (id: number, stream: MediaStream | null) => void },
    private servers: RTCIceServer[] = ICE,
  ) {}

  states(): Map<number, LineState> {
    return new Map([...this.lines].map(([id, l]) => [id, l.state]));
  }

  /** The microphone, or null. The lines stay open. */
  setTrack(track: MediaStreamTrack | null) {
    this.track = track;
    for (const l of this.lines.values()) for (const s of l.pc?.getSenders() ?? []) void s.replaceTrack(track).catch(() => {});
  }

  /** Everyone who is in the room now. */
  setMembers(ids: number[]) {
    if (this.over) return;
    for (const id of [...this.lines.keys()]) if (!ids.includes(id)) this.drop(id);
    for (const id of ids) {
      if (id === this.me || this.lines.has(id)) continue;
      const l = this.line(id);
      if (l.caller) this.call(l);
      else this.patience(l);
    }
    this.on.state();
  }

  receive(from: number, notes: Note[]) {
    if (this.over) return;
    // A note can be faster than the list of members.
    const l = this.lines.get(from) ?? this.line(from);
    for (const n of notes) l.work = l.work.then(() => this.take(l, n)).catch(() => {});
  }

  close() {
    this.over = true;
    for (const id of [...this.lines.keys()]) this.drop(id);
  }

  private line(id: number): Line {
    const l: Line = { id, caller: this.me > id, pc: null, e: 0, state: "connecting", tries: 0, waiting: [], out: [], work: Promise.resolve(), stream: null };
    this.lines.set(id, l);
    return l;
  }

  private drop(id: number) {
    const l = this.lines.get(id);
    if (!l) return;
    this.lines.delete(id);
    this.hang(l);
  }

  private hang(l: Line) {
    clearTimeout(l.outTimer);
    clearTimeout(l.watch);
    l.out = [];
    l.waiting = [];
    if (l.pc) {
      l.pc.onicecandidate = l.pc.onconnectionstatechange = l.pc.ontrack = null;
      l.pc.close();
      l.pc = null;
    }
    if (l.stream) {
      l.stream = null;
      this.on.sound(l.id, null);
    }
  }

  private alive = (l: Line) => !this.over && this.lines.get(l.id) === l;

  private set(l: Line, state: LineState) {
    if (l.state === state) return;
    l.state = state;
    this.on.state();
  }

  private async post(l: Line, notes: Note[]) {
    if (!this.alive(l)) return;
    try {
      if (!(await this.send(l.id, notes)) && this.alive(l)) {
        this.hang(l);
        this.set(l, "blocked");
      }
    } catch {
      /* the next try sends new ones */
    }
  }

  private open(l: Line): RTCPeerConnection {
    this.hang(l);
    const pc = new RTCPeerConnection({ iceServers: this.servers, bundlePolicy: "max-bundle" });
    l.pc = pc;
    pc.onicecandidate = (ev) => {
      if (!ev.candidate) return;
      l.out.push(ev.candidate.toJSON());
      clearTimeout(l.outTimer);
      l.outTimer = setTimeout(() => {
        const c = l.out;
        l.out = [];
        void this.post(l, [{ k: "ice", e: l.e, c }]);
      }, 120);
    };
    pc.ontrack = (ev) => {
      l.stream = new MediaStream([ev.track]);
      this.on.sound(l.id, l.stream);
    };
    pc.onconnectionstatechange = () => {
      if (l.pc !== pc || !this.alive(l)) return;
      if (pc.connectionState === "connected") {
        clearTimeout(l.watch);
        l.tries = 0;
        this.set(l, "on");
      } else if (pc.connectionState === "failed") this.again(l);
      else if (pc.connectionState === "disconnected") {
        this.set(l, "connecting");
        // Often it comes back by itself.
        this.patience(l, 5000);
      }
    };
    this.patience(l);
    return pc;
  }

  private patience(l: Line, ms = PATIENCE) {
    clearTimeout(l.watch);
    l.watch = setTimeout(() => this.alive(l) && l.pc?.connectionState !== "connected" && this.again(l), ms);
  }

  private again(l: Line) {
    if (l.state === "blocked") return;
    l.tries++;
    this.set(l, l.tries >= 3 ? "failed" : "connecting");
    clearTimeout(l.watch);
    // Some networks never let two devices meet; ask more slowly then.
    const next = () => {
      if (!this.alive(l)) return;
      if (l.caller) this.call(l);
      else {
        void this.post(l, [{ k: "again", e: l.e }]);
        this.patience(l);
      }
    };
    if (l.tries < 3) next();
    else l.watch = setTimeout(next, 20_000);
  }

  private call(l: Line) {
    l.work = l.work
      .then(async () => {
        if (!this.alive(l)) return;
        const pc = this.open(l);
        const e = ++l.e;
        const t = pc.addTransceiver("audio", { direction: "sendrecv" });
        if (this.track) await t.sender.replaceTrack(this.track);
        await pc.setLocalDescription(await pc.createOffer());
        if (l.pc !== pc) return;
        void this.post(l, [{ k: "offer", e, sdp: pc.localDescription!.sdp }]);
      })
      .catch(() => {});
  }

  private async take(l: Line, n: Note) {
    if (!this.alive(l) || l.state === "blocked") return;
    if (n.k === "again") {
      if (l.caller && n.e === l.e) this.call(l);
    } else if (n.k === "offer") {
      if (l.caller || n.e <= l.e) return;
      const pc = this.open(l);
      l.e = n.e;
      await pc.setRemoteDescription({ type: "offer", sdp: n.sdp });
      const t = pc.getTransceivers()[0];
      if (!t || l.pc !== pc) return;
      t.direction = "sendrecv";
      if (this.track) await t.sender.replaceTrack(this.track);
      await pc.setLocalDescription(await pc.createAnswer());
      if (l.pc !== pc) return;
      void this.post(l, [{ k: "answer", e: n.e, sdp: pc.localDescription!.sdp }]);
      await this.flush(l);
    } else if (n.k === "answer") {
      if (!l.caller || n.e !== l.e || l.pc?.signalingState !== "have-local-offer") return;
      await l.pc.setRemoteDescription({ type: "answer", sdp: n.sdp });
      await this.flush(l);
    } else {
      if (n.e !== l.e) return;
      l.waiting.push(...n.c.slice(0, 40));
      if (l.pc?.remoteDescription) await this.flush(l);
    }
  }

  private async flush(l: Line) {
    for (const c of l.waiting.splice(0)) await l.pc?.addIceCandidate(c).catch(() => {});
  }
}
