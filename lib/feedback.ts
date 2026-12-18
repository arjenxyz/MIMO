// Reports and ideas from learners. Anyone can send one; only a developer can read
// them (see supabase/migrations/20261218180000_feedback.sql).

import { supabase } from "./store/remote";

export type FeedbackKind = "bug" | "idea" | "word" | "other";
export type FeedbackStatus = "new" | "reviewing" | "resolved";

export const KINDS: { id: FeedbackKind; label: string; hint: string }[] = [
  { id: "bug", label: "Something's broken", hint: "A button, a page or a sound that doesn't work." },
  { id: "idea", label: "An idea", hint: "Something you'd like MIMO to do." },
  { id: "word", label: "A word is wrong", hint: "A meaning, an example or a spelling." },
  { id: "other", label: "Something else", hint: "Anything you want to tell us." },
];

export const KIND_LABEL: Record<FeedbackKind, string> = { bug: "Bug", idea: "Idea", word: "Word", other: "Other" };
export const STATUS_LABEL: Record<FeedbackStatus, string> = { new: "New", reviewing: "Reviewing", resolved: "Resolved" };

export type FeedbackContext = { screen?: string; browser?: string; version?: string; language?: string; field?: string };

export type FeedbackItem = {
  id: number;
  kind: FeedbackKind;
  message: string;
  page: string | null;
  target: string | null;
  context: FeedbackContext;
  user_email: string | null;
  device: string | null;
  status: FeedbackStatus;
  dev_note: string | null;
  source: "app" | "entry_report";
  created_at: string;
  updated_at: string;
  lemma: string | null;
};

/** What "Add my device details" sends: screen size, browser, app version and language. */
export function deviceContext(version: string): FeedbackContext {
  if (typeof window === "undefined") return {};
  return {
    screen: `${window.innerWidth}×${window.innerHeight}`,
    browser: navigator.userAgent.slice(0, 200),
    version: version || undefined,
    language: navigator.language,
  };
}

export class FeedbackError extends Error {
  constructor(
    message: string,
    public tooMany = false,
  ) {
    super(message);
  }
}

export async function submitFeedback(input: {
  kind: FeedbackKind;
  message: string;
  page?: string | null;
  target?: string | null;
  context?: FeedbackContext;
  device: string;
}): Promise<number> {
  const sb = supabase();
  if (!sb) throw new FeedbackError("This copy of MIMO has no server, so it can't send reports.");
  const { data, error } = await sb.rpc("submit_feedback", {
    p_kind: input.kind,
    p_message: input.message,
    p_page: input.page ?? null,
    p_target: input.target ?? null,
    p_context: input.context ?? {},
    p_device: input.device,
  });
  if (error) {
    if (error.code === "54000") throw new FeedbackError("You've sent a lot in the last hour. Please try again a bit later.", true);
    throw new FeedbackError("It didn't send. Check your connection and try again.");
  }
  return data as number;
}
