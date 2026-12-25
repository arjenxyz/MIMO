"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useLearner } from "@/lib/store/LearnerProvider";
import * as local from "@/lib/store/local";
import * as remote from "@/lib/store/remote";
import { userName } from "../ui/Avatar";
import { Icon } from "../ui/Icon";
import { Loading } from "../ui/Loading";
import { useLoginModal } from "../ui/LoginModalProvider";
import { LinkRow, Section, ago } from "../ui/SettingsParts";
import { Modal } from "../ui/Modal";
import { PondPage } from "@/app/ui/pond/PondPage";
import { BOAT } from "@/lib/pondSpots";
import { journey as readJourney } from "@/lib/journey";
import { MimoCard } from "./MimoCard";
import { Badges } from "./Badges";
import { Path } from "./Path";
import { DockPrivacy } from "./DockPrivacy";
import { BackupRows } from "./BackupRows";
import { keepBadges } from "./keepBadges";

const DATA_LINES = [
  "Your answers are saved on this device.",
  "When you sign in, they are saved to your account too.",
  "We use your email to sign you in, to keep MIMO safe and to tell you when our legal texts change. Other members never see it.",
  "MIMO shows no ads of its own and uses no tracking tools.",
];

/** ArjenHub signs in by email link, so an email identity in MIMO is an ArjenHub sign-in. */
const METHOD: Record<string, string> = { google: "Google", email: "ArjenHub", github: "GitHub", discord: "Discord", linkedin: "LinkedIn", linkedin_oidc: "LinkedIn", apple: "Apple" };
const methodName = (id: string) => METHOD[id] ?? id.replace(/_oidc$/, "").replace(/^./, (c) => c.toUpperCase());

export default function AccountPage() {
  const { ready, authKnown, user, sync, developer, reviews, cards, senses, packs, settings } = useLearner();
  const { openLogin } = useLoginModal();
  const [syncing, setSyncing] = useState<"idle" | "busy" | "failed" | "offline">("idle");
  const [lastSync, setLastSync] = useState<string | null>(null);
  const [leaving, setLeaving] = useState(false);
  const [askOthers, setAskOthers] = useState(false);
  const [others, setOthers] = useState<"idle" | "busy" | "done" | "failed">("idle");
  const [askDelete, setAskDelete] = useState(false);
  const [typed, setTyped] = useState("");
  const [deleting, setDeleting] = useState(false);
  const [deleteErr, setDeleteErr] = useState<string | null>(null);

  useEffect(() => {
    local
      .lastPulledAt()
      .then(setLastSync)
      .catch(() => {});
  }, []);

  // A link to one part of the page (/account#dock) finds it once the page is there.
  const shown = ready && (!remote.hasBackend || authKnown);
  useEffect(() => {
    const id = window.location.hash.slice(1);
    if (shown && id) document.getElementById(id)?.scrollIntoView({ block: "start" });
  }, [shown]);

  const journey = useMemo(() => {
    const j = readJourney({ reviews, cards, senses, packs });
    return { ...j, badges: keepBadges(j.badges, user?.id ?? null, ready) };
  }, [reviews, cards, senses, packs, user, ready]);

  if (!ready || (remote.hasBackend && !authKnown)) return <Loading />;

  const name = settings.name ?? userName(user)?.split(/\s+/)[0] ?? null;
  const methods = [...new Set((user?.identities ?? []).map((i) => methodName(i.provider)))];

  const signOut = async () => {
    setLeaving(true);
    await remote.supabase()?.auth.signOut();
    window.location.href = "/";
  };

  // Deletes the account on the server, then everything MIMO kept on this device.
  const deleteAccount = async () => {
    if (typed.trim() !== "DELETE" || deleting) return;
    setDeleting(true);
    setDeleteErr(null);
    try {
      const sb = remote.supabase();
      const token = (await sb?.auth.getSession())?.data.session?.access_token;
      if (!token) throw new Error("signin");
      const res = await fetch("/api/account/delete", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ confirm: "DELETE" }),
      });
      const out = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
      if (!res.ok || !out.ok) throw new Error(out.error ?? "failed");
      await sb?.auth.signOut({ scope: "local" }).catch(() => {});
      await local.wipeDevice();
      window.location.replace("/");
    } catch (e) {
      const why = e instanceof Error ? e.message : "";
      setDeleteErr(
        why === "developer"
          ? "The developer account can’t be deleted here."
          : why === "signin" || why === "not signed in"
            ? "Please sign in again, then try once more."
            : "It didn’t work. Nothing was deleted. Try again in a minute.",
      );
      setDeleting(false);
    }
  };

  const doSync = async () => {
    if (!navigator.onLine) return setSyncing("offline");
    setSyncing("busy");
    try {
      await sync();
      // sync() keeps its problems to itself; answers that are still waiting tell that it didn't work.
      if ((await local.unsyncedReviews()).length) throw new Error("waiting");
      setLastSync(new Date().toISOString());
      setSyncing("idle");
    } catch {
      setSyncing("failed");
    }
  };

  const signOutOthers = async () => {
    setOthers("busy");
    try {
      const out = await remote.supabase()?.auth.signOut({ scope: "others" });
      if (!out || out.error) throw out?.error ?? new Error("no backend");
      setOthers("done");
    } catch {
      setOthers("failed");
    }
    setAskOthers(false);
  };

  return (
    <PondPage title="Account" note={user ? "You, your sync and your data." : "Sign in to keep your words on all your devices."} spot={BOAT} max={1040}>
      <div className="flex flex-col gap-10">
        <div className="grid gap-4 lg:grid-cols-2">
          <MimoCard user={user} name={name} journey={journey} />
          <Path journey={journey} />
        </div>

        <Badges badges={journey.badges} />

        <div className="grid items-start gap-x-6 gap-y-9 lg:grid-cols-2">
          <Section title="Sign-in" id="profile" delay={40}>
            {!remote.hasBackend ? (
              <div className="card px-5 py-4 text-[15px] text-mute">Your progress is saved on this device.</div>
            ) : user ? (
              <div className="card divide-y divide-line overflow-hidden">
                <div className="px-5 py-4">
                  <p className="truncate font-semibold">{user.email}</p>
                  <p className="text-[14px] text-mute">Only you see this email.</p>
                  {methods.length > 0 && (
                    <p className="mt-2 flex flex-wrap items-center gap-1.5 text-[14px] text-mute">
                      You sign in with
                      {methods.map((m) => (
                        <span key={m} className="rounded-full bg-soft px-2.5 py-0.5 font-semibold text-ink">
                          {m}
                        </span>
                      ))}
                    </p>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-2 px-5 py-3.5">
                  <span className="min-w-[150px] flex-1">
                    <span className="block font-semibold">All your devices</span>
                    <span className="block text-[14px] text-mute" aria-live="polite">
                      {syncing === "busy"
                        ? "Syncing…"
                        : syncing === "offline"
                          ? "You are offline. Your answers wait here."
                          : syncing === "failed"
                            ? "Sync did not work. Try again."
                            : lastSync
                              ? `Last sync ${ago(lastSync)}.`
                              : "Not synced yet on this device."}
                    </span>
                  </span>
                  <button type="button" onClick={() => void doSync()} disabled={syncing === "busy"} className="btn btn-ghost min-h-[40px] shrink-0 px-4 text-[15px]">
                    <span className={syncing === "busy" ? "set-spin" : ""}>
                      <Icon name="refresh" size={17} />
                    </span>
                    Sync now
                  </button>
                </div>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-2 px-5 py-3.5">
                  <span className="min-w-[150px] flex-1">
                    <span className="block font-semibold">Did you forget to sign out?</span>
                    <span className={`block text-[14px] ${others === "failed" ? "text-bad" : "text-mute"}`} aria-live="polite">
                      {others === "done" ? "Done. Only this device stays signed in." : others === "failed" ? "It did not work. Try again." : "Sign out on every other phone and computer."}
                    </span>
                  </span>
                  <button type="button" onClick={() => setAskOthers(true)} disabled={others === "busy" || others === "done"} className="btn btn-ghost min-h-[40px] shrink-0 px-4 text-[15px]">
                    <Icon name={others === "done" ? "check" : "lock"} size={17} />
                    {others === "done" ? "Done" : "Sign out others"}
                  </button>
                </div>
              </div>
            ) : (
              <div className="card flex flex-col gap-3 px-5 py-4">
                <p className="text-[15px]">Sign in with Google or ArjenHub, and your words are on all your devices. You can keep studying without an account.</p>
                <button type="button" onClick={() => openLogin("/account")} className="btn btn-primary self-start">
                  Sign in
                </button>
              </div>
            )}
          </Section>

          {user && (
            <Section title="The Dock" id="dock" delay={80}>
              <DockPrivacy me={user.id} />
            </Section>
          )}

          <Section title="Your data" id="data" delay={120}>
            <div className="card divide-y divide-line overflow-hidden">
              <BackupRows />
            </div>
          </Section>

          <Section title="What we keep" id="privacy" delay={120}>
            <div className="rounded-[24px] bg-[#e3defb] px-5 py-4">
              <ul className="flex flex-col gap-2 text-[15px] leading-relaxed">
                {DATA_LINES.map((t) => (
                  <li key={t} className="flex gap-2.5">
                    <Icon name="check" size={17} className="mt-1 shrink-0 text-co" />
                    {t}
                  </li>
                ))}
              </ul>
              <p className="mt-3 text-[15px]">
                Read more:{" "}
                <Link href="/privacy" className="font-semibold text-co underline decoration-co/30 underline-offset-4">
                  Privacy
                </Link>{" "}
                ·{" "}
                <Link href="/terms" className="font-semibold text-co underline decoration-co/30 underline-offset-4">
                  Terms of use
                </Link>
              </p>
            </div>
          </Section>

          {developer && (
            <Section title="Developer" id="developer" delay={80}>
              <div className="card overflow-hidden">
                <LinkRow href="/dev" icon="bolt" title="Developer panel" hint="Packs, locks and what learners see." />
              </div>
            </Section>
          )}
        </div>

        <div className="flex flex-col gap-3 border-t border-line pt-5">
          <div className="flex flex-wrap items-center gap-x-6 gap-y-1">
            <Link href="/settings" className="tap inline-flex min-h-[44px] items-center gap-2 text-[15px] font-semibold text-co">
              <Icon name="settings" size={18} /> Study and sound settings
            </Link>
            {user && (
              <button type="button" onClick={() => void signOut()} disabled={leaving} className="tap inline-flex min-h-[44px] items-center gap-2 text-[15px] font-semibold disabled:opacity-60">
                <Icon name="back" size={18} /> {leaving ? "Signing out…" : "Sign out"}
              </button>
            )}
            {user && (
              <button
                type="button"
                onClick={() => {
                  setTyped("");
                  setDeleteErr(null);
                  setAskDelete(true);
                }}
                disabled={developer}
                className="tap inline-flex min-h-[44px] items-center gap-2 text-[15px] font-semibold text-bad disabled:opacity-50"
              >
                <Icon name="trash" size={18} /> Delete my account
              </button>
            )}
          </div>
          {user && <p className="text-[14px] text-mute">{developer ? "The developer account can’t be deleted here." : "Your words stay on this device after you sign out."}</p>}
        </div>

      {askOthers && (
        <Modal role="alertdialog" label="Sign out others" onClose={() => setAskOthers(false)} dismissible={others !== "busy"} width={440}>
          <h2 className="headword text-[25px] leading-tight">Sign out everywhere else?</h2>
          <p className="mt-2 text-[15px] leading-relaxed">You stay signed in here. Your other phones and computers must sign in again. It can take up to one hour.</p>
          <div className="mt-4 flex flex-col gap-2 sm:flex-row-reverse">
            <button type="button" disabled={others === "busy"} onClick={() => void signOutOthers()} className="btn btn-primary press min-h-[52px] flex-1 text-[16px]">
              {others === "busy" ? "Signing out…" : "Sign out others"}
            </button>
            <button type="button" disabled={others === "busy"} onClick={() => setAskOthers(false)} className="btn btn-ghost press min-h-[52px] flex-1 text-[16px]">
              Not now
            </button>
          </div>
        </Modal>
      )}

      {askDelete && (
        <Modal role="alertdialog" label="Delete my account" onClose={deleting ? () => {} : () => setAskDelete(false)} width={440}>
          <div className="flex items-start gap-4">
            <span className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl border-2 border-transparent bg-badbg text-bad" aria-hidden="true">
              <Icon name="trash" size={24} />
            </span>
            <div className="min-w-0 flex-1">
              <h2 className="headword text-[25px] leading-tight">Delete everything?</h2>
              <p className="mt-1.5 text-[15px] leading-relaxed text-mute">
                Your account and everything in it go away now, on every device: your words, answers, packs, settings and reports. You leave the member list too. This can’t be undone.
              </p>
            </div>
          </div>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void deleteAccount();
            }}
            className="mt-4"
          >
            <label className="block text-[14px] font-semibold" htmlFor="delete-typed">
              Type DELETE to say yes
            </label>
            <input
              id="delete-typed"
              value={typed}
              onChange={(e) => setTyped(e.target.value)}
              autoComplete="off"
              autoCapitalize="characters"
              spellCheck={false}
              disabled={deleting}
              className="mt-1.5 w-full rounded-xl border-2 border-line bg-paper px-3 py-2.5 text-[16px] tracking-widest outline-none focus:border-bad"
            />
            {deleteErr && (
              <p role="alert" className="mt-2 rounded-lg bg-badbg px-3 py-2 text-[14px] text-bad">
                {deleteErr}
              </p>
            )}
            <div className="mt-4 flex flex-col gap-2 sm:flex-row-reverse">
              <button type="button" disabled={deleting} onClick={() => setAskDelete(false)} className="btn btn-primary press min-h-[52px] flex-1 text-[16px]">
                Keep my account
              </button>
              <button
                type="submit"
                disabled={deleting || typed.trim() !== "DELETE"}
                className="btn press min-h-[52px] flex-1 border-2 border-bad text-[16px] font-semibold text-bad hover:bg-badbg disabled:opacity-40"
              >
                {deleting ? "Deleting…" : "Delete forever"}
              </button>
            </div>
          </form>
        </Modal>
      )}

      </div>
    </PondPage>
  );
}
