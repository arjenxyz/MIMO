"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { playSfx, setSoundOn, useSoundOn } from "@/lib/live/sound";
import {
  loadWall,
  useWallUpdates,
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
  applyChanges,
  EMPTY,
  filled,
  guideAt,
  guideDamage,
  guideLeft,
  nextGuideSquare,
  packGuide,
  PALETTE,
  SIZE,
  unpackGuide,
  type Guide,
} from "@/lib/place/shared";
import { useLearner } from "@/lib/store/LearnerProvider";
import { Icon } from "../ui/Icon";
import { useLoginModal } from "../ui/LoginModalProvider";
import { ConfirmModal } from "../ui/Modal";
import { ago, GuidePanel, Palette, Quiz } from "./parts";
import { Wall, type Box } from "./Wall";

const COLOR_KEY = "mimo.place.color";
const GUIDE_KEY = "mimo.place.guide";
const DONE_KEY = "mimo.place.guide.done";
const INTRO_KEY = "mimo.place.intro";

type Pt = { x: number; y: number };
type Sheet = "quiz" | "guide" | "menu" | "mod" | "colours" | null;
const RECENT_KEY = "mimo.place.recent";
const FIRST_RECENT = [21, 0, 7, 26, 51, 35, 17];

/** The pixel wall: one big picture that everybody draws together. It fills the whole screen. */
export default function PixelWallPage() {
  const { user } = useLearner();
  const { openLogin } = useLoginModal();
  const board = useRef<Uint8Array>(new Uint8Array(SIZE * SIZE).fill(EMPTY));
  const last = useRef(0);
  const [version, setVersion] = useState(0);
  const [loaded, setLoaded] = useState<"loading" | "ok" | "error">("loading");
  const [me, setMe] = useState<WallMe | null>(null);
  const [selected, setSelected] = useState<Pt | null>(null);
  const [color, setColorState] = useState(5);
  const [guide, setGuideState] = useState<Guide | null>(null);
  const [guideOn, setGuideOn] = useState(true);
  const [sheet, setSheet] = useState<Sheet>(null);
  const [intro, setIntro] = useState(0); // 0: hidden, 1–3: the step shown
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<{ text: string; bad?: boolean } | null>(null);
  const [nextAt, setNextAt] = useState(0);
  const [now, setNow] = useState(() => Date.now());
  const [modBox, setModBox] = useState<Box | null>(null);
  const [demo, setDemo] = useState(false);
  const [recent, setRecent] = useState<number[]>(FIRST_RECENT);
  const [auto, setAuto] = useState(false);
  const autoFrom = useRef<Pt | null>(null);
  const sound = useSoundOn();

  const reload = useCallback(async () => {
    try {
      const w = await loadWall();
      board.current = w.board;
      last.current = w.last;
      setVersion((v) => v + 1);
      setLoaded("ok");
    } catch {
      setLoaded((s) => (s === "ok" ? s : "error"));
    }
  }, []);

  useEffect(() => {
    void reload();
  }, [reload]);

  useWallUpdates(
    last,
    (changes) => {
      if (applyChanges(board.current, changes)) setVersion((v) => v + 1);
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
        board.current[y * SIZE + x] = Math.floor(Math.random() * PALETTE.length);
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

  // Squares of your guide that were right once and that someone has changed since.
  const done = useRef<Set<number>>(new Set());

  // Things kept on this device: the last colour, your guide, and whether you saw the short intro.
  useEffect(() => {
    try {
      const raw = localStorage.getItem(COLOR_KEY);
      const c = Number(raw);
      if (raw !== null && Number.isInteger(c) && c >= 0 && c < PALETTE.length) setColorState(c);
      const g = unpackGuide(localStorage.getItem(GUIDE_KEY));
      if (g) done.current = new Set((localStorage.getItem(DONE_KEY) ?? "").split(",").filter(Boolean).map(Number));
      setGuideState(g);
      if (!localStorage.getItem(INTRO_KEY)) setIntro(1);
      const r = (localStorage.getItem(RECENT_KEY) ?? "").split(",").map(Number).filter((n) => Number.isInteger(n) && n >= 0 && n < PALETTE.length);
      if (r.length === FIRST_RECENT.length) setRecent(r);
    } catch {
      // No storage: nothing to bring back.
    }
  }, []);

  function closeIntro() {
    setIntro(0);
    try {
      localStorage.setItem(INTRO_KEY, "1");
    } catch {
      // Shown again next time.
    }
  }

  function setColor(c: number) {
    setColorState(c);
    setRecent((r) => {
      const next = r.includes(c) ? r : [c, ...r].slice(0, FIRST_RECENT.length);
      try {
        localStorage.setItem(RECENT_KEY, next.join(","));
      } catch {
        // Kept for this visit only.
      }
      return next;
    });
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

  // A short note fades away by itself.
  useEffect(() => {
    if (!note) return;
    const t = setTimeout(() => setNote(null), note.bad ? 5000 : 3000);
    return () => clearTimeout(t);
  }, [note]);

  const hint = selected && guide && guideOn ? guideAt(guide, selected.x, selected.y) : -1;
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const left = useMemo(() => guideLeft(guide, board.current), [guide, version]);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const damage = useMemo(() => guideDamage(guide, board.current, done.current), [guide, version]);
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

  async function placeAt(p: Pt, c: number, byAuto = false) {
    if (busy || !canDraw) return;
    if (pixels < 1) {
      if (!byAuto) setSheet("quiz");
      return;
    }
    const i = p.y * SIZE + p.x;
    const before = board.current[i];
    if (before === c) {
      if (!byAuto) setNote({ text: `This square is already ${PALETTE[c].name}.` });
      return;
    }
    setBusy(true);
    board.current[i] = c;
    setVersion((v) => v + 1);
    try {
      const r = await wallPlace(p.x, p.y, c);
      setMe((m) => (m ? { ...m, pixels: r.pixels, placed: (m.placed ?? 0) + 1 } : m));
      setNextAt(new Date(r.next_at).getTime());
      setNow(Date.now());
      if (!byAuto || Math.random() < 0.35) playSfx("tap", byAuto ? 0.25 : 0.5);
      if (!byAuto && guide && guideOn && guideAt(guide, p.x, p.y) >= 0) nextSquare(p);
      if (r.pixels === 0) setNote({ text: byAuto ? "Out of pixels. Answer questions and drawing goes on." : "That was your last pixel. Answer a question to get more." });
    } catch (e) {
      board.current[i] = before;
      setVersion((v) => v + 1);
      const err = e instanceof WallError ? e : null;
      if (err?.kind === "fast") setNextAt(Date.now() + 1200);
      else {
        setNote({ text: err?.message ?? "Something went wrong. Try again.", bad: true });
        if (byAuto) setAuto(false);
      }
      if (err?.kind === "nopixels" || err?.kind === "blocked" || err?.kind === "closed") void refreshMe();
    } finally {
      setBusy(false);
    }
  }

  function place() {
    if (selected) void placeAt(selected, color);
  }

  // Auto draw: each pixel you have goes on the next square of your guide, one per second.
  useEffect(() => {
    if (!auto || !guide || !canDraw || busy || pixels < 1 || nextAt > now) return;
    const n = nextGuideSquare(guide, board.current, autoFrom.current);
    if (!n) {
      setAuto(false);
      setNote({ text: "Your picture is finished!" });
      return;
    }
    autoFrom.current = n;
    void placeAt(n, guideAt(guide, n.x, n.y), true);
  }); // eslint-disable-line react-hooks/exhaustive-deps

  // The one big button at the bottom says what to do next.
  let action: { label: string; onClick: () => void; disabled?: boolean; primary: boolean };
  if (!me) action = { label: "Loading…", onClick: () => {}, disabled: true, primary: false };
  else if (!me.signed_in) action = { label: "Sign in to draw", onClick: () => openLogin(), primary: true };
  else if (me.blocked) action = { label: "You can't draw on the wall", onClick: () => {}, disabled: true, primary: false };
  else if (!me.open && !me.mod) action = { label: "The wall is closed for now", onClick: () => {}, disabled: true, primary: false };
  else if (pixels < 1) action = { label: "Get pixels", onClick: () => setSheet("quiz"), primary: true };
  else if (auto) action = { label: `Drawing your picture… ${left.toLocaleString("en")} left`, onClick: () => setAuto(false), primary: false };
  else if (!selected) action = { label: "Tap a square", onClick: () => {}, disabled: true, primary: false };
  else if (waitS > 0) action = { label: `Wait ${waitS} s`, onClick: () => {}, disabled: true, primary: true };
  else action = { label: `Place ${PALETTE[color].name}`, onClick: place, disabled: busy, primary: true };

  return (
    <div lang="en" className="fixed inset-0 z-30 flex flex-col bg-soft/60">
      {/* Top bar */}
      <header className="flex h-14 shrink-0 items-center gap-2 border-b border-line bg-paper/95 px-2 backdrop-blur sm:px-3">
        <Link href="/" className="press grid h-10 w-10 place-items-center rounded-full text-ink hover:bg-soft" aria-label="Leave the pixel wall">
          <Icon name="back" size={22} />
        </Link>
        <div className="min-w-0 flex-1">
          <h1 className="headword truncate text-[20px] leading-tight">Pixel wall</h1>
          <p className="flex items-center gap-1.5 text-[12px] leading-tight text-mute">
            <span className="h-1.5 w-1.5 rounded-full bg-ok" aria-hidden="true" />
            Live · {Math.round((count / (SIZE * SIZE)) * 100)}% filled
          </p>
        </div>
        {canDraw && (
          <button
            type="button"
            onClick={() => setSheet("quiz")}
            className="press flex h-10 items-center gap-1.5 rounded-full border border-ink/70 bg-hl px-3 text-[15px] font-semibold"
            aria-label={`You have ${pixels} pixels. Get more pixels.`}
          >
            <span className="h-3.5 w-3.5 rounded-[3px] bg-co" aria-hidden="true" />
            {pixels}
            <Icon name="plus" size={16} />
          </button>
        )}
        <button
          type="button"
          onClick={() => setSheet("menu")}
          className="press grid h-10 w-10 place-items-center rounded-full text-ink hover:bg-soft"
          aria-label="More"
        >
          <Icon name="more" size={22} />
        </button>
      </header>

      {/* The wall */}
      <div className="relative min-h-0 flex-1 overflow-hidden">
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
          <div className="absolute inset-0 grid place-items-center text-[16px] text-mute">
            {loaded === "loading" ? (
              "Loading the wall…"
            ) : (
              <span className="flex flex-col items-center gap-2 rounded-[14px] bg-paper p-4">
                The wall didn&apos;t load.
                <button type="button" onClick={() => void reload()} className="btn btn-primary min-h-[42px] px-4 text-[15px]">
                  Try again
                </button>
              </span>
            )}
          </div>
        )}
        {modBox && (
          <div className="absolute left-1/2 top-3 -translate-x-1/2 rounded-full bg-ink px-4 py-2 text-[14px] text-paper shadow">
            {modBox.a.x < 0 ? "Drag to draw a box" : "Box ready"} ·{" "}
            <button type="button" className="font-semibold underline" onClick={() => setSheet("mod")}>
              {modBox.a.x < 0 ? "Cancel" : "Clear it"}
            </button>
          </div>
        )}
        {note && (
          <p
            role="status"
            className={`rise absolute bottom-3 left-1/2 w-[min(92%,420px)] -translate-x-1/2 rounded-[12px] px-4 py-2.5 text-center text-[14px] shadow-md ${
              note.bad ? "bg-badbg text-bad" : "bg-ink text-paper"
            }`}
          >
            {note.text}
          </p>
        )}
      </div>

      {/* Bottom bar */}
      <footer className="shrink-0 border-t border-line bg-paper px-3 pb-[max(12px,env(safe-area-inset-bottom))] pt-3">
        <div className="mx-auto flex max-w-[560px] flex-col gap-3">
          {canDraw && (
            <div className="flex items-center gap-1.5">
              <div className="flex min-w-0 flex-1 gap-1.5" role="radiogroup" aria-label="Recent colours">
                {recent.map((c) => (
                  <button
                    key={c}
                    type="button"
                    role="radio"
                    aria-checked={color === c}
                    aria-label={PALETTE[c].name}
                    title={PALETTE[c].name}
                    onClick={() => setColor(c)}
                    className={`press relative h-10 min-w-0 flex-1 rounded-[10px] border transition-transform ${
                      color === c ? "z-[1] scale-105 border-ink ring-2 ring-ink ring-offset-2 ring-offset-paper" : "border-ink/25"
                    }`}
                    style={{ background: PALETTE[c].hex }}
                  >
                    {hint === c && color !== c && <span className="absolute -right-1 -top-1 h-3 w-3 rounded-full border border-paper bg-co" aria-hidden="true" />}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => setSheet("colours")}
                className="press flex h-10 shrink-0 items-center gap-1.5 rounded-[10px] border border-ink/70 bg-paper px-2.5 text-[14px] font-semibold"
                aria-label="All 64 colours"
              >
                <span className="grid grid-cols-2 gap-[2px]" aria-hidden="true">
                  {[21, 26, 35, 51].map((c) => (
                    <span key={c} className="h-2 w-2 rounded-[2px]" style={{ background: PALETTE[c].hex }} />
                  ))}
                </span>
                All
              </button>
            </div>
          )}
          <div className="flex items-center gap-2">
            {guide && canDraw && (
              <button
                type="button"
                aria-pressed={auto}
                onClick={() => {
                  autoFrom.current = selected;
                  setAuto(!auto);
                }}
                className={`press flex min-h-[50px] shrink-0 flex-col items-center justify-center rounded-[12px] border px-3 text-[12px] font-semibold leading-tight ${
                  auto ? "border-co bg-co text-white" : "border-ink/70 bg-paper"
                }`}
              >
                <Icon name={auto ? "pause" : "play"} size={16} />
                Auto
              </button>
            )}
            {selected && canDraw && !auto && (
              <span className="shrink-0 text-[13px] leading-tight text-mute">
                Square
                <br />
                <span className="font-semibold text-ink">
                  {selected.x + 1}, {selected.y + 1}
                </span>
              </span>
            )}
            <button
              type="button"
              onClick={action.onClick}
              disabled={action.disabled}
              className={`btn min-h-[50px] flex-1 text-[16px] ${action.primary ? "btn-primary" : "border border-line bg-soft text-mute"} disabled:opacity-60`}
            >
              {canDraw && action.label.startsWith("Place") && (
                <span className="h-4 w-4 rounded-[4px] border border-white/80" style={{ background: PALETTE[color].hex }} aria-hidden="true" />
              )}
              {action.label}
            </button>
          </div>
        </div>
      </footer>

      {/* Sheets */}
      {sheet === "quiz" && canDraw && (
        <SheetBox onClose={() => setSheet(null)} label="Get pixels" tone="hl">
          <Quiz onPixels={(n) => setMe((m) => (m ? { ...m, pixels: n } : m))} onClose={() => setSheet(null)} />
        </SheetBox>
      )}
      {sheet === "colours" && (
        <SheetBox onClose={() => setSheet(null)} label="All colours">
          <div className="flex items-center justify-between gap-2">
            <p className="headword text-[22px]">Colours</p>
            <button type="button" onClick={() => setSheet(null)} className="press -mr-1 grid h-9 w-9 place-items-center rounded-full text-mute hover:text-ink" aria-label="Close">
              <Icon name="close" size={20} />
            </button>
          </div>
          <p className="mb-3 text-[15px] text-mute">
            Now: <span className="font-semibold text-ink">{PALETTE[color].name}</span>
          </p>
          <Palette
            value={color}
            onChange={(c) => {
              setColor(c);
              setSheet(null);
            }}
            hint={hint}
            compact
          />
        </SheetBox>
      )}
      {sheet === "guide" && (
        <SheetBox onClose={() => setSheet(null)} label="My picture guide">
          <GuidePanel
            guide={guide}
            setGuide={setGuide}
            on={guideOn}
            setOn={setGuideOn}
            left={left}
            damaged={damaged}
            onNext={() => {
              nextSquare(selected);
              setSheet(null);
            }}
            onClose={() => setSheet(null)}
          />
        </SheetBox>
      )}
      {sheet === "menu" && (
        <SheetBox onClose={() => setSheet(null)} label="More">
          <div className="flex flex-col gap-1">
            <MenuRow
              icon="upload"
              title={guide ? "My picture guide" : "Draw from a photo"}
              text={
                guide
                  ? `${left} squares to do${damaged ? `, ${damaged} changed by others` : ""}. Only you see it.`
                  : "Turn a photo into a guide. Only you see it."
              }
              onClick={() => setSheet("guide")}
            />
            {guide && (
              <MenuRow
                icon="eye"
                title={guideOn ? "Hide my guide" : "Show my guide"}
                text="The guide stays on this device."
                onClick={() => {
                  setGuideOn(!guideOn);
                  setSheet(null);
                }}
              />
            )}
            <MenuRow
              icon="help"
              title="How it works"
              text="Three short steps."
              onClick={() => {
                setSheet(null);
                setIntro(1);
              }}
            />
            <MenuRow
              icon={sound ? "sound" : "soundOff"}
              title={sound ? "Sound is on" : "Sound is off"}
              text="Tap to change."
              onClick={() => setSoundOn(!sound)}
            />
            {me?.mod && (
              <MenuRow
                icon="wrench"
                title="Moderator tools"
                text="Who placed a square, clear an area, stop someone."
                onClick={() => setSheet("mod")}
              />
            )}
          </div>
        </SheetBox>
      )}
      {sheet === "mod" && me?.mod && (
        <SheetBox onClose={() => setSheet(null)} label="Moderator tools">
          <ModTools
            selected={selected}
            box={modBox}
            setBox={(b) => {
              setModBox(b);
              if (b && b.a.x < 0) setSheet(null);
            }}
            onDone={() => void reload()}
            demo={demo}
            setDemo={setDemo}
          />
        </SheetBox>
      )}

      {intro > 0 && <Intro step={intro} setStep={setIntro} onClose={closeIntro} />}
    </div>
  );
}

/** A panel that comes up from the bottom (in the middle on a big screen). */
function SheetBox({ children, onClose, label, tone }: { children: React.ReactNode; onClose: () => void; label: string; tone?: "hl" }) {
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [onClose]);
  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center sm:items-center" role="dialog" aria-modal="true" aria-label={label}>
      <button type="button" className="absolute inset-0 bg-ink/30" aria-label="Close" onClick={onClose} tabIndex={-1} />
      <div
        className={`rise relative max-h-[88dvh] w-full overflow-y-auto rounded-t-[22px] border-t border-ink/70 p-4 pb-[max(16px,env(safe-area-inset-bottom))] shadow-xl sm:max-w-[440px] sm:rounded-[22px] sm:border ${
          tone === "hl" ? "bg-[rgb(var(--paper))] [background-image:linear-gradient(rgb(var(--hl)/0.35),rgb(var(--hl)/0.35))]" : "bg-paper"
        }`}
      >
        <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-line sm:hidden" aria-hidden="true" />
        {children}
      </div>
    </div>
  );
}

function MenuRow({ icon, title, text, onClick }: { icon: Parameters<typeof Icon>[0]["name"]; title: string; text: string; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="press flex min-h-[56px] items-center gap-3 rounded-[12px] px-2 py-2 text-left hover:bg-soft">
      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-[12px] bg-soft">
        <Icon name={icon} size={20} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-[16px] font-semibold">{title}</span>
        <span className="block text-[13px] text-mute">{text}</span>
      </span>
    </button>
  );
}

const STEPS = [
  { title: "Know a word, get pixels", text: "Tap the pixel button at the top. A right answer gives 10 pixels, and three in a row give 10 more.", art: "word" },
  { title: "Tap a square, pick a colour", text: "Then press Place. Pinch or scroll to zoom, drag to move.", art: "tap" },
  { title: "Draw together", text: "Everyone draws on the same wall. Turn a photo into your own guide in the menu, and Auto puts your pixels on it. Be kind.", art: "together" },
] as const;

/** Three short steps the first time. */
function Intro({ step, setStep, onClose }: { step: number; setStep: (n: number) => void; onClose: () => void }) {
  const s = STEPS[step - 1];
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-ink/40 p-4" role="dialog" aria-modal="true" aria-label="How the pixel wall works">
      <div className="rise w-full max-w-[380px] rounded-[22px] border border-ink/70 bg-paper p-5 text-center shadow-xl" key={step}>
        <StepArt kind={s.art} />
        <p className="label mt-3">
          Step {step} of {STEPS.length}
        </p>
        <h2 className="headword mt-1 text-[26px] leading-tight">{s.title}</h2>
        <p className="mt-2 text-[16px] leading-relaxed text-mute">{s.text}</p>
        <div className="mt-4 flex justify-center gap-1.5" aria-hidden="true">
          {STEPS.map((_, i) => (
            <span key={i} className={`h-2 rounded-full transition-all ${i + 1 === step ? "w-6 bg-co" : "w-2 bg-line"}`} />
          ))}
        </div>
        <div className="mt-5 grid grid-cols-2 gap-2">
          <button type="button" onClick={onClose} className="btn min-h-[48px] border border-line bg-paper text-[15px] font-medium text-mute">
            Skip
          </button>
          <button
            type="button"
            autoFocus
            onClick={() => (step < STEPS.length ? setStep(step + 1) : onClose())}
            className="btn btn-primary min-h-[48px] text-[15px]"
          >
            {step < STEPS.length ? "Next" : "Start drawing"}
          </button>
        </div>
      </div>
    </div>
  );
}

function StepArt({ kind }: { kind: "word" | "tap" | "together" }) {
  if (kind === "word")
    return (
      <svg viewBox="0 0 200 110" className="mx-auto h-[110px] w-[200px] text-ink" aria-hidden="true">
        <rect x="20" y="18" width="110" height="74" rx="12" className="fill-hl" stroke="currentColor" strokeWidth="2.5" />
        <text x="75" y="62" textAnchor="middle" className="fill-ink font-serif" fontSize="26" fontWeight="700">
          apple
        </text>
        <path d="M138 55h18" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
        <path d="M150 48l7 7-7 7" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
        <rect x="164" y="38" width="16" height="16" rx="2" fill="#3690ea" stroke="currentColor" strokeWidth="2" />
        <rect x="170" y="58" width="16" height="16" rx="2" fill="#3690ea" stroke="currentColor" strokeWidth="2" />
      </svg>
    );
  if (kind === "tap")
    return (
      <svg viewBox="0 0 200 110" className="mx-auto h-[110px] w-[200px] text-ink" aria-hidden="true">
        <g stroke="currentColor" strokeOpacity=".15">
          {Array.from({ length: 8 }, (_, i) => (
            <path key={i} d={`M${40 + i * 16} 10V100M40 ${10 + i * 13}H152`} />
          ))}
        </g>
        <rect x="88" y="49" width="16" height="13" fill="#ffd635" stroke="currentColor" strokeWidth="2.4" />
        <path
          d="M108 104c-4-12-3-22 3-30l7-11c2-3 7-3 8 1l-3 12 12-4c4-1 7 3 4 7l-7 8c-4 5-6 11-8 17"
          className="fill-paper"
          stroke="currentColor"
          strokeWidth="2.4"
          strokeLinejoin="round"
        />
        {["#e50000", "#ffd635", "#00a368", "#3690ea"].map((c, i) => (
          <rect key={c} x={160} y={18 + i * 20} width="16" height="16" rx="3" fill={c} stroke="currentColor" strokeWidth={i === 1 ? 2.6 : 1.2} />
        ))}
      </svg>
    );
  return (
    <svg viewBox="0 0 200 110" className="mx-auto h-[110px] w-[200px] text-ink" aria-hidden="true">
      <rect x="45" y="12" width="110" height="86" rx="10" className="fill-paper" stroke="currentColor" strokeWidth="2.5" />
      {[
        [70, 40, "#e50000"],
        [84, 40, "#e50000"],
        [112, 40, "#e50000"],
        [126, 40, "#e50000"],
        [70, 54, "#e50000"],
        [84, 54, "#e50000"],
        [98, 54, "#e50000"],
        [112, 54, "#e50000"],
        [126, 54, "#e50000"],
        [84, 68, "#e50000"],
        [98, 68, "#e50000"],
        [112, 68, "#e50000"],
        [98, 82, "#e50000"],
      ].map(([x, y, c], i) => (
        <rect key={i} x={x as number} y={(y as number) - 12} width="14" height="14" fill={c as string} />
      ))}
      <circle cx="28" cy="66" r="12" className="fill-hl" stroke="currentColor" strokeWidth="2.2" />
      <circle cx="172" cy="40" r="12" fill="#7eed56" stroke="currentColor" strokeWidth="2.2" />
      <circle cx="176" cy="84" r="10" fill="#51e9f4" stroke="currentColor" strokeWidth="2.2" />
    </svg>
  );
}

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

  const boxSize = box ? (Math.abs(box.a.x - box.b.x) + 1) * (Math.abs(box.a.y - box.b.y) + 1) : 0;
  const w = who && who !== "loading" ? who : null;

  return (
    <section aria-label="Moderator tools">
      <p className="headword text-[22px]">Moderator tools</p>
      {msg && <p className="mt-2 rounded-[10px] bg-okbg px-3 py-2 text-[14px] text-ok">{msg}</p>}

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
              <span className="font-semibold">{w.name ?? "Someone"}</span> · {ago(w.placed_at)} · {w.day} pixels today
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
            <p className="text-[14px] text-mute">{box.a.x < 0 ? "Drag on the wall to draw a box." : `The box has ${boxSize} squares.`}</p>
            <div className="grid grid-cols-2 gap-2">
              <button type="button" onClick={() => setBox(null)} className="btn min-h-[42px] border border-line bg-paper text-[14px] font-medium">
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
          <input type="checkbox" checked={demo} onChange={(e) => setDemo(e.target.checked)} className="h-5 w-5 accent-[rgb(var(--co))]" />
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
            {bans.length === 0 && <li className="text-mute">Nobody is stopped.</li>}
            {bans.map((b) => (
              <li key={b.user_id} className="flex items-center justify-between gap-2">
                <span className="min-w-0 truncate">
                  {b.name ?? "Someone"} <span className="text-mute">· {ago(b.banned_at)}</span>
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
