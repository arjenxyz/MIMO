"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { playSfx, setSoundOn, useSoundOn } from "@/lib/live/sound";
import {
  loadWall,
  useLiveWall,
  wallBan,
  wallBans,
  wallMe,
  wallPlace,
  wallUnban,
  wallWho,
  wallWipe,
  WallError,
  type WallBan,
  type WallMe,
  type WallWho,
} from "@/lib/place/client";
import {
  EMPTY,
  filled,
  guideAt,
  guideDamage,
  guideLeft,
  MAX_PIXELS,
  nextGuideSquare,
  packGuide,
  PALETTE,
  SIZE,
  unpackGuide,
  type Guide,
} from "@/lib/place/shared";
import { useLearner } from "@/lib/store/LearnerProvider";
import { Icon } from "../ui/Icon";
import { ConfirmModal } from "../ui/Modal";
import { Marker } from "../ui/Scribble";
import { WallArt } from "./Art";
import { ago, GuidePanel, Palette, PixelMeter, Quiz } from "./parts";
import { Wall, type Box } from "./Wall";

const COLOR_KEY = "mimo.place.color";
const GUIDE_KEY = "mimo.place.guide";
const DONE_KEY = "mimo.place.guide.done";

type Pt = { x: number; y: number };

/** The pixel wall: one big picture that everybody draws together. */
export default function PixelWallPage() {
  const { user } = useLearner();
  const board = useRef<Uint8Array>(new Uint8Array(SIZE * SIZE).fill(EMPTY));
  const [version, setVersion] = useState(0);
  const [loaded, setLoaded] = useState<"loading" | "ok" | "error">("loading");
  const [me, setMe] = useState<WallMe | null>(null);
  const [selected, setSelected] = useState<Pt | null>(null);
  const [color, setColorState] = useState(5);
  const [guide, setGuideState] = useState<Guide | null>(null);
  const [guideOn, setGuideOn] = useState(true);
  const [panel, setPanel] = useState<"draw" | "quiz" | "guide">("draw");
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<{ text: string; bad?: boolean } | null>(
    null,
  );
  const [nextAt, setNextAt] = useState(0);
  const [now, setNow] = useState(() => Date.now());
  const [modBox, setModBox] = useState<Box | null>(null);
  const [demo, setDemo] = useState(false);
  const sound = useSoundOn();

  const reload = useCallback(async () => {
    try {
      board.current = await loadWall();
      setVersion((v) => v + 1);
      setLoaded("ok");
    } catch {
      setLoaded((s) => (s === "ok" ? s : "error"));
    }
  }, []);

  useEffect(() => {
    void reload();
  }, [reload]);

  useLiveWall(
    (x, y, c) => {
      board.current[y * SIZE + x] = c;
      setVersion((v) => v + 1);
    },
    () => void reload(),
  );

  // Pretend players (moderators only, only on this device, nothing is saved).
  useEffect(() => {
    if (!demo) return;
    const t = setInterval(() => {
      for (let k = 0; k < 3; k++) {
        const x = Math.floor(Math.random() * SIZE),
          y = Math.floor(Math.random() * SIZE);
        board.current[y * SIZE + x] = Math.floor(
          Math.random() * PALETTE.length,
        );
      }
      setVersion((v) => v + 1);
    }, 400);
    return () => {
      clearInterval(t);
      void reload();
    };
  }, [demo, reload]);

  const refreshMe = useCallback(async () => {
    try {
      const m = await wallMe();
      setMe(m);
      if (m.next_at) setNextAt(new Date(m.next_at).getTime());
    } catch {
      setMe({ signed_in: !!user, open: true });
    }
  }, [user]);

  useEffect(() => {
    void refreshMe();
  }, [refreshMe]);

  // Things kept on this device: the last colour and your guide.
  useEffect(() => {
    try {
      const c = Number(localStorage.getItem(COLOR_KEY));
      if (
        Number.isInteger(c) &&
        c >= 0 &&
        c < PALETTE.length &&
        localStorage.getItem(COLOR_KEY) !== null
      )
        setColorState(c);
      const g = unpackGuide(localStorage.getItem(GUIDE_KEY));
      if (g)
        done.current = new Set(
          (localStorage.getItem(DONE_KEY) ?? "")
            .split(",")
            .filter(Boolean)
            .map(Number),
        );
      setGuideState(g);
    } catch {
      // No storage: nothing to bring back.
    }
  }, []);

  function setColor(c: number) {
    setColorState(c);
    try {
      localStorage.setItem(COLOR_KEY, String(c));
    } catch {
      // Kept for this visit only.
    }
  }

  function setGuide(g: Guide | null) {
    // A new, moved or resized guide starts with no history.
    done.current = new Set();
    setGuideState(g);
    try {
      localStorage.removeItem(DONE_KEY);
      if (g) localStorage.setItem(GUIDE_KEY, packGuide(g));
      else localStorage.removeItem(GUIDE_KEY);
    } catch {
      // Kept for this visit only.
    }
  }

  // The time left before the next pixel.
  useEffect(() => {
    if (nextAt <= now) return;
    const t = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(t);
  }, [nextAt, now]);
  const waitS = Math.max(0, Math.ceil((nextAt - now) / 1000));

  const hint =
    selected && guide && guideOn ? guideAt(guide, selected.x, selected.y) : -1;
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const left = useMemo(() => guideLeft(guide, board.current), [guide, version]);
  // Squares of your guide that were right once and that someone has changed since.
  const done = useRef<Set<number>>(new Set());
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const damage = useMemo(
    () => guideDamage(guide, board.current, done.current),
    [guide, version],
  );
  const damaged = damage.size;
  useEffect(() => {
    try {
      if (guide) localStorage.setItem(DONE_KEY, [...done.current].join(","));
    } catch {
      // Kept for this visit only.
    }
  }, [guide, damage]);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const count = useMemo(() => filled(board.current), [version]);

  function pick(p: Pt) {
    setSelected(p);
    setNote(null);
    const g = guide && guideOn ? guideAt(guide, p.x, p.y) : -1;
    if (g >= 0) setColor(g);
  }

  function nextSquare(from: Pt | null) {
    const n = nextGuideSquare(guide, board.current, from);
    if (n) pick(n);
    else setNote({ text: "The wall matches your guide. Well done!" });
  }

  const pixels = me?.pixels ?? 0;
  const canDraw = !!me?.signed_in && !me.blocked && (me.open || me.mod);

  async function place() {
    if (!selected || busy || !canDraw) return;
    if (pixels < 1) {
      setPanel("quiz");
      return;
    }
    const i = selected.y * SIZE + selected.x;
    const before = board.current[i];
    if (before === color) {
      setNote({ text: `This square is already ${PALETTE[color].name}.` });
      return;
    }
    setBusy(true);
    setNote(null);
    board.current[i] = color;
    setVersion((v) => v + 1);
    try {
      const r = await wallPlace(selected.x, selected.y, color);
      setMe((m) =>
        m ? { ...m, pixels: r.pixels, placed: (m.placed ?? 0) + 1 } : m,
      );
      const at = new Date(r.next_at).getTime();
      setNextAt(at);
      setNow(Date.now());
      playSfx("tap", 0.5);
      if (guide && guideOn && guideAt(guide, selected.x, selected.y) >= 0)
        nextSquare(selected);
    } catch (e) {
      board.current[i] = before;
      setVersion((v) => v + 1);
      const err = e instanceof WallError ? e : null;
      setNote({
        text: err?.message ?? "Something went wrong. Try again.",
        bad: true,
      });
      if (
        err?.kind === "nopixels" ||
        err?.kind === "blocked" ||
        err?.kind === "closed"
      )
        void refreshMe();
      if (err?.kind === "fast") setNextAt(Date.now() + 3000);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div lang="en" className="flex flex-col gap-6 pb-10">
      <header className="grid items-center gap-3 sm:grid-cols-[1fr_minmax(0,260px)] sm:gap-6">
        <div>
          <p className="rise label" style={{ animationDelay: "0ms" }}>
            Draw together
          </p>
          <h1
            className="rise headword mt-1 text-[46px] leading-none sm:text-[52px]"
            style={{ animationDelay: "60ms" }}
          >
            <Marker delay={450}>Pixel wall</Marker>
          </h1>
          <p
            className="rise mt-3 max-w-[440px] text-[17px] leading-relaxed text-mute"
            style={{ animationDelay: "120ms" }}
          >
            One big picture for everyone. Know a word, get pixels, and put them
            on the wall.
          </p>
        </div>
        <WallArt className="rise mx-auto hidden w-full max-w-[260px] sm:block" />
      </header>

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div
          className="rise flex flex-col gap-2"
          style={{ animationDelay: "160ms" }}
        >
          <div className="relative">
            <Wall
              board={board.current}
              version={version}
              selected={selected}
              onSelect={pick}
              guide={guide}
              guideOn={guideOn}
              damage={damage}
              boxMode={modBox !== null}
              box={modBox}
              onBox={(b) => setModBox(b)}
            />
            {loaded !== "ok" && (
              <div className="absolute inset-0 grid place-items-center rounded-[14px] bg-paper/80 text-[16px] text-mute">
                {loaded === "loading" ? (
                  "Loading the wall…"
                ) : (
                  <span className="flex flex-col items-center gap-2">
                    The wall didn&apos;t load.
                    <button
                      type="button"
                      onClick={() => void reload()}
                      className="btn btn-primary min-h-[42px] px-4 text-[15px]"
                    >
                      Try again
                    </button>
                  </span>
                )}
              </div>
            )}
          </div>
          <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[14px] text-mute">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-ok" aria-hidden="true" />
              Live
            </span>
            <span>
              {count.toLocaleString("en")} of{" "}
              {(SIZE * SIZE).toLocaleString("en")} squares have a colour
            </span>
            {selected && (
              <span className="text-ink">
                Square {selected.x + 1}, {selected.y + 1}
              </span>
            )}
          </p>
        </div>

        <div
          className="rise flex flex-col gap-4"
          style={{ animationDelay: "220ms" }}
        >
          {panel === "quiz" && canDraw ? (
            <Quiz
              onPixels={(n) => setMe((m) => (m ? { ...m, pixels: n } : m))}
              onClose={() => setPanel("draw")}
            />
          ) : panel === "guide" ? (
            <GuidePanel
              guide={guide}
              setGuide={setGuide}
              on={guideOn}
              setOn={setGuideOn}
              left={left}
              damaged={damaged}
              onNext={() => nextSquare(selected)}
              onClose={() => setPanel("draw")}
            />
          ) : (
            <section className="tb-panel p-4" aria-label="Draw">
              {!me ? (
                <p className="text-[15px] text-mute">Loading…</p>
              ) : !me.signed_in ? (
                <div>
                  <p className="tb-hand">want to draw?</p>
                  <p className="mt-1 text-[16px]">
                    Sign in to place pixels. Anyone can look at the wall.
                  </p>
                  <Link
                    href="/login"
                    className="btn btn-primary mt-3 min-h-[46px] w-full text-[16px]"
                  >
                    Sign in
                  </Link>
                </div>
              ) : me.blocked ? (
                <div>
                  <p className="text-[16px] font-semibold">
                    You can&apos;t draw on the wall.
                  </p>
                  <p className="mt-1 text-[15px] text-mute">
                    You can still look at it. If you think this is a mistake,
                    send us a message.
                  </p>
                </div>
              ) : !me.open && !me.mod ? (
                <p className="text-[16px]">
                  The wall is closed for now. You can still look at it.
                </p>
              ) : (
                <div className="flex flex-col gap-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-[14px] text-mute">Your pixels</p>
                      <p className="headword text-[30px] leading-tight">
                        {pixels}
                        <span className="text-[16px] font-normal text-mute">
                          {" "}
                          / {MAX_PIXELS}
                        </span>
                      </p>
                      <div className="mt-1">
                        <PixelMeter n={pixels} />
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setSoundOn(!sound)}
                      className="press grid h-9 w-9 shrink-0 place-items-center rounded-full border border-line text-mute hover:text-ink"
                      aria-label={sound ? "Turn sound off" : "Turn sound on"}
                      title={sound ? "Sound on" : "Sound off"}
                    >
                      <Icon name={sound ? "sound" : "soundOff"} size={18} />
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => setPanel("quiz")}
                    className="press tap tb-soft flex min-h-[56px] items-center gap-3 bg-hl/50 p-3 text-left"
                  >
                    <span className="grid h-10 w-10 shrink-0 place-items-center rounded-[12px] border border-ink/70 bg-hl font-serif text-[18px] font-bold">
                      Aa
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-[16px] font-semibold">
                        Get pixels
                      </span>
                      <span className="block text-[13px] text-mute">
                        A right answer gives 2 pixels.
                      </span>
                    </span>
                    <Icon name="arrow" size={18} className="text-co" />
                  </button>

                  <Palette value={color} onChange={setColor} hint={hint} />

                  <button
                    type="button"
                    onClick={() => void place()}
                    disabled={!selected || busy || waitS > 0 || pixels < 1}
                    className="btn btn-primary min-h-[50px] w-full text-[16px] disabled:opacity-50"
                  >
                    <span
                      className="h-4 w-4 rounded-[4px] border border-white/70"
                      style={{ background: PALETTE[color].hex }}
                      aria-hidden="true"
                    />
                    {!selected
                      ? "Tap a square on the wall"
                      : pixels < 1
                        ? "No pixels left"
                        : waitS > 0
                          ? `Wait ${waitS} s`
                          : "Place pixel"}
                  </button>
                  {pixels < 1 && selected && (
                    <p className="-mt-2 text-[14px] text-mute">
                      Answer a word question to get more pixels.
                    </p>
                  )}
                  {note && (
                    <p
                      role="status"
                      className={`-mt-1 rounded-[10px] px-3 py-2 text-[14px] ${note.bad ? "bg-badbg text-bad" : "bg-okbg text-ok"}`}
                    >
                      {note.text}
                    </p>
                  )}
                </div>
              )}
            </section>
          )}

          {panel !== "guide" && (
            <button
              type="button"
              onClick={() => setPanel("guide")}
              className="press tap tb-soft flex min-h-[56px] items-center gap-3 p-3 text-left"
            >
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-[12px] bg-soft">
                <Icon name="upload" size={20} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-[16px] font-semibold">
                  {guide ? "My picture guide" : "Draw from a photo"}
                </span>
                <span className="block text-[13px] text-mute">
                  {guide
                    ? `${left} squares still to do${damaged ? `, ${damaged} changed by others` : ""} · only you see it`
                    : "Turn a photo into a guide. Only you see it."}
                </span>
              </span>
              <Icon name="arrow" size={18} className="text-mute" />
            </button>
          )}

          {me?.mod && (
            <ModTools
              selected={selected}
              box={modBox}
              setBox={setModBox}
              onDone={() => void reload()}
              demo={demo}
              setDemo={setDemo}
            />
          )}

          <details className="tb-soft p-4 text-[15px]">
            <summary className="cursor-pointer font-semibold">
              How it works
            </summary>
            <ul className="mt-2 flex list-disc flex-col gap-1.5 pl-5 text-mute">
              <li>
                Everybody draws on the same wall. You see new pixels at once.
              </li>
              <li>
                Answer word questions to get pixels. You can keep up to{" "}
                {MAX_PIXELS}.
              </li>
              <li>
                Tap a square, pick a colour, then press Place pixel. You can
                place one pixel every 3 seconds.
              </li>
              <li>
                Pixels can go over other pixels. Work together, and be kind.
              </li>
            </ul>
          </details>
        </div>
      </div>
    </div>
  );
}

/** For moderators: who placed a square, clearing a box, and stopping someone drawing. */
function ModTools({
  selected,
  box,
  setBox,
  onDone,
  demo,
  setDemo,
}: {
  selected: Pt | null;
  box: Box | null;
  setBox: (b: Box | null) => void;
  onDone: () => void;
  demo: boolean;
  setDemo: (v: boolean) => void;
}) {
  const [who, setWho] = useState<WallWho | null | "loading">(null);
  const [ask, setAsk] = useState<"ban" | "wipe" | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [bans, setBans] = useState<WallBan[] | null>(null);

  useEffect(() => {
    if (!selected) {
      setWho(null);
      return;
    }
    let live = true;
    setWho("loading");
    wallWho(selected.x, selected.y)
      .then((w) => live && setWho(w))
      .catch(() => live && setWho(null));
    return () => {
      live = false;
    };
  }, [selected]);

  async function loadBans() {
    try {
      setBans(await wallBans());
    } catch {
      setBans([]);
    }
  }

  const boxSize = box
    ? (Math.abs(box.a.x - box.b.x) + 1) * (Math.abs(box.a.y - box.b.y) + 1)
    : 0;
  const w = who && who !== "loading" ? who : null;

  return (
    <section
      className="rounded-[16px] border border-dashed border-ink/40 p-4"
      aria-label="Moderator tools"
    >
      <p className="label">moderator</p>
      {msg && (
        <p className="mt-2 rounded-[10px] bg-okbg px-3 py-2 text-[14px] text-ok">
          {msg}
        </p>
      )}

      <div className="mt-2 text-[14px]">
        {!selected ? (
          <p className="text-mute">Tap a square to see who placed it.</p>
        ) : who === "loading" ? (
          <p className="text-mute">Looking…</p>
        ) : !w ? (
          <p className="text-mute">Nobody has placed a pixel here.</p>
        ) : (
          <div className="flex flex-col gap-2">
            <p>
              <span className="font-semibold">{w.name ?? "Someone"}</span> ·{" "}
              {ago(w.placed_at)} · {w.day} pixels today
              {w.blocked && <span className="ml-1 text-bad">(stopped)</span>}
            </p>
            {w.user_id && !w.blocked && (
              <button
                type="button"
                onClick={() => setAsk("ban")}
                className="btn min-h-[42px] border border-bad/60 bg-badbg text-[14px] font-medium text-bad"
              >
                Stop this person drawing
              </button>
            )}
          </div>
        )}
      </div>

      <div className="mt-3 flex flex-col gap-2 border-t border-line pt-3">
        {box === null ? (
          <button
            type="button"
            onClick={() => setBox({ a: { x: -1, y: -1 }, b: { x: -1, y: -1 } })}
            className="btn min-h-[42px] border border-line bg-paper text-[14px] font-medium"
          >
            Clear an area
          </button>
        ) : (
          <>
            <p className="text-[14px] text-mute">
              {box.a.x < 0
                ? "Drag on the wall to draw a box."
                : `The box has ${boxSize} squares.`}
            </p>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setBox(null)}
                className="btn min-h-[42px] border border-line bg-paper text-[14px] font-medium"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={box.a.x < 0}
                onClick={() => setAsk("wipe")}
                className="btn min-h-[42px] border border-bad/60 bg-badbg text-[14px] font-medium text-bad disabled:opacity-40"
              >
                Clear the box
              </button>
            </div>
          </>
        )}
        <label className="flex items-center gap-2 text-[14px]">
          <input
            type="checkbox"
            checked={demo}
            onChange={(e) => setDemo(e.target.checked)}
            className="h-5 w-5 accent-[rgb(var(--co))]"
          />
          Preview with pretend players (only on this screen)
        </label>
        <button
          type="button"
          onClick={() => (bans ? setBans(null) : void loadBans())}
          className="text-left text-[14px] font-medium text-co underline-offset-2 hover:underline"
        >
          {bans ? "Hide stopped people" : "Stopped people"}
        </button>
        {bans && (
          <ul className="flex flex-col gap-1.5 text-[14px]">
            {bans.length === 0 && (
              <li className="text-mute">Nobody is stopped.</li>
            )}
            {bans.map((b) => (
              <li
                key={b.user_id}
                className="flex items-center justify-between gap-2"
              >
                <span className="min-w-0 truncate">
                  {b.name ?? "Someone"}{" "}
                  <span className="text-mute">· {ago(b.banned_at)}</span>
                </span>
                <button
                  type="button"
                  onClick={async () => {
                    await wallUnban(b.user_id).catch(() => undefined);
                    void loadBans();
                  }}
                  className="shrink-0 text-co hover:underline"
                >
                  Let draw again
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      {ask === "ban" && w?.user_id && (
        <ConfirmModal
          title={`Stop ${w.name ?? "this person"} drawing?`}
          text="They can still look at the wall. Their pixels from the last 24 hours go back to what was there before."
          confirm="Stop drawing"
          cancel="Cancel"
          busy={busy}
          onCancel={() => setAsk(null)}
          onConfirm={async () => {
            setBusy(true);
            try {
              const n = await wallBan(w.user_id!, 24);
              setMsg(`Stopped. ${n} pixels went back.`);
              setWho({ ...w, blocked: true });
              onDone();
            } catch {
              setMsg("That didn't work. Try again.");
            } finally {
              setBusy(false);
              setAsk(null);
            }
          }}
        />
      )}
      {ask === "wipe" && box && box.a.x >= 0 && (
        <ConfirmModal
          title="Clear this box?"
          text={`All ${boxSize} squares in the box become empty. You can't undo this.`}
          confirm="Clear the box"
          cancel="Cancel"
          busy={busy}
          onCancel={() => setAsk(null)}
          onConfirm={async () => {
            setBusy(true);
            try {
              const n = await wallWipe(box.a.x, box.a.y, box.b.x, box.b.y);
              setMsg(`${n} pixels cleared.`);
              setBox(null);
              onDone();
            } catch {
              setMsg("That didn't work. Try again.");
            } finally {
              setBusy(false);
              setAsk(null);
            }
          }}
        />
      )}
    </section>
  );
}
