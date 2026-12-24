import Link from "next/link";
import { Icon } from "../ui/Icon";
import { ArjensanAvatar } from "./ArjensanFace";

/** ARJENSAN, the guard, speaks to the writer alone, right above the message box. */
export function BotNote({ text, onClose }: { text: string; onClose: () => void }) {
  return (
    <div role="alert" className="rise mb-2 flex items-start gap-3 rounded-2xl bg-[#ffe3e6] py-2.5 pl-3 pr-1.5">
      <ArjensanAvatar awake />
      <div className="min-w-0 flex-1 py-0.5">
        <p className="flex flex-wrap items-center gap-x-1.5 text-[15px] font-bold leading-tight text-[#8f1730]">
          ARJENSAN <span className="rounded bg-[#8f1730] px-1 py-px text-[10.5px] font-bold uppercase leading-[14px] text-white">bot</span>
        </p>
        <p className="mt-0.5 text-[15px] leading-snug">{text}</p>
        <p className="mt-1 text-[13px] text-mute">
          Only you can see this.{" "}
          <Link href="/rules" className="font-semibold text-co underline underline-offset-2">
            Rules
          </Link>
        </p>
      </div>
      <button type="button" onClick={onClose} aria-label="Close ARJENSAN’s note" className="tap grid h-10 w-10 shrink-0 place-items-center rounded-full text-mute hover:bg-white/60 hover:text-ink">
        <Icon name="close" size={17} />
      </button>
    </div>
  );
}
