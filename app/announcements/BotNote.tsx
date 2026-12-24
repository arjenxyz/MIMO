import Link from "next/link";
import { Icon } from "../ui/Icon";
import { BotAvatar } from "./BotAvatar";

/** JUSTO, who keeps the rules, speaks to the writer alone, right above the message box. */
export function BotNote({ text, onClose }: { text: string; onClose: () => void }) {
  return (
    <div role="alert" className="rise mb-2 flex items-start gap-3 rounded-2xl bg-[#dfe9ff] py-2.5 pl-3 pr-1.5">
      <BotAvatar name="JUSTO" />
      <div className="min-w-0 flex-1 py-0.5">
        <p className="flex flex-wrap items-center gap-x-1.5 text-[15px] font-bold leading-tight text-co">
          JUSTO <span className="rounded bg-co px-1 py-px text-[10.5px] font-bold uppercase leading-[14px] text-white">bot</span>
        </p>
        <p className="mt-0.5 text-[15px] leading-snug">{text}</p>
        <p className="mt-1 text-[13px] text-mute">
          Only you can see this.{" "}
          <Link href="/rules" className="font-semibold text-co underline underline-offset-2">
            Rules
          </Link>
          {" · "}
          <Link href="/feedback?from=/announcements" className="font-semibold text-co underline underline-offset-2">
            Was I wrong? Tell us
          </Link>
        </p>
      </div>
      <button type="button" onClick={onClose} aria-label="Close JUSTO’s note" className="tap grid h-10 w-10 shrink-0 place-items-center rounded-full text-mute hover:bg-white/60 hover:text-ink">
        <Icon name="close" size={17} />
      </button>
    </div>
  );
}
