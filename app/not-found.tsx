import Link from "next/link";
import { BUOY } from "@/lib/pondSpots";
import { PondPage } from "./ui/pond/PondPage";

export default function NotFound() {
  return (
    <PondPage title="Page not found" note="There is only water here." spot={BUOY} max={680}>
      <p className="max-w-[460px] text-[17px] leading-relaxed text-mute">The address is wrong, or the page moved. Your words are safe.</p>
      <Link href="/" className="btn btn-primary press mt-6 min-h-[54px] px-7">
        Back to Today
      </Link>
    </PondPage>
  );
}
