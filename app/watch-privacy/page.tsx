import Link from "next/link";

export const metadata = { title: "Watch together and your data · MIMO" };

function A({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <a href={href} target="_blank" rel="noreferrer" className="font-medium text-co underline decoration-co/40 underline-offset-4 hover:decoration-co">
      {children}
    </a>
  );
}

export default function WatchPrivacyPage() {
  return (
    <article lang="en" className="mx-auto flex max-w-[640px] flex-col gap-5 pb-10 text-[16px] leading-relaxed">
      <h1 className="headword text-[34px] leading-tight">Watch together and your data</h1>
      <p>
        The watch room uses YouTube API Services: YouTube’s own player shows the videos. This page says what that means for you. It is only about watching together. For everything else, read the{" "}
        <Link href="/privacy" className="font-medium text-co underline decoration-co/40 underline-offset-4">
          privacy notice
        </Link>
        .
      </p>
      <section>
        <h2 className="headword text-[22px]">What YouTube gets</h2>
        <p className="mt-1">
          Nothing until you press “Watch together”. After that your browser talks to YouTube, as it does on youtube.com. YouTube can see your IP address, your device and what you play, it can show ads, and it can keep cookies or similar data on your device. MIMO uses YouTube’s “no cookie” player address, which keeps less until you play a video.
        </p>
        <p className="mt-2">
          Google decides how it uses this data: <A href="https://policies.google.com/privacy">Google Privacy Policy</A>. When you watch, you also agree to the <A href="https://www.youtube.com/t/terms">YouTube Terms of Service</A>.
        </p>
      </section>
      <section>
        <h2 className="headword text-[22px]">What MIMO keeps</h2>
        <ul className="mt-1 list-disc pl-5">
          <li>The videos you suggest, with your name, and your votes. Members can see them.</li>
          <li>Your messages in the room’s chat.</li>
          <li>While you watch, members see your name in the list of watchers. This isn’t saved.</li>
        </ul>
        <p className="mt-2">When a link is added, MIMO’s server asks YouTube for the video’s title. It sends the video’s id and nothing about you.</p>
      </section>
      <section>
        <h2 className="headword text-[22px]">Members’ own rooms</h2>
        <ul className="mt-1 list-disc pl-5">
          <li>MIMO keeps the name of the room, who is invited and who joined, the videos and the messages, while the room is open.</li>
          <li>A room is private or open to everyone; the room admin chooses. An open room shows its name, its admin and how many people are inside to every member. Who is inside, the videos and the messages show only after you join, but every member can join, and moderators can close the room.</li>
          <li>Into a private room people come with an invitation or with the room’s code, so share the code only with people you trust. Others can’t see a private room. Moderators can’t open it either.</li>
          <li>When the room admin leaves, or is away for about 3 minutes, all of this is deleted from MIMO’s database. Backups of our database service can keep it a little longer.</li>
          <li>If someone reports a message, the developer gets a copy of only that message, and the copy stays.</li>
        </ul>
      </section>
      <section>
        <h2 className="headword text-[22px]">Take it back</h2>
        <p className="mt-1">
          Remove a vote or a waiting suggestion in the room at any time. If you delete your account, your suggestions and votes go too. To ask for more, use{" "}
          <Link href="/feedback?from=/watch-privacy" className="font-medium text-co underline decoration-co/40 underline-offset-4">
            Feedback
          </Link>
          .
        </p>
      </section>
      <p>
        <Link href="/announcements?c=watch-together" className="font-semibold text-co">
          Back to the watch room
        </Link>
      </p>
    </article>
  );
}
