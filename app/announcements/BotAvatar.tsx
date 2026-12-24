import { friendOf, type CastName } from "@/lib/cast";
import { PixelFace } from "../ui/pond/PixelFriend";

/** The face of Mimo or one of its friends in its own circle. */
export function BotAvatar({ name = "MIMO" }: { name?: CastName | (string & {}) }) {
  const f = friendOf(name);
  return (
    <span style={{ backgroundColor: f.back }} className="grid h-9 w-9 shrink-0 place-items-center overflow-hidden rounded-full md:h-10 md:w-10" aria-hidden="true">
      <PixelFace who={f.who} className="h-[72%] w-[78%]" />
    </span>
  );
}
