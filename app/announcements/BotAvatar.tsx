import { PixelFace } from "../ui/pond/PixelFriend";

/** The MIMO bot is Mimo itself, the pixel creature from the pond. */
export function BotAvatar() {
  return (
    <span className="grid h-9 w-9 shrink-0 place-items-center overflow-hidden rounded-full bg-co md:h-10 md:w-10" aria-hidden="true">
      <PixelFace who="mimo" className="h-[27px] w-auto md:h-[30px]" />
    </span>
  );
}
