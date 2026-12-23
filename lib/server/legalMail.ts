import type { SupabaseClient } from "@supabase/supabase-js";
import { NOTICE_DAYS, dayStart, daysLeft, longDate, upcoming, type LegalChange, type LegalPath } from "@/lib/legal/changes";
import type { Lang } from "@/lib/legal/types";
import { logSystem } from "./log";

/**
 * Tells every member by email that a legal text will change, at least 30 days before it does.
 * The daily check runs it. Each member gets each change once; `legal_notices` keeps when, as proof.
 * Resend sends the emails: RESEND_API_KEY and LEGAL_MAIL_FROM (an address on a verified domain).
 */
const SITE = "https://mimo.arjenofficial.com";
/** One group a day: Resend's free plan allows 100 emails a day. */
const GROUP = 100;
const NAMES: Record<LegalPath, Record<Lang, string>> = {
  "/privacy": { tr: "Gizlilik metni", en: "Privacy notice" },
  "/terms": { tr: "Kullanım şartları", en: "Terms of use" },
  "/rules": { tr: "Topluluk kuralları", en: "Community rules" },
};

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

export function legalEmail(c: LegalChange): { subject: string; text: string; html: string } {
  const pages = Object.keys(c.texts) as LegalPath[];
  const part = (l: Lang) => {
    const tr = l === "tr";
    return {
      open: tr ? `MIMO’nun aşağıdaki metinleri ${longDate(c.effective, l)} tarihinde değişecek. O güne kadar şimdiki metinler geçerli.` : `These MIMO texts will change on ${longDate(c.effective, l)}. Until then, the texts of today still count.`,
      what: tr ? "Neler değişiyor?" : "What changes?",
      end: tr
        ? `Yeni metni sayfanın üstünden okuyabilirsin. Kabul etmiyorsan hesabını o tarihten önce silebilirsin: ${SITE}/account`
        : `You can read the new text at the top of each page. If you don’t accept it, you can delete your account before that day: ${SITE}/account`,
      why: tr ? "Bu bir hizmet bildirimidir, reklam değildir. MIMO hesabın olduğu için aldın." : "This is a service notice, not an advert. You got it because you have a MIMO account.",
    };
  };
  const text = (["tr", "en"] as const)
    .map((l) => {
      const p = part(l);
      return [p.open, "", ...pages.map((x) => `${NAMES[x][l]}: ${SITE}${x}`), "", p.what, ...c.points[l].map((x) => `- ${x}`), "", p.end, "", p.why].join("\n");
    })
    .join("\n\n----------\n\n");
  const html = `<div style="font-family:Arial,sans-serif;font-size:16px;line-height:1.6;color:#0f1220;max-width:560px">${(["tr", "en"] as const)
    .map((l) => {
      const p = part(l);
      return `<div lang="${l}"><p>${esc(p.open)}</p><p>${pages.map((x) => `<a href="${SITE}${x}">${NAMES[x][l]}</a>`).join("<br>")}</p><p><strong>${p.what}</strong></p><ul>${c.points[l].map((x) => `<li>${esc(x)}</li>`).join("")}</ul><p>${esc(p.end)}</p><p style="font-size:13px;color:#5b6075">${esc(p.why)}</p></div>`;
    })
    .join('<hr style="border:0;border-top:1px solid #dde0ec;margin:24px 0">')}</div>`;
  return { subject: `MIMO: metinlerimiz ${longDate(c.effective, "tr")} tarihinde değişiyor / our texts are changing`, text, html };
}

async function everyone(sb: SupabaseClient) {
  const out: { id: string; email: string; created: number }[] = [];
  for (let page = 1; ; page++) {
    const { data, error } = await sb.auth.admin.listUsers({ page, perPage: 1000 });
    if (error) throw new Error("the member list can’t be read");
    for (const u of data.users) if (u.email) out.push({ id: u.id, email: u.email, created: Date.parse(u.created_at) });
    if (data.users.length < 1000) return out;
  }
}

/** Everyone who was already told. Read in pages: the database returns at most 1000 rows at a time. */
async function told(sb: SupabaseClient, key: string) {
  const out = new Set<string>();
  for (let from = 0; ; from += 1000) {
    const { data, error } = await sb.from("legal_notices").select("user_id").eq("change_key", key).order("user_id").range(from, from + 999);
    if (error) throw new Error("the list of sent notices can’t be read");
    for (const r of data as { user_id: string }[]) out.add(r.user_id);
    if (data.length < 1000) return out;
  }
}

export async function sendLegalNotices(sb: SupabaseClient, now = Date.now(), all?: LegalChange[]): Promise<void> {
  let room = GROUP;
  for (const c of upcoming(now, all)) {
    try {
      const had = await told(sb, c.key);
      // Someone who joined after the announcement saw the coming text on the page when they signed up.
      const cut = dayStart(c.announced) + 86_400_000;
      const left = (await everyone(sb)).filter((u) => u.created < cut && !had.has(u.id));
      if (!left.length) continue;
      if (daysLeft(c, now) < NOTICE_DAYS) {
        await logSystem("error", "legal notice", `${left.length} members were not told 30 days before "${c.key}". Move its effective date later.`);
        continue;
      }
      const key = process.env.RESEND_API_KEY?.trim();
      const from = process.env.LEGAL_MAIL_FROM?.trim();
      if (!key || !from) {
        await logSystem("error", "legal notice", `"${c.key}" waits: RESEND_API_KEY or LEGAL_MAIL_FROM is not set.`);
        continue;
      }
      const group = left.slice(0, room);
      if (!group.length) return;
      const mail = legalEmail(c);
      const res = await fetch("https://api.resend.com/emails/batch", {
        method: "POST",
        headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json", "Idempotency-Key": `legal-${c.key}-${group[0].id}-${group.length}` },
        // One email per person: nobody sees another member's address.
        body: JSON.stringify(group.map((u) => ({ from, to: [u.email], ...mail }))),
        signal: AbortSignal.timeout(20_000),
      });
      if (!res.ok) throw new Error(`Resend answered ${res.status}`);
      room -= group.length;
      const { error: saveError } = await sb.from("legal_notices").upsert(group.map((u) => ({ change_key: c.key, user_id: u.id })));
      if (saveError) throw new Error("sent, but not saved");
      await logSystem("info", "legal notice", `"${c.key}" sent to ${group.length} members, ${left.length - group.length} left.`);
    } catch (e) {
      await logSystem("error", "legal notice", `"${c.key}": ${e instanceof Error ? e.message : "failed"}`);
    }
  }
}
