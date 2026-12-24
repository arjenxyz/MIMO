import { comicFont } from "@/app/fonts";
import { Player } from "../Player";

export const metadata = { title: "SPROUT, episode 1 · MIMO" };

export default function Episode1() {
  return (
    <div className={comicFont.variable}>
      <Player />
    </div>
  );
}
