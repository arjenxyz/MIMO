"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useRef, useState } from "react";
import { useLearner } from "@/lib/store/LearnerProvider";
import { hasBackend } from "@/lib/store/remote";
import { FeedbackError, KINDS, deviceContext, submitFeedback, type FeedbackKind } from "@/lib/feedback";
import { Icon } from "../ui/Icon";
import { NO_FILL } from "@/lib/noFill";
import { PixelFace } from "@/app/ui/pond/PixelFriend";
import { PondPage, POND_H2 } from "@/app/ui/pond/PondPage";
import { BOTTLE, LENS, LETTER } from "@/lib/pondSpots";

const VERSION = process.env.NEXT_PUBLIC_BUILD_NUMBER ?? "";
const MAX = 2000;
const DESIGN_LETTER = "A design for the Market\n\nKind (frame, card or banner): \nIts name: \nLink to the file: \nMy Dock ID (like #0012, it is next to my name on my profile card): \nI drew it myself, or with an AI (which one?): \n";

/** The four kinds of letter: a picture, a colour, and what helps the developer most. */
const LOOK: Record<FeedbackKind, { art: string; box: string; colour: string; start: string; tips: string[] }> = {
  bug: {
    art: `<path d="M-30-6L-46-14M-32 10H-50M-28 26L-44 36M30-6L46-14M32 10H50M28 26L44 36M-10-32L-18-46M10-32L18-46" stroke="#0b1f66" stroke-width="5" stroke-linecap="round"/><circle cy="-22" r="17" fill="#0b1f66"/><circle cx="-7" cy="-26" r="4.5" fill="#fff"/><circle cx="7" cy="-26" r="4.5" fill="#fff"/><circle cx="-6" cy="-25" r="2" fill="#0b1f66"/><circle cx="8" cy="-25" r="2" fill="#0b1f66"/><ellipse cy="12" rx="34" ry="32" fill="#e0634e"/><path d="M0-20C-20-20-34-6-34 12S-20 44 0 44Z" fill="#ff8a70"/><path d="M0-20V44" stroke="#0b1f66" stroke-width="4"/><circle cx="-17" cy="4" r="6" fill="#0b1f66"/><circle cx="-14" cy="26" r="5" fill="#0b1f66"/><circle cx="17" cy="4" r="6" fill="#0b1f66"/><circle cx="14" cy="26" r="5" fill="#0b1f66"/>`,
    box: "-54 -50 108 100",
    colour: "bg-[#ffdcd2]",
    start: "I pressed the button, and then…",
    tips: ["Which page was it?", "What did you press?", "What happened then?"],
  },
  idea: {
    art: `<path d="M0-60V-50M-42-42L-35-35M42-42L35-35M-58-4H-48M58-4H48" stroke="#ff8a70" stroke-width="6" stroke-linecap="round"/><path d="M0-40A34 34 0 0 1 18 22C15 25 14 28 14 32H-14C-14 28-15 25-18 22A34 34 0 0 1 0-40Z" fill="#fff"/><path d="M-20-10A21 21 0 0 1-4-27" stroke="#cbd5ff" stroke-width="6" fill="none" stroke-linecap="round"/><path d="M-9 2L-4 12 0 3 4 12 9 2M-4 12V30M4 12V30" stroke="#e0634e" stroke-width="3.5" fill="none" stroke-linejoin="round"/><rect x="-14" y="31" width="28" height="8" rx="4" fill="#2b44d6"/><rect x="-11" y="40" width="22" height="8" rx="4" fill="#1d30ae"/>`,
    box: "-62 -64 124 116",
    colour: "bg-hl",
    start: "It would be great if MIMO could…",
    tips: ["What do you want to do?", "When do you need it?"],
  },
  word: { art: LENS, box: "-84 -118 168 144", colour: "bg-[#dfe9ff]", start: "The meaning of “bank” says… but it should be…", tips: ["Which word is it?", "What is wrong?", "What is right?"] },
  other: { art: BOTTLE, box: "-40 -54 84 108", colour: "bg-[#b9b0f3]", start: "I want to tell you…", tips: ["Write anything you want. Short is fine too."] },
};

/** The picture of a kind. */
function Drawing({ kind, className }: { kind: FeedbackKind; className: string }) {
  return <svg viewBox={LOOK[kind].box} className={className} aria-hidden="true" dangerouslySetInnerHTML={{ __html: LOOK[kind].art }} />;
}
/** Lined paper; the lines move with the text. */
const LINES = { backgroundImage: "linear-gradient(transparent 31px, #d5defb 31px)", backgroundSize: "100% 32px", backgroundAttachment: "local" } as const;

export default function FeedbackPage() {
  return (
    <Suspense fallback={null}>
      <FeedbackForm />
    </Suspense>
  );
}

/** Only paths inside MIMO, so the page field never carries a whole address. */
function cleanFrom(v: string | null) {
  if (!v || !v.startsWith("/") || v.startsWith("//")) return null;
  return v.slice(0, 200);
}

function FeedbackForm() {
  const params = useSearchParams();
  const { user, authKnown, deviceId } = useLearner();
  const [kind, setKind] = useState<FeedbackKind | null>(null);
  const [message, setMessage] = useState("");
  /** The page the learner came from, and the same if they want to send it. */
  const [page, setPage] = useState<string | null>(null);
  const [from, setFrom] = useState<string | null>(null);
  const [withDevice, setWithDevice] = useState(true);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const [details, setDetails] = useState<ReturnType<typeof deviceContext>>({});

  useEffect(() => {
    const came = cleanFrom(params.get("from"));
    setPage(came);
    setFrom(came);
    const k = params.get("kind");
    if (k && KINDS.some((x) => x.id === k)) setKind(k as FeedbackKind);
    // From the page for designers: what the developer needs to know.
    if (params.get("about") === "design") setMessage((m) => m || DESIGN_LETTER);
    setDetails(deviceContext(VERSION));
  }, [params]);

  const [missing, setMissing] = useState<"kind" | "message" | null>(null);
  const kinds = useRef<HTMLFieldSetElement>(null);
  const letter = useRef<HTMLTextAreaElement>(null);

  async function send(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    // Say what is missing and go there.
    if (!kind) {
      setMissing("kind");
      kinds.current?.scrollIntoView({ block: "center", behavior: "smooth" });
      kinds.current?.querySelector("input")?.focus({ preventScroll: true });
      return;
    }
    if (message.trim().length < 3) {
      setMissing("message");
      letter.current?.focus();
      return;
    }
    setBusy(true);
    setErr(null);
    try {
      await submitFeedback({
        kind,
        message: message.trim(),
        page: from,
        target: null,
        context: withDevice ? deviceContext(VERSION) : {},
        device: deviceId,
      });
      setSent(true);
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (x) {
      setErr(x instanceof FeedbackError ? x.message : "It didn't send. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  if (sent)
    return (
      <PondPage title="Thank you!" note="Your letter is on its way." spot={LETTER} max={760}>
        <div role="status">
          <h2 className={POND_H2}>We have your letter</h2>
          <p className="mt-1.5 max-w-[46ch] text-[17px] leading-relaxed text-mute">The developer can read it now. Letters like yours make MIMO better for everyone.</p>
        </div>
        {kind && (
          <figure className={`mt-6 rounded-[28px] p-3 sm:p-4 ${LOOK[kind].colour}`}>
            <figcaption className="flex items-center gap-3 px-2 pb-3 font-show text-[19px] font-bold text-[#15171e]">
              <Drawing kind={kind} className="h-11 w-12" /> {KINDS.find((k) => k.id === kind)?.label}
            </figcaption>
            <blockquote className="max-h-[288px] overflow-y-auto whitespace-pre-wrap break-words rounded-[20px] bg-white px-5 pb-4 text-[17px] leading-[32px] text-[#15171e]" style={LINES}>
              {message.trim()}
            </blockquote>
          </figure>
        )}
        <div className="mt-6 flex flex-wrap gap-3">
          <Link href={page ?? "/"} className="btn btn-primary press">
            {page ? "Go back to my page" : "Go to Today"}
          </Link>
          <button
            type="button"
            className="btn btn-ghost press"
            onClick={() => {
              setSent(false);
              setMessage("");
              setKind(null);
              window.scrollTo({ top: 0 });
            }}
          >
            Write another letter
          </button>
        </div>
      </PondPage>
    );

  return (
    <PondPage title="Tell us" note="Write a letter to the developer. A bug, an idea or a wrong word: everything helps." spot={LETTER} max={760}>
      {!hasBackend ? (
        <p className="text-mute">This copy of MIMO has no server, so it can&apos;t send letters.</p>
      ) : (
        <form autoComplete="off" noValidate onSubmit={send} className="flex flex-col gap-9">
          <fieldset ref={kinds} aria-describedby={missing === "kind" ? "fb-kind-missing" : undefined}>
            <legend className={POND_H2}>What is it about?</legend>
            {missing === "kind" && (
              <p id="fb-kind-missing" role="alert" className="mt-1.5 text-[16px] font-medium text-bad">
                Please choose one first.
              </p>
            )}
            <div className="mt-3 flex flex-col gap-2">
              {KINDS.map((k) => (
                <label
                  key={k.id}
                  className={`press relative flex min-h-[54px] cursor-pointer items-center gap-3 rounded-2xl py-1.5 pl-3 pr-3.5 text-[#15171e] outline-offset-2 has-[:focus-visible]:outline has-[:focus-visible]:outline-[3px] has-[:focus-visible]:outline-co ${LOOK[k.id].colour} ${kind === k.id ? "shadow-[inset_0_0_0_3px_rgb(var(--co))]" : ""}`}
                >
                  <input
                    type="radio"
                    name="kind"
                    value={k.id}
                    checked={kind === k.id}
                    onChange={() => {
                      setKind(k.id);
                      setMissing(null);
                    }}
                    className="sr-only"
                  />
                  <Drawing kind={k.id} className="h-9 w-11 shrink-0" />
                  <span className="min-w-0 flex-1 leading-tight sm:flex sm:items-baseline sm:gap-3">
                    <span className="block shrink-0 font-show text-[17px] font-bold tracking-[-0.01em] sm:w-[168px]">{k.label}</span>
                    <span className="block text-[15px] leading-tight">{k.hint}</span>
                  </span>
                  <span className={`grid h-6 w-6 shrink-0 place-items-center rounded-full ${kind === k.id ? "bg-co text-white" : "border-2 border-[#15171e]/45"}`}>{kind === k.id && <Icon name="check" size={15} />}</span>
                </label>
              ))}
            </div>
          </fieldset>

          <div>
            <label htmlFor="fb-message" className={POND_H2}>
              Your letter
            </label>
            {kind && (
              <ul id="fb-tips" className="mt-1.5 flex flex-wrap gap-x-5 gap-y-1 text-[16px] text-mute">
                {LOOK[kind].tips.map((t) => (
                  <li key={t}>{t}</li>
                ))}
              </ul>
            )}
            <div className={`mt-4 rounded-[28px] p-3 transition-colors sm:p-4 ${kind ? LOOK[kind].colour : "bg-soft"}`}>
              <div className="overflow-hidden rounded-[20px] bg-white text-[#15171e] focus-within:outline focus-within:outline-[3px] focus-within:outline-co">
                <p className="flex items-end justify-between px-5 pt-4 font-show text-[20px] font-bold leading-[32px] sm:px-7" aria-hidden="true">
                  Dear Mimo,
                  <PixelFace who="mimo" className="h-9" />
                </p>
                <textarea
                  {...NO_FILL}
                  ref={letter}
                  id="fb-message"
                  maxLength={MAX}
                  rows={7}
                  value={message}
                  onChange={(e) => {
                    setMessage(e.target.value);
                    if (missing === "message") setMissing(null);
                  }}
                  aria-invalid={missing === "message"}
                  aria-describedby={missing === "message" ? "fb-missing" : kind ? "fb-tips" : undefined}
                  placeholder={kind ? LOOK[kind].start : "Write here…"}
                  style={LINES}
                  className="block min-h-[224px] w-full resize-y border-0 bg-transparent px-5 py-0 text-[17px] leading-[32px] outline-none placeholder:text-[#5b6070] sm:px-7"
                />
                <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 px-5 pb-4 pt-3 text-[15px] leading-snug sm:px-7">
                  <p className="min-w-0 break-words">
                    {!authKnown ? (
                      <>&nbsp;</>
                    ) : user ? (
                      <>
                        From <b className="font-semibold">{user.email}</b>
                      </>
                    ) : (
                      "No name: you are not signed in."
                    )}
                  </p>
                  {message.length > MAX * 0.8 && (
                    <p className="tabular-nums">
                      {message.length} / {MAX}
                    </p>
                  )}
                </div>
              </div>
            </div>
            {missing === "message" && (
              <p id="fb-missing" role="alert" className="mt-2.5 text-[16px] font-medium text-bad">
                Your letter is empty. Write a few words.
              </p>
            )}
          </div>

          <div>
            <h2 className={POND_H2}>What we send with it</h2>
            <label className="mt-3 flex cursor-pointer items-start gap-3.5 py-2">
              <input type="checkbox" checked={withDevice} onChange={(e) => setWithDevice(e.target.checked)} className="mt-0.5 h-6 w-6 shrink-0 accent-[rgb(var(--co))]" />
              <span className="min-w-0">
                <span className="block text-[17px] font-semibold leading-snug">My device details</span>
                <span className="mt-0.5 block text-[16px] leading-snug text-mute">
                  Screen size{details.screen ? ` (${details.screen})` : ""}, browser, language and MIMO version{details.version ? ` (${details.version})` : ""}. They help us find bugs.
                </span>
              </span>
            </label>
            {page && (
              <label className="flex cursor-pointer items-start gap-3.5 py-2">
                <input type="checkbox" checked={from !== null} onChange={(e) => setFrom(e.target.checked ? page : null)} className="mt-0.5 h-6 w-6 shrink-0 accent-[rgb(var(--co))]" />
                <span className="min-w-0">
                  <span className="block text-[17px] font-semibold leading-snug">The page I came from</span>
                  <span className="mt-0.5 block break-words text-[16px] leading-snug text-mute">{page}</span>
                </span>
              </label>
            )}
          </div>

          <div>
            {err && (
              <p role="alert" className="mb-4 rounded-2xl bg-badbg px-4 py-3 text-[16px] text-bad">
                {err}
              </p>
            )}
            <button type="submit" className="press inline-flex min-h-[56px] items-center justify-center gap-2.5 rounded-2xl bg-hl px-8 font-show text-[19px] font-bold text-[#15171e] hover:bg-[#dcf53f] max-sm:w-full" aria-disabled={busy}>
              {busy ? "Sending…" : "Send my letter"}
              {!busy && <Icon name="send" size={20} />}
            </button>
          </div>
        </form>
      )}
    </PondPage>
  );
}
