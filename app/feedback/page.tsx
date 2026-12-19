"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { useLearner } from "@/lib/store/LearnerProvider";
import { hasBackend } from "@/lib/store/remote";
import { FeedbackError, KINDS, deviceContext, submitFeedback, type FeedbackKind } from "@/lib/feedback";
import { KindSelect } from "../ui/KindSelect";
import { Icon } from "../ui/Icon";
import { PageHero } from "../ui/PageHero";
import { Squiggle } from "../ui/Scribble";
import { FeedbackArt } from "../ui/art/Art";
import { NO_FILL } from "@/lib/noFill";

const VERSION = process.env.NEXT_PUBLIC_BUILD_NUMBER ?? "";
const MAX = 2000;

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
  const [from, setFrom] = useState<string | null>(null);
  const [withDevice, setWithDevice] = useState(true);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const [details, setDetails] = useState<ReturnType<typeof deviceContext>>({});

  useEffect(() => {
    setFrom(cleanFrom(params.get("from")));
    const k = params.get("kind");
    if (k && KINDS.some((x) => x.id === k)) setKind(k as FeedbackKind);
    setDetails(deviceContext(VERSION));
  }, [params]);

  const ready = kind !== null && message.trim().length >= 3 && !busy;

  async function send(e: React.FormEvent) {
    e.preventDefault();
    if (!kind || !ready) return;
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
      <div className="rise mx-auto flex max-w-[520px] flex-col items-center py-10 text-center">
        <FeedbackArt className="w-[240px]" />
        <p className="mt-2 font-hand text-[21px] text-co">got it ✦</p>
        <h1 className="headword mt-1 text-[32px] leading-tight">
          Thanks, it&apos;s <Squiggle>on its way</Squiggle>
        </h1>
        <p className="mt-3 text-[16px] leading-relaxed text-mute">Your message reached the developer. It helps make MIMO better for everyone.</p>
        <div className="mt-7 flex flex-wrap justify-center gap-3">
          <Link href={from ?? "/"} className="btn btn-primary">
            {from ? "Back where I was" : "Back to MIMO"}
          </Link>
          <button
            type="button"
            className="btn btn-ghost"
            onClick={() => {
              setSent(false);
              setMessage("");
              setKind(null);
            }}
          >
            Send another
          </button>
        </div>
      </div>
    );

  return (
    <div className="mx-auto max-w-[640px] pb-12">
      <PageHero
        className="border-b border-line pb-6"
        label="Feedback"
        title={
          <>
            Tell us <Squiggle>anything</Squiggle>
          </>
        }
        art={<FeedbackArt className="w-full" />}
      >
        Found something broken, or have an idea? Send it here and it goes straight to the developer.
      </PageHero>

      {!hasBackend ? (
        <p className="mt-8 text-mute">This copy of MIMO has no server, so it can&apos;t send reports.</p>
      ) : (
        <form autoComplete="off" onSubmit={send} className="rise mt-8 flex flex-col gap-7" style={{ animationDelay: "150ms" }}>
          <div>
            <p id="fb-kind" className="font-hand text-[19px] font-semibold text-co">
              what is it about?
            </p>
            <KindSelect value={kind} onChange={setKind} labelId="fb-kind" />
          </div>

          <div>
            <label htmlFor="fb-message" className="font-hand text-[19px] font-semibold text-co">
              tell us more
            </label>
            <textarea {...NO_FILL}
              id="fb-message"
              required
              minLength={3}
              maxLength={MAX}
              rows={5}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder={
                kind === "idea"
                  ? "It would be great if MIMO could…"
                  : kind === "word"
                    ? "The meaning of “bank” says… but it should be…"
                    : "What happened, and what did you expect?"
              }
              className="input mt-2 min-h-[140px] resize-y py-3 leading-relaxed"
            />
            <p className="mt-1 text-right text-[12.5px] tabular-nums text-mute">
              {message.length} / {MAX}
            </p>
          </div>

          <div className="card divide-y divide-line overflow-hidden">
            {from && (
              <div className="flex items-center gap-3 px-4 py-3 text-[14.5px]">
                <Icon name="link" size={18} className="shrink-0 text-mute" />
                <span className="min-w-0 flex-1">
                  Sent from <span className="font-semibold">{from}</span>
                </span>
                <button
                  type="button"
                  onClick={() => setFrom(null)}
                  className="tap min-h-[36px] px-2 text-[13.5px] font-medium text-mute hover:text-ink"
                >
                  Remove
                </button>
              </div>
            )}
            <label className="flex cursor-pointer items-start gap-3 px-4 py-3 text-[14.5px]">
              <input
                type="checkbox"
                checked={withDevice}
                onChange={(e) => setWithDevice(e.target.checked)}
                className="mt-1 h-4 w-4 shrink-0 accent-[rgb(var(--co))]"
              />
              <span className="min-w-0">
                <span className="block font-medium">Add my device details</span>
                <span className="block text-[13px] leading-snug text-mute">
                  Screen {details.screen ?? "size"}, browser, language{details.version ? ` and MIMO version ${details.version}` : " and MIMO version"}
                  . It helps find bugs.
                </span>
              </span>
            </label>
            <div className="flex items-start gap-3 px-4 py-3 text-[13.5px] leading-snug text-mute">
              <Icon name="user" size={18} className="mt-0.5 shrink-0" />
              {!authKnown ? (
                <span>&nbsp;</span>
              ) : user ? (
                <span>
                  Sent with your account (<span className="text-ink">{user.email}</span>), so the developer knows who it&apos;s from.
                </span>
              ) : (
                <span>You&apos;re not signed in, so it goes without your name.</span>
              )}
            </div>
          </div>

          {err && (
            <p role="alert" className="rounded-xl bg-badbg px-4 py-3 text-[14.5px] text-bad">
              {err}
            </p>
          )}

          <div className="flex flex-wrap items-center gap-3">
            <button type="submit" className="btn btn-primary min-w-[160px]" disabled={!ready}>
              {busy ? "Sending…" : "Send"}
              {!busy && <Icon name="arrow" size={18} />}
            </button>
            {!kind && <p className="text-[13.5px] text-mute">Pick what it&apos;s about first.</p>}
            <p className="ml-auto -rotate-2 font-hand text-[18px] text-mute">every note helps ✦</p>
          </div>
        </form>
      )}
    </div>
  );
}
