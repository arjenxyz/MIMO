import Link from "next/link";
import { comicFont } from "@/app/fonts";
import { Icon } from "@/app/ui/Icon";
import { PondPage } from "@/app/ui/pond/PondPage";
import { SCREEN } from "@/lib/pondSpots";
import { EPISODE, LENGTH } from "@/lib/series/episode1";
import { Poster } from "./Poster";

export const metadata = { title: "Series · MIMO" };

export default function SeriesPage() {
  return (
    <PondPage title="Series" note="Mimo and its friends have their own show." spot={SCREEN}>
      <section className={`grid gap-5 ${comicFont.variable}`}>
        <Link href="/series/1" className="tap group relative block overflow-hidden rounded-[24px] bg-ink" aria-label={`Watch ${EPISODE.show}, episode ${EPISODE.number}`}>
          <Poster />
          <span className="absolute bottom-4 left-4 inline-flex min-h-[48px] items-center gap-2 rounded-xl bg-hl px-5 text-[17px] font-semibold text-ink sm:bottom-6 sm:left-6">
            <Icon name="play" size={20} /> Watch episode {EPISODE.number}
          </span>
        </Link>
        <div>
          <h2 className="font-show text-[26px] font-extrabold leading-tight tracking-[-0.03em] sm:text-[32px]">
            {EPISODE.number}. {EPISODE.title}
          </h2>
          <p className="mt-1 text-[15px] text-mute">
            Season {EPISODE.season} · {Math.round(LENGTH / 60)} minutes · English, with Turkish if you want
          </p>
          <p className="mt-3 max-w-[56ch] text-[17px] leading-relaxed">Mimo wants to fly, but it always ends up in the water. Then a rock falls on Hopo, and the sprout wakes up. Justo has waited for this day, and it is afraid of it.</p>
          <p className="mt-2 text-[15px] text-mute">There are fights and a dark ending.</p>
        </div>
      </section>
    </PondPage>
  );
}
