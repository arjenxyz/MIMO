"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useLearner } from "@/lib/store/LearnerProvider";
import * as local from "@/lib/store/local";
import * as remote from "@/lib/store/remote";
import { Avatar, userName } from "../ui/Avatar";
import { Icon } from "../ui/Icon";
import { Loading } from "../ui/Loading";
import { useLoginModal } from "../ui/LoginModalProvider";
import { PageHero } from "../ui/PageHero";
import { Squiggle } from "../ui/Scribble";
import { LinkRow, Section, ago } from "../ui/SettingsParts";
import { AccountArt } from "../ui/art/Art";
import { Modal } from "../ui/Modal";

const DATA_LINES = [
  "Your answers are saved on this device.",
  "When you sign in, they are saved to your account too.",
  "We use your email to sign you in, to keep MIMO safe and to tell you when our legal texts change. Other members never see it.",
  "MIMO shows no ads of its own and uses no tracking tools.",
];

/** ArjenHub signs in by email link, so an email identity in MIMO is an ArjenHub sign-in. */
const METHOD: Record<string, string> = { google: "Google", email: "ArjenHub" };

export default function AccountPage() {
  const { ready, authKnown, user, sync, developer } = useLearner();
  const { openLogin } = useLoginModal();
  const [syncing, setSyncing] = useState<"idle" | "busy" | "failed">("idle");
  const [lastSync, setLastSync] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);
  const [leaving, setLeaving] = useState(false);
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

  if (!ready || (remote.hasBackend && !authKnown)) return <Loading />;

  const name = userName(user);
  const methods = [...new Set((user?.identities ?? []).map((i) => METHOD[i.provider] ?? i.provider))];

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
    setSyncing("busy");
    try {
      await sync();
      setLastSync(new Date().toISOString());
      setSyncing("idle");
    } catch {
      setSyncing("failed");
    }
  };

  // A copy of what this device keeps, as a file to keep. Nothing is changed or sent.
  const exportData = async () => {
    setExporting(true);
    try {
      const [s, answers, practice, saved] = await Promise.all([local.getSettings(), local.allReviews(), local.detAnswers(), local.localPacks()]);
      const data = {
        app: "MIMO",
        exportedAt: new Date().toISOString(),
        account: user?.email ?? null,
        settings: s,
        packs: saved.map((p) => ({ id: p.id, name: p.name, words: p.count })),
        answers,
        practice,
      };
      const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }));
      const a = document.createElement("a");
      a.href = url;
      a.download = `mimo-data-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 2000);
    } finally {
      setExporting(false);
    }
  };

  return (
    <div lang="en" className="flex flex-col gap-7 pb-4">
      <PageHero label={user ? "Signed in" : "Not signed in"} title={<Squiggle>Account</Squiggle>} art={<AccountArt className="w-full" />}>
        {user ? "Who you are in MIMO, syncing, and your data." : "Sign in to keep your words on all your devices."}
      </PageHero>

      <Section title="Profile" id="profile" delay={40}>
        {!remote.hasBackend ? (
          <div className="card px-5 py-4 text-[15px] text-mute">Your progress is saved on this device.</div>
        ) : user ? (
          <div className="card divide-y divide-line overflow-hidden">
            <div className="flex items-center gap-4 px-5 py-5">
              <Avatar user={user} size={64} />
              <div className="min-w-0">
                {name && <p className="truncate text-[19px] font-semibold leading-tight">{name}</p>}
                <p className={`truncate ${name ? "text-[15px] text-mute" : "text-[17px] font-semibold"}`}>{user.email}</p>
                {methods.length > 0 && (
                  <p className="mt-2 flex flex-wrap items-center gap-1.5 text-[13px] text-mute">
                    Signed in with
                    {methods.map((m) => (
                      <span key={m} className="rounded-full bg-soft px-2.5 py-0.5 font-semibold text-ink">
                        {m}
                      </span>
                    ))}
                  </p>
                )}
              </div>
            </div>
            <div className="flex items-center gap-3 px-5 py-3">
              <span className="min-w-0 flex-1 text-[14px] text-mute" aria-live="polite">
                {syncing === "busy"
                  ? "Syncing…"
                  : syncing === "failed"
                    ? "Sync did not work. Try again."
                    : lastSync
                      ? `Your progress is on all your devices. Last sync ${ago(lastSync)}.`
                      : "Not synced yet on this device."}
              </span>
              <button
                type="button"
                onClick={() => void doSync()}
                disabled={syncing === "busy"}
                className="btn btn-ghost min-h-[40px] shrink-0 px-4 text-[15px]"
              >
                <span className={syncing === "busy" ? "set-spin" : ""}>
                  <Icon name="refresh" size={17} />
                </span>
                Sync now
              </button>
            </div>
          </div>
        ) : (
          <div className="card flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center">
            <span className="flex min-w-0 flex-1 items-center gap-3">
              <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-soft text-co">
                <Icon name="user" />
              </span>
              <span className="text-[15px] text-mute">Sign in with Google or ArjenHub. You can keep studying without an account.</span>
            </span>
            <button type="button" onClick={() => openLogin("/account")} className="btn btn-primary shrink-0">
              Sign in
            </button>
          </div>
        )}
      </Section>

      {developer && (
        <Section title="Developer" id="developer" delay={80}>
          <div className="card overflow-hidden">
            <LinkRow href="/dev" icon="bolt" title="Developer panel" hint="Packs, locks and what learners see." />
          </div>
        </Section>
      )}

      <Section title="Your data" id="data" delay={120}>
        <div className="card divide-y divide-line overflow-hidden">
          <ul className="flex flex-col gap-2 px-5 py-4 text-[15px] leading-relaxed">
            {DATA_LINES.map((t) => (
              <li key={t} className="flex gap-2.5">
                <span className="mt-[10px] h-1.5 w-1.5 shrink-0 rounded-full bg-co" aria-hidden="true" />
                {t}
              </li>
            ))}
          </ul>
          <button
            type="button"
            onClick={() => void exportData()}
            disabled={exporting}
            className="tap flex min-h-[60px] w-full items-center gap-3 px-5 py-3 text-left hover:bg-soft/60 disabled:opacity-60"
          >
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-soft text-co">
              <Icon name="download" size={18} />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block font-semibold">{exporting ? "Preparing…" : "Download my data"}</span>
              <span className="block text-[14px] text-mute">A file with your answers and settings from this device.</span>
            </span>
          </button>
        </div>
      </Section>

      <p className="-mt-3 px-1 text-[14px] text-mute">
        Read more:{" "}
        <Link href="/privacy" className="font-semibold text-co underline decoration-co/30 underline-offset-4">
          Privacy
        </Link>{" "}
        ·{" "}
        <Link href="/terms" className="font-semibold text-co underline decoration-co/30 underline-offset-4">
          Terms of use
        </Link>
      </p>

      {user && (
        <Section title="Sign out" id="signout" delay={160}>
          <div className="card overflow-hidden">
            <button
              type="button"
              onClick={() => void signOut()}
              disabled={leaving}
              className="tap flex min-h-[56px] w-full items-center gap-3 px-5 text-left font-semibold text-bad hover:bg-badbg/60 disabled:opacity-60"
            >
              {leaving ? "Signing out…" : "Sign out of MIMO"}
            </button>
            <p className="border-t border-line px-5 py-3 text-[14px] text-mute">Your words stay on this device after you sign out.</p>
          </div>
        </Section>
      )}

      {user && (
        <Section title="Delete my account" id="delete" delay={200}>
          <div className="card overflow-hidden border-bad/40">
            <p className="px-5 pt-4 text-[15px] leading-relaxed">
              This deletes your MIMO account and everything in it: your words, answers, packs, settings and reports. You leave the member list too. It can’t be undone.
            </p>
            <button
              type="button"
              onClick={() => {
                setTyped("");
                setDeleteErr(null);
                setAskDelete(true);
              }}
              disabled={developer}
              className="tap mt-3 flex min-h-[56px] w-full items-center gap-3 border-t border-line px-5 text-left font-semibold text-bad hover:bg-badbg/60 disabled:opacity-50"
            >
              <Icon name="trash" size={18} />
              Delete my account and data
            </button>
            {developer && <p className="border-t border-line px-5 py-3 text-[14px] text-mute">The developer account can’t be deleted here.</p>}
          </div>
        </Section>
      )}

      {askDelete && (
        <Modal role="alertdialog" label="Delete my account" onClose={deleting ? () => {} : () => setAskDelete(false)} width={440}>
          <div className="flex items-start gap-4">
            <span className="grid h-14 w-14 shrink-0 -rotate-3 place-items-center rounded-2xl border-2 border-ink bg-badbg text-bad" aria-hidden="true">
              <Icon name="trash" size={24} />
            </span>
            <div className="min-w-0 flex-1">
              <h2 className="headword text-[25px] leading-tight">Delete everything?</h2>
              <p className="mt-1.5 text-[15px] leading-relaxed text-mute">
                Your account and all your MIMO data go away now, on every device. This can’t be undone.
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
              className="mt-1.5 w-full rounded-xl border-2 border-ink bg-paper px-3 py-2.5 text-[16px] tracking-widest outline-none focus:border-bad"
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

      <p className="px-1 text-[14px] text-mute">
        Study and sound are in{" "}
        <Link href="/settings" className="font-semibold text-co underline decoration-co/30 underline-offset-4 hover:decoration-co">
          Settings
        </Link>
        .
      </p>
    </div>
  );
}
