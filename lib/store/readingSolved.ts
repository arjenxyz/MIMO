import { detAnswers } from "./local";
import { readingDone } from "./remote";

/**
 * Passages this learner has finished: the ones checked on this device,
 * plus, when signed in, the ones finished on any device.
 */
export async function solvedPassages(): Promise<Set<number>> {
  const [local, server] = await Promise.all([detAnswers().catch(() => []), readingDone().catch(() => new Set<number>())]);
  const out = new Set(server);
  for (const a of local) if (a.kind === "read_complete") out.add(a.itemId);
  return out;
}
