import { PixelFriend } from "./pond/PixelFriend";

export function Loading({ label = "Loading" }: { label?: string }) {
  return (
    <div className="grid min-h-[60vh] place-items-center" role="status">
      <span className="flex flex-col items-center gap-3 text-[16px] text-mute">
        <PixelFriend who="mimo" scale={3} act="walk" />
        {label}…
      </span>
    </div>
  );
}
