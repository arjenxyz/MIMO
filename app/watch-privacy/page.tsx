import { titled } from "@/lib/metadata";
import Link from "next/link";
import { PondPage } from "@/app/ui/pond/PondPage";
import { SCREEN } from "@/lib/pondSpots";

export const metadata = titled("Watch together and your data");

function A({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <a href={href} target="_blank" rel="noreferrer" className="font-medium text-co underline decoration-co/40 underline-offset-4 hover:decoration-co">
      {children}
    </a>
  );
}

export default function WatchPrivacyPage() {
  return (
    <PondPage title="Watch rooms" note="Your data: what YouTube gets, and what MIMO keeps." spot={SCREEN} max={680}>
      <div className="flex flex-col gap-8 text-[17px] leading-relaxed">
      <p>
        Watch rooms use YouTube API Services: YouTube’s own player shows the videos. This page says what that means for you. It is only about watching together. For everything else, read the{" "}
        <Link href="/privacy" className="font-medium text-co underline decoration-co/40 underline-offset-4">
          privacy notice
        </Link>
        .
      </p>
      <section>
        <h2 className="headword text-[24px]">What YouTube gets</h2>
        <p className="mt-1">
          Nothing until you press “Watch together”. After that your browser talks to YouTube, as it does on youtube.com. YouTube can see your IP address, your device and what you play, it can show ads, and it can keep cookies or similar data on your device. MIMO uses YouTube’s “no cookie” player address, which keeps less until you play a video.
        </p>
        <p className="mt-2">
          Google decides how it uses this data: <A href="https://policies.google.com/privacy">Google Privacy Policy</A>. When you watch, you also agree to the <A href="https://www.youtube.com/t/terms">YouTube Terms of Service</A>.
        </p>
      </section>
      <section>
        <h2 className="headword text-[24px]">What MIMO keeps</h2>
        <ul className="mt-1 list-disc space-y-1.5 pl-5 marker:text-co">
          <li>The videos you add, with your name. The people in the room can see them.</li>
          <li>Videos and votes from the old watch-together channel, which is closed now. They don’t show on the site any more.</li>
          <li>Your messages in the room’s chat.</li>
          <li>While you watch, the people in the room see your name in the list of watchers. This isn’t saved.</li>
        </ul>
        <p className="mt-2">When a link is added, MIMO’s server asks YouTube for the video’s title. It sends the video’s id and nothing about you.</p>
      </section>
      <section>
        <h2 className="headword text-[24px]">Who sees a room</h2>
        <ul className="mt-1 list-disc space-y-1.5 pl-5 marker:text-co">
          <li>MIMO keeps the name of the room, who is invited and who joined, the videos and the messages, while the room is open.</li>
          <li>Every member sees every room in the list: its name, its admin, if it is locked, and how many people are inside. Who is inside, the videos and the messages show only after you join.</li>
          <li>The room admin chooses: into an open room every member can come. Into a locked room people come only with an invitation or with the room’s code, so share the code only with people you trust.</li>
          <li>Moderators can close a room, but they can’t look into a locked one.</li>
          <li>When the room admin closes the room, or about one minute after the last person goes, all of this is deleted from MIMO’s database. If a connection is lost, it can take a few minutes. Backups of our database service can keep it a little longer.</li>
          <li>If someone reports a message, the developer gets a copy of only that message, and the copy stays.</li>
        </ul>
      </section>
      <section>
        <h2 className="headword text-[24px]">Take it back</h2>
        <p className="mt-1">
          You can remove a video you added and a message you wrote at any time. If you delete your account, your old suggestions and votes go too. To ask for more, use{" "}
          <Link href="/feedback?from=/watch-privacy" className="font-medium text-co underline decoration-co/40 underline-offset-4">
            Feedback
          </Link>
          .
        </p>
      </section>
      <p>
        <Link href="/announcements?c=watch-together" className="font-semibold text-co">
          Back to the watch rooms
        </Link>
      </p>
      </div>
    </PondPage>
  );
}
